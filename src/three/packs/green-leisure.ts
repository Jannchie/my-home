// 绿植容器、户外休闲和兴趣小家具（gl- 前缀）：水培架、吊挂种植架、荷花缸、苔画、雨林缸柜、带顶躺床、吊床椅、画具推车……
// 约定见 kit.ts 开头。枝叶按颜色收进 Leaves 再合并成一两个网格；布面用 sheet（带厚度的曲面，正反和四边都封住）。

import * as THREE from 'three'
import { ball, box, cup, cyl, markWater, puck, rbox, shade, torus, tray } from '../toon'
import { C, drawerBox, drawerLevel, rectPoly, rng, slab, type AssetDef, type Poly } from '../kit'
import { PI, bakeMeshes, cappedTube, cylX, cylZ, fitBuild, ghost, glassPane, lathe, latheAt, lit, mesh, noOutline, rod3, sideSlab, strutBox, taperRod3, tube, type V3 } from '../geo'
import { cabinetModel, cabinetSurfaces, type CabSpec } from '../cabinetKit'
import { pillowMesh } from '../bedding'
import { CL, CN, F, I, J, M, N, PROP, R, define, shiftDeclared, type Pal } from '../packkit'

const BRASS = '#c9a25a'
const STEEL = '#c3c7cc'
const DARK = '#3d3f44'
const SOIL = '#5a4232'
const LEAF = '#6fae62'
const LEAF_D = '#4c8a50'
const LEAF_L = '#9cc873'

/** 一丛枝叶：同色的叶子、花瓣先收着，最后每种颜色合成一个网格 */
class Leaves {
  private bag = new Map<string, THREE.Mesh[]>()
  add(color: string, ...ms: THREE.Mesh[]) {
    this.bag.set(color, [...(this.bag.get(color) ?? []), ...ms])
  }
  /** 一片叶子 / 花瓣：叶根在 base，朝 yaw 方向、仰角 pitch 伸出去；w、t 是宽、厚和长的比例 */
  blade(color: string, base: V3, yaw: number, pitch: number, len: number, w = 0.45, t = 0.12, seg: [number, number] = [6, 4]) {
    const m = ball(len / 2, color, {}, [w, t, 1], seg)
    m.rotation.order = 'YXZ'
    m.rotation.set(-pitch, yaw, 0)
    m.position.set(base[0] + (Math.sin(yaw) * Math.cos(pitch) * len) / 2, base[1] + (Math.sin(pitch) * len) / 2, base[2] + (Math.cos(yaw) * Math.cos(pitch) * len) / 2)
    this.add(color, m)
  }
  /** 五瓣小花，花心朝 yaw / pitch 方向 */
  flower(petal: string, heart: string, at: V3, yaw: number, pitch: number, r: number) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2 - pitch, yaw, 0, 'YXZ'))
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2
      const m = ball(r * 0.55, petal, {}, [1, 0.35, 1], [6, 4])
      m.position.copy(new THREE.Vector3(Math.cos(a) * r * 0.55, 0, Math.sin(a) * r * 0.55).applyQuaternion(q)).add(new THREE.Vector3(...at))
      m.quaternion.copy(q)
      this.add(petal, m)
    }
    const h = ball(r * 0.34, heart, {}, undefined, [6, 5])
    h.position.copy(new THREE.Vector3(0, r * 0.16, 0).applyQuaternion(q)).add(new THREE.Vector3(...at))
    this.add(heart, h)
  }
  done(g: THREE.Object3D) {
    for (const [c, ms] of this.bag) g.add(bakeMeshes(ms, c))
  }
}

/** 一块有厚度的布：f(u, v) 给出正面上的点（u、v 都是 0..1），往法线反方向长 t，四边封口 */
function sheet(f: (u: number, v: number) => V3, nu: number, nv: number, t: number, color: string) {
  const top: THREE.Vector3[] = []
  const bot: THREE.Vector3[] = []
  const at = (u: number, v: number) => new THREE.Vector3(...f(u, v))
  const e = 1e-3
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const [u, v] = [i / nu, j / nv]
      const p = at(u, v)
      const du = at(u + e, v).sub(at(u - e, v))
      const dv = at(u, v + e).sub(at(u, v - e))
      top.push(p)
      bot.push(p.clone().addScaledVector(dv.cross(du).normalize(), -t))
    }
  const tri: THREE.Vector3[] = []
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => tri.push(a, b, c, a, c, d)
  const w = nu + 1
  const faces = (P: THREE.Vector3[], flip: boolean) => {
    const geo = new THREE.BufferGeometry().setFromPoints(P)
    const idx: number[] = []
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * w + i
      const q = [a, a + w, a + w + 1, a + 1]
      if (flip) q.reverse()
      idx.push(q[0], q[1], q[2], q[0], q[2], q[3])
    }
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return mesh(geo.toNonIndexed(), color)
  }
  for (let i = 0; i < nu; i++) {
    quad(top[i], top[i + 1], bot[i + 1], bot[i])
    const k = nv * w + i
    quad(top[k + 1], top[k], bot[k], bot[k + 1])
  }
  for (let j = 0; j < nv; j++) {
    const a = j * w
    quad(top[a + w], top[a], bot[a], bot[a + w])
    const b = a + nu
    quad(top[b], top[b + w], bot[b + w], bot[b])
  }
  const edge = new THREE.BufferGeometry().setFromPoints(tri)
  edge.computeVertexNormals()
  return bakeMeshes([faces(top, false), faces(bot, true), mesh(edge, color)], color)
}

/** 表面坑坑洼洼的苔藓球 */
function mossBall(r: number, color: string, seed: number, seg: [number, number] = [22, 16]) {
  const geo = new THREE.SphereGeometry(r, ...seg)
  const p = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = v.clone().divideScalar(r)
    const k = Math.sin(n.x * 7 + seed) * Math.sin(n.y * 8 + seed * 2.1) * Math.sin(n.z * 7.5 - seed) * 0.09 + Math.sin(n.x * 15 - seed) * Math.sin(n.z * 14 + n.y * 9) * 0.03
    v.multiplyScalar(1 + k)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return mesh(geo, color)
}

// ---------- 阶梯水培架：三根种植管前低后高，管上一排定植杯长着生菜，水从下面的营养液箱泵上去，逐层流回来 ----------

const HY = { w: 92, tiers: [[54, 12], [86, 0], [118, -12]] as const }
function hydroRack(p: string[]) {
  const [frame, pipe, tank] = p
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    const x = s * 44
    g.add(strutBox([x, 0, -19], [x, 118, -19], 3, 3.4, frame, 0.6), strutBox([x, 0, 20], [x, 115, -17], 3, 3.4, frame, 0.6))
    for (const [y, z] of HY.tiers) g.add(rbox(2.6, 2.6, z + 23, frame, { x, y: y - 6.6, z: (z - 14.6) / 2 }, 0.4))
  }
  for (const [y, z] of HY.tiers) g.add(rbox(86, 2, 3.4, shade(frame, -0.05), { y: y - 6.2, z }, 0.4))
  // 底下的搁架和营养液箱
  for (const z of [-15, 11]) g.add(rbox(86.6, 2.4, 3.4, frame, { y: 10, z }, 0.4))
  g.add(bakeMeshes(Array.from({ length: 7 }, (_, i) => box(8, 1.2, 28, shade(frame, 0.04), { x: -36 + i * 12, y: 12.3, z: -2 })), shade(frame, 0.04)))
  g.add(rbox(58, 20, 26, tank, { y: 13.4, z: -2 }, 2.4), rbox(60, 2.4, 28, shade(tank, -0.08), { y: 32.6, z: -2 }, 0.8))
  g.add(cylX(3, 1.2, shade(tank, 0.1), 29.4, 20, 4, 16))
  const cups: THREE.Mesh[] = []
  const lv = new Leaves()
  const rand = rng(17)
  for (const [y, z] of HY.tiers) {
    g.add(cylX(4.4, 80, pipe, 0, y, z, 20))
    for (const s of [-1, 1]) g.add(cylX(5, 3.4, shade(pipe, -0.06), s * 39.6, y, z, 20))
    for (let i = 0; i < 5; i++) {
      const x = -29 + i * 14.5
      cups.push(cyl(3.1, 3.1, 1.6, DARK, { x, y: y + 3.4, z }, 14))
      const c = (i + Math.round(y)) % 3 === 0 ? '#a8586a' : (i + Math.round(y)) % 3 === 1 ? LEAF_L : LEAF
      for (let k = 0; k < 7; k++) lv.blade(c, [x, y + 4.4, z], (k / 7) * PI * 2 + rand(), 0.42 + rand() * 0.2, 7.4 + rand() * 1.2, 0.72, 0.13)
      for (let k = 0; k < 5; k++) lv.blade(shade(c, 0.07), [x, y + 4.6, z], (k / 5) * PI * 2 + rand(), 1.05 + rand() * 0.2, 5.8, 0.66, 0.16)
    }
  }
  g.add(bakeMeshes(cups, DARK))
  lv.done(g)
  // 回水弯管：上一层的右 / 左端底下接到下一层的顶上
  const [a, b, c] = HY.tiers
  const drop = (x: number, from: readonly [number, number], to: readonly [number, number]) => g.add(cappedTube([[x, from[0] - 3, from[1]], [x, from[0] - 9.4, from[1]], [x, from[0] - 15, (from[1] + to[1]) / 2], [x, to[0] + 9, to[1]], [x, to[0] + 3, to[1]]], 1.2, shade(pipe, -0.12), { seg: 20, radial: 10 }))
  drop(36.4, c, b)
  drop(-36.4, b, a)
  g.add(cappedTube([[36.4, 51, 12], [36.4, 44, 12], [32, 40, 8], [25, 38, 4], [25, 33.6, 2]], 1.2, shade(pipe, -0.12), { seg: 24, radial: 10 }))
  g.add(cappedTube([[-25, 34, -8], [-25, 40, -10], [-34, 44, -15.6], [-36.4, 60, -16.2], [-36.4, 104, -16.2], [-36.4, 114.6, -13.6]], 0.8, DARK, { seg: 36, radial: 8 }))
  return g
}

// ---------- 吊挂种植架：两只 A 字腿一根横杆，三只吊盆高低错开，垂下来的藤叶；下面一层条板搁花盆 ----------

const HG = { w: 92, bar: 148, shelf: 22 }
function hangingGarden(p: string[]) {
  const [wood, pot, rope] = p
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    const x = s * 43
    for (const k of [-1, 1]) g.add(strutBox([x, 0.2, k * 19], [x, HG.bar + 1, k * 1.6], 3.4, 3.4, wood, 0.8))
    g.add(rbox(2.8, 2.8, 32, wood, { x, y: HG.shelf - 4.8, z: 0 }, 0.5), rbox(2.8, 2.8, 18, wood, { x, y: 84, z: 0 }, 0.5))
  }
  g.add(cylX(1.6, 92, wood, 0, HG.bar - 2, 0, 16))
  g.add(bakeMeshes(Array.from({ length: 5 }, (_, i) => box(88, 2, 5, wood, { y: HG.shelf - 2, z: -12.8 + i * 6.4 })), wood))
  const rand = rng(5)
  const lv = new Leaves()
  ;([[-25, 96, 0], [0.5, 70, 1], [25, 90, 2]] as const).forEach(([x, y, kind]) => {
    g.add(latheAt([[0, 0], [6, 0], [6.4, 0.4], [9.6, 9.6], [10.4, 10], [10.4, 12], [9.4, 12], [9, 10.6], [0, 10.4]], pot, { x, y }, 28))
    g.add(cyl(9, 9, 0.8, SOIL, { x, y: y + 10, z: 0 }, 24))
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2 + 0.5
      g.add(rod3([x + Math.cos(a) * 9.9, y + 11, Math.sin(a) * 9.9], [x, y + 36, 0], 0.32, rope, 6))
    }
    g.add(ball(1, rope, { x, y: y + 36 }, undefined, [10, 8]), rod3([x, y + 36, 0], [x, HG.bar - 5.6, 0], 0.45, rope, 6), torus(2.4, 0.4, STEEL, { x, y: HG.bar - 2.9, ry: PI / 2 }, undefined, [6, 20]))
    const c = [LEAF, LEAF_D, LEAF_L][kind]
    for (let k = 0; k < 12; k++) lv.blade(k % 2 ? c : shade(c, 0.07), [x, y + 10.4, 0], k * 2.4 + rand(), 0.35 + rand() * 0.75, 8 + rand() * 3.5, kind === 2 ? 0.26 : 0.5)
    // 垂藤：先翻过盆沿，再往下挂
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2 + 0.3 + rand() * 0.4
      const len = 14 + rand() * 18
      const at = (t: number): V3 => {
        const r = 7 + Math.min(1, t * 5) * 5.4 + Math.sin(t * 7 + k) * 0.6
        return [x + Math.cos(a) * r, y + 10.6 + Math.sin(Math.min(1, t * 5) * PI * 0.75) * 2.6 - Math.max(0, t - 0.16) * len, Math.sin(a) * r]
      }
      const n = Math.round(len / 3)
      g.add(noOutline(tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.26, shade(c, -0.12), { seg: 14, radial: 5 })))
      for (let i = 1; i <= n; i++) lv.blade(i % 2 ? c : shade(c, 0.07), at(i / n), a + (i % 2 ? 1 : -1) + PI * 0, -0.5 - rand() * 0.4, 3.8, 0.7)
    }
  })
  lv.done(g)
  return g
}

// ---------- 带爬藤格栅的花槽：木条拼的槽，后面一片格栅，藤上开着小花 ----------

function trellisPlanter(p: string[]) {
  const [wood, petal, foot] = p
  const g = new THREE.Group()
  const [W, D] = [64, 24]
  for (const s of [-1, 1]) for (const k of [-1, 1]) g.add(rbox(4, 28, 4, shade(wood, -0.05), { x: s * (W / 2 - 2), z: k * (D / 2 - 2) }, 0.6))
  for (const y of [4, 11.6, 19.2]) {
    for (const k of [-1, 1]) g.add(rbox(W - 5, 7, 1.8, wood, { y, z: k * (D / 2 - 1.7) }, 0.4))
    for (const s of [-1, 1]) g.add(rbox(1.8, 7, D - 5, wood, { x: s * (W / 2 - 1.7), y }, 0.4))
  }
  g.add(rbox(W - 4.4, 19, D - 4.4, SOIL, { y: 5 }, 0.4), rbox(W - 8, 1.4, 1.6, foot, { y: 15, z: D / 2 - 0.4 }, 0.3))
  const zt = -D / 2 + 5.4
  for (const s of [-1, 1]) g.add(rbox(2.2, 50, 2, wood, { x: s * 27, y: 21, z: zt }, 0.4))
  g.add(rbox(58, 2.2, 2.2, wood, { y: 70, z: zt }, 0.4))
  g.add(bakeMeshes([...Array.from({ length: 5 }, (_, i) => box(1.4, 48, 0.9, wood, { x: -18 + i * 9, y: 23, z: zt + 0.4 })), ...[31, 41, 51, 61].map((y) => box(54, 1.4, 0.9, wood, { y, z: zt - 0.4 }))], wood))
  const lv = new Leaves()
  const rand = rng(29)
  for (let k = 0; k < 5; k++) {
    const x0 = -22 + k * 11
    const top = 40 + ((k * 7) % 5) * 1.6
    const at = (t: number): V3 => [x0 + Math.sin(t * 6 + k * 1.7) * 3.6, 23.6 + t * top, zt + 1.5 + Math.sin(t * 9 + k) * 0.5]
    g.add(noOutline(tube(Array.from({ length: 11 }, (_, i) => at(i / 10)), 0.36, '#5f7f45', { seg: 24, radial: 5 })))
    for (let i = 0; i < 13; i++) {
      const t = (i + 0.6) / 13.2
      const s = i % 2 ? 1 : -1
      lv.blade(i % 3 ? LEAF : LEAF_D, at(t), s * (0.7 + rand() * 0.6), -0.1 + rand() * 0.7, 5 + rand() * 1.6, 0.62)
      if (i % 4 === 2 && k !== 2) lv.flower(petal, '#ffe08f', [at(t)[0] - s * 1.4, at(t)[1], at(t)[2] + 2], -s * 0.4, 0.2, 2.5)
    }
  }
  // 槽里贴着土的一圈低矮草花
  for (let i = 0; i < 9; i++) {
    const x = -26 + i * 6.5
    for (let k = 0; k < 6; k++) lv.blade(k % 2 ? LEAF_L : LEAF, [x, 23.6, 5.4], k * 1.05 + rand(), 0.35 + rand() * 0.6, 5 + rand() * 1.6, 0.5)
    if (i % 2 === 0) lv.flower(i % 4 ? shade(petal, 0.1) : petal, '#ffe08f', [x, 29, 6.4], rand() - 0.5, 1, 2.2)
  }
  lv.done(g)
  return g
}

// ---------- 荷花缸：落地陶缸，水面浮着圆叶，几枝立叶高低错开，一朵开着的荷花、一支花苞、一只莲蓬 ----------

function lotusJar(p: string[]) {
  const [glaze, petal, band] = p
  const g = new THREE.Group()
  g.add(lathe([[0, 0], [14.6, 0], [15.4, 0.6], [19.4, 8], [22, 18], [21.8, 28], [19.8, 34], [19.6, 35], [21.4, 36], [22, 37.2], [21.4, 38.4], [19.4, 38.4], [18.4, 37], [18.2, 34], [18.4, 30], [0, 30]], glaze, 44))
  g.add(torus(22.1, 0.5, band, { y: 23, rx: PI / 2 }, undefined, [8, 44]), torus(21.2, 0.5, band, { y: 14.6, rx: PI / 2 }, undefined, [8, 44]))
  const water = cyl(18.35, 18.35, 0.5, '#7fb7b4', { y: 33.4 }, 40)
  water.userData.noOutline = true
  g.add(markWater(water))
  const W = 33.9
  // 浮叶：缺一个小口的圆片
  const pad = (r: number, x: number, z: number, a: number, c: string) => {
    const pts: Poly = [[0, 0], ...Array.from({ length: 19 }, (_, i): [number, number] => [Math.cos(a + 0.22 + (i / 18) * (PI * 2 - 0.44)) * r, Math.sin(a + 0.22 + (i / 18) * (PI * 2 - 0.44)) * r])]
    const m = slab(pts, 0.4, c, W - 0.1)
    m.position.x = x
    m.position.z = z
    return m
  }
  g.add(pad(5.4, -9.6, 6.6, 0.6, LEAF), pad(4.4, 8.4, 10.2, 2.2, LEAF_L), pad(4.6, 11.6, -4.6, 4, LEAF))
  const stem = (x0: number, z0: number, to: V3) => g.add(cappedTube([[x0, W - 0.6, z0], [x0 + (to[0] - x0) * 0.25, W + (to[1] - W) * 0.5, z0 + (to[2] - z0) * 0.25], to], 0.5, '#7fa05a', { seg: 16, radial: 8 }))
  // 立叶：中间凹的伞形
  for (const [x, y, z, r, tx, tz, c] of [
    [-9.5, 66, -6, 11, 0.18, 0.28, LEAF],
    [8, 74, -8.4, 11.6, -0.22, -0.16, LEAF_D],
    [-2, 55, 10.6, 9.6, 0.42, 0.06, LEAF_L],
    [13, 56, 3.2, 8.8, 0.12, -0.42, LEAF],
  ] as [number, number, number, number, number, number, string][]) {
    stem(x * 0.4, z * 0.4, [x, y, z])
    const m = lathe([[0, -0.35], [r * 0.5, 0.5], [r * 0.85, 2.1], [r * 0.99, 2.7], [r, 3], [r * 0.83, 2.6], [r * 0.5, 1], [r * 0.12, 0.2], [0, 0.1]], c, 26)
    m.position.set(x, y, z)
    m.rotation.set(tx, 0, tz)
    g.add(m)
  }
  const lv = new Leaves()
  const fl: V3 = [-12, 48.6, 3]
  stem(-4, 1, fl)
  for (const [n, pitch, len, off] of [[8, 0.35, 8, 0], [7, 0.8, 7.6, 0.4], [6, 1.16, 6.6, 0.1]] as const) for (let i = 0; i < n; i++) lv.blade(pitch > 1 ? shade(petal, 0.08) : petal, fl, off + (i / n) * PI * 2, pitch, len, 0.46, 0.14, [8, 6])
  lv.done(g)
  g.add(cyl(1.7, 1.1, 2.4, '#e6cf6a', { x: fl[0], y: fl[1] + 1, z: fl[2] }, 14))
  stem(2, 3, [4.4, 82, 4])
  g.add(latheAt([[0, 0], [1.6, 0.6], [2.3, 2.6], [1.5, 5.6], [0, 7.4]], petal, { x: 4.4, y: 81.6, z: 4 }, 16))
  stem(-1, -3, [-4.6, 78, -13])
  g.add(latheAt([[0, 0], [0.8, 0.2], [2.8, 3], [3, 3.6], [0, 3.8]], '#a5b56a', { x: -4.6, y: 77.6, z: -13 }, 18))
  return g
}

// ---------- 圆形苔画：木圈里铺满高低起伏的苔藓，点几颗白石子、几片蕨叶 ----------

const MW = { r: 30, mount: 120 }
function mossWall(p: string[]) {
  const [frame, m1, m2, m3] = p
  const g = new THREE.Group()
  const cy = MW.mount + MW.r
  const ring = lathe([[27.4, 0], [30, 0], [30, 5.4], [29.6, 5.8], [27.8, 5.8], [27.4, 5.4], [27.4, 0]], frame, 56)
  ring.rotation.x = PI / 2
  ring.position.set(0, cy, -4.4)
  g.add(ring, cylZ(27.8, 1.4, shade(frame, -0.1), 0, cy, -3.5, 48))
  const back = cylZ(27.5, 1.2, m2, 0, cy, -2.6, 48)
  g.add(noOutline(back))
  const rand = rng(41)
  const lv = new Leaves()
  const spots: [number, number, number][] = []
  for (let t = 0; t < 900 && spots.length < 54; t++) {
    const r = 3 + rand() * 4.4
    const a = rand() * PI * 2
    const d = Math.sqrt(rand()) * (26.6 - r)
    const [x, y] = [Math.cos(a) * d, Math.sin(a) * d]
    if (spots.some((q) => Math.hypot(q[0] - x, q[1] - y) < (q[2] + r) * 0.66)) continue
    spots.push([x, y, r])
  }
  spots.forEach(([x, y, r], i) => {
    const m = mossBall(r, [m1, m2, m3][i % 3], i, [12, 9])
    // 压扁，背面不露出底板
    m.scale.z = 0.45
    m.position.set(x, cy + y, -3.9 + r * 0.5)
    lv.add([m1, m2, m3][i % 3], m)
  })
  // 白石子沿一条弧线散着
  for (let i = 0; i < 7; i++) {
    const a = -2.5 + i * 0.26
    const r = 1.5 + ((i * 5) % 3) * 0.4
    lv.add('#efeae0', ball(r, '#efeae0', { x: Math.cos(a) * 20 + 4, y: cy + Math.sin(a) * 17, z: 1.6 }, [1.15, 0.85, 0.8], [10, 8]))
  }
  for (const [x, y, dir] of [[-9, 6, 2.4], [11, -3, 0.5]] as const)
    for (let k = 0; k < 5; k++) {
      const a = dir + (k - 2) * 0.42
      const m = ball(4.6, m3, {}, [1, 0.24, 0.12], [8, 5])
      m.position.set(x + Math.cos(a) * 4.2, cy + y + Math.sin(a) * 4.2, 2.2 + (k % 2) * 0.4)
      m.rotation.z = a
      lv.add(m3, m)
    }
  lv.done(g)
  return g
}

// ---------- 苔藓球组：木托盘上三只苔藓球，各坐在小陶碟里，最大的一只罩着玻璃罩 ----------

function mossBalls(p: string[]) {
  const [wood, dish, moss] = p
  const g = new THREE.Group()
  g.add(rbox(34, 1.6, 13.6, wood, { y: 0.8 }, 0.6))
  for (const s of [-1, 1]) g.add(rbox(2, 1, 11, shade(wood, -0.1), { x: s * 12 }, 0.2))
  const lv = new Leaves()
  ;([[-9.6, 4.3, 0], [2.6, 3.4, 1.2], [11.4, 2.7, -0.8]] as const).forEach(([x, r, z], i) => {
    g.add(latheAt([[0, 0], [r * 0.8, 0], [r * 1.12, 1.1], [r * 1.05, 1.3], [r * 0.7, 0.5], [0, 0.5]], dish, { x, y: 2.3, z }, 26))
    const b = mossBall(r, i === 1 ? shade(moss, 0.07) : moss, i * 3 + 1)
    b.position.set(x, 2.6 + r * 0.95, z)
    g.add(b)
    if (i === 1) for (let k = 0; k < 7; k++) lv.blade(LEAF_L, [x, 2.4 + r * 1.86, z], k * 0.9, 0.7 + (k % 3) * 0.25, 4 + (k % 2), 0.24, 0.1)
    if (i === 2) {
      g.add(cyl(0.35, 0.45, 2, '#f4ede0', { x: x - 0.4, y: 2.4 + r * 1.84, z }, 8), latheAt([[0, 0], [1.5, 0.1], [1.3, 0.8], [0, 1.4]], '#d9604c', { x: x - 0.4, y: 3.9 + r * 1.84, z }, 14))
    }
  })
  lv.done(g)
  // 玻璃罩扣在托盘上，顶上一颗小木钮
  g.add(ghost(latheAt([[5.9, 0], [6, 0.2], [6, 8.6], [5, 11.4], [2.8, 13], [0, 13.5], [0, 13.2], [2.7, 12.7], [4.8, 11.2], [5.7, 8.5], [5.7, 0], [5.9, 0]], '#d8ecee', { x: -9.6, y: 2.35 }, 30), '#d8ecee', 0.28), ball(0.95, wood, { x: -9.6, y: 16.35 }, undefined, [12, 9]), cyl(0.5, 0.9, 1, wood, { x: -9.6, y: 15.1 }, 12))
  return g
}

// ---------- 雨林缸柜：下面对开门矮柜，上面玻璃缸，缸里沉木、苔藓、蕨叶，顶盖里一条补光灯 ----------

const VV_SPEC = { w: 64, d: 38, h: 62, base: 6, sections: [{ y1: 60.2, front: 'doors', door: 'slat', n: 2, shelves: [34] }] } satisfies CabSpec
const VV = { w: 60, d: 34, y0: 62, h: 60 }
function vivarium(p: string[]) {
  const [front, body, metal] = p
  const g = new THREE.Group()
  g.add(cabinetModel(VV_SPEC, [front, body, metal]))
  const { w, d, y0, h } = VV
  g.add(rbox(w, 3, d, DARK, { y: y0 - 0.05 }, 0.5), rbox(w, 5, d, DARK, { y: y0 + h - 5 }, 0.6))
  g.add(noOutline(lit(rbox(w - 10, 0.6, 9, '#fff6df', { y: y0 + h - 5.4 }, 0.2), '#fff6df', 0.7)))
  const gh = h - 7.6
  for (const k of [-1, 1]) g.add(glassPane(w - 1, gh, 0.5, { y: y0 + 2.8, z: k * (d / 2 - 0.6) }, '#cfe9ea'))
  for (const s of [-1, 1]) {
    const side = glassPane(d - 2.2, gh, 0.5, { x: s * (w / 2 - 0.7), y: y0 + 2.8, z: 0 }, '#cfe9ea')
    side.rotation.y = PI / 2
    g.add(side)
    for (const k of [-1, 1]) g.add(rbox(1.1, gh + 0.4, 1.1, DARK, { x: s * (w / 2 - 0.7), y: y0 + 2.7, z: k * (d / 2 - 0.7) }, 0.2))
  }
  // 后面高、前面低的土坡，前沿一层浅色轻石
  const Y = y0 + 2.8
  g.add(rbox(w - 3, 3, d - 3, '#c9b99c', { y: Y }, 0.3))
  g.add(sideSlab([[15, Y + 2.9], [15, Y + 6], [6, Y + 7.6], [-6, Y + 13], [-15, Y + 16], [-15, Y + 2.9]], w - 3.2, SOIL, 0, { bevel: 0.3 }))
  const ground = (z: number) => (z > 6 ? Y + 7.6 - ((z - 6) / 9) * 1.6 : z > -6 ? Y + 7.6 + ((6 - z) / 12) * 5.4 : Y + 13 + ((-6 - z) / 9) * 3)
  const wood = '#7a5a43'
  g.add(cappedTube([[-22, ground(-8) - 1, -8], [-14, Y + 20, -6], [-3, Y + 24, -3], [6, Y + 32, -4], [16, Y + 34, 0]], 1.9, wood, { seg: 30, radial: 10 }))
  g.add(taperRod3([-5, Y + 23, -3.4], [-9, Y + 36, -8], 1.3, 0.6, wood, 10), taperRod3([5, Y + 31, -4], [13, Y + 24, 5], 1.2, 0.5, wood, 10), taperRod3([-14, Y + 20, -6], [-18, Y + 27, 0], 1.2, 0.5, wood, 10))
  const lv = new Leaves()
  const rand = rng(77)
  for (const [x, z, r] of [[-22, 6, 4.4], [-13, 10, 3.2], [-4, 5, 4.8], [7, 9, 3.6], [16, 3, 5.2], [23, 9, 3.4], [22, -8, 4.6], [2, -8, 4.4], [-11, -10, 4], [12, -11, 3.8]] as const) {
    const m = mossBall(r, '#7fa652', x, [12, 9])
    m.scale.y = 0.62
    m.position.set(x, ground(z) - 0.4, z)
    lv.add('#7fa652', m)
  }
  for (const [x, y] of [[-14, 21.4], [-3, 25.4], [7, 33.4]] as const) {
    const m = mossBall(2.6, '#93b863', x, [10, 8])
    m.scale.y = 0.6
    m.position.set(x, Y + y, -4)
    lv.add('#93b863', m)
  }
  // 蕨：从根部往外拱的叶子；带红叶的一丛观赏凤梨长在沉木上
  for (const [x, z, n, len] of [[-20, -10, 11, 15], [14, -9, 14, 17], [24, 0, 8, 10], [-24, 2, 7, 9]] as const)
    for (let i = 0; i < n; i++) {
      const yaw = Math.atan2(-x * 0.012, 1) + (i / n) * PI * 2
      const pitch = 0.5 + rand() * 0.75
      // 叶尖不伸出玻璃
      const [bx, bz] = [x * 0.92, z * 0.8]
      const [ux, uz] = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch)]
      const room = Math.min((27.6 - Math.sign(ux) * bx) / Math.abs(ux), (14.6 - Math.sign(uz) * bz) / Math.abs(uz))
      lv.blade(i % 2 ? LEAF : LEAF_D, [bx, ground(bz) - 0.4, bz], yaw, pitch, Math.min(len, room), 0.17, 0.06)
    }
  for (let i = 0; i < 9; i++) lv.blade(i < 5 ? '#c8574f' : '#8fae4a', [15, Y + 35, 0], (i / (i < 5 ? 5 : 4)) * PI * 2, i < 5 ? 0.6 : 0.95, 5.6, 0.3, 0.12)
  for (let i = 0; i < 6; i++) lv.add('#b9b4aa', ball(1.5 + (i % 3) * 0.5, '#b9b4aa', { x: -25 + i * 9.4, y: Y + 6.6, z: 13 }, [1.2, 0.8, 0.9], [9, 7]))
  lv.done(g)
  return g
}

// ---------- 带顶的双人户外躺床：木框条板底座，厚垫子、四只靠枕，顶上三道垂幔，四角束起来的帘子 ----------

const DB = { w: 196, d: 152, h: 206, top: 26 }
function canopyDaybed(p: string[]) {
  const [wood, pad, cloth, pillow] = p
  const g = new THREE.Group()
  const [x, z] = [DB.w / 2 - 3.5, DB.d / 2 - 3.5]
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(7, DB.h, 7, wood, { x: sx * x, z: sz * z }, 1))
  for (const s of [-1, 1]) {
    for (const y of [12, DB.h - 7]) g.add(rbox(x * 2 - 6.6, y > 50 ? 6 : 14, 4, wood, { y, z: s * z }, 0.8), rbox(4, y > 50 ? 6 : 14, z * 2 - 6.6, wood, { x: s * x, y }, 0.8))
  }
  for (const s of [-1, 1]) g.add(rbox(6, 8, z * 2 - 3, shade(wood, -0.08), { x: s * 40, y: 14 }, 0.6), cyl(3, 2.6, 14.2, shade(wood, -0.08), { x: s * 40, z: 0 }, 14))
  g.add(bakeMeshes(Array.from({ length: 11 }, (_, i) => box(x * 2 - 3, 2, 9.6, shade(wood, 0.04), { y: 22, z: -63 + i * 12.6 })), shade(wood, 0.04)))
  // 垫子铺在条板上，四角让开柱子；两块拼成双人
  for (const s of [-1, 1]) g.add(rbox(89, 16, 134, pad, { x: s * 44.8, y: 23.8, z: 0 }, 5))
  for (const [px, c, r, y] of [[-64, cloth, 0.1, 57.72], [-22, pillow, -0.06, 57.72], [22, cloth, 0.05, 57.72], [64, pillow, -0.1, 57.72]] as const) {
    const o = new THREE.Group()
    o.add(pillowMesh(40, 14, 38, c, { y: -7, rx: PI / 2 - 0.34 }))
    o.position.set(px, y, -60)
    o.rotation.y = r
    g.add(o)
  }
  const roll = cylX(8, 62, pillow, -44, 47, 40, 28)
  g.add(roll)
  for (const s of [-1, 1]) g.add(cylX(5.4, 1, shade(pillow, -0.12), -44 + s * 31.2, 47, 40, 24))
  // 靠头的矮栏板
  g.add(rbox(x * 2 - 6.6, 40, 3, wood, { y: 25, z: -z }, 0.8))
  // 顶上的布搭过四根横木，中间垂下去
  for (let i = 0; i < 4; i++) g.add(rbox(x * 2 - 3.6, 3, 3, wood, { y: DB.h - 7.4, z: -z + 1 + (i * (z * 2 - 2)) / 3 }, 0.6))
  const span = (z * 2 - 2) / 3
  g.add(sheet((u, v) => {
    const zz = -z - 0.4 + v * (z * 2 + 0.8)
    const q = ((zz + z - 1) / span) % 1
    const k = q < 0 ? 0 : q
    return [(u - 0.5) * (x * 2 - 10), DB.h - 3.6 - Math.sin(k * PI) * 13, zz]
  }, 1, 36, 0.7, cloth))
  // 四角的帘子：上下散开，中间一条带子束住
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = lathe([[0, 0], [5.6, 0], [6, 1], [5.4, 24], [2.6, 66], [2.4, 70], [2.8, 74], [5.2, 130], [5.6, 158], [0, 158.4]], cloth, 18)
    c.position.set(sx * (x - 9), 42, sz * (z - 3))
    c.scale.z = 0.62
    g.add(c, torus(2.9, 0.7, pillow, { x: sx * (x - 9), y: 112, z: sz * (z - 3), rx: PI / 2 }, undefined, [8, 18]))
  }
  return g
}

// ---------- 布艺吊床椅：圆环底座立一根弯杆，吊着一根撑杆，条纹布兜成座位，里面两只抱枕 ----------

const HC = { hook: 190, z: 6, bar: 158 }
function hammockChair(p: string[]) {
  const [metal, cloth, stripe, pillow] = p
  const g = new THREE.Group()
  g.add(torus(48, 2, metal, { y: 2, rx: PI / 2 }, undefined, [12, 56]))
  for (const s of [-1, 1]) g.add(rod3([0, 2, -46], [s * 41.6, 2, 23], 1.8, metal, 12))
  g.add(cappedTube([[0, 2, -46], [0, 40, -50], [0, 100, -52], [0, 150, -48], [0, 182, -32], [0, 196, -10], [0, 194, HC.z]], 2.6, metal, { seg: 56, radial: 14 }))
  g.add(taperRod3([0, 2, -44], [0, 40, -50], 3.6, 3, metal, 14), ball(2.7, metal, { y: 194, z: HC.z }, undefined, [14, 10]))
  const rope = '#e8dcc2'
  g.add(torus(2, 0.45, STEEL, { y: HC.hook, z: HC.z, ry: PI / 2 }, undefined, [8, 20]), torus(1.7, 0.45, STEEL, { y: HC.hook - 3, z: HC.z }, undefined, [8, 20]))
  g.add(cylX(1.7, 94, '#b88d5e', 0, HC.bar, HC.z, 16))
  for (const s of [-1, 1]) {
    g.add(rod3([0, HC.hook - 4.2, HC.z], [s * 43, HC.bar + 0.6, HC.z], 0.6, rope, 8), ball(2.3, shade('#b88d5e', -0.1), { x: s * 47, y: HC.bar, z: HC.z }, undefined, [14, 10]), torus(2, 0.6, rope, { x: s * 43, y: HC.bar, z: HC.z, ry: PI / 2 }, undefined, [8, 16]))
  }
  // 布兜：v 从靠背上沿到座位前沿，u 横着；两侧往上兜
  const f = (u: number, v: number): V3 => {
    const k = u * 2 - 1
    const a = v * 1.72
    const prof: V3 = v < 0.52 ? [0, 116 - Math.sin((v / 0.52) * (PI / 2)) * 62 - v * 6, -20 + v * 20] : [0, 50.9 + ((v - 0.52) / 0.48) ** 2 * 9, -9.6 + ((v - 0.52) / 0.48) * 48]
    const side = Math.abs(k) ** 2.6 * (8 + 26 * Math.sin(Math.min(PI, a * 1.1)))
    return [k * (40 - 4 * Math.sin(v * PI)), prof[1] + side, prof[2] + (v < 0.52 ? Math.abs(k) ** 2 * 8 * (1 - v) : 0)]
  }
  const n = 7
  for (let i = 0; i < n; i++) g.add(sheet((u, v) => f((i + u) / n, v), 3, 22, 1, i % 2 ? stripe : cloth))
  for (const s of [0, 1]) {
    const x = s ? 1 : -1
    for (const v of [0.01, 0.99]) {
      const c = f(s ? 0.985 : 0.015, v)
      g.add(rod3([c[0], c[1] - 0.6, c[2]], [x * 43, HC.bar - 1.4, HC.z], 0.6, rope, 8), ball(1.1, rope, { x: c[0], y: c[1] - 0.2, z: c[2] }, undefined, [10, 8]))
    }
    const m = f(s ? 0.99 : 0.01, 0.5)
    g.add(rod3([m[0], m[1] - 0.6, m[2]], [x * 43, HC.bar - 1.4, HC.z], 0.6, rope, 8))
  }
  const back = new THREE.Group()
  back.add(pillowMesh(44, 13, 40, pillow, { y: -6.5, rx: PI / 2 - 0.22 }))
  back.position.set(0, 75.3, -7.55)
  g.add(back)
  return g
}

// ---------- 带顶棚的双人秋千椅：两侧 A 字架，横梁下挂着条板长椅，坐垫和靠垫，顶棚前后各垂一圈花边 ----------

const SG = { w: 184, bar: 160 }
function canopySwing(p: string[]) {
  const [metal, pad, top, wood] = p
  const g = new THREE.Group()
  const x = 82
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) g.add(rod3([s * x, 2.4, k * 54], [s * x, SG.bar, k * 2], 2.4, metal, 14), cylZ(3, 4, DARK, s * x, 3, k * 55, 16))
    g.add(rod3([s * x, 34, -44], [s * x, 34, 44], 1.7, metal, 12))
    g.add(rod3([s * x, SG.bar, 0], [s * x, 171, 0], 2, metal, 12), rod3([s * x, 168.4, -52], [s * x, 172, 0], 1.4, metal, 10), rod3([s * x, 172, 0], [s * x, 163.4, 58], 1.4, metal, 10))
  }
  g.add(cylX(2.6, x * 2 + 3, metal, 0, SG.bar, 0, 18), rod3([-x, 34, -44], [x, 34, -44], 1.7, metal, 12))
  for (const [y, z] of [[168.4, -52], [172, 0], [163.4, 58]]) g.add(cylX(1.4, x * 2 + 2, metal, 0, y, z, 12))
  // 顶棚：搭在三根横杆上；前后沿垂下来一圈波浪边
  const roof = (v: number): [number, number] => {
    const z = -53.4 + v * 113
    return [z < 0 ? 173.8 + (z / 53.4) * 3.6 : 173.8 - (z / 59.6) * 8.8, z]
  }
  g.add(sheet((u, v) => [(u - 0.5) * SG.w, ...roof(v)] as V3, 1, 20, 0.7, top))
  for (const v of [0, 1]) {
    const [y, z] = roof(v)
    g.add(sheet((u, w) => [(v ? u - 0.5 : 0.5 - u) * SG.w, y - 0.1 - w * (9 + 3 * Math.abs(Math.sin(u * PI * 9))), z + (v ? 0.5 : -0.5)], 54, 1, 0.6, shade(top, -0.06)))
  }
  // 长椅：四根吊杆挂在横梁上，前后两根落到扶手前后端
  const L = 66
  for (const s of [-1, 1]) {
    g.add(rod3([s * (L + 3), SG.bar, 0], [s * (L + 3), 66, 23], 0.8, STEEL, 8), rod3([s * (L + 3), SG.bar, 0], [s * (L + 3), 66, -26], 0.8, STEEL, 8), torus(3.2, 0.7, STEEL, { x: s * (L + 3), y: SG.bar, ry: PI / 2 }, undefined, [8, 20]))
    g.add(rbox(5, 3, 56, wood, { x: s * (L + 3), y: 63.6, z: -1.4 }, 0.8))
    for (const z of [23, -26]) g.add(rbox(3.4, 28, 3.4, wood, { x: s * (L + 3), y: 36, z }, 0.6))
    g.add(rbox(3.4, 4, 52, wood, { x: s * (L + 3), y: 36, z: -1.4 }, 0.6))
  }
  for (const z of [-24, 22]) g.add(rbox(L * 2 + 3.4, 4, 3, wood, { y: 36, z }, 0.6))
  g.add(bakeMeshes(Array.from({ length: 7 }, (_, i) => box(L * 2 + 2, 1.8, 5.6, wood, { y: 39.6, z: -21 + i * 7 })), wood))
  const back = new THREE.Group()
  for (const y of [0, 44]) back.add(rbox(L * 2 + 3, 4.4, 2.6, wood, { y }, 0.6))
  back.add(bakeMeshes(Array.from({ length: 15 }, (_, i) => box(4, 42, 1.4, wood, { x: -L + 3 + (i * (L * 2 - 6)) / 14, y: 3 })), wood))
  back.position.set(0, 40, -25.4)
  back.rotation.x = -0.2
  g.add(back)
  for (const s of [-1, 1]) {
    g.add(rbox(L - 1, 9, 46, pad, { x: s * (L / 2), y: 41.2, z: 1 }, 3.6))
    const b = rbox(L - 2, 38, 9, shade(pad, 0.03), { x: s * (L / 2) }, 3.6)
    b.position.set(s * (L / 2), 67.6, -24.4)
    b.rotation.x = -0.2
    g.add(b)
  }
  return g
}

// ---------- 画具推车：三层托盘带脚轮，上层笔筒、颜料管、调色盘，中层一叠纸和颜料罐，下层插着画板 ----------

const PT = { w: 50, d: 36, h: 78, ys: [14, 42, 70] }
const PAINTS = ['#d65a3c', '#e3b549', '#3d5a80', '#6fae62', '#cfb8f3', '#f4ede0', '#e2702f', '#5a4646']
function paintTrolley(p: string[]) {
  const [metal, wood] = p
  const g = new THREE.Group()
  const [x, z] = [PT.w / 2 - 1.3, PT.d / 2 - 1.3]
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(1.2, 1.2, PT.h - 6, metal, { x: sx * x, y: 6, z: sz * z }, 12), rbox(1.6, 3.6, 3.2, DARK, { x: sx * x, y: 3.6, z: sz * z }, 0.4), cylX(2.5, 1.8, DARK, sx * x, 2.5, sz * z, 18))
  for (const y of PT.ys) g.add(tray(PT.w - 2.4, 7, PT.d - 2.4, 1.2, metal, { y: y - 1.2 }, 0.4))
  // 一侧的推手
  g.add(cappedTube([[x, 76, -z], [x + 4.6, 79, -z], [x + 6, 80, -z + 3], [x + 6, 80, z - 3], [x + 4.6, 79, z], [x, 76, z]], 1.1, metal, { seg: 36, radial: 10 }))
  const T = PT.ys[2]
  // 两只笔筒
  const rand = rng(9)
  ;([[-16, -9, '#f4ede0'], [-5, -10, '#9fb4c7']] as const).forEach(([cx, cz, c], k) => {
    g.add(cup(3.9, 3.5, 10.6, 0.5, c, { x: cx, y: T, z: cz }, 22))
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * PI * 2 + k
      const [bx, bz] = [cx + Math.cos(a) * 1.5, cz + Math.sin(a) * 1.5]
      const h = 19 + rand() * 4
      const tip: V3 = [cx + Math.cos(a) * 3.8, T + h, cz + Math.sin(a) * 3.8]
      const at = (t: number): V3 => [bx + (tip[0] - bx) * t, T + 0.45 + (h - 0.45) * t, bz + (tip[2] - bz) * t]
      g.add(rod3(at(0), at(0.8), 0.42, i % 2 ? wood : PAINTS[(i + k) % 8], 6), rod3(at(0.79), at(0.88), 0.55, STEEL, 8), taperRod3(at(0.87), at(1), 0.7, 0.2, i % 2 ? '#5a4646' : '#d8b98a', 8))
    }
  })
  // 颜料管一排 + 椭圆调色盘
  for (let i = 0; i < 6; i++) {
    const cx = 5.4 + i * 2.9
    g.add(sideSlab([[-14.4, T - 0.05], [-14.4, T + 0.5], [-6, T + 1.8], [-5, T + 1.8], [-5, T - 0.05]], 2.3, PAINTS[i], cx, { bevel: 0.2 }), cylZ(0.7, 1.6, C.white, cx, T + 0.85, -4.4, 10))
  }
  const pal: Poly = Array.from({ length: 28 }, (_, i) => {
    const a = (i / 28) * PI * 2
    return [Math.cos(a) * 13, Math.sin(a) * 7.6 * (1 - 0.14 * Math.cos(a))]
  })
  const pl = slab(pal, 0.8, wood, T - 0.05)
  pl.position.x = 2
  pl.position.z = 5.8
  g.add(pl)
  for (let i = 0; i < 6; i++) {
    const a = 1.9 + i * 0.62
    g.add(ball(1.5, PAINTS[i], { x: 2 + Math.cos(a) * 9, y: T + 0.7, z: 5.8 + Math.sin(a) * 4.8 }, [1.1, 0.4, 0.9], [10, 6]))
  }
  // 中层：画纸一叠、三只颜料罐
  const Q = PT.ys[1]
  for (let i = 0; i < 4; i++) g.add(rbox(25, 0.7, 28, ['#fbf7ee', '#f0e6d2', '#fbf7ee', '#e4ebef'][i], { x: -9 + (i % 2) * 0.8, y: Q - 0.02 + i * 0.66, z: (i % 3) * 0.6 - 0.6 }, 0.1))
  for (let i = 0; i < 3; i++) g.add(cyl(3.9, 3.9, 8, C.white, { x: 15, y: Q - 0.02, z: -9.6 + i * 9 }, 22), cyl(4, 4, 3, PAINTS[i * 2], { x: 15, y: Q + 2, z: -9.6 + i * 9 }, 22), cyl(4.1, 4.1, 1.6, DARK, { x: 15, y: Q + 7.9, z: -9.6 + i * 9 }, 22))
  // 下层：四块画板竖着插，稍稍斜靠
  const B = PT.ys[0]
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Group()
    const h = [23, 20, 22, 18][i]
    c.add(rbox(1.6, h, 26, '#fbf7ee', {}, 0.2), rbox(0.5, h - 2.6, 23.4, [PAINTS[2], PAINTS[1], PAINTS[3], PAINTS[0]][i], { x: 0.75, y: 1.3 }, 0.1))
    c.position.set(12 - i * 5.4, B - 0.02, 0)
    c.rotation.z = -0.16
    g.add(c)
  }
  return g
}

// ---------- 拼图桌：台面四周一圈挡边，铺着绒面，拼了一半的风景拼图；正面并排两只分片抽屉 ----------

const PZ = { w: 104, d: 74, h: 74 }
const PZ_DR = [-1, 1].map((s) => ({ x0: s < 0 ? -43.4 : 0.6, x1: s < 0 ? -0.6 : 43.4, y0: 60.4, y1: 69.4, z: PZ.d / 2 - 3, depth: 40 }))
function puzzleTable(p: string[]) {
  const [wood, felt, metal] = p
  const g = new THREE.Group()
  const { w, d, h } = PZ
  const wd = shade(wood, -0.05)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(taperRod3([sx * (w / 2 - 5), 0, sz * (d / 2 - 5)], [sx * (w / 2 - 5), h - 4.2, sz * (d / 2 - 5)], 1.8, 3, wood, 16))
  g.add(rbox(w, 2.2, d, wood, { y: h - 4.4 }, 0.8))
  for (const s of [-1, 1]) g.add(rbox(w, 3, 3, wood, { y: h - 3, z: s * (d / 2 - 1.5) }, 0.8), rbox(3, 3, d - 5, wood, { x: s * (w / 2 - 1.5), y: h - 3 }, 0.8))
  g.add(rbox(w - 5, 0.5, d - 5, felt, { y: h - 2.4 }, 0.2))
  // 裙板：后面一整条、两侧、中间抽屉隔板、抽屉下面一条托档
  g.add(rbox(w - 12, 10, 1.8, wd, { y: h - 14, z: -d / 2 + 5 }, 0.4))
  for (const s of [-1, 1]) g.add(rbox(1.8, 10.4, d - 12, wd, { x: s * (w / 2 - 5.4), y: h - 14.4 }, 0.4))
  g.add(rbox(0.9, 10, 46, wd, { y: h - 14.2, z: 10 }, 0.2), rbox(w - 10, 1.4, 46, wd, { y: h - 15.2, z: 10 }, 0.4))
  for (const o of PZ_DR) g.add(drawerBox({ ...o, color: wood, knob: metal, inner: shade(wood, 0.06) }))
  // 拼图：先拼好四边和左上一片，剩下的散在旁边
  const [nx, nz, s] = [13, 9, 4.4]
  const col = (i: number, j: number) => (j < 4 ? (i > 8 && j < 3 ? '#f2d58a' : '#9ec7dd') : j < 6 ? (Math.abs(i - 6) < 3 + (j - 4) * 2 ? '#7a9fb5' : '#a9cbb0') : j === 6 ? '#8fbf7c' : (i + j) % 3 ? '#6fa362' : '#e0846a')
  const lv = new Leaves()
  const y = h - 1.95
  const loose = rng(3)
  const spots: [number, number][] = []
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const c = col(i, j)
      const edge = i === 0 || j === 0 || i === nx - 1 || j === nz - 1
      if (edge || (i < 7 && j < 5) || (i < 4 && j < 7)) {
        const [px, pz] = [-34 + i * s, -21 + j * s]
        lv.add(c, box(s - 0.12, 0.35, s - 0.12, c, { x: px, y, z: pz }))
        if (i + 1 < nx && (edge ? j === 0 || j === nz - 1 : true)) lv.add(c, cyl(0.75, 0.75, 0.37, c, { x: px + s / 2 + 0.3, y, z: pz }, 8))
      } else if (loose() < 0.62) {
        // 散片互不压着：挑不到空位就不放
        for (let t = 0; t < 30; t++) {
          const [px, pz] = loose() < 0.6 ? [26 + loose() * 20, -30 + loose() * 60] : [-45 + loose() * 66, 22 + loose() * 8]
          if (spots.some((q) => Math.hypot(q[0] - px, q[1] - pz) < 6.1)) continue
          spots.push([px, pz])
          lv.add(c, box(s - 0.2, 0.35, s - 0.2, c, { x: px, y, z: pz, ry: loose() * 6 }))
          break
        }
      }
    }
  lv.done(g)
  return g
}

// ---------- 茶水炉车：台面左边嵌一只电陶炉坐着提梁壶，右边茶盘和茶叶罐；中层抽屉，下层搁水桶，带脚轮和推手 ----------

const TC = { w: 64, d: 42, h: 74 }
const TC_DR = { x0: -26.4, x1: 26.4, y0: 58, y1: 70.4, z: 19.4, depth: 34 }
function teaCart(p: string[]) {
  const [wood, metal, clay] = p
  const g = new THREE.Group()
  const wd = shade(wood, -0.05)
  const [x, z] = [TC.w / 2 - 3.4, TC.d / 2 - 3.4]
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(3.6, TC.h - 7, 3.6, wood, { x: sx * x, y: 5.6, z: sz * z }, 0.6), rbox(1.8, 3, 3.2, DARK, { x: sx * x, y: 3.4, z: sz * z }, 0.4), cylX(2.4, 2, metal, sx * x, 2.4, sz * z, 18))
  g.add(rbox(TC.w, 2.4, TC.d, wood, { y: TC.h - 2.4 }, 0.8))
  for (const s of [-1, 1]) g.add(rbox(1.8, 14, z * 2 - 3, wd, { x: s * x, y: 57.8 }, 0.3))
  g.add(rbox(x * 2 - 3, 14, 1.6, wd, { y: 57.8, z: -z }, 0.3), rbox(x * 2 - 1, 1.6, TC.d - 6, wd, { y: 56.4 }, 0.3), rbox(x * 2 - 1, 2, TC.d - 5.6, wood, { y: 18 }, 0.4))
  g.add(drawerBox({ ...TC_DR, color: wood, knob: metal }))
  for (const s of [-1, 1]) for (const y of [25, 31]) g.add(cylZ(0.6, z * 2 - 2, metal, s * x, y, 0, 10))
  g.add(cylX(0.6, x * 2 - 2, metal, 0, 27, -z, 10))
  // 推手
  g.add(cappedTube([[-x - 1.6, 66, -13], [-x - 7, 68, -13], [-x - 8.4, 69, -10], [-x - 8.4, 69, 10], [-x - 7, 68, 13], [-x - 1.6, 66, 13]], 1, metal, { seg: 36, radial: 10 }))
  // 电陶炉：嵌在台面里，露出一圈边和发红的炉盘
  const T = TC.h
  const sx = -15
  g.add(cyl(11.6, 11.6, 1.2, DARK, { x: sx, y: T - 0.2 }, 36), torus(10.8, 0.4, metal, { x: sx, y: T + 1, rx: PI / 2 }, undefined, [6, 36]))
  g.add(noOutline(lit(cyl(8.4, 8.4, 0.3, '#d9673f', { x: sx, y: T + 0.85 }, 30), '#d9673f', 0.3)))
  g.add(cylZ(1.3, 1, metal, sx, T - 1.2, TC.d / 2 + 0.2, 16))
  // 提梁壶
  const K = T + 1.1
  g.add(latheAt([[0, 0], [6.4, 0], [7.4, 0.6], [8.9, 4.4], [8.6, 8], [6.4, 11], [4.2, 12], [0, 12.2]], clay, { x: sx, y: K }, 32))
  g.add(puck(4, 1, shade(clay, -0.08), { x: sx, y: K + 11.8 }), ball(1.1, shade(clay, -0.08), { x: sx, y: K + 13.5 }, undefined, [12, 9]))
  g.add(taperRod3([sx + 7.4, K + 5, 0], [sx + 13.4, K + 10.4, 0], 1.7, 0.9, clay, 14))
  g.add(cappedTube([[sx - 5.8, K + 10, 0], [sx - 7, K + 16, 0], [sx - 3.6, K + 20.4, 0], [sx + 3.6, K + 20.4, 0], [sx + 7, K + 16, 0], [sx + 5.8, K + 10, 0]], 0.65, metal, { seg: 40, radial: 10 }))
  // 茶盘上四只品茗杯和公道杯；后面两只茶叶罐
  g.add(tray(25, 2.2, 16, 0.9, wd, { x: 16.4, y: T - 0.05, z: 8.6 }, 0.3))
  for (let i = 0; i < 4; i++) {
    const [cx, cz] = [9.4 + (i % 2) * 6.4, 5.4 + Math.floor(i / 2) * 6.4]
    g.add(cup(2.5, 1.6, 3.4, 0.3, C.white, { x: cx, y: T + 0.8, z: cz }, 18), cyl(2, 1.9, 0.3, '#b5702f', { x: cx, y: T + 3, z: cz }, 16))
  }
  g.add(cup(3.3, 2.7, 6.6, 0.35, '#dfe9e6', { x: 23.4, y: T + 0.8, z: 8.6 }, 22), cyl(2.7, 2.5, 3.4, '#c98a42', { x: 23.4, y: T + 1.6, z: 8.6 }, 20))
  for (const [cx, r, th, c] of [[10.6, 4, 9.6, clay], [21.4, 4.6, 7.4, shade(clay, 0.12)]] as const) g.add(cyl(r, r, th, c, { x: cx, y: T - 0.05, z: -11.6 }, 26), cyl(r + 0.25, r + 0.25, 1.8, wd, { x: cx, y: T + th - 0.3, z: -11.6 }, 26))
  // 下层：一桶水、一摞茶饼
  g.add(latheAt([[0, 0], [8.8, 0], [9.6, 0.8], [9.6, 17], [8.6, 20], [3.4, 22.4], [3, 23], [3, 26], [0, 26]], '#a9cfe0', { x: -14, y: 19.95 }, 30), cyl(3.4, 3.4, 2.4, C.white, { x: -14, y: 45, z: 0 }, 20))
  for (let i = 0; i < 4; i++) g.add(puck(9, 2.7, i % 2 ? '#e9dcc3' : '#d9c7a2', { x: 13, y: 19.95 + i * 2.65, z: (i % 2) * 0.8 - 0.4 }))
  return g
}

// ---------- 配色 ----------

const HYDRO_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, N.blue]],
  ['modern', [M.black, M.white, M.gray]],
  ['industrial', [I.iron, I.concrete, I.rust]],
  ['cute', [C.woodL, C.white, C.mint]],
]
const HANG_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, N.linen]],
  ['farmhouse', [F.white, '#b9775a', F.oak]],
  ['industrial', [I.iron, I.concrete, I.leather]],
  ['japanese', [J.dark, J.ai, J.tatami]],
]
const TRELLIS_PALS: Pal[] = [
  ['farmhouse', [F.white, '#e88fa6', F.navy]],
  ['nordic', [N.oak, '#f6f1ea', N.sage]],
  ['japanese', [J.dark, '#8f7cc0', J.hinoki]],
  ['classic', [CL.sage, '#d98a94', CL.gold]],
]
const LOTUS_PALS: Pal[] = [
  ['chinese', ['#a9c2b0', '#f0a3b4', '#8cab98']],
  ['japanese', [J.sumi, '#f6dfe4', J.wood]],
  ['modern', [M.light, '#f3c3cf', M.gray]],
  ['classic', [CL.navy, '#f4d8dc', CL.gold]],
]
const MOSS_PALS: Pal[] = [
  ['nordic', [N.oak, '#7fa652', '#5f8a4a', '#a4c06c']],
  ['modern', [M.black, '#6f9950', '#4f7a45', '#96b55f']],
  ['japanese', [J.dark, '#8aa04c', '#66803f', '#b4bd68']],
  ['classic', [CL.gold, '#7d9f63', '#5b8055', '#a8bf7f']],
]
const BALL_PALS: Pal[] = [
  ['japanese', [J.dark, J.washi, '#7d9a48']],
  ['nordic', [N.oak, N.gray, '#7fa652']],
  ['modern', [M.walnut, M.char, '#6f9950']],
  ['chinese', [CN.rosewood, '#a9c2b0', '#7c9a55']],
]
const VIV_PALS: Pal[] = [
  ['modern', [M.walnut, M.char, M.black]],
  ['nordic', [N.oak, N.white, N.gray]],
  ['japanese', [J.hinoki, J.dark, J.sumi]],
  ['industrial', [I.walnut, I.iron, I.steel]],
]
const DAYBED_PALS: Pal[] = [
  ['nordic', [N.oak, N.linen, N.white, N.sage]],
  ['modern', [M.char, M.light, M.white, M.gray]],
  ['classic', [CL.walnut, CL.cream, CL.ivory, CL.blue]],
  ['farmhouse', [F.white, F.linen, F.linen, F.navy]],
]
const HAMMOCK_PALS: Pal[] = [
  ['nordic', [M.black, N.white, N.sage, N.mustard]],
  ['farmhouse', [F.iron, F.linen, F.barn, F.navy]],
  ['modern', [M.gray, M.light, M.gray, M.char]],
  ['cute', [C.white, C.cream, C.pink, C.sky]],
]
const SWING_PALS: Pal[] = [
  ['farmhouse', [F.iron, F.linen, F.sage, F.oak]],
  ['modern', [M.char, M.light, M.gray, M.walnut]],
  ['retro', [R.cream, R.mustard, R.teal, R.caramel]],
  ['classic', [CL.ivory, CL.cream, CL.blue, CL.walnut]],
]
const TROLLEY_PALS: Pal[] = [
  ['nordic', [N.white, N.oak]],
  ['modern', [M.char, M.walnut]],
  ['cute', [C.mint, C.wood]],
  ['retro', [R.mustard, R.caramel]],
]
const PUZZLE_PALS: Pal[] = [
  ['nordic', [N.oak, '#8a9a88', N.gray]],
  ['modern', [M.walnut, M.char, M.silver]],
  ['farmhouse', [F.white, F.navy, F.iron]],
  ['classic', [CL.walnut, CL.wine, CL.gold]],
]
const TEA_PALS: Pal[] = [
  ['chinese', [CN.rosewood, BRASS, '#8a4a35']],
  ['japanese', [J.wood, J.sumi, '#4e4a48']],
  ['modern', [M.walnut, M.black, M.char]],
  ['nordic', [N.oak, STEEL, N.sage]],
]

export const GREEN_LEISURE: AssetDef[] = [
  define('gl-hydro-rack', '阶梯水培架', 'plants', [92, 44, 129], HYDRO_PALS, fitBuild(hydroRack), {
    type: 'plant',
    tags: ['hobby:plants', 'leafy'],
    mats: ['wood', 'plastic', 'plastic'],
  }),
  define('gl-hanging-garden', '吊挂种植架', 'plants', [92, 42, 150], HANG_PALS, hangingGarden, {
    type: 'plant',
    tags: ['hobby:plants', 'leafy', 'spot-patio'],
    mats: ['wood', 'ceramic', 'fabric'],
    surfaces: [{ y: HG.shelf, h: 24, shape: [rectPoly(-40, -12, 40, 12)] }],
  }),
  define('gl-trellis-planter', '格栅爬藤花槽', 'outdoor', [64, 26, 72.2], TRELLIS_PALS, fitBuild(trellisPlanter), {
    type: 'planter',
    tags: ['plant', 'leafy', 'multi-ok'],
    mats: ['wood', 'plant', 'wood'],
  }),
  define('gl-lotus-jar', '荷花缸', 'plants', [46, 46, 89], LOTUS_PALS, lotusJar, {
    type: 'plant',
    tags: ['leafy', 'spot-patio'],
    mats: ['ceramic', 'plant', 'ceramic'],
  }),
  define('gl-moss-wall', '圆形苔画', 'deco', [60, 8.8, 60], MOSS_PALS, mossWall, {
    type: 'wall-art',
    tags: ['decor', 'leafy'],
    mats: ['wood', 'plant', 'plant', 'plant'],
    mount: MW.mount,
  }),
  define('gl-moss-balls', '苔藓球组', 'plants', [34, 13.6, 17.4], BALL_PALS, mossBalls, {
    ...PROP,
    type: 'plant',
    tags: ['high-ok', 'hobby:plants', 'curio-ok', 'toilet-shelf-ok'],
    mats: ['wood', 'ceramic', 'plant'],
  }),
  define('gl-vivarium', '雨林缸柜', 'plants', [64, 39.4, VV.y0 + VV.h], VIV_PALS, (p) => {
    const g = new THREE.Group()
    const m = vivarium(p)
    m.position.z = -0.7
    g.add(m)
    return g
  }, {
    type: 'plant',
    tags: ['cabinet', 'hobby:plants', 'leafy'],
    mats: ['wood', 'wood', 'metal'],
    openable: true,
    ...shiftDeclared({ surfaces: cabinetSurfaces(VV_SPEC) }, [0, 0, -0.7]),
  }),
  define('gl-canopy-daybed', '带顶双人户外躺床', 'outdoor', [DB.w, DB.d, DB.h], DAYBED_PALS, canopyDaybed, {
    type: 'seat',
    tags: ['spot-patio'],
    mats: ['wood', 'fabric', 'fabric', 'fabric'],
  }),
  define('gl-hammock-chair', '布艺吊床椅（带支架）', 'outdoor', [100, 106, 199], HAMMOCK_PALS, fitBuild(hammockChair), {
    type: 'armchair',
    tags: ['seat', 'spot-patio'],
    mats: ['metal', 'fabric', 'fabric', 'fabric'],
  }),
  define('gl-canopy-swing', '带顶棚双人秋千椅', 'outdoor', [SG.w, 117.2, 174], SWING_PALS, fitBuild(canopySwing), {
    type: 'seat',
    tags: ['spot-patio'],
    mats: ['metal', 'fabric', 'fabric', 'wood'],
  }),
  define('gl-paint-trolley', '画具推车', 'hobby', [56.5, 38.4, 93], TROLLEY_PALS, fitBuild(paintTrolley), {
    type: 'craft-tool',
    tags: ['hobby:crafts', 'spot-workroom'],
    mats: ['metal', 'wood'],
  }),
  define('gl-puzzle-table', '拼图桌', 'hobby', [PZ.w, PZ.d, PZ.h], PUZZLE_PALS, puzzleTable, {
    type: 'puzzle',
    tags: ['hobby:puzzles', 'spot-workroom'],
    mats: ['wood', 'fabric', 'metal'],
    surfaces: PZ_DR.map((o) => drawerLevel(o)),
    openable: true,
  }),
  define('gl-tea-cart', '茶水炉车', 'hobby', [70.6, 42.7, 96.8], TEA_PALS, fitBuild(teaCart), {
    type: 'tea-set',
    tags: ['hobby:tea', 'spot-workroom'],
    mats: ['wood', 'metal', 'ceramic'],
    ...shiftDeclared({ surfaces: [drawerLevel(TC_DR)] }, [3.29, 0, -0.35]),
    openable: true,
  }),
]
