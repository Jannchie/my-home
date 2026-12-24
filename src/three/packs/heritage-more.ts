// 新中式、欧式古典、美式乡村的专属造型第二批（hm2- 前缀）：挂钟、台灯、餐椅、单椅、书柜、餐边柜、茶水柜、滚脚凳、铁皮食品柜，
// 这些类型在三种风格里原来没有或只有一件自己的款。占地和对应类型的默认款接近，一键布置按风格换款时换得进来。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, puck, rbox, shade, torus } from '../toon'
import { rectPoly, type AssetDef, type Poly, type SurfaceDef } from '../kit'
import { drawerLv, drawerOf, hollow, swingDoor } from '../cabinetKit'
import { PI, bakeMeshes, bentPipe, cappedTube, cylX, cylZ, fitBuild, lathe, litOutlined, mesh, noOutline, rod3, sideSlab, tube, type V2, type V3 } from '../geo'
import { tagMat } from '../mats'
import { CL, CN, F, J, define, fronted, type Pal } from '../packkit'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 挪到位的小组合 */
function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  g.position.set(x, y, z)
  return g
}

/** 正面轮廓 [x, y] 挤出的板：厚 t，厚度中心在 z，可以带洞；倒角往里收 */
function faceSlab(pts: V2[], t: number, color: string, z = 0, holes: V2[][] = [], bevel = Math.min(0.4, t * 0.2)) {
  const v = (q: V2[]) => q.map(([x, y]) => new THREE.Vector2(x, y))
  const s = new THREE.Shape(v(pts))
  for (const h of holes) s.holes.push(new THREE.Path(v(h)))
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1 })
  return mesh(geo.translate(0, 0, z - t / 2 + bevel), color)
}
/** 圆 / 椭圆轮廓 */
const oval = (rx: number, ry: number, cx: number, cy: number, n = 48): V2[] => range(n).map((i): V2 => [cx + Math.cos((i / n) * PI * 2) * rx, cy + Math.sin((i / n) * PI * 2) * ry])
/** 右半边轮廓镜像成整圈（从底边中间走到顶边中间） */
const mirrorHalf = (r: V2[]): V2[] => [...r, ...[...r].reverse().map(([x, y]): V2 => [-x, y])]
/** 过控制点的平滑曲线 */
function smooth(pts: V2[], n = 24): V2[] {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  return c.getPoints(n).map((q): V2 => [q.x, q.y])
}
/** 壸门牙板的轮廓：上沿平，下沿两头垂、中间起尖；半宽 hw，上沿 y，垂下 h */
const kunmen = (hw: number, y: number, h: number): V2[] =>
  mirrorHalf([[0, y - h * 0.42], ...smooth([[hw * 0.08, y - h * 0.5], [hw * 0.45, y - h * 0.36], [hw * 0.72, y - h * 0.55], [hw * 0.9, y - h * 0.8], [hw, y - h]], 12), [hw, y]])
/** 铜面叶 + 吊环：贴在 z 面上 */
function ringPull(x: number, y: number, z: number, r: number, brass: string) {
  return at(x, y, z, cylZ(r, 0.4, brass, 0, 0, 0.15, 24), ball(r * 0.24, brass, { y: r * 0.32, z: 0.6 }, undefined, [10, 8]), torus(r * 0.44, 0.22, brass, { y: -r * 0.16, z: 0.75 }, PI * 2, [6, 20]))
}
/** 平面轮廓 [x, z] 的板：底面在 y，厚 t */
const topSlab = (pts: Poly, t: number, color: string, y: number, bevel = Math.min(0.6, t * 0.25)) => {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 })
  return mesh(geo.rotateX(-PI / 2).translate(0, y + bevel, 0), color)
}
/** 一圈圈截面放样成封闭的实体：每圈点数相同，头尾两圈各从圈心封口（圈要是凸的） */
function loft(rings: V3[][], color: string) {
  const m = rings[0].length
  const pos = rings.flat(2)
  const idx: number[] = []
  for (let i = 0; i + 1 < rings.length; i++) for (const j of range(m)) {
    const [a, b] = [i * m + j, i * m + ((j + 1) % m)]
    idx.push(a, b, b + m, a, b + m, a + m)
  }
  for (const [ring, flip] of [[rings[0], true], [rings[rings.length - 1], false]] as const) {
    const o = pos.length / 3
    const mid = [0, 1, 2].map((k) => ring.reduce((s, q) => s + q[k], 0) / m)
    pos.push(...ring.flat(), ...mid)
    for (const j of range(m)) idx.push(...(flip ? [o + ((j + 1) % m), o + j, o + m] : [o + j, o + ((j + 1) % m), o + m]))
  }
  let vol = 0
  const v = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
  for (let i = 0; i < idx.length; i += 3) vol += v(idx[i]).dot(v(idx[i + 1]).cross(v(idx[i + 2])))
  if (vol < 0) idx.reverse()
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, color)
}

/** 多边形往里收 k */
function inset(poly: V2[], k: number): V2[] {
  const n = poly.length
  const area = poly.reduce((s, q, i) => s + q[0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * q[1], 0)
  const sg = area > 0 ? 1 : -1
  return poly.map((q, i): V2 => {
    const [a, b] = [poly[(i + n - 1) % n], poly[(i + 1) % n]]
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const l = Math.hypot(dx, dy) || 1
    return [q[0] - (dy / l) * k * sg, q[1] + (dx / l) * k * sg]
  })
}
/** 按外框的长宽往中心缩 k：凸轮廓缩多少都不会自己交叉，软垫和鼓起的面用它 */
function shrink(poly: V2[], k: number): V2[] {
  const [xs, ys] = [poly.map((q) => q[0]), poly.map((q) => q[1])]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [cx, cy, kx, ky] = [(x0 + x1) / 2, (y0 + y1) / 2, 1 - (2 * k) / (x1 - x0), 1 - (2 * k) / (y1 - y0)]
  return poly.map(([x, y]): V2 => [cx + (x - cx) * kx, cy + (y - cy) * ky])
}
/** 软垫：平面轮廓（axis y：[x, z]；axis z：[x, y]）厚 h，边缘圆角 r，中间拱起 crown */
function pad(poly: V2[], y0: number, h: number, r: number, color: string, crown = 1, axis: 'y' | 'z' = 'y') {
  const ring = (k: number, t: number): V3[] => shrink(poly, k).map(([a, b]): V3 => (axis === 'y' ? [a, t, b] : [a, b, t]))
  const rings = [
    ...range(4).map((i) => ring(r * (1 - Math.sin((i / 3) * (PI / 2))), y0 + r * (1 - Math.cos((i / 3) * (PI / 2))))),
    ...range(4).map((i) => ring(r * (1 - Math.cos((i / 3) * (PI / 2))), y0 + h - r + r * Math.sin((i / 3) * (PI / 2)))),
    ...(crown > 0 ? [ring(r * 2, y0 + h + crown * 0.55), ring(r * 3.4, y0 + h + crown)] : []),
  ]
  return tagMat(loft(rings, color), 'fabric')
}
/** 圆角矩形轮廓 */
const roundRect = (w: number, d: number, r: number, n = 6): V2[] =>
  ([[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const).flatMap(([sx, sz, q]) => range(n).map((i): V2 => { const a = (q + i / (n - 1)) * (PI / 2); return [sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r] }))
/** 弯腿：一串 [往外偏多少, 高度, 半径]（从下到上），沿 (dx, dz) 往外弯；seg = 4 就是方腿 */
function bowLeg(pts: V3[], dx: number, dz: number, color: string, seg = 12) {
  const q = new THREE.CatmullRomCurve3(pts.map((k) => new THREE.Vector3(...k))).getPoints(pts.length * 2)
  return loft(q.map((c) => range(seg).map((i): V3 => { const a = (i / seg) * PI * 2 + (seg === 4 ? PI / 4 : 0); return [dx * c.x + Math.cos(a) * c.z, c.y, dz * c.x + Math.sin(a) * c.z] })), color)
}
/** 车旋的杆子斜着放：从 a 到 b，轮廓 pts 的高度按 0..1 给 */
function spindle(a: V3, b: V3, pts: V2[], color: string, seg = 14) {
  const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const dir = vb.clone().sub(va)
  const len = dir.length()
  const m = lathe(pts.map(([r, t]): V2 => [r, t * len]), color, seg)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  m.position.copy(va)
  return m
}
/** 罗马数字：高 h、笔画粗 t，立在 y = 0，厚 dz */
function roman(n: number, h: number, t: number, color: string, z: number, dz: number) {
  const s = ['', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][n]
  const wide = (c: string) => (c === 'I' ? h * 0.17 : h * 0.42)
  const total = [...s].reduce((k, c) => k + wide(c), 0)
  const parts: THREE.Mesh[] = []
  const stroke = (x0: number, x1: number, w: number) => {
    const m = box(w, Math.hypot(x1 - x0, h), dz, color, { x: (x0 + x1) / 2, y: 0, z })
    m.rotation.z = -Math.atan2(x1 - x0, h)
    // box 的原点在底面：转完把中心挪回字高正中
    m.updateMatrix()
    const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3())
    m.position.x += (x0 + x1) / 2 - c.x
    m.position.y += h / 2 - c.y
    parts.push(m)
  }
  let x = -total / 2
  for (const c of s) {
    const [m, w] = [x + wide(c) / 2, h * 0.13]
    if (c === 'I') stroke(m, m, t)
    if (c === 'V') (stroke(m - w, m, t), stroke(m + w, m, t * 0.6))
    if (c === 'X') (stroke(m - w, m + w, t), stroke(m + w, m - w, t * 0.6))
    x += wide(c)
  }
  return parts
}
/** 一圈罗马数字：字脚落在半径 r 上 */
const romanRing = (r: number, h: number, t: number, color: string, z: number, dz: number, cy: number) =>
  bakeMeshes(range(12).flatMap((i) => { const g = at(0, 0, 0, at(0, r, 0, ...roman(i || 12, h, t, color, z, dz))); g.rotation.z = -(i / 12) * PI * 2; g.updateMatrixWorld(true); return g.children[0].children.map((c) => { const m = c as THREE.Mesh; m.matrixWorld.decompose(m.position, m.quaternion, m.scale); return m }) }), color).translateY(cy)
/** 指针：从表心出去长 len，另一头短尾；转到 deg（顺时针，12 点为 0） */
const hand = (len: number, w: number, deg: number, z: number, color: string, cy: number) => {
  const m = faceSlab([[-w * 0.35, -len * 0.2], [w * 0.35, -len * 0.2], [w * 0.4, len * 0.45], [w, len * 0.66], [0, len], [-w, len * 0.66], [-w * 0.4, len * 0.45]], 0.35, color, z, [], 0)
  m.rotation.z = (-deg * PI) / 180
  m.position.y = cy
  return m
}

// ---------- 花窗挂钟：委角方框里一扇拐子纹花窗，中间托着圆钟面，下面坠一挂流苏 ----------

const FC = { w: 42, y: 30, h: 60, mount: 146 }
function windowClock(p: string[]) {
  const [wood, face, tassel, brass] = p
  const g = new THREE.Group()
  const cy = FC.mount + 18 + 21
  const sq = (hw: number, r: number): V2[] => ([[1, -1, false], [1, 1, true], [-1, 1, false], [-1, -1, true]] as const).flatMap(([sx, sy, rev]) => range(6).map((i): V2 => { const a = ((rev ? 5 - i : i) / 5) * (PI / 2); return [sx * (hw - Math.cos(a) * r), cy + sy * (hw - Math.sin(a) * r)] }))
  g.add(faceSlab(sq(21, 3.4), 3, wood, 0, [sq(18, 2.6)], 0.5), faceSlab(sq(18.4, 2.8), 1.2, wood, 0.3, [sq(17.2, 2.3)], 0.2))
  // 拐子纹：四边各两道直档顶住钟圈，四角各一只回形
  const bar = (x0: number, y0: number, x1: number, y1: number) => rbox(Math.abs(x1 - x0) + 1.1, Math.abs(y1 - y0) + 1.1, 1.4, wood, { x: (x0 + x1) / 2, y: cy + Math.min(y0, y1) - 0.55 }, 0.2)
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    for (const [a, b, c, d] of [[5, 11, 5, 17.6], [11, 5, 17.6, 5], [9.4, 13.6, 13.6, 13.6], [13.6, 9.4, 13.6, 13.6], [9.4, 9, 9.4, 17.6], [9, 9.4, 17.6, 9.4]]) g.add(bar(sx * a, sy * b, sx * c, sy * d))
  }
  // 钟：木圈、铜线、瓷白面
  g.add(cylZ(12.6, 2.6, wood, 0, cy, 0.2, 48), at(0, cy, 1.6, torus(11.6, 0.5, brass, {}, PI * 2, [8, 48])), cylZ(11.2, 0.6, face, 0, cy, 1.5, 48))
  g.add(bakeMeshes(range(12).map((i) => { const a = (i / 12) * PI * 2; const m = box(i % 3 ? 0.5 : 0.9, i % 3 ? 1.4 : 2.2, 0.3, wood, { z: 1.85 }); m.rotation.z = -a; const r = i % 3 ? 8.8 : 8; m.position.x = Math.sin(a) * r; m.position.y = cy + Math.cos(a) * r; return m }), shade(wood, -0.06)))
  g.add(hand(5.6, 0.7, 305, 2.1, shade(wood, -0.1), cy), hand(8.4, 0.5, 60, 2.5, shade(wood, -0.1), cy), cylZ(0.8, 1.6, brass, 0, cy, 2.2, 14))
  // 流苏：铜环、线结、穗子
  const x = 0
  g.add(at(x, cy - 21.6, 0, torus(1, 0.25, brass, {}, PI * 2, [6, 16])), rod3([x, cy - 22.4, 0], [x, cy - 27, 0], 0.25, tassel, 6), ball(1.5, tassel, { x, y: cy - 27.6 }, [1, 1, 0.8], [12, 8]), cyl(1.1, 1.2, 1, brass, { x, y: cy - 30 }, 14))
  g.add(lathe([[0.001, 0], [1.9, 0], [1.6, 3], [1.2, 7.6], [0.9, 8.9], [0.001, 9]], tassel, 14).translateY(cy - 39))
  g.add(bakeMeshes(range(9).map((i) => { const a = (i / 9) * PI * 2; const m = box(0.3, 7, 0.3, tassel, { x: Math.sin(a) * 1.75, y: cy - 38.9, z: Math.cos(a) * 1.75 }); return m }), shade(tassel, -0.1)))
  // 背后的挂墙木条
  g.add(rbox(20, 2.4, 1.2, wood, { y: cy + 17.6, z: -1.6 }, 0.2), rbox(20, 2.4, 1.2, wood, { y: cy - 20, z: -1.6 }, 0.2))
  return at(0, 0, -0.4, g)
}

// ---------- 灯挂书灯：条案式小底座，一根立柱挑出弯梁，梁头吊一盏六面纱灯；座上搁着一方镇纸 ----------

function scholarLamp(p: string[]) {
  const [wood, silk, brass, tassel] = p
  const g = new THREE.Group()
  g.add(rbox(30, 1.8, 15, wood, { y: 1.8 }, 0.6), rbox(27.6, 0.8, 12.8, shade(wood, -0.06), { y: 1.2 }, 0.2))
  for (const s of [-1, 1]) g.add(rbox(3, 1.6, 13, wood, { x: s * 11.6 }, 0.4))
  // 立柱 + 站牙 + 挑梁
  const px = -11
  g.add(rbox(2.2, 41, 2.2, wood, { x: px, y: 3.4 }, 0.5), rbox(3.4, 1, 3.4, brass, { x: px, y: 3.5 }, 0.3))
  for (const s of [-1, 1]) g.add(at(px, 0, 0, sideSlab([[s * 0.9, 3.4], ...smooth([[s * 5.4, 3.4], [s * 5, 6], [s * 2.8, 7.6], [s * 2.6, 10], [s * 0.9, 13]], 10)], 1, wood)))
  g.add(faceSlab([[px + 1, 3.4], ...smooth([[px + 6, 3.4], [px + 5.4, 6], [px + 3, 7.6], [px + 2.8, 10], [px + 1, 13]], 10)], 1, wood))
  g.add(cappedTube([[px - 5, 45.2, 0], [px - 2.6, 43.8, 0], [px, 43.4, 0], [px + 8, 44.4, 0], [px + 15, 44.6, 0], [px + 18.4, 46.6, 0], [px + 20.6, 46, 0]], 1, wood, { seg: 36, radial: 10 }))
  g.add(faceSlab([[px + 1, 34], ...smooth([[px + 1.4, 38], [px + 4, 40.6], [px + 8.6, 42], [px + 9, 44.2]], 12), [px + 1, 44]], 1, wood))
  // 灯：上下木盖、六根角柱、里面一筒亮着的绢
  const lx = 4.6
  g.add(rod3([lx, 44.4, 0], [lx, 37.6, 0], 0.3, brass, 8), at(lx, 38, 0, torus(1.1, 0.25, brass, {}, PI * 2, [6, 16])))
  g.add(cyl(3, 6.4, 1.6, wood, { x: lx, y: 35.6 }, 6), cyl(7, 7, 1, wood, { x: lx, y: 34.7 }, 6), cyl(7, 7, 1, wood, { x: lx, y: 18.6 }, 6), cyl(5.8, 4.4, 1, wood, { x: lx, y: 17.7 }, 6))
  g.add(litOutlined(cyl(5.9, 5.9, 15.3, silk, { x: lx, y: 19.5 }, 6), silk, 0.62))
  for (const i of range(6)) { const a = (i / 6) * PI * 2; g.add(cyl(0.5, 0.5, 15.4, wood, { x: lx + Math.sin(a) * 6.1, y: 19.4, z: Math.cos(a) * 6.1 }, 8)) }
  // 每面一道横棂 + 一枚铜花
  for (const i of range(6)) { const a = ((i + 0.5) / 6) * PI * 2; const q = at(lx, 0, 0, ...[23, 31.4].map((y) => rbox(5.6, 0.6, 0.6, wood, { y, z: 5.25 }, 0.1)), rbox(0.5, 3.4, 0.5, wood, { y: 31.6, z: 5.25 }, 0.1)); q.rotation.y = a; g.add(q) }
  g.add(rod3([lx, 17.8, 0], [lx, 15, 0], 0.25, tassel, 6), ball(1, tassel, { x: lx, y: 14.6 }, undefined, [10, 8]), lathe([[0.001, 0], [1.2, 0], [0.9, 4], [0.6, 5.8], [0.001, 6]], tassel, 12).translateX(lx).translateY(8.2))
  // 镇纸 + 铜开关钮
  g.add(rbox(1.8, 1.4, 9, brass, { x: 11.6, y: 3.5 }, 0.4), ball(0.9, brass, { x: 11.6, y: 5.2 }, undefined, [10, 8]))
  return g
}

// ---------- 壸门茶水柜：左边一对圈口门、右边敞格，上面三只抽屉；台面后沿一道矮架，搁着一排茶叶罐 ----------

const TC = { w: 108, d: 42, top: 88, z: 18.6 }
const TC_DR: [number, number][] = [[-48.8, -17.2], [-15.6, 15.6], [17.2, 48.8]]
/** 门板 / 侧板的圈口：矩形里挖一个四角起花的开光 */
const cusped = (x0: number, x1: number, y0: number, y1: number, r: number): V2[] => {
  const [cx, cy, hw, hh] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2]
  const q: V2[] = [[hw, hh - r * 1.5], [hw - r * 0.3, hh - r * 0.75], [hw - r, hh - r * 0.8], [hw - r * 0.8, hh - r], [hw - r * 0.75, hh - r * 0.3], [hw - r * 1.5, hh]]
  return ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).flatMap(([sx, sy]) => (sx * sy > 0 ? q : [...q].reverse()).map(([a, b]): V2 => [cx + sx * a, cy + sy * b]))
}
function teaCabinet(p: string[]) {
  const [wood, dark, brass, jar] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.06)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(4, 85.4, 4, wood, { x: sx * 51.4, z: sz * 18.4 }, 0.7), rbox(5.2, 3.2, 5.2, wood, { x: sx * 51, z: sz * 18 }, 1.1))
  for (const s of [-1, 1]) g.add(faceSlab(kunmen(49.5, 15.6, 8.6), 1.4, wood, s * 18.4), sideSlab(kunmen(16.5, 15.6, 8.6), 1.4, wood, s * 51.2))
  g.add(hollow(102, 70.4, 37.2, wood, { y: 15 }, 1.6, inner))
  g.add(rbox(98.9, 1.4, 35, wood, { y: 68.6, z: 0.8 }, 0.3), ...[-16.4, 16.4].map((x) => rbox(1.2, 13.9, 34.8, wood, { x, y: 69.9, z: 0.8 }, 0.3)), rbox(1.6, 52.2, 34.8, wood, { x: 16.4, y: 16.5, z: 0.8 }, 0.3), rbox(32.6, 1.4, 34.6, wood, { x: 33.3, y: 41, z: 0.6 }, 0.3), rbox(65, 1.4, 33.6, inner, { x: -16.9, y: 41, z: 0 }, 0.3))
  for (const s of [-1, 1]) g.add(sideSlab([[-15, 19], [15, 19], [15, 82], [-15, 82]], 0.8, dark, s * 51, { bevel: 0.2 }))
  g.add(rbox(94, 64, 0.8, dark, { y: 18, z: -18.7 }, 0.2), ...[-16, 16].map((x) => rbox(2, 64, 0.8, wood, { x, y: 18, z: -19.2 }, 0.2)))
  for (const [x0, x1] of TC_DR) {
    const cx = (x0 + x1) / 2
    g.add(drawerOf([rbox(x1 - x0 - 0.4, 12.6, 1.2, wood, { x: cx, y: 70.4, z: 19.2 }, 0.4), rbox(x1 - x0 - 3.6, 9.4, 0.5, dark, { x: cx, y: 72, z: 19.8 }, 0.2), ringPull(cx, 77, 20, 1.6, brass)], x0, x1, 70, 13.4, TC.z, 32, inner))
  }
  // 门：攒边框、圈口、里面一片深色板；圆铜面叶合在门缝上
  for (const [s, a, b] of [[-1, -49.2, -17], [1, -16.8, 15.4]] as const) {
    const [cx, y0, y1] = [(a + b) / 2, 17, 68.2]
    const parts: THREE.Object3D[] = [
      faceSlab([[a, y0], [b, y0], [b, y1], [a, y1]], 1.5, wood, 19.4, [cusped(a + 4.4, b - 4.4, y0 + 4.4, y1 - 4.4, 3.6)], 0.3),
      rbox(b - a - 3, y1 - y0 - 3, 0.5, dark, { x: cx, y: y0 + 1.5, z: 19 }, 0.1),
      faceSlab(range(17).map((i): V2 => [(s < 0 ? b : a) - (s < 0 ? 1 : -1) * Math.sin((i / 16) * PI) * 4, 43 - Math.cos((i / 16) * PI) * 4]), 0.5, brass, 20.3, [], 0.1),
      at((s < 0 ? b - 1.9 : a + 1.9), 43.6, 20.7, ball(0.45, brass, { y: 0.8 }, undefined, [8, 6]), torus(1, 0.2, brass, { y: -0.4, z: 0.1 }, PI * 2, [6, 16])),
    ]
    g.add(swingDoor(parts, s < 0 ? a : b, 20.1, s < 0 ? 'left' : 'right', (96 * PI) / 180))
  }
  // 敞格的圈口：贴在开口上沿
  g.add(faceSlab([...kunmen(16, 68.7, 6)].map(([x, y]): V2 => [x + 33.2, y]), 1, wood, 17.6))
  g.add(rbox(105, 0.8, 39, dark, { y: 84.4 }, 0.3), rbox(TC.w, 3, TC.d, wood, { y: TC.top - 3 }, 1))
  // 矮架：四根立柱、一层搁板、后背两道横枨，两头起小翘
  for (const sx of [-1, 1]) for (const z of [-19, -9]) g.add(rbox(2, 28, 2, wood, { x: sx * 48, y: TC.top - 0.3, z }, 0.4))
  g.add(rbox(100, 1.6, 13, wood, { y: 104, z: -14 }, 0.4), rbox(94.4, 1.6, 1.2, wood, { y: 113, z: -19 }, 0.3), rbox(94.4, 1.6, 1.2, wood, { y: 97, z: -19 }, 0.3))
  for (const s of [-1, 1]) g.add(rbox(1.2, 1.4, 8.4, wood, { x: s * 48, y: 113, z: -14 }, 0.3), faceSlab([[s * 47.2, 104.4], [s * 47.2, 98], ...smooth([[s * 46, 99.4], [s * 44.6, 102], [s * 41, 103], [s * 40, 104.4]], 8)], 1, wood, -9.2))
  // 茶叶罐
  for (const [i, x] of [-38, -25.6, -13.2].entries()) {
    const c = i === 1 ? shade(jar, -0.12) : jar
    g.add(tagMat(lathe([[0.001, 0], [3.2, 0], [4.4, 2], [4.6, 5.4], [4, 8], [2.8, 8.8], [2.8, 9.4], [0.001, 9.4]], c, 22).translateX(x).translateY(105.5).translateZ(-13.6), 'ceramic'), cyl(3.1, 3.3, 1.6, wood, { x, y: 114.7, z: -13.6 }, 20), ball(0.8, wood, { x, y: 116.8, z: -13.6 }, undefined, [10, 8]), rbox(3.4, 4, 0.4, '#efe3c8', { x, y: 108, z: -9.15 }, 0.1))
  }
  return g
}
const TC_SURFS: SurfaceDef[] = [
  { y: 16.6, h: 22, inside: true, shape: [rectPoly(-48.4, -15, 14.6, 15)] },
  { y: 42.4, h: 24, inside: true, shape: [rectPoly(-48.4, -15, 14.6, 15)] },
  { y: 16.6, h: 22, shape: [rectPoly(18.6, -15, 48, 15.6)] },
  { y: 42.4, h: 19, shape: [rectPoly(18.6, -15, 48, 15.6)] },
  ...TC_DR.map(([x0, x1]) => drawerLv(x0, x1, 70, 13.4, TC.z, 32)),
  { y: TC.top, h: 60, shape: [rectPoly(-51, -7, 51, 18.6)] },
  { y: 105.6, h: 40, shape: [rectPoly(-4, -17.6, 46, -9)] },
]

// ---------- 禅椅：圆材攒的宽大椅架，靠背和扶手只有细细一圈，坐面宽得能盘腿；藤席上搭一块薄垫 ----------

function zenChair(p: string[]) {
  const [wood, cane, fabric] = p
  const g = new THREE.Group()
  const [x, z, r] = [34, 29, 1.7]
  const dk = shade(wood, -0.05)
  // 四条腿一木连做：后腿上去接搭脑，前腿上去弯成扶手
  g.add(bentPipe([[-x, 0, -z], [-x, 82, -z], [x, 82, -z], [x, 0, -z]], r, wood, 7, false, 12))
  for (const s of [-1, 1]) g.add(bentPipe([[s * x, 62, -z], [s * x, 62, z], [s * x, 0, z]], r, wood, 6, false, 12))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(2, 1.9, 2.2, dk, { x: sx * x, z: sz * z }, 14))
  // 坐面：四根大边 + 藤席 + 垫子
  for (const s of [-1, 1]) g.add(rbox(x * 2 + 1.6, 4, 5, wood, { y: 34, z: s * (z - 0.6) }, 1.2), rbox(5, 4, z * 2 - 5, wood, { x: s * (x - 0.6), y: 34 }, 1.2))
  g.add(tagMat(rbox(x * 2 - 5.6, 1.4, z * 2 - 5.6, cane, { y: 36 }, 0.2), 'fabric'), pad(roundRect(56, 48, 9), 37.3, 4, 1.6, fabric, 0.6))
  // 罗锅枨 + 矮老：四面都有
  const hump = (a: V3, b: V3) => {
    const m = (t: number, dy: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + dy, a[2] + (b[2] - a[2]) * t]
    g.add(cappedTube([m(0, 0), m(0.14, 0), m(0.24, 4), m(0.5, 4), m(0.76, 4), m(0.86, 0), m(1, 0)], 1.1, wood, { seg: 28, radial: 8 }), ...[0.34, 0.66].map((t) => rod3(m(t, 4.4), m(t, 9), 0.9, wood, 10)))
  }
  for (const s of [-1, 1]) (hump([-x, 26, s * z], [x, 26, s * z]), hump([s * x, 26, -z], [s * x, 26, z]))
  // 步步高的管脚枨
  g.add(rbox(x * 2 - 2, 1.8, 3, wood, { y: 6, z }, 0.6), cylX(1, x * 2, wood, 0, 12, -z, 10), ...[-1, 1].map((s) => cylZ(1, z * 2, wood, s * x, 9.4, 0, 10)))
  // 扶手下：一根横枨 + 两根矮老落到坐面
  for (const s of [-1, 1]) g.add(cylZ(0.9, z * 2, wood, s * x, 46, 0, 10), ...[-10, 10].map((k) => rod3([s * x, 37.6, k], [s * x, 46, k], 0.8, wood, 8)))
  g.add(cylX(0.9, x * 2, wood, 0, 46, -z, 10))
  // 靠背板：微弯的一片，上段一枚如意透光
  const pts: V2[] = [[-8, 46], [8, 46], [8, 81.4], [-8, 81.4]]
  g.add(faceSlab(pts, 1.4, wood, -z, [mirrorHalf([[0, 68.6], ...smooth([[1.6, 69.6], [4.6, 70.4], [5, 73], [3, 74.2], [1.8, 76], [0, 76.8]], 14)])], 0.3), rbox(12.4, 9, 0.6, dk, { y: 51, z: -z + 0.7 }, 0.2))
  return g
}

// ---------- 滚脚凳：矮矮的马蹄足条凳，面上两排四根车圆的滚轴，脚踩上去能滚 ----------

function rollerStool(p: string[]) {
  const [wood, roll, brass] = p
  const g = new THREE.Group()
  const y = 13.4
  for (const s of [-1, 1]) g.add(rbox(60, 3.6, 4.4, wood, { y, z: s * 10.2 }, 1), rbox(5, 3.6, 17, wood, { x: s * 27.5, y }, 0.8))
  g.add(rbox(3.6, 3.4, 17, wood, { y }, 0.6), rbox(51, 3.2, 1.6, wood, { y }, 0.4))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 14.4
    const m = lathe([[0.001, 0], [2.2, 0], [2.7, 3], [3.2, 10.2], [2.7, 17.4], [2.2, 20.4], [0.001, 20.4]], roll, 20)
    m.rotation.z = PI / 2
    m.position.set(x + 10.2, y + 1.9, sz * 4.4)
    g.add(m, cylX(0.8, 24.4, brass, x, y + 1.9, sz * 4.4, 10), ...[-1, 1].map((k) => torus(2.8, 0.25, shade(roll, -0.1), { x: x + k * 4, y: y + 1.9, z: sz * 4.4, ry: PI / 2 }, PI * 2, [6, 20])))
  }
  for (const s of [-1, 1]) g.add(faceSlab(kunmen(26, y + 0.4, 6.4), 1.4, wood, s * 10.4), sideSlab(kunmen(8.8, y + 0.4, 6.4), 1.4, wood, s * 27.6))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = bowLeg([[0.6, 0, 2.7], [0.5, 1.6, 3], [-0.2, 4, 2.5], [-0.2, 8, 2.8], [0, y + 0.6, 3]], sx, sz, wood, 4)
    leg.position.set(sx * 26.6, 0, sz * 9.2)
    g.add(leg)
  }
  return g
}

// ---------- 圈口架格书柜：四根立柱通天，三面透空的架格镶一圈起花圈口，腰上两只抽屉 ----------

const QK = { w: 82, d: 33, h: 176, x: 39, z: 14.6 }
const QK_SH = [14, 50, 92.6, 131]
const QK_DR: [number, number][] = [[-36.6, -0.7], [0.7, 36.6]]
function openShelf(p: string[]) {
  const [wood, dark, brass] = p
  const g = new THREE.Group()
  const { x, z } = QK
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(3.4, 173, 3.4, wood, { x: sx * x, z: sz * z }, 0.7))
  g.add(rbox(77, 1.6, 30, dark, { y: 171.4 }, 0.3), rbox(QK.w, 3.4, QK.d, wood, { y: QK.h - 3.4 }, 1.1))
  for (const y of [...QK_SH, 77]) g.add(rbox(x * 2 + 0.4, 2.2, z * 2 + 0.6, wood, { y: y - 2.2 }, 0.5))
  g.add(rbox(75, 157.6, 0.8, dark, { y: 13, z: -z }, 0.1))
  // 圈口：两侧每一格一只，正面只在上两角各垂一片角牙
  for (const [y0, y1] of [[14, 47.8], [50, 74.8], [92.6, 128.8], [131, 171.6]]) {
    for (const s of [-1, 1]) {
      const q = faceSlab(rectPoly(-13.1, y0 - 0.1, 13.1, y1 + 0.1) as V2[], 1, wood, 0, [cusped(-10.4, 10.4, y0 + 2.6, y1 - 2.6, 3.4)], 0.2)
      q.rotation.y = PI / 2
      q.position.x = s * x
      g.add(q, faceSlab([[s * 37.4, y1 + 0.1], [s * 37.4, y1 - 8], ...smooth([[s * 36, y1 - 7.4], [s * 35.4, y1 - 4.4], [s * 32.4, y1 - 3.6], [s * 31.6, y1 - 1.6], [s * 27.6, y1 - 1.2], [s * 27, y1 + 0.1]], 12)], 0.9, wood, z))
    }
  }
  // 抽屉
  for (const s of [-1, 1]) g.add(sideSlab([[-13.1, 76.8], [13.1, 76.8], [13.1, 90.6], [-13.1, 90.6]], 1.2, wood, s * x))
  g.add(rbox(1.2, 13.6, 28.4, wood, { y: 76.9 }, 0.3))
  for (const [x0, x1] of QK_DR) {
    const cx = (x0 + x1) / 2
    g.add(drawerOf([rbox(x1 - x0 - 0.4, 12.4, 1.2, wood, { x: cx, y: 77.4, z: 15.4 }, 0.4), rbox(x1 - x0 - 3.8, 9.2, 0.5, dark, { x: cx, y: 79, z: 16 }, 0.2), ringPull(cx, 84, 16.2, 1.6, brass)], x0, x1, 77, 13.2, 14.8, 27, shade(wood, 0.06)))
  }
  for (const s of [-1, 1]) g.add(faceSlab(kunmen(37.4, 12, 7), 1.2, wood, s * z), sideSlab(kunmen(13, 12, 7), 1.2, wood, s * x))
  return g
}
const QK_SURFS: SurfaceDef[] = [
  ...[[14, 30], [50, 21], [92.6, 32], [131, 36]].map(([y, h]): SurfaceDef => ({ y, h, shape: [rectPoly(-36.4, -13.4, 36.4, 13.6)] })),
  ...QK_DR.map(([x0, x1]) => drawerLv(x0, x1, 77, 13.2, 14.8, 27)),
  { y: QK.h, h: 40, shape: [rectPoly(-38, -14, 38, 14)] },
]

// ---------- 欧式零件：叶瓣、贝壳 ----------

/** 门板、抽屉面上的一圈金线：中心 (cx, cy)，外形 w × h */
const rectLine = (w: number, h: number, cx: number, cy: number, z: number, color: string) =>
  bakeMeshes([...[-1, 1].map((s) => box(w, 0.8, 0.7, color, { x: cx, y: cy + s * (h / 2 - 0.4) - 0.4, z })), ...[-1, 1].map((s) => box(0.8, h - 1.6, 0.7, color, { x: cx + s * (w / 2 - 0.4), y: cy - h / 2 + 0.8, z }))], color)
/** 一片叶子：从 (x, y) 往角度 a（弧度，0 朝上、顺时针）伸出长 l */
const leaf = (x: number, y: number, z: number, a: number, l: number, w: number, color: string) => at(x, y, z, ball(1, color, { y: l * 0.5 }, [w, l * 0.56, 0.9], [10, 8]), rbox(w * 0.3, l * 0.7, 0.4, shade(color, -0.1), { y: l * 0.14, z: 0.75 }, 0.1)).rotateZ(-a)

// ---------- 卡特尔壁钟：竖长的鎏金壳子像一片盾，两边卷叶往上收，顶上一只瓶饰，底下垂一枚果饰；小窗里挂着摆锤 ----------

const KC = { mount: 128, cy: 40 }
function cartelClock(p: string[]) {
  const [gold, body, face] = p
  const g = new THREE.Group()
  const dk = shade(gold, -0.09)
  const m = at(0, KC.mount, 0.45)
  const out = mirrorHalf([[0, 5], ...smooth([[2.6, 6], [5.6, 10], [6.4, 15], [11, 19], [12.4, 25], [15.6, 31], [16.4, 40], [14.6, 48], [10, 53.6], [8.4, 58], [4.6, 60], [3.4, 63.4]], 34), [0, 63.6]])
  m.add(faceSlab(out, 3, gold, -2.2, [], 0.8), faceSlab(inset(out, 1.7), 1.8, body, -0.35, [], 0.5))
  // 钟：鼓出来的圆筒、金圈、珐琅面
  m.add(cylZ(12.2, 3.4, gold, 0, KC.cy, 0.6, 44), at(0, KC.cy, 2.4, torus(11.4, 0.9, gold, {}, PI * 2, [10, 48]), torus(9.9, 0.3, dk, { z: 0.2 }, PI * 2, [6, 44])), cylZ(10.8, 0.6, face, 0, KC.cy, 2.3, 44))
  m.add(romanRing(6.6, 2.5, 0.27, '#33302d', 2.7, 0.3, KC.cy), hand(5.2, 0.7, 308, 3.05, '#33302d', KC.cy), hand(8, 0.55, 54, 3.4, '#33302d', KC.cy), cylZ(0.8, 1.6, gold, 0, KC.cy, 3.1, 14))
  // 摆锤窗：深色椭圆、一圈金线、吊着的摆
  m.add(faceSlab(oval(4.4, 6, 0, 19.4, 32), 0.6, '#3a322c', 0.75, [], 0.1), tube(oval(4.6, 6.2, 0, 19.4, 32).map(([x, y]): V3 => [x, y, 1.2]), 0.55, gold, { seg: 48, radial: 8, closed: true }), rod3([0, 25, 1.4], [0, 18.6, 1.4], 0.25, gold, 6), cylZ(2, 0.7, gold, 0, 17.6, 1.5, 22))
  // 卷叶：两边各一串，越往上越收
  for (const s of [-1, 1]) {
    m.add(cappedTube([[s * 6, 12, 0.6], [s * 9.6, 17, 1], [s * 11.6, 23, 1], [s * 9.4, 26.4, 1.2], [s * 7.8, 24.4, 1.2]], 0.9, gold, { seg: 26, radial: 8 }))
    m.add(cappedTube([[s * 14, 46, 0.4], [s * 12, 52, 0.8], [s * 7.6, 55.4, 1], [s * 5.4, 53.4, 1.2], [s * 7, 51.8, 1.2]], 0.9, gold, { seg: 26, radial: 8 }))
    for (const [x, y, a, l, w] of [[13.4, 30, 0.35, 8, 1.5], [15, 37, 0.05, 9, 1.4], [12, 21, 0.9, 6.4, 1.4], [7, 11, 0.7, 6, 1.3], [13.2, 46, -0.5, 7, 1.3], [4, 56.4, -0.2, 6.4, 1.2]]) m.add(leaf(s * x, y, 0.2, s * a, l, w, gold))
  }
  // 顶上的瓶饰、底下的果饰
  m.add(lathe([[0.001, 0], [2.4, 0], [1.4, 1.2], [1.2, 2.4], [3.2, 4.6], [3.4, 6.6], [2, 8.4], [2.2, 9], [1, 9.8], [0.7, 11.6], [0.001, 12.4]], gold, 20).translateY(62.6).translateZ(-1.4).rotateY(0))
  for (const s of [-1, 1]) m.add(torus(1.3, 0.35, gold, { x: s * 3.6, y: 69.4, z: -1.4 }, PI * 2, [6, 16]))
  m.add(lathe([[0.001, 0], [0.8, 0.6], [1.9, 2.6], [1.6, 4.6], [2.4, 5.4], [1.6, 6.6], [0.001, 6.8]], gold, 18).translateZ(-1), ...[-1, 0, 1].map((k) => leaf(0, 5.4, 0.4, k * 0.7, 5.4, 1.2, gold)))
  g.add(m)
  return g
}

// ---------- 贝杰尔扶手椅：包到底的软靠背和软扶手，露着一圈描金的木框；厚坐垫，四条弯腿 ----------

const BG_BACK = mirrorHalf([[0, 2], [26.6, 2], ...smooth([[27, 8], [28.4, 24], [29, 38], [26.6, 46], [20, 48.4], [12, 51.6], [0, 54.6]], 22)])
function bergere(p: string[]) {
  const [fabric, wood, gold] = p
  const g = new THREE.Group()
  const seat: V2[] = [[-28, -28], [28, -28], [31, 18], ...range(13).map((i): V2 => { const t = 1 - i / 6; return [t * 31, 24 + 5 * Math.cos((t * PI) / 2)] }), [-31, 18]]
  g.add(topSlab(seat, 7.4, wood, 24, 0.8), topSlab(inset(seat, -0.5), 1, gold, 25.2, 0.3))
  // 腿：前面弯腿带卷足，后面往后撇
  for (const s of [-1, 1]) {
    const f = bowLeg([[2.6, 0, 1.9], [2.9, 1.4, 2.2], [1.4, 4, 1.4], [0.2, 9, 1.5], [0.6, 16, 2.2], [2, 22, 3.2], [1.4, 26, 3.2]], s * 0.8, 0.8, wood)
    f.position.set(s * 27, 0, 19.6)
    const b = bowLeg([[3, 0, 1.6], [1.6, 8, 1.7], [0.4, 17, 2.1], [0, 26, 2.6]], s * 0.25, -1, wood)
    b.position.set(s * 25, 0, -24.6)
    g.add(f, b, leaf(s * 29.6, 23.4, 22.8, PI, 6, 1.4, gold))
  }
  g.add(...range(5).map((i) => leaf(0, 26.6, 29, (i - 2) * 0.6, 3.8, 1, gold)), ball(1.1, gold, { y: 26.4, z: 29.4 }, undefined, [10, 8]))
  // 靠背：木框夹着前后两面软包
  const back = at(0, 30, -25)
  back.rotation.x = -0.17
  const ring = (k: number, z: number) => shrink(BG_BACK, k).map(([x, y]): V3 => [x, y, z])
  back.add(loft([ring(1, -2.4), ring(0, -1.4), ring(0, 1.4), ring(1, 2.4)], wood), pad(shrink(BG_BACK, 3.8), 1.6, 5.4, 2.4, fabric, 1.6, 'z'), tagMat(loft([ring(3.8, -2), ring(3.8, -2.9), ring(5, -3.4)], fabric), 'fabric'))
  back.add(...[-2, -1, 0, 1, 2].map((i) => leaf(0, 51, 2.2, i * 0.62, 4.6, 1.1, gold)), ball(1.2, gold, { y: 51, z: 3 }, undefined, [10, 8]))
  g.add(back)
  // 扶手：软包侧板 + 压在上面的木扶手 + 肘垫，前端卷下来落到坐框
  for (const s of [-1, 1]) {
    const x = s * 28.6
    g.add(tagMat(sideSlab([[-27, 30.6], [14, 30.6], [14.4, 40], [12, 49], [8, 53], [-10, 55], [-31, 57]], 5, fabric, x, { bevel: 1, bevelSeg: 3 }), 'fabric'))
    g.add(cappedTube([[s * 27.6, 59.6, -30.4], [s * 29, 58.4, -22], [s * 29.6, 56, -8], [s * 30, 55.4, 6], [s * 30.2, 53.4, 14], [s * 29.8, 50, 14.6], [s * 29.2, 44, 13], [s * 29, 36, 15], [s * 28.8, 30, 17.6]], 1.9, wood, { seg: 44, radial: 10 }), rbox(5.4, 3.4, 18, fabric, { x: s * 29.4, y: 56, z: -5, rx: 0.06 }, 1.6), ball(1.5, gold, { x: s * 31.4, y: 52.4, z: 14.4 }, [0.5, 1, 1], [12, 8]))
  }
  // 坐垫：一圈滚边
  const cu: V2[] = [[-25.6, -20], [25.6, -20], [25.8, 15], ...range(13).map((i): V2 => { const t = 1 - i / 6; return [t * 25.8, 22 + 4.4 * Math.cos((t * PI) / 2)] }), [-25.8, 15]]
  g.add(pad(cu, 31.2, 12, 3.6, fabric, 2))
  for (const y of [33.6, 41]) g.add(tagMat(tube(shrink(cu, 0.3).map(([x, z]): V3 => [x, y, z]), 0.45, shade(fabric, -0.12), { seg: 64, radial: 5, closed: true }), 'fabric'))
  return g
}

// ---------- 弧端餐边柜：中间一对镶板门和两只抽屉，两头收成四分之一圆的敞架，前角各立一根旋木细柱；大理石面 ----------

const DS2 = { x: 46, rx: 26, zb: -20.4, rz: 39.4, y0: 15, top: 90, z: 18.4 }
/** 弧端的平面轮廓（右边），整体往里收 k */
const endPoly = (s: number, k = 0): V2[] => {
  const q: V2[] = [[DS2.x - 0.4, DS2.zb + k], ...range(13).map((i): V2 => [DS2.x + Math.cos((i / 12) * (PI / 2)) * (DS2.rx - k), DS2.zb + k + Math.sin((i / 12) * (PI / 2)) * (DS2.rz - k * 2)]), [DS2.x - 0.4, DS2.zb + DS2.rz - k]]
  return s > 0 ? q : q.map(([x, z]): V2 => [-x, z]).reverse()
}
const wholePoly = (k = 0): V2[] => {
  const arc = range(13).map((i): V2 => [DS2.x + Math.cos((i / 12) * (PI / 2)) * (DS2.rx - k), DS2.zb + k + Math.sin((i / 12) * (PI / 2)) * (DS2.rz - k * 2)])
  return [...arc, ...[...arc].reverse().map(([x, z]): V2 => [-x, z])]
}
const DS2_DR: [number, number][] = [[-43.8, -0.6], [0.6, 43.8]]
function bowSideboard(p: string[]) {
  const [wood, marble, gold] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.06)
  const { x, y0, z } = DS2
  // 底座、腿
  g.add(topSlab(wholePoly(0.4), 4, wood, y0 - 1.4, 0.7), noOutline(topSlab(wholePoly(-0.1), 0.8, gold, y0 + 0.6, 0.2)))
  for (const s of [-1, 1]) for (const [lx, lz] of [[42, 14.6], [42, -16.4], [66, -16.4], [59, 5]]) g.add(lathe([[0.001, 0], [1.2, 0], [1.6, 1.2], [1.3, 2.4], [2.3, 10], [2.9, 11], [2.3, 12], [2.9, 13], [2.9, 14], [0.001, 14]], wood, 10).translateX(s * lx).translateZ(lz), cyl(1.7, 1.6, 1.6, gold, { x: s * lx, y: 0.8, z: lz }, 14))
  // 中段柜身
  g.add(hollow(x * 2 - 0.6, 69, 38.2, wood, { y: y0 + 2.4, z: z - 19.1 }, 1.6, inner), rbox(88, 1.4, 36, wood, { y: 70, z: -0.2 }, 0.3), rbox(1.2, 14, 35.8, wood, { y: 71.2, z: -0.2 }, 0.2), rbox(88.4, 1.4, 33, inner, { y: 43, z: -1.8 }, 0.3))
  for (const [x0, x1] of DS2_DR) {
    const cx = (x0 + x1) / 2
    g.add(drawerOf([rbox(x1 - x0 - 0.4, 12.6, 1.2, wood, { x: cx, y: 71.8, z: z + 0.6 }, 0.4), rectLine(x1 - x0 - 5, 8.2, cx, 78.1, z + 1.2, gold), ...[-11, 11].flatMap((k) => [cylZ(1.4, 0.4, gold, cx + k, 78.1, z + 1.3, 18), torus(1.3, 0.25, gold, { x: cx + k, y: 77.2, z: z + 1.8 }, PI * 2, [6, 18])])], x0, x1, 71.4, 13.4, z, 33, inner))
  }
  // 门：框 + 凸起镶板 + 椭圆花环
  for (const s of [-1, 1]) {
    const [cx, w, y, h] = [s * 22.3, 43, 19.2, 50.4]
    const parts: THREE.Object3D[] = [rbox(w, h, 1.4, wood, { x: cx, y, z: z + 0.75 }, 0.4), rbox(w - 9, h - 9, 0.9, shade(wood, 0.03), { x: cx, y: y + 4.5, z: z + 1.5 }, 0.4)]
    parts.push(rectLine(w - 8, h - 8, cx, y + h / 2, z + 1.6, gold), tube(oval(9, 13, cx, y + h / 2, 32).map(([a, b]): V3 => [a, b, z + 2]), 0.45, gold, { seg: 36, radial: 6, closed: true }))
    parts.push(...range(5).map((i) => leaf(cx, y + h / 2 - 3.4, z + 2, (i - 2) * 0.5, 6.4 - Math.abs(i - 2) * 0.6, 1.1, gold)), cylZ(0.6, 1, gold, cx - s * 18.8, y + h / 2, z + 1.8, 10), ball(1.1, gold, { x: cx - s * 18.8, y: y + h / 2, z: z + 2.8 }, undefined, [12, 8]))
    g.add(swingDoor(parts, s * 43.8, z + 1.45, s > 0 ? 'right' : 'left', (96 * PI) / 180))
  }
  // 两头敞架：背板、两层圆弧搁板、前面的旋木细柱
  for (const s of [-1, 1]) {
    g.add(rbox(DS2.rx - 1.6, 69, 1, inner, { x: s * (x + DS2.rx / 2 - 0.9), y: y0 + 2.4, z: DS2.zb + 1.4 }, 0.2))
    g.add(...[41, 63].map((y) => topSlab(endPoly(s, 1.4), 1.6, wood, y, 0.3)))
    for (const [a, b] of [[17.4, 41.1], [42.5, 63.1], [64.5, 86.4]]) g.add(spindle([s * 61.6, a, 6], [s * 61.6, b, 6], [[0.001, 0], [1.4, 0], [1.4, 0.08], [0.8, 0.12], [1.1, 0.22], [0.8, 0.3], [1.3, 0.5], [0.8, 0.7], [1.1, 0.78], [0.8, 0.88], [1.4, 0.92], [1.4, 1], [0.001, 1]], wood, 10))
  }
  g.add(noOutline(topSlab(wholePoly(0.3), 1.2, gold, 85.6, 0.2)), topSlab(wholePoly(-0.9), 3.4, marble, 86.6, 0.9))
  return g
}
const DS2_SURFS: SurfaceDef[] = [
  { y: 19.4, h: 22, inside: true, shape: [rectPoly(-43, -16.6, 43, 14.4)] },
  { y: 44.4, h: 24, inside: true, shape: [rectPoly(-43, -16.6, 43, 14.4)] },
  ...DS2_DR.map(([x0, x1]) => drawerLv(x0, x1, 71.4, 13.4, DS2.z, 33)),
  ...[[17.6, 22], [42.6, 19], [64.6, 19]].map(([y, h]): SurfaceDef => ({ y, h, shape: [rectPoly(-59.6, -18, -47.4, 9), rectPoly(47.4, -18, 59.6, 9)] })),
  { y: DS2.top, h: 60, shape: [wholePoly(2) as Poly] },
]

// ---------- 盾背餐椅：靠背是一面镂空的盾，五根细肋从盾尖散开，正中一只小瓶饰；方锥腿、包软坐面 ----------

function shieldChair(p: string[]) {
  const [wood, fabric, gold] = p
  const g = new THREE.Group()
  const seat: V2[] = [[-19.4, -21], [19.4, -21], [23.4, 17], ...range(9).map((i): V2 => { const t = 1 - i / 4; return [t * 23, 20 + 2.6 * Math.cos((t * PI) / 2)] }), [-23.4, 17]]
  g.add(topSlab(seat, 6.4, wood, 38.6, 0.7), pad(shrink(seat, 0.7), 44.4, 4.4, 1.9, fabric, 1.4))
  g.add(...range(17).map((i) => { const t = -1 + i / 8; return ball(0.42, gold, { x: t * 22, y: 46, z: 19.9 + 2.6 * Math.cos((t * PI) / 2) - 0.65 }, undefined, [6, 4]) }))
  for (const s of [-1, 1]) {
    const f = loft([[1.4, 0], [1.9, 1.6], [1.9, 4], [1.25, 5], [2.3, 36], [2.5, 40]].map(([h, y]): V3[] => [[h, y, h], [-h, y, h], [-h, y, -h], [h, y, -h]]), wood)
    f.position.set(s * 20.2, 0, 16.8)
    const b = bowLeg([[3.8, 0, 2.2], [1.9, 12, 2.4], [0.4, 26, 2.7], [0, 40, 3]], 0, -1, wood, 4)
    b.position.set(s * 17.2, 0, -18.4)
    g.add(f, b, rbox(3.2, 3.2, 0.5, gold, { x: s * 20.2, y: 40.2, z: 19.6 }, 0.2))
  }
  g.add(...[-1, 1].map((s) => rbox(1.6, 2.6, 34, wood, { x: s * 18.8, y: 15, z: -1.4, ry: s * 0.08 }, 0.4)), rbox(37, 2.6, 1.6, wood, { y: 15.2, z: -2 }, 0.4))
  // 靠背：盾形圈，从坐面后角两根弯柱托上来
  const back = at(0, 45, -19.4)
  back.rotation.x = -0.15
  const sh = mirrorHalf([[0, 6], ...smooth([[4, 7.4], [10, 12.6], [15.6, 20], [19, 30], [19.8, 40], [18.6, 46.4], [13, 46.2], [7, 48.6], [0, 51]], 32)])
  const ring = (k: number, z: number) => inset(sh, k).map(([x, y]): V3 => [x, y, z])
  const frame = faceSlab(sh, 2.6, wood, 0, [inset(sh, 2.7)], 0.5)
  back.add(frame, tube(ring(1.35, 1.4), 0.4, gold, { seg: 110, radial: 6, closed: true }))
  for (const s of [-1, 1]) back.add(cappedTube([[s * 17, -4, 0], [s * 16.4, 3, 0], [s * 14.4, 9, 0], [s * 13.6, 14, 0], [s * 14.6, 18.4, 0]], 1.5, wood, { seg: 20, radial: 10 }))
  // 肋：五根，从盾尖散开再收进上沿
  for (const [x, top] of [[-11.6, 45.4], [-5.8, 47.8], [0, 49.4], [5.8, 47.8], [11.6, 45.4]]) back.add(cappedTube([[x * 0.12, 8, 0], [x * 0.5, 17, 0], [x * 1.06, 28, 0], [x * 1.04, 38, 0], [x, top, 0]], 0.8, wood, { seg: 22, radial: 8 }))
  back.add(lathe([[0.001, 0], [1.6, 0], [0.9, 1.4], [2.6, 4.4], [2.8, 6.4], [1.6, 8], [2, 8.8], [0.001, 9.4]], gold, 18).translateY(24.6).translateZ(0), faceSlab(oval(3.4, 2.2, 0, 10.6, 24), 2.2, wood, 0.1, [], 0.4))
  for (const s of [-1, 1]) back.add(leaf(s * 1.4, 47.6, 1.2, s * 1.1, 5, 1.1, gold))
  back.add(ball(1.2, gold, { y: 48.6, z: 1.6 }, undefined, [10, 8]))
  g.add(back)
  return g
}

// ---------- 铁艺镂空挂钟：扁铁敲的两道圈，中间铆着一圈罗马数字，表心靠四根辐条撑住，看得见后面的墙 ----------

const IC = { r: 32, mount: 132 }
function ironClock(p: string[]) {
  const [iron, hands, wood] = p
  const g = new THREE.Group()
  const cy = IC.mount + IC.r
  const hoop = (r0: number, r1: number, t: number, c: string, z: number) => faceSlab(oval(r1, r1, 0, cy, 72), t, c, z, [oval(r0, r0, 0, cy, 72)], 0.2)
  g.add(hoop(29.6, IC.r, 1.4, iron, 0.4), hoop(18.4, 20, 1.2, iron, 0.4), hoop(7, 8.4, 1, iron, 0.4))
  g.add(romanRing(19.8, 10, 1.05, iron, 0.4, 0.8, cy))
  // 分钟刻：外圈上六十枚小铆钉
  g.add(bakeMeshes(range(60).map((i) => cylZ(i % 5 ? 0.35 : 0.7, 0.6, hands, Math.sin((i / 60) * PI * 2) * 30.8, cy + Math.cos((i / 60) * PI * 2) * 30.8, 1.3, 6)), hands))
  // 辐条 + 木表心
  for (const i of range(4)) { const a = ((i + 0.5) / 4) * PI * 2; g.add(rod3([Math.sin(a) * 3, cy + Math.cos(a) * 3, 0.4], [Math.sin(a) * 19, cy + Math.cos(a) * 19, 0.4], 0.5, iron, 8)) }
  g.add(cylZ(5.6, 2.4, wood, 0, cy, 0.4, 32), at(0, cy, 1.7, torus(4.8, 0.35, iron, {}, PI * 2, [6, 32])))
  g.add(hand(14.6, 1.5, 306, 2.2, hands, cy), hand(24, 1.2, 48, 2.7, hands, cy), cylZ(1.4, 1.6, iron, 0, cy, 2.6, 18))
  // 离墙的四只撑脚 + 表心后面的机芯盒
  for (const i of range(4)) { const a = ((i + 0.5) / 4) * PI * 2; g.add(cylZ(0.8, 2.6, iron, Math.sin(a) * 30.8, cy + Math.cos(a) * 30.8, -1.3, 10)) }
  g.add(cylZ(2.6, 2.4, iron, 0, cy, -1.6, 18))
  return at(0, 0, -0.3, g)
}

// ---------- 鹅颈搪瓷台灯：木底座、铸铁盘，一根鹅颈从后面弯过来，吊一只外色内白的搪瓷罩 ----------

function gooseLamp(p: string[]) {
  const [enamel, iron, wood] = p
  const g = new THREE.Group()
  const z0 = -8
  g.add(puck(10, 2.4, wood, { z: z0 }), lathe([[0.001, 0], [7.4, 0], [7.2, 1], [3.6, 2], [2.4, 3.4], [1.8, 6], [0.001, 6]], iron, 28).translateY(2.2).translateZ(z0))
  g.add(cappedTube([[0, 7, z0], [0, 20, z0], [0, 32, z0], [0, 39.6, z0 + 2.4], [0, 43.4, z0 + 8], [0, 42, z0 + 14.6], [0, 37, z0 + 17.4]], 0.9, iron, { seg: 48, radial: 10 }))
  g.add(cyl(1.5, 1.5, 1.6, wood, { y: 19, z: z0 }, 14))
  // 灯罩：外皮、卷边、白内胆一次车出来；往前仰一点
  const sh = at(0, 37.4, z0 + 17.2)
  sh.rotation.x = -0.24
  sh.add(cyl(1.7, 2, 3.4, iron, { y: -2.6 }, 18), lathe([[1.6, -3], [3.2, -3.7], [5, -5.8], [10.3, -10.6], [11, -11], [11.2, -10.6], [10.6, -10], [5.4, -5.2], [3.6, -3], [1.6, -2.2]], enamel, 36), lathe([[1.4, -3.05], [3.16, -3.8], [4.96, -5.9], [10.2, -10.66], [10.3, -10.55], [5.04, -5.75], [3.24, -3.65], [1.4, -2.9]], '#fbf8f0', 36))
  sh.add(cyl(1.3, 1.3, 2.4, DARK, { y: -5 }, 14), litOutlined(ball(2.5, '#ffe7b0', { y: -7 }, undefined, [16, 12]), '#ffe7b0', 0.9))
  g.add(sh)
  // 旋钮开关、布包线
  g.add(cylZ(0.8, 2, wood, 0, 3.8, z0 + 7, 12), cappedTube([[0, 1, z0 - 9], [1, 0.45, z0 - 10.4], [4, 0.45, z0 - 10.6], [8, 0.45, z0 - 8.6]], 0.4, DARK, { seg: 18, radial: 6 }))
  return g
}
const DARK = '#3b3835'

// ---------- 箭背餐椅：四根扁扁的箭形背条，厚木坐面挖出坐窝，四条竹节旋木腿外撇，底下一圈横档 ----------

function arrowChair(p: string[]) {
  const [paint, seatC] = p
  const g = new THREE.Group()
  // 坐面：前宽后窄，前沿圆、面上微凹
  const o: V2[] = [[-18.6, -19], [18.6, -19], ...smooth([[20.4, -8], [22.4, 6], [22, 16], [17, 20.4], [8, 21]], 12), ...smooth([[8, 21], [17, 20.4], [22, 16], [22.4, 6], [20.4, -8]], 12).reverse().map(([x, z]): V2 => [-x, z]).reverse()]
  const R = (n: number, y: number) => shrink(o, n).map(([x, z]): V3 => [x, y, z])
  g.add(loft([R(3, 40.4), R(0.6, 42.4), R(0, 43.6), R(0.5, 44.7), R(1.6, 45), R(5, 44.7), R(9, 44.1)], seatC))
  const bamboo: V2[] = [[0.001, 0], [1.2, 0], [1.5, 0.1], [1.7, 0.26], [1.3, 0.3], [1.75, 0.34], [2, 0.56], [1.4, 0.62], [2, 0.67], [1.8, 0.84], [1.3, 0.97], [1.3, 1], [0.001, 1]]
  const leg = (s: number, z: number): [V3, V3] => [[s * (z > 0 ? 21 : 20), 0, z > 0 ? 20 : -22], [s * 14.6, 41.4, z > 0 ? 13.6 : -13.4]]
  const on = ([a, b]: [V3, V3], y: number): V3 => { const t = y / b[1]; return [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t] }
  const rung: V2[] = [[0.001, 0], [0.8, 0], [1.1, 0.2], [1.5, 0.5], [1.1, 0.8], [0.8, 1], [0.001, 1]]
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) g.add(spindle(...leg(s, z), bamboo, paint))
    g.add(spindle(on(leg(s, -1), 16), on(leg(s, 1), 16), rung, paint, 12))
  }
  g.add(spindle(on(leg(-1, 1), 20), on(leg(1, 1), 20), rung, paint, 12), spindle(on(leg(-1, -1), 20), on(leg(1, -1), 20), rung, paint, 12))
  // 靠背：两根柱往后仰，顶上一块宽搭脑，中间四根箭形条
  const back = at(0, 43.6, -16.6)
  back.rotation.x = -0.19
  for (const s of [-1, 1]) back.add(spindle([s * 15.6, -0.6, 0], [s * 19, 42, 0], [[0.001, 0], [1.2, 0], [1.6, 0.16], [1.2, 0.24], [1.7, 0.3], [1.5, 0.7], [1.2, 0.98], [0.001, 1]], paint))
  back.add(faceSlab(mirrorHalf([[0, 34.6], ...smooth([[10, 34.6], [20, 35.4], [21.6, 38.6], [20.4, 42], [10, 43.8], [0, 44.2]], 20)]), 1.8, paint, 0.3, [], 0.5))
  for (const [x0, x1] of [[-10, -12], [-3.4, -4.1], [3.4, 4.1], [10, 12]]) {
    const q = at(x0, 0, 0, faceSlab(mirrorHalf([[0, -0.4], [0.7, -0.4], [0.75, 11], [1, 15], [2.1, 21], [2.2, 24], [1, 27.4], [0.8, 35.4], [0, 35.4]]), 1, paint, 0, [], 0.2))
    q.rotation.z = -Math.atan2(x1 - x0, 35)
    back.add(q)
  }
  g.add(back)
  return g
}

// ---------- 铁皮食品柜：高脚方腿柜，一对门各镶三块冲孔铁皮（圆里一颗星），下面一只长抽屉 ----------

const PS = { w: 90, d: 40, h: 148, z: 17 }
const PS_SH = [77, 108]
/** 冲孔铁皮：w × h 的薄板，孔是压下去的小圆点，拼成圆圈套六角星、四角各一撮 */
function punched(w: number, h: number, x: number, y: number, z: number, tin: string) {
  const r = Math.min(w, h) / 2 - 1.8
  const pol = (a: number, k: number): V2 => [Math.sin(a) * k, Math.cos(a) * k]
  const ring = range(32).map((i) => pol((i / 32) * PI * 2, r))
  // 六角星：十二条边，每条边上三个孔
  const star = range(12).flatMap((i) => {
    const [a, b] = [i, i + 1].map((k) => pol((k / 12) * PI * 2, k % 2 ? r * 0.44 : r - 1.8))
    return [0, 1 / 3, 2 / 3].map((t): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
  })
  const corner = [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => [[1.6, 1.6], [3.8, 1.6], [1.6, 3.8]].map(([a, b]): V2 => [sx * (w / 2 - a), sy * (h / 2 - b)])))
  const hole = (k: number) => ([a, b]: V2) => { const m = new THREE.Mesh(new THREE.CircleGeometry(k, 6)); m.position.set(a, h / 2 + b, 0.23); return m }
  return at(x, y, z, tagMat(rbox(w, h, 0.4, tin, {}, 0.1), 'metal'), bakeMeshes([...[...ring, ...corner].map(hole(0.34)), ...[...star, [0, 0] as V2].map(hole(0.62))], shade(tin, -0.32)))
}
function pieSafe(p: string[]) {
  const [paint, tin, wood, iron] = p
  const g = new THREE.Group()
  const inner = shade(paint, 0.05)
  const dk = shade(paint, -0.05)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(4.6, 145, 4.6, paint, { x: sx * 41.4, z: sz * 16.2 }, 0.5))
  g.add(hollow(80, 119, 33.6, paint, { y: 26 }, 1.6, inner), rbox(76.9, 1.4, 31.6, paint, { y: 43.6, z: 0.8 }, 0.3), ...PS_SH.map((y) => rbox(76.9, 1.4, 30, inner, { y: y - 1.4, z: -0.4 }, 0.3)))
  // 侧面：框里两块嵌板；下沿牙板
  for (const s of [-1, 1]) g.add(...[[30, 50], [84, 56]].map(([y, h]) => sideSlab([[-12.4, y], [12.4, y], [12.4, y + h], [-12.4, y + h]], 0.8, dk, s * 40.2, { bevel: 0.3 })), sideSlab(kunmen(14.2, 26.6, 5), 1.4, paint, s * 41.4))
  g.add(faceSlab(mirrorHalf([[0, 23], ...smooth([[16, 22.6], [28, 23.4], [34, 20.4], [39.4, 19]], 12), [39.4, 27]]), 1.4, paint, 15.8))
  g.add(...[-20, 0, 20].map((x) => rbox(1.2, 115, 0.6, dk, { x, y: 28, z: -17 }, 0.2)))
  // 抽屉
  g.add(drawerOf([rbox(77, 14.6, 1.4, paint, { y: 28.2, z: PS.z + 0.6 }, 0.5), rbox(71, 10.4, 0.5, dk, { y: 30.3, z: PS.z + 1.4 }, 0.2), ...[-20, 20].flatMap((k) => [cylZ(0.7, 1.4, iron, k, 35.4, PS.z + 2, 10), ball(1.5, wood, { x: k, y: 35.4, z: PS.z + 3 }, [1, 1, 0.75], [12, 8])])], -38.2, 38.2, 27.8, 15.4, PS.z - 0.1, 30, inner))
  // 门：两根边梃、四根横档夹三块铁皮
  for (const s of [-1, 1]) {
    const [cx, w, y0, h] = [s * 19.35, 38.3, 45.4, 97]
    const zc = PS.z + 0.75
    const cell = (h - 4.4 * 4) / 3
    const parts: THREE.Object3D[] = [...[-1, 1].map((k) => rbox(4.4, h, 1.4, paint, { x: cx + k * (w / 2 - 2.2), y: y0, z: zc }, 0.4)), ...range(4).map((i) => rbox(w - 8.4, 4.4, 1.3, paint, { x: cx, y: y0 + i * (cell + 4.4), z: zc }, 0.4)), ...range(3).map((i) => punched(w - 8, cell + 0.6, cx, y0 + 4.1 + i * (cell + 4.4), zc, tin))]
    parts.push(...[14, 80].map((y) => rbox(1, 5, 0.6, iron, { x: s * 37.9, y: y0 + y, z: zc + 0.8 }, 0.2)))
    if (s > 0) parts.push(rbox(2.6, 6, 0.4, iron, { x: 2.4, y: 92, z: zc + 0.8 }, 0.2), cylZ(0.5, 1.4, iron, 2.4, 95, zc + 1.4, 8), rbox(4.6, 1.2, 0.8, wood, { x: 2.2, y: 94.4, z: zc + 2.2 }, 0.3))
    g.add(swingDoor(parts, s * 38.5, PS.z + 1.4, s > 0 ? 'right' : 'left', (96 * PI) / 180))
  }
  // 顶：线脚 + 盖板 + 后沿矮挡板
  g.add(rbox(87, 1.4, 37, dk, { y: 143.8 }, 0.4), rbox(PS.w, 3, PS.d, wood, { y: 145 }, 0.8))
  return g
}
const PS_SURFS: SurfaceDef[] = [
  drawerLv(-38.2, 38.2, 27.8, 15.4, PS.z - 0.1, 30),
  ...[[45, 29], [PS_SH[0], 28], [PS_SH[1], 32]].map(([y, h]): SurfaceDef => ({ y, h, inside: true, shape: [rectPoly(-37.4, -14.6, 37.4, 13.4)] })),
  { y: PS.h, h: 50, shape: [rectPoly(-43, -18, 43, 18)] },
]

// ---------- 素材表 ----------

const WOODS: Pal[] = [
  ['chinese', [CN.rosewood, '#532b1f', CN.brass, CN.celadon]],
  ['chinese', ['#a5653f', CN.rosewood, CN.brass, '#f1f3f0']],
  ['chinese', [CN.walnut, '#473026', CN.brass, '#8fa9a0']],
  ['chinese', ['#b98a5a', '#8f6238', '#8c7a4c', '#5f7480']],
]
const CLOCK_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#f6efe0', CN.lacquer, CN.brass]],
  ['chinese', ['#a5653f', CN.ivory, CN.jade, CN.brass]],
  ['chinese', [CN.walnut, '#efe6d4', '#3d4f63', CN.brass]],
  ['chinese', [CN.lacquer, '#f7efdc', '#d9b45a', CN.brass]],
]
const LAMP_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#ffe9bf', CN.brass, CN.lacquer]],
  ['chinese', ['#a5653f', '#fdf0d2', CN.brass, CN.jade]],
  ['chinese', [CN.walnut, '#ffd9a8', CN.brass, '#3d4f63']],
  ['japanese', [J.wood, '#fff0d0', '#8d9296', J.ai]],
]
const ZEN_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#d9c08c', '#d8cdb8']],
  ['chinese', ['#a5653f', '#dcc697', CN.celadon]],
  ['chinese', [CN.walnut, '#cfb684', '#5d6f7f']],
  ['chinese', ['#b98a5a', '#e3d1a6', '#b56b52']],
  ['japanese', [J.wood, J.tatami, J.ai]],
]
const ROLL_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#b57a4a', CN.brass]],
  ['chinese', ['#a5653f', '#e0b98a', CN.brass]],
  ['chinese', [CN.walnut, '#a5653f', CN.brass]],
  ['chinese', [CN.lacquer, '#3a2a24', CN.brass]],
]
const CARTEL_PALS: Pal[] = [
  ['classic', [CL.gold, CL.ivory, '#fbf6ea']],
  ['classic', [CL.gold, '#7a4a30', '#fbf6ea']],
  ['classic', [CL.gold, CL.blue, '#fbf6ea']],
  ['classic', ['#e6cf96', CL.wine, '#f7efdf']],
]
const BERGERE_PALS: Pal[] = [
  ['classic', [CL.blue, CL.ivory, CL.gold]],
  ['classic', [CL.wine, '#7a4a30', CL.gold]],
  ['classic', [CL.sage, CL.ivory, CL.gold]],
  ['classic', [CL.cream, CL.gold, '#e6cf96']],
  ['classic', [CL.navy, '#5e3a28', CL.gold]],
]
const SIDE_PALS: Pal[] = [
  ['classic', ['#7a4a30', '#ece5da', CL.gold]],
  ['classic', [CL.ivory, '#d9cfc2', CL.gold]],
  ['classic', [CL.sage, '#f1ece4', CL.gold]],
  ['classic', [CL.navy, '#e6ddd0', CL.gold]],
]
const SHIELD_PALS: Pal[] = [
  ['classic', ['#7a4a30', CL.cream, CL.gold]],
  ['classic', [CL.ivory, CL.blue, CL.gold]],
  ['classic', ['#5e3a28', CL.wine, CL.gold]],
  ['classic', [CL.cream, CL.sage, CL.gold]],
]
const IRON_PALS: Pal[] = [
  ['farmhouse', [F.iron, '#6b655c', F.oak]],
  ['farmhouse', ['#e9e4d9', F.iron, F.oak]],
  ['farmhouse', ['#8a6a4a', F.iron, '#6f5238']],
  ['industrial', ['#4d5056', '#b5774d', '#8b6a4a']],
]
const GOOSE_PALS: Pal[] = [
  ['farmhouse', [F.barn, F.iron, F.oak]],
  ['farmhouse', [F.sage, '#8d8f90', F.oak]],
  ['farmhouse', [F.white, F.iron, '#a97a4c']],
  ['farmhouse', [F.navy, F.iron, F.oak]],
]
const ARROW_PALS: Pal[] = [
  ['farmhouse', [F.white, F.oak]],
  ['farmhouse', [F.sage, '#a97a4c']],
  ['farmhouse', ['#a97a4c', '#a97a4c']],
  ['farmhouse', [F.iron, F.oak]],
  ['farmhouse', [F.barn, '#9c7145']],
]
const PIE_PALS: Pal[] = [
  ['farmhouse', [F.white, '#aab0b3', F.oak, F.iron]],
  ['farmhouse', [F.sage, '#b9bcb8', F.oak, F.iron]],
  ['farmhouse', [F.butter, '#a9a69c', '#9c7145', F.iron]],
  ['farmhouse', [F.barn, '#a7a9aa', '#a97a4c', F.iron]],
]
const DINING_SEAT: Partial<AssetDef> = { type: 'dining-chair', tags: ['chair', 'dining-seat', 'seat', 'multi-ok'] }

export const HERITAGE_MORE: AssetDef[] = [
  define('hm2-cn-clock', '花窗挂钟', 'deco', [FC.w, 5.2, FC.h], CLOCK_PALS, windowClock, { type: 'clock', tags: ['clock', 'decor'], mats: ['wood', 'ceramic', 'fabric', 'metal'], mount: FC.mount }),
  define('hm2-cn-scholar-lamp', '灯挂书灯', 'lighting', [32, 15, 47.6], LAMP_PALS, fitBuild(scholarLamp), { prop: true, type: 'desk-lamp', tags: ['lamp', 'light', 'table-lamp'], mats: ['wood', 'fabric', 'metal', 'fabric'] }),
  fronted(0.2, 'hm2-cn-tea-cabinet', '壸门茶水柜', 'dining', [TC.w, TC.d, 117.6], WOODS, teaCabinet, { type: 'cabinet', tags: ['cabinet', 'spot-dining'], mats: ['wood', 'wood', 'metal', 'ceramic'], surfaces: TC_SURFS, openable: true }),
  define('hm2-cn-zen-chair', '禅椅', 'living', [72, 62, 84], ZEN_PALS, zenChair, { type: 'armchair', tags: ['chair', 'seat', 'spot-living'], mats: ['wood', 'fabric', 'fabric'] }),
  define('hm2-cn-roller-stool', '滚轴脚踏', 'living', [60, 24.8, 18.5], ROLL_PALS, rollerStool, { type: 'stool', tags: ['multi-ok'], mats: ['wood', 'wood', 'metal'] }),
  fronted(0.8, 'hm2-cn-shelf', '圈口架格', 'storage', [QK.w, QK.d, QK.h], WOODS, openShelf, { type: 'bookshelf', tags: ['cabinet', 'high-ok', 'hobby:reading', 'multi-ok', 'open-shelf'], mats: ['wood', 'wood', 'metal'], surfaces: QK_SURFS, openable: true }),
  define('hm2-cl-cartel-clock', '卡特尔壁钟', 'deco', [34.8, 8.8, 75], CARTEL_PALS, cartelClock, { type: 'clock', tags: ['clock', 'decor'], mats: ['metal', 'paint', 'ceramic'], mount: KC.mount }),
  define('hm2-cl-bergere', '贝杰尔扶手椅', 'living', [64.3, 67.2, 85.5], BERGERE_PALS, fitBuild(bergere), { type: 'armchair', tags: ['chair', 'seat'], mats: ['fabric', 'wood', 'metal'] }),
  fronted(1, 'hm2-cl-sideboard', '弧端餐边柜', 'dining', [145.8, 42.6, DS2.top], SIDE_PALS, bowSideboard, { type: 'cabinet', tags: ['cabinet'], mats: ['wood', 'stone', 'metal'], surfaces: DS2_SURFS, openable: true }),
  define('hm2-cl-shield-chair', '盾背餐椅', 'dining', [46.8, 50.8, 95.5], SHIELD_PALS, fitBuild(shieldChair), { ...DINING_SEAT, mats: ['wood', 'fabric', 'metal'] }),
  define('hm2-fh-iron-clock', '铁艺镂空挂钟', 'deco', [IC.r * 2, 6.2, IC.r * 2], IRON_PALS, ironClock, { type: 'clock', tags: ['clock', 'decor'], mats: ['metal', 'metal', 'wood'], mount: IC.mount }),
  define('hm2-fh-desk-lamp', '鹅颈搪瓷台灯', 'lighting', [22.4, 41.6, 44.4], GOOSE_PALS, fitBuild(gooseLamp), { prop: true, type: 'desk-lamp', tags: ['lamp', 'light', 'table-lamp'], mats: ['ceramic', 'metal', 'wood'] }),
  define('hm2-fh-arrow-chair', '箭背餐椅', 'dining', [45.3, 46.8, 87.4], ARROW_PALS, fitBuild(arrowChair), { ...DINING_SEAT, mats: ['paint', 'wood'] }),
  fronted(1.1, 'hm2-fh-pie-safe', '铁皮食品柜', 'dining', [PS.w, PS.d, PS.h], PIE_PALS, pieSafe, { type: 'cabinet', tags: ['cabinet', 'spot-dining'], mats: ['paint', 'metal', 'wood', 'metal'], surfaces: PS_SURFS, openable: true }),
]
