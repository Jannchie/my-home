// 场景穿模扫描：一键布置若干套户型，按每件家具的真实三角面（不是包围盒）查两两穿插，按素材对汇总。
// 用法：vite-node scripts/clip-scan.mts [--seeds 1-12] [--regions jp,cn,west] [--tol 1] [--only <id 正则>] [--top 60] [--out <json>] [--house] [--doors] [--restyle all]
//   --tol：允许陷进去多深（cm）。摆件压在垫子上、椅子挨着桌沿这类贴合不算；沿最浅的方向挪开 tol 之后还穿着的才报
//   --only：只报至少一方 id 匹配的（查刚改过 / 新加的素材）
//   --house：再查每件东西和房子的穿插——搭出这一户的墙、门窗、固定设备、边饰、窗帘、栏杆（buildHouse），同样按真实三角面比。
//            门扇在关着、半开、开到底三个位置各查一遍。绿植先照沙盘那样贴墙弯好（bendToWalls）再查
//   --doors：统计柜门 / 抽屉开不开得了——每个会动的部件开到 30% / 60% / 100%，撞到墙、设备、门窗或别的家具就算挡住；
//            只统计：椅子、摆件挪开就能开的不算
//   --restyle：布置好以后再「只换风格」（restyle.ts）到给出的风格（逗号分隔，all = 全部），一种接一种地换，每换一次扫一遍；
//            另外报换完之后悬空的东西（换之前摆在某件家具的台面 / 层板上，换之后下面那一层没有了）
// 只报告，不改任何东西。test/collisions.spec.ts 查的是包围盒层面「不应该发生」的穿插，这里查得更细，用来找模型和占位对不上的素材。
import '../test/setup/stubdom'
import fs from 'node:fs'
import * as THREE from 'three'
import { decorate } from '/src/decorate'
import { generateHousehold } from '/src/household'
import { generatePlan } from '/src/generate-region'
import type { Furniture, Plan, Region } from '/src/model'
import { restyleFurniture } from '/src/restyle'
import { ASSET_MAP } from '/src/three/assets'
import { bendToWalls, buildHouse, isPlant, placeFurniture, poseOpening } from '/src/three/house'
import { doorParts, poseDoor } from '/src/three/kit'
import { isMultiFloor } from '/src/floors'
import { isWallMounted } from '/src/three/assetMeta'
import { clipPoint, solidOf, soupOf, soupOfObject, type Solid, type Soup } from '/src/three/meshclip'
import { dentDepth, dentDuvets, duvetsIn, restHeight, restPoints } from '/src/three/bedding'
import { binContents, tiltWithBin } from '/src/three/tilt'
import type { Tilt } from '/src/three/assetMeta'
import { layerOf } from '/src/occupancy'
import { hasTag } from '/src/three/tags'
import { STYLE_ORDER } from '/src/three/stylePalettes'
import type { StyleTag } from '/src/three/assetIndex'
import { propsOn, propsOnTop, toLocal, toWorld } from '/src/surface'

const argv = process.argv.slice(2)
const arg = (k: string) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined)
const [s0, s1 = s0] = (arg('--seeds') ?? '1-12').split('-').map(Number)
const regions = (arg('--regions') ?? 'jp,cn,west').split(',') as Region[]
const TOL = Number(arg('--tol') ?? 1)
const withHouse = argv.includes('--house')
const withDoors = argv.includes('--doors')
const restyles = arg('--restyle') === 'all' ? [...STYLE_ORDER] : ((arg('--restyle')?.split(',') ?? []) as StyleTag[])
for (const st of restyles) if (!STYLE_ORDER.includes(st)) throw new Error(`没有这个风格：${st}（可选 ${STYLE_ORDER.join('、')}）`)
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
  const bin = bed.bins.get(f.id)
  if (bin) {
    const c = new THREE.Object3D()
    placeFurniture(c, plan, bin[0])
    tiltWithBin(o, c, bin[1], 1)
  }
  o.updateMatrixWorld(true)
  // 贴墙的绿植：枝叶越过墙面的部分往房间里弯（沙盘里就是这样画的）
  if (isPlant(f.asset)) {
    const def = ASSET_MAP.get(f.asset)!
    o.add(def.build(def.palettes[0] ?? []))
    bendToWalls(o, plan, f)
    const tris = soupOfObject(o)
    return { f, tris, box: new THREE.Box3().setFromArray(tris) }
  }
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
      const pts = restPoints(cd.w, cd.d).map(([a, b]) => {
        const l = toLocal(f, toWorld(c, a, b))
        return { x: l.x, z: l.y }
      })
      const ref = (c.z ?? 0) - (f.z ?? 0)
      const y = restHeight(g, pts, ref + 40)
      for (const x of [c, ...propsOn(plan, c)]) sink.set(x.id, y === null ? 0 : Math.max(-12, Math.min(6, y - ref)))
    }
  }
  /** 开着的翻斗柜里的东西跟着翻斗翻：家具 id → [柜子, 转轴] */
  const bins = new Map<string, [Furniture, Tilt]>()
  for (const cab of plan.furniture) if (cab.open) for (const [, t, items] of binContents(plan, cab)) for (const c of items) bins.set(c.id, [cab, t])
  return { soups, sink, bins }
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
 * 真看得出的是低矮的底板、底盘、薄垫整块沉到毯面以下、被毯子盖没：朝上的板面低于毯面、上方 40cm 内没有自己的零件挡着的，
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
/** (x, y, z) 正上方 40cm 内有没有自己的三角面（盆底、装着土的花篮底上面盖着土、底座上面压着柜身：本来就看不见） */
function covered(t: Float32Array, x: number, y: number, z: number) {
  for (let k = 0; k < t.length; k += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = t.subarray(k, k + 9)
    if (Math.max(ay, by, cy) < y + 0.2 || Math.min(ay, by, cy) > y + 40) continue
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
    if (Math.abs(det) < 1e-9) continue
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det
    if (u < 0 || v < 0 || u + v > 1) continue
    const h = u * ay + v * by + (1 - u - v) * cy
    if (h > y + 0.2 && h < y + 40) return true
  }
  return false
}

interface Pair {
  n: number
  where: string[]
}
type Pairs = Map<string, Pair>
const pairs: Pairs = new Map()
function note(m: Pairs, key: string, where: string) {
  const e = m.get(key) ?? { n: 0, where: [] }
  e.n++
  if (e.where.length < 3) e.where.push(where)
  m.set(key, e)
}

// ---------- 房子 ----------

interface Piece extends Solid {
  what: string
}
/**
 * 四周各往里缩 by。嵌在墙龛里的柜子三面都贴着墙，clipPoint 往哪个方向试着挪开都会碰到另一面；
 * 和房子比时改成先缩一圈再看还碰不碰，陷进去不到 by 的都放过
 */
function shrunk(s: Solid, by: number): Solid {
  const lo = s.box.min.toArray()
  const hi = s.box.max.toArray()
  const k = lo.map((a, i) => Math.max(0.02, 1 - (2 * by) / Math.max(0.01, hi[i] - a)))
  const tris = s.tris.map((v, i) => (lo[i % 3] + hi[i % 3]) / 2 + (v - (lo[i % 3] + hi[i % 3]) / 2) * k[i % 3])
  return { tris, box: new THREE.Box3().setFromArray(tris) }
}
const PART: Record<string, string> = { wall: '墙', trim: '边饰', opening: '门窗', fixture: '设备', detail: '墙上设备', curtain: '窗帘', rail: '栏杆' }
const WALL_H = 240
/** 一个对象（不含描边壳）的三角面，世界坐标 */
function pieceOf(o: THREE.Object3D, what: string): Piece | null {
  const out: number[] = []
  const v = new THREE.Vector3()
  o.updateWorldMatrix(true, true)
  o.traverse((n) => {
    const m = n as THREE.Mesh
    if (!m.isMesh || m.userData.isOutline) return
    const p = m.geometry.getAttribute('position')
    const ix = m.geometry.index
    for (let i = 0; i < (ix ? ix.count : p.count); i++) out.push(...v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld).toArray())
  })
  if (!out.length) return null
  const tris = new Float32Array(out)
  return { what, tris, box: new THREE.Box3().setFromArray(tris) }
}
/** 防水盘的高度 */
const PAN_H = 5
/** 只留整片都高于 y 的三角面 */
function above(s: Solid, y: number, what: string): Piece | null {
  const keep: number[] = []
  for (let i = 0; i < s.tris.length; i += 9) if (Math.min(s.tris[i + 1], s.tris[i + 4], s.tris[i + 7]) > y) keep.push(...s.tris.subarray(i, i + 9))
  if (!keep.length) return null
  const tris = new Float32Array(keep)
  return { what, tris, box: new THREE.Box3().setFromArray(tris) }
}
/** 房子的各个零件；门扇在关着 / 半开 / 开到底各出一份 */
function housePieces(plan: Parameters<typeof buildHouse>[0]): Piece[] {
  const root = buildHouse(plan, WALL_H)
  root.updateMatrixWorld(true)
  const kinds = new Map(plan.fixtures.map((f) => [f.id, f.kind]))
  const out: (Piece | null)[] = []
  for (const g of root.children) {
    const what = PART[g.userData.part as string]
    if (!what) continue
    for (const c of g.children.length ? g.children : [g]) {
      if (c.userData.isOutline) continue
      const kind = kinds.get(c.userData.fixtureId as string)
      // 洗衣机、置物架站在防水盘里：盘底和矮沿（4.5 高）压在机器底下是正常的，只留墙上的给水龙头
      if (kind === 'washer') {
        const it = pieceOf(c, '')
        if (it) out.push(above(it, PAN_H, '设备 washer'))
        continue
      }
      if (c.userData.doorPart) for (const t of [0, 0.5, 1]) poseOpening(c, t), out.push(pieceOf(c, `门扇${['关着', '半开', '开着'][t * 2]}`))
      else out.push(pieceOf(c, c.userData.fixtureId ? `设备 ${kind}` : what))
    }
  }
  return out.filter((x): x is Piece => !!x)
}

// ---------- 柜门、抽屉 ----------

const OPEN_AT = [0.3, 0.6, 1]
const partSoups = new Map<string, Soup[][]>()
/** 素材的每个会动的部件开到各个程度的三角面（局部坐标） */
function partSoupsOf(asset: string): Soup[][] {
  let v = partSoups.get(asset)
  if (v) return v
  const def = ASSET_MAP.get(asset)!
  const g = def.build(def.palettes[0] ?? [])
  g.updateMatrixWorld(true)
  partSoups.set(
    asset,
    (v = doorParts(g).map((p) =>
      OPEN_AT.map((t) => {
        poseDoor(p, t)
        g.updateMatrixWorld(true)
        const s = soupOfObject(p)
        poseDoor(p, 0)
        return s
      }),
    )),
  )
  return v
}
const housePairs: Pairs = new Map()
const doorPairs: Pairs = new Map()
let doorsAll = 0
let doorsStuck = 0
let doorsTight = 0
let multi = 0
let homes = 0
let items = 0
const t0 = Date.now()
/** 摆在某件家具的台面 / 层板上的东西：id → 下面那件 */
function supports(plan: Plan) {
  const on = new Map<string, string>()
  for (const f of plan.furniture) for (const c of propsOn(plan, f)) if (!on.has(c.id)) on.set(c.id, f.asset)
  return on
}
const floating: Pairs = new Map()

/** 查一套布置好的户型；where：报告里的位置前缀 */
function scan(plan: Plan, where: string) {
  const bed = settled(plan)
  const list = plan.furniture.map((f) => itemOf(plan, f, bed)).filter((x): x is Item => !!x)
  const onShelf = (c: Furniture, p: Furniture) => propsOn(plan, p).some((x) => x.id === c.id)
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
      // 摆在层板上、头顶快挨着上一层的：往上往下挪都碰得到，先缩一圈再看
      const child = onShelf(a.f, b.f) ? a : onShelf(b.f, a.f) ? b : null
      if (child && !clipPoint(shrunk(child, TOL), child === a ? b : a, 0.05)) continue
      const [ra, rb] = [isRug(a.f), isRug(b.f)]
      if (ra !== rb && !(ra ? swallowed(b, a) : swallowed(a, b))) continue
      note(pairs, [a.f.asset, b.f.asset].sort().join(' × '), `${where} (${p.x.toFixed(0)},${p.z.toFixed(0)}) 高${p.y.toFixed(1)}`)
    }
  if (!withHouse && !withDoors) return
  // 房子按单层搭：多层户型跳过（一键生成的都是单层）
  if (isMultiFloor(plan)) {
    multi++
    return
  }
  const house = housePieces(plan)
  if (withHouse)
    for (const a of list) {
      if (only && !only.test(a.f.asset)) continue
      const hit = new Set<string>()
      const in1 = shrunk(a, TOL)
      for (const h of house) {
        // 靠墙的高家具挡住开关面板：面板整个藏在家具背后，看不见
        if (h.what === '墙上设备' && layerOf(ASSET_MAP.get(a.f.asset)!, a.f.z) === 'floor') continue
        if (hit.has(h.what) || !in1.box.intersectsBox(h.box)) continue
        const p = clipPoint(in1, h, 0.05)
        if (!p) continue
        hit.add(h.what)
        note(housePairs, `${a.f.asset} × [${h.what}]`, `${where} (${p.x.toFixed(0)},${p.z.toFixed(0)}) 高${p.y.toFixed(1)}`)
      }
    }
  if (withDoors)
    for (const a of list) {
      const def = ASSET_MAP.get(a.f.asset)!
      if (!def.openable || (only && !only.test(a.f.asset))) continue
      const own = new Set([a.f.id, ...propsOn(plan, a.f).map((x) => x.id)])
      // 挡得住门的：房子的固定部分和别的大件；椅子、摆件、毯子挪开就行，不算
      const near = list.filter((b) => {
        const d = ASSET_MAP.get(b.f.asset)!
        return !own.has(b.f.id) && !d.prop && !d.stick && !d.actor && d.form !== 'hanging' && !hasTag(d, 'chair', 'stool', 'seat', 'floor-cushion') && layerOf(d, b.f.z) !== 'flat'
      })
      const o = new THREE.Object3D()
      placeFurniture(o, plan, a.f)
      o.updateMatrixWorld(true)
      for (const steps of partSoupsOf(a.f.asset)) {
        doorsAll++
        let by = ''
        let at = 1
        OPEN_AT.some((t, k) => {
          const s = shrunk(solidOf(steps[k], o.matrixWorld), 0.5)
          const h = house.find((x) => !x.what.startsWith('门扇') && x.what !== '窗帘' && x.box.intersectsBox(s.box) && clipPoint(s, x, TOL))
          const b = h ? undefined : near.find((x) => x.box.intersectsBox(s.box) && clipPoint(s, x, TOL))
          by = h ? `[${h.what}]` : (b?.f.asset ?? '')
          at = t
          return !!by
        })
        if (!by) continue
        if (at === OPEN_AT[0]) doorsStuck++
        else doorsTight++
        if (at === OPEN_AT[0]) note(doorPairs, `${a.f.asset} 被 ${by} 挡住`, `${where} (${a.f.x.toFixed(0)},${a.f.y.toFixed(0)})${isWallMounted(def) ? ' 壁挂' : ''}`)
      }
    }
}

for (const region of regions)
  for (let seed = s0; seed <= s1; seed++) {
    const plan = generatePlan({ seed, ...OPTS, region }).plan
    const hh = generateHousehold(plan, seed)
    plan.household = hh
    plan.furniture = decorate(plan, seed, 'auto', hh)
    if (!restyles.length) {
      scan(plan, `${region}#${seed}`)
      continue
    }
    const was = supports(plan)
    restyles.forEach((st, i) => {
      restyleFurniture(plan, () => st, seed * 100 + i)
      const now = supports(plan)
      for (const f of plan.furniture) if (was.has(f.id) && !now.has(f.id)) note(floating, `${f.asset} 原来在 ${was.get(f.id)} 上`, `${region}#${seed}→${st} (${f.x.toFixed(0)},${f.y.toFixed(0)}) 高${f.z}`)
      scan(plan, `${region}#${seed}→${st}`)
    })
  }

const sorted = (m: Pairs) => [...m].sort((a, b) => b[1].n - a[1].n)
const print = (rs: [string, Pair][]) => rs.slice(0, top).forEach(([k, e]) => console.log(`${String(e.n).padStart(4)}  ${k}  ${e.where.join('  ')}`))
const rows = sorted(pairs)
console.log(`扫描 ${homes} 套、${items} 件，${((Date.now() - t0) / 1000).toFixed(0)}s：穿插 ${rows.reduce((n, r) => n + r[1].n, 0)} 处，${rows.length} 种素材对（容差 ${TOL}cm）`)
print(rows)
const per = new Map<string, number>()
for (const [k, e] of rows) for (const id of k.split(' × ')) per.set(id, (per.get(id) ?? 0) + e.n)
console.log('按素材：' + [...per].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([id, n]) => `${id} ${n}`).join('，'))
if (restyles.length) {
  const fl = sorted(floating)
  console.log(`换风格后悬空 ${fl.reduce((n, r) => n + r[1].n, 0)} 件，${fl.length} 种`)
  print(fl)
}
if (arg('--out')) fs.writeFileSync(arg('--out')!, JSON.stringify(Object.fromEntries(rows), null, 1))
if (multi) console.log(`多层户型 ${multi} 套没有查房子`)
if (withHouse) {
  const hs = sorted(housePairs)
  console.log(`和房子穿插 ${hs.reduce((n, r) => n + r[1].n, 0)} 处，${hs.length} 种`)
  print(hs)
}
if (withDoors) {
  console.log(`柜门 / 抽屉 ${doorsAll} 个：${doorsStuck} 个开不到三成，另有 ${doorsTight} 个开不到底`)
  print(sorted(doorPairs))
}
