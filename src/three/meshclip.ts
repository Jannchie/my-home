// 按素材的真实三角面（不是包围盒）查两件东西穿不穿插。
// 包围盒答不了的事用它：椅子能往桌下塞多深（扶手、椅背碰不碰桌板和抽屉）、冰箱门哪一块是平的能贴东西。
// 一键布置（decorate.ts）和场景穿模扫描（scripts/clip-scan.mts）用同一套。素材的三角面按 id 缓存，只建一次模型。

import * as THREE from 'three'
import { ASSET_MAP } from './assets'
import { geometryOnly, poseDoors } from './kit'
import type { Furniture } from '../model'

/** 一串三角面：9 个数一片 */
export type Soup = Float32Array

/** 一棵模型的三角面（root 所在的坐标系：root 自己的位移算在内）；skip：不算的网格（贴着器身的画皮 userData.skin 总是不算） */
export function soupOfObject(root: THREE.Object3D, skip?: (m: THREE.Mesh) => boolean): Soup {
  root.updateMatrixWorld(true)
  const v = new THREE.Vector3()
  const out: number[] = []
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.visible || m.userData.skin || skip?.(m)) return
    const p = m.geometry.getAttribute('position')
    const ix = m.geometry.index
    const n = ix ? ix.count : p.count
    for (let i = 0; i < n - (n % 3); i++) {
      v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld)
      out.push(v.x, v.y, v.z)
    }
  })
  return new Float32Array(out)
}

/** 最多缓存多少个数（约 100MB）：换风格会挨个试候选款、调过尺寸的款，不设上限会一直涨 */
const SOUP_BUDGET = 25e6
const soups = new Map<string, Soup>()
let soupSize = 0
/** 素材的三角面（局部坐标）；open：柜门 / 抽屉打开的样子；firm：不算被子（压得下去的部分，见 bedding.ts dentDuvets） */
export function soupOf(asset: string, open = false, firm = false): Soup {
  const key = `${asset}${open ? '|open' : ''}${firm ? '|firm' : ''}`
  let s = soups.get(key)
  if (s) {
    // 用过的挪到队尾：腾地方时先扔最久没用的
    soups.delete(key)
    soups.set(key, s)
    return s
  }
  const def = ASSET_MAP.get(asset)!
  const g = geometryOnly(() => def.build(def.palettes[0] ?? []))
  if (open) poseDoors(g, true)
  soups.set(key, (s = soupOfObject(g, firm ? (m) => !!m.userData.duvet : undefined)))
  soupSize += s.length
  for (const [k, old] of soups) {
    if (soupSize <= SOUP_BUDGET || old === s) break
    soups.delete(k)
    soupSize -= old.length
  }
  return s
}

/** 摆好的一件：变换过的三角面和它的包围盒 */
export interface Solid {
  tris: Soup
  box: THREE.Box3
}
export function solidOf(src: Soup, m: THREE.Matrix4): Solid {
  const tris = new Float32Array(src.length)
  const box = new THREE.Box3()
  const v = new THREE.Vector3()
  for (let i = 0; i < src.length; i += 3) {
    v.set(src[i], src[i + 1], src[i + 2]).applyMatrix4(m)
    tris[i] = v.x
    tris[i + 1] = v.y
    tris[i + 2] = v.z
    box.expandByPoint(v)
  }
  return { tris, box }
}

/** 落在 box 里的三角面（起始下标），位置整体平移 off */
function inside(t: Soup, box: THREE.Box3, off: number[]) {
  const out: number[] = []
  const lo = box.min.toArray()
  const hi = box.max.toArray()
  next: for (let i = 0; i < t.length; i += 9) {
    for (let k = 0; k < 3; k++) {
      const a = t[i + k] + off[k]
      const b = t[i + 3 + k] + off[k]
      const c = t[i + 6 + k] + off[k]
      if (Math.max(a, b, c) < lo[k] || Math.min(a, b, c) > hi[k]) continue next
    }
    out.push(i)
  }
  return out
}

/** 三角面各自的包围盒（6 个数一片），平移过 off */
function bounds(t: Soup, idx: number[], off: number[]) {
  const out = new Float32Array(idx.length * 6)
  idx.forEach((i, n) => {
    for (let k = 0; k < 3; k++) {
      const a = t[i + k] + off[k]
      const b = t[i + 3 + k] + off[k]
      const c = t[i + 6 + k] + off[k]
      out[n * 6 + k] = Math.min(a, b, c)
      out[n * 6 + 3 + k] = Math.max(a, b, c)
    }
  })
  return out
}

const e1 = new THREE.Vector3()
const e2 = new THREE.Vector3()
const dir = new THREE.Vector3()
const h = new THREE.Vector3()
const s = new THREE.Vector3()
const q = new THREE.Vector3()
/** a 有没有一条棱穿过 b 的三角面；穿过时把交点写进 hit */
function crosses(a: Soup, ai: number[], ab: Float32Array, ao: number[], b: Soup, bi: number[], bb: Float32Array, bo: number[], hit: THREE.Vector3, at?: [number, number]) {
  for (let m = 0; m < bi.length; m++) {
    const j = bi[m]
    const M = m * 6
    const bx = b[j] + bo[0]
    const by = b[j + 1] + bo[1]
    const bz = b[j + 2] + bo[2]
    let ready = false
    for (let n = 0; n < ai.length; n++) {
      const N = n * 6
      if (ab[N] > bb[M + 3] || ab[N + 3] < bb[M] || ab[N + 1] > bb[M + 4] || ab[N + 4] < bb[M + 1] || ab[N + 2] > bb[M + 5] || ab[N + 5] < bb[M + 2]) continue
      if (!ready) {
        ready = true
        e1.set(b[j + 3] + bo[0] - bx, b[j + 4] + bo[1] - by, b[j + 5] + bo[2] - bz)
        e2.set(b[j + 6] + bo[0] - bx, b[j + 7] + bo[1] - by, b[j + 8] + bo[2] - bz)
      }
      const i = ai[n]
      for (let k = 0; k < 3; k++) {
        const p = i + k * 3
        const r = i + ((k + 1) % 3) * 3
        const px = a[p] + ao[0]
        const py = a[p + 1] + ao[1]
        const pz = a[p + 2] + ao[2]
        dir.set(a[r] + ao[0] - px, a[r + 1] + ao[1] - py, a[r + 2] + ao[2] - pz)
        h.crossVectors(dir, e2)
        const det = e1.dot(h)
        if (Math.abs(det) < 1e-9) continue
        s.set(px - bx, py - by, pz - bz)
        const u = s.dot(h) / det
        if (u < 0 || u > 1) continue
        q.crossVectors(s, e1)
        const w = dir.dot(q) / det
        if (w < 0 || u + w > 1) continue
        const t = e2.dot(q) / det
        if (t <= 0 || t >= 1) continue
        hit.set(px + dir.x * t, py + dir.y * t, pz + dir.z * t)
        if (at) ((at[0] = i), (at[1] = j))
        return true
      }
    }
  }
  return false
}
/** 只看这一对三角面：a 的第 i 片有没有棱穿过 b 的第 j 片 */
function pairCrosses(a: Soup, i: number, ao: number[], b: Soup, j: number, bo: number[], hit: THREE.Vector3) {
  return crosses(a, [i], bounds(a, [i], ao), ao, b, [j], bounds(b, [j], bo), bo, hit)
}

const ZERO = [0, 0, 0]
/**
 * 试着挪开的方向：先六个方向各挪满 1 份；再挪小半份——抽屉里的盒子上下都只剩一点空，挪满会顶到上面，
 * 站在层板上又贴着侧板的要斜着抬一点才同时离开两块板
 */
const NUDGES: number[][] = (() => {
  const axes = [
    [0, 1, 0],
    [0, -1, 0],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
  ]
  const up = [0.3, -0.3].flatMap((y) => [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((z) => [x * 0.5, y, z * 0.5])))
  return [...axes, ...up]
})()
/** 穿插：原地就穿，而且往各方向挪不超过 tol 都还穿着（压在垫子上、挨着桌沿这类贴合不算）；返回交点 */
export function clipPoint(a: Solid, b: Solid, tol: number): THREE.Vector3 | null {
  const o = a.box.clone().intersect(b.box)
  const sz = o.getSize(new THREE.Vector3())
  if (o.isEmpty() || Math.min(sz.x, sz.y, sz.z) <= tol) return null
  o.expandByScalar(tol)
  const hit = new THREE.Vector3()
  const bi = inside(b.tris, o, ZERO)
  if (!bi.length) return null
  const bb = bounds(b.tris, bi, ZERO)
  const first = new THREE.Vector3()
  // 上一个方向上穿着的那一对三角面：挪了不到 tol，多半还穿着，先只看它，不穿了再全扫
  const at: [number, number] = [-1, -1]
  let byA = true
  for (const m of [ZERO, ...NUDGES.map((n) => n.map((v) => v * tol))]) {
    if (m !== ZERO && (byA ? pairCrosses(a.tris, at[0], m, b.tris, at[1], ZERO, hit) : pairCrosses(b.tris, at[0], ZERO, a.tris, at[1], m, hit))) continue
    const ai = inside(a.tris, o, m)
    if (!ai.length) return null
    const ab = bounds(a.tris, ai, m)
    byA = crosses(a.tris, ai, ab, m, b.tris, bi, bb, ZERO, hit, at)
    if (!byA && !crosses(b.tris, bi, bb, ZERO, a.tris, ai, ab, m, hit, at)) return null
    if (m === ZERO) first.copy(hit)
  }
  return first
}

type Pose = Pick<Furniture, 'asset' | 'x' | 'y' | 'rot' | 'z' | 'open'>
/** 摆放位姿 → 矩阵（平面 y = 三维 z，rot 顺时针），不管楼层和地面起伏 */
function poseMatrix(f: Pick<Pose, 'x' | 'y' | 'rot' | 'z'>) {
  const m = new THREE.Matrix4().makeRotationY((-f.rot * Math.PI) / 180)
  return m.setPosition(f.x, f.z ?? 0, f.y)
}
const meetCache = new Map<string, boolean>()
/**
 * 两件摆好的东西（同一层楼）的模型是不是真的互相穿插，超过 tol 才算。
 * 只和相对位姿有关，按它缓存：同一款桌椅在一次布置、各次布置里反复出现。firm：b 的被子不算
 */
export function modelsMeet(a: Pose, b: Pose, tol = 1, firm = false): boolean {
  if (!ASSET_MAP.has(a.asset) || !ASSET_MAP.has(b.asset)) return false
  const rel = poseMatrix(b).invert().multiply(poseMatrix(a))
  const key = `${a.asset}${a.open ? '+' : ''}|${b.asset}${b.open ? '+' : ''}${firm ? '!' : ''}|${tol}|${[0, 2, 12, 13, 14].map((i) => rel.elements[i].toFixed(i < 12 ? 3 : 1)).join(',')}`
  let hit = meetCache.get(key)
  if (hit === undefined) {
    const src = soupOf(b.asset, !!b.open, firm)
    hit = !!clipPoint(solidOf(soupOf(a.asset, !!a.open), rel), { tris: src, box: boxOf(src) }, tol)
    if (meetCache.size > 20000) meetCache.clear()
    meetCache.set(key, hit)
  }
  return hit
}
const boxes = new WeakMap<Soup, THREE.Box3>()
function boxOf(src: Soup) {
  let b = boxes.get(src)
  if (!b) boxes.set(src, (b = new THREE.Box3().setFromArray(src)))
  return b
}

/** 从 +z 看过去，[x0, x1] × [y0, y1] 这一块最前面的面的 z：[最靠后, 最靠前]；有地方是空的，最靠后就是 -Infinity */
function frontRange(t: Soup, x0: number, x1: number, y0: number, y1: number, maxGap = Infinity): [number, number] {
  const NX = Math.max(3, Math.ceil((x1 - x0) / 1.2) + 1)
  const NY = Math.max(3, Math.ceil((y1 - y0) / 1.2) + 1)
  const near = inside(t, new THREE.Box3(new THREE.Vector3(x0, y0, -1e4), new THREE.Vector3(x1, y1, 1e4)), ZERO)
  let lo = Infinity
  let hi = -Infinity
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NY; j++) {
      const x = x0 + ((x1 - x0) * i) / (NX - 1)
      const y = y0 + ((y1 - y0) * j) / (NY - 1)
      let z = -Infinity
      for (const k of near) {
        const [ax, ay, bx, by, cx, cy] = [t[k], t[k + 1], t[k + 3], t[k + 4], t[k + 6], t[k + 7]]
        const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if (Math.abs(det) < 1e-9) continue
        const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det
        const v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue
        z = Math.max(z, u * t[k + 2] + v * t[k + 5] + (1 - u - v) * t[k + 8])
      }
      lo = Math.min(lo, z)
      hi = Math.max(hi, z)
      if (hi - lo > maxGap) return [lo, hi]
    }
  return [lo, hi]
}

/**
 * 素材正面（+z）上 [x0, x1] × [y0, y1] 这一块（局部坐标）是不是一整块平面：是就返回它的 z，
 * 有把手、门缝、边角或伸出模型外就返回 null。冰箱门上贴东西用
 */
export function flatFront(asset: string, x0: number, x1: number, y0: number, y1: number): number | null {
  const [lo, hi] = frontRange(soupOf(asset), x0, x1, y0, y1, 0.4)
  return Number.isFinite(lo) && hi - lo <= 0.4 ? hi : null
}

const panelSoups = new Map<string, Soup>()
/**
 * 显示器第 i 块面板上 [u0, u1] × [y0, y1] 这一块（u 沿面板横向，从面板中心算）最前面离面板中心面多远。
 * 声明的 t 只是面板厚度，边框、屏幕画面还要凸出几毫米，贴便签要贴在它们外面
 */
export function panelFront(asset: string, i: number, u0: number, u1: number, y0: number, y1: number): number {
  const p = ASSET_MAP.get(asset)!.screens![i]
  const key = `${asset}|${i}`
  let t = panelSoups.get(key)
  if (!t) {
    const m = new THREE.Matrix4().makeRotationY(-(p.ry ?? 0)).multiply(new THREE.Matrix4().makeTranslation(-p.x, 0, -p.z))
    panelSoups.set(key, (t = solidOf(soupOf(asset), m).tris))
  }
  const hi = frontRange(t, u0, u1, y0, y1)[1]
  return Number.isFinite(hi) ? hi : p.t / 2
}
