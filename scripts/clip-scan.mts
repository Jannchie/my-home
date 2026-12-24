// 场景穿模扫描：一键布置若干套户型，按每件家具的真实三角面（不是包围盒）查两两穿插，按素材对汇总。
// 用法：vite-node scripts/clip-scan.mts [--seeds 1-12] [--regions jp,cn,west] [--tol 1] [--only <id 正则>] [--top 60] [--out <json>]
//   --tol：允许陷进去多深（cm）。摆件压在垫子上、椅子挨着桌沿这类贴合不算；沿最浅的方向挪开 tol 之后还穿着的才报
//   --only：只报至少一方 id 匹配的（查刚改过 / 新加的素材）
// 只报告，不改任何东西。test/collisions.spec.ts 查的是包围盒层面「不应该发生」的穿插，这里查得更细，用来找模型和占位对不上的素材。
import '../test/setup/stubdom'
import fs from 'node:fs'
import * as THREE from 'three'
import { decorate } from '/src/decorate'
import { generateHousehold } from '/src/household'
import { generatePlan } from '/src/generate-region'
import type { Furniture, Region } from '/src/model'
import { ASSET_MAP } from '/src/three/assets'
import { placeFurniture } from '/src/three/house'
import { clipPoint, solidOf, soupOf, soupOfObject } from '/src/three/meshclip'
import { dentDepth, dentDuvets, duvetsIn, restHeight } from '/src/three/bedding'
import { layerOf } from '/src/occupancy'
import { hasTag } from '/src/three/tags'
import { propsOn, propsOnTop, toLocal, toWorld } from '/src/surface'

const argv = process.argv.slice(2)
const arg = (k: string) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined)
const [s0, s1 = s0] = (arg('--seeds') ?? '1-12').split('-').map(Number)
const regions = (arg('--regions') ?? 'jp,cn,west').split(',') as Region[]
const TOL = Number(arg('--tol') ?? 1)
const only = arg('--only') ? new RegExp(arg('--only')!) : null
const top = Number(arg('--top') ?? 60)
const OPTS = { type: 'random', style: 'random', corner: 'random', access: 'random', minArea: null, maxArea: null } as const

interface Item {
  f: Furniture
  tris: Float32Array
  box: THREE.Box3
}
function itemOf(plan: Parameters<typeof placeFurniture>[1], f: Furniture, bed: ReturnType<typeof settled>): Item | null {
  if (!ASSET_MAP.has(f.asset)) return null
  const o = new THREE.Object3D()
  placeFurniture(o, plan, f)
  o.position.y += bed.sink.get(f.id) ?? 0
  o.updateMatrixWorld(true)
  // 开着的柜子抽屉拉出来，里面的东西也跟着出来：按打开的样子查
  const { tris, box } = solidOf(bed.soups.get(f.id) ?? soupOf(f.asset, !!f.open), o.matrixWorld)
  // 挂着的东西：钩子绕着挂杆、毛巾搭在杆上，本来就环抱着，挪哪边都碰。原点就是挂点，挂点以下 HOOK 之内的不查
  const hung = ASSET_MAP.get(f.asset)!.form === 'hanging'
  if (hung) return below({ f, tris, box }, o.position.y - HOOK)
  return { f, tris, box }
}

/**
 * 床上的东西：沙盘按上面摆的东西把被子压出浅坑、东西落到被子的实际表面（Sandbox3D.vue settleOnBeds），
 * 存档里的高度只是个平均值。这里照样压一遍、落一遍，查的才是看到的样子。返回家具 id → 压过的三角面 / 高度差
 */
function settled(plan: Parameters<typeof placeFurniture>[1]) {
  const soups = new Map<string, Float32Array>()
  const sink = new Map<string, number>()
  for (const f of plan.furniture) {
    const def = ASSET_MAP.get(f.asset)
    if (!def || !hasDuvet(f.asset)) continue
    const on = propsOnTop(plan, f)
    if (!on.length) continue
    const g = new THREE.Group().add(def.build(def.palettes[0] ?? []))
    dentDuvets(
      g,
      on.map((c) => {
        const cd = ASSET_MAP.get(c.asset)!
        const l = toLocal(f, c)
        return { x: l.x, z: l.y, hx: cd.w / 2, hz: cd.d / 2, rot: ((c.rot - f.rot) * Math.PI) / 180, depth: dentDepth(cd.w, cd.d, cd.h) }
      }),
    )
    g.updateMatrixWorld(true)
    soups.set(f.id, soupOfObject(g))
    for (const c of on) {
      const cd = ASSET_MAP.get(c.asset)!
      const pts = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => {
        const l = toLocal(f, toWorld(c, a * cd.w * 0.22, b * cd.d * 0.22))
        return { x: l.x, z: l.y }
      })
      const ref = (c.z ?? 0) - (f.z ?? 0)
      const y = restHeight(g, pts, ref + 40)
      for (const x of [c, ...propsOn(plan, c)]) sink.set(x.id, y === null ? 0 : Math.max(-12, Math.min(6, y - ref)))
    }
  }
  return { soups, sink }
}
const duvetful = new Map<string, boolean>()
function hasDuvet(asset: string) {
  let v = duvetful.get(asset)
  if (v === undefined) {
    const def = ASSET_MAP.get(asset)!
    duvetful.set(asset, (v = hasTag(def, 'bed') && duvetsIn(def.build(def.palettes[0] ?? [])).length > 0))
  }
  return v
}

/** 挂点附近不查的高度（cm） */
const HOOK = 4
/** 只留整片都低于 y 的三角面 */
function below(it: Item, y: number): Item | null {
  const keep: number[] = []
  for (let i = 0; i < it.tris.length; i += 9) if (Math.max(it.tris[i + 1], it.tris[i + 4], it.tris[i + 7]) < y) for (let k = 0; k < 9; k++) keep.push(it.tris[i + k])
  if (!keep.length) return null
  const tris = new Float32Array(keep)
  return { f: it.f, tris, box: new THREE.Box3().setFromArray(tris) }
}

/** 平铺在地上的毯子、垫子 */
const isRug = (f: Furniture) => layerOf(ASSET_MAP.get(f.asset)!, f.z) === 'flat' && hasTag(ASSET_MAP.get(f.asset), 'rug')
/** 毯子淹掉的朝上的板面超过这么多（cm²）才算看得出来 */
const SWALLOW = 120
/**
 * 家具压在毯子上：腿、脚轮、落地的裙边和箱体陷进毯面一两厘米，从外面看就是压在绒毛里，不算穿模（合理排除）。
 * 真看得出的是低矮的底板、底盘、薄垫整块沉到毯面以下、被毯子盖没：朝上的板面低于毯面、上方 24cm 内没有自己的零件挡着的，
 * 加起来超过 SWALLOW 才报
 */
function swallowed(a: Item, rug: Item) {
  const top = rug.box.max.y
  const y0 = a.box.min.y
  if (top - y0 > 4) return true
  const t = a.tris
  let area = 0
  for (let i = 0; i < t.length; i += 9) {
    const y = (t[i + 1] + t[i + 4] + t[i + 7]) / 3
    if (y < y0 + 0.3 || y > top - 0.1) continue
    const ny = (t[i + 5] - t[i + 2]) * (t[i + 6] - t[i]) - (t[i + 3] - t[i]) * (t[i + 8] - t[i + 2])
    const nx = (t[i + 4] - t[i + 1]) * (t[i + 8] - t[i + 2]) - (t[i + 5] - t[i + 2]) * (t[i + 7] - t[i + 1])
    const nz = (t[i + 3] - t[i]) * (t[i + 7] - t[i + 1]) - (t[i + 4] - t[i + 1]) * (t[i + 6] - t[i])
    if (ny < 0.9 * Math.hypot(nx, ny, nz)) continue
    const x = (t[i] + t[i + 3] + t[i + 6]) / 3
    const z = (t[i + 2] + t[i + 5] + t[i + 8]) / 3
    if (x < rug.box.min.x || x > rug.box.max.x || z < rug.box.min.z || z > rug.box.max.z || covered(t, x, y, z)) continue
    area += ny / 2
  }
  return area > SWALLOW
}
/** (x, y, z) 正上方 24cm 内有没有自己的三角面（盆底上面盖着土、底座上面压着柜身：本来就看不见） */
function covered(t: Float32Array, x: number, y: number, z: number) {
  for (let k = 0; k < t.length; k += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.subarray(k, k + 9)
    if (Math.max(ay, by, cy) < y + 0.2 || Math.min(ay, by, cy) > y + 24) continue
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
    if (Math.abs(det) < 1e-9) continue
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det
    if (u < 0 || v < 0 || u + v > 1) continue
    const h = u * ay + v * by + (1 - u - v) * cy
    if (h > y + 0.2 && h < y + 24) return true
  }
  return false
}

interface Pair {
  n: number
  where: string[]
}
const pairs = new Map<string, Pair>()
let homes = 0
let items = 0
const t0 = Date.now()
for (const region of regions)
  for (let seed = s0; seed <= s1; seed++) {
    const plan = generatePlan({ seed, ...OPTS, region }).plan
    const hh = generateHousehold(plan, seed)
    plan.household = hh
    plan.furniture = decorate(plan, seed, 'auto', hh)
    const bed = settled(plan)
    const list = plan.furniture.map((f) => itemOf(plan, f, bed)).filter((x): x is Item => !!x)
    homes++
    items += list.length
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]
        const b = list[j]
        if (only && !only.test(a.f.asset) && !only.test(b.f.asset)) continue
        if (!a.box.intersectsBox(b.box)) continue
        const p = clipPoint(a, b, TOL)
        if (!p) continue
        const [ra, rb] = [isRug(a.f), isRug(b.f)]
        if (ra !== rb && !(ra ? swallowed(b, a) : swallowed(a, b))) continue
        const key = [a.f.asset, b.f.asset].sort().join(' × ')
        const e = pairs.get(key) ?? { n: 0, where: [] }
        e.n++
        if (e.where.length < 3) e.where.push(`${region}#${seed} (${p.x.toFixed(0)},${p.z.toFixed(0)}) 高${p.y.toFixed(1)}`)
        pairs.set(key, e)
      }
  }

const rows = [...pairs].sort((a, b) => b[1].n - a[1].n)
console.log(`扫描 ${homes} 套、${items} 件，${((Date.now() - t0) / 1000).toFixed(0)}s：穿插 ${rows.reduce((n, r) => n + r[1].n, 0)} 处，${rows.length} 种素材对（容差 ${TOL}cm）`)
for (const [k, e] of rows.slice(0, top)) console.log(`${String(e.n).padStart(4)}  ${k}  ${e.where.join('  ')}`)
const per = new Map<string, number>()
for (const [k, e] of rows) for (const id of k.split(' × ')) per.set(id, (per.get(id) ?? 0) + e.n)
console.log('按素材：' + [...per].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([id, n]) => `${id} ${n}`).join('，'))
if (arg('--out')) fs.writeFileSync(arg('--out')!, JSON.stringify(Object.fromEntries(rows), null, 1))
