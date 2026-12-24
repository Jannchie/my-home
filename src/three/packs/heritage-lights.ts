// 新中式、欧式古典、美式乡村的灯和墙面件（hl- 前缀）：壁灯、书桌灯（这三种风格原来各只有一两款自己的），
// 以及壁镜、壁挂搁架、挂屏、挂盘、挂毯、壁炉饰架。画面都是自己画的抽象图案。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, markMirror, puck, rbox, shade, torus } from '../toon'
import { C, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { PI, bakeMeshes, cappedTube, clearMat, cylX, cylZ, fitBuild, fitWall, lathe, litOutlined, mesh, noOutline, rod3, sideSlab, tube, type V2, type V3 } from '../geo'
import { tagMat } from '../mats'
import { CL, CN, F, define, type Build, type Pal } from '../packkit'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const FLAME = '#ffe0a0'
const CRYSTAL = '#bcd9f0'
const GLASS = '#b9d6dc'

/** 挪到位的小组合 */
function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  g.position.set(x, y, z)
  return g
}
/** 壁挂件：背面贴到 -d/2，最低点落在 mount */
const wall = (build: (p: string[]) => THREE.Object3D, mount: number, d: number): Build => (p) => fitWall(build(p), mount, d)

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
/** 一片叶子：从 (x, y) 往角度 a（弧度，0 朝上、顺时针）伸出长 l */
const leaf = (x: number, y: number, z: number, a: number, l: number, w: number, color: string) =>
  at(x, y, z, ball(1, color, { y: l * 0.5 }, [w, l * 0.56, 0.9], [8, 6]), box(w * 0.3, l * 0.7, 0.4, shade(color, -0.1), { y: l * 0.14, z: 0.75 })).rotateZ(-a)
/** 车旋件：轮廓先过一遍平滑曲线，鼓肚、收腰是圆的 */
const turned = (pts: V2[], color: string, seg = 24, n = pts.length * 3) => lathe(smooth(pts, n).map(([r, y]): V2 => [Math.max(0.001, r), y]), color, seg)
/** 流苏：线、结、穗子，挂点在 (x, y, z)，总长 l */
function tassel(x: number, y: number, z: number, l: number, color: string, brass: string) {
  const s = l * 0.6
  return at(x, y - l, z,
    lathe([[0.001, 0], [1.3, 0], [1.05, s * 0.6], [0.7, s * 0.94], [0.001, s]], color, 12),
    bakeMeshes(range(7).map((i) => { const a = (i / 7) * PI * 2; return box(0.26, s * 0.7, 0.26, color, { x: Math.sin(a) * 1.15, y: 0.05, z: Math.cos(a) * 1.15 }) }), shade(color, -0.1)),
    cyl(0.85, 0.85, 0.8, brass, { y: s - 0.6 }, 12), ball(0.95, color, { y: s + 0.8 }, undefined, [10, 8]), rod3([0, s + 1, 0], [0, l, 0], 0.22, color, 6))
}
/** 蜡烛形灯泡：底在 y */
const flame = (x: number, y: number, z: number, k = 1) => litOutlined(lathe([[0.001, 0], [0.6, 0.1], [1, 1.1], [0.85, 2.1], [0.4, 3.2], [0.001, 4]].map(([r, h]): V2 => [r * k, h * k]), FLAME, 14).translateX(x).translateY(y).translateZ(z), FLAME, 0.9)
/** 百褶灯罩：上下口半径 rt / rb、高 h，n 道褶，有厚度（里外两面都看得到），底在 y = 0 */
function pleated(rt: number, rb: number, h: number, n: number, color: string, k = 0.55) {
  const t = 0.35
  const geo = new THREE.LatheGeometry([[rb - t, 0], [rb, 0], [rt, h], [rt - t, h], [rb - t, 0]].map(([r, y]) => new THREE.Vector2(r, y)), n * 2)
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const seg = Math.floor(i / 5) % (n * 2)
    if (seg % 2) { const r = Math.hypot(pos.getX(i), pos.getZ(i)); const q = (r - r * 0.05) / r; pos.setX(i, pos.getX(i) * q); pos.setZ(i, pos.getZ(i) * q) }
  }
  const flat = geo.toNonIndexed()
  flat.computeVertexNormals()
  return tagMat(litOutlined(mesh(flat, color), color, k), 'fabric')
}
/** 水晶坠：一粒小珠接一枚棱形长坠，挂点 (x, y, z)，长 l；返回的零件交给 crystals() 合成一个网格 */
function drop(x: number, y: number, z: number, l: number, w: number): THREE.Mesh[] {
  const oct = (r: number, h: number, cy: number) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1)); m.scale.set(r, h / 2, r); m.position.set(x, cy, z); return m }
  return [oct(w * 0.55, l * 0.3, y - l * 0.14), oct(w, l * 0.76, y - l * 0.62)]
}
const crystals = (parts: THREE.Mesh[], color: string) => { const m = clearMat(bakeMeshes(parts, color), color, 0.85); m.castShadow = false; return tagMat(m, 'glass') }

// ---------- 画轴壁灯：木背板上下各挑一只短臂，夹着一筒像画轴的绢罩，罩上一枝墨梅，下面垂流苏 ----------

function scrollWall(p: string[]) {
  const [wood, silk, brass, ink] = p
  const g = new THREE.Group()
  const lz = 8
  const cusp = mirrorHalf([[0, 0], [2.2, 0], [2.2, 1.2], [4.4, 1.2], [4.4, 40.8], [2.2, 40.8], [2.2, 42], [0, 42]])
  g.add(faceSlab(cusp, 1.6, wood, 0, [], 0.3), rbox(6, 34, 0.6, shade(wood, -0.07), { y: 4, z: 0.8 }, 0.2))
  for (const y of [4, 36.4]) g.add(rbox(2.4, 1.6, lz + 0.6, wood, { y, z: lz / 2 + 0.3 }, 0.4), cylZ(1.7, 0.5, brass, 0, y + 0.8, 1.2, 18))
  // 罩：上下木盖、铜箍、一筒绢
  g.add(litOutlined(cyl(4.5, 4.5, 28, silk, { y: 7, z: lz }, 32), silk, 0.6))
  for (const [y, b] of [[5.4, 7], [34.8, 34]] as const) g.add(cyl(5.1, 5.1, 1.8, wood, { y, z: lz }, 32), cyl(4.8, 4.8, 0.9, brass, { y: b, z: lz }, 32))
  // 轴头
  g.add(lathe([[0.001, 0], [1.4, 0], [1.9, 1], [1.5, 2.2], [1, 2.6], [0.001, 2.6]], wood, 18).translateY(37.8).translateZ(lz), lathe([[0.001, 0], [1.1, 0.2], [1.8, 1.4], [1.4, 2.4], [0.001, 2.4]], wood, 18).translateY(1.8).translateZ(lz))
  // 墨梅：枝条贴着圆筒走
  const on = (deg: number, y: number, r = 4.5): V3 => [Math.sin((deg * PI) / 180) * r, y, lz + Math.cos((deg * PI) / 180) * r]
  const twig = (pts: V2[], r: number) => tube(pts.map(([a, y]) => on(a, y)), r, ink, { seg: 20, radial: 6 })
  g.add(twig([[-78, 9], [-52, 13], [-34, 19], [-12, 22], [4, 27.6], [26, 31.6]], 0.34), twig([[-34, 19], [-26, 25], [-34, 30.4]], 0.24), twig([[-12, 22], [14, 21], [34, 16.6], [52, 16]], 0.24), twig([[14, 21], [36, 23.6], [56, 22.6]], 0.18))
  for (const [a, y] of [[-30, 27.4], [-35, 31], [12, 28.8], [28, 32.2], [2, 23.4], [37, 18.4], [54, 17.4], [44, 24.8], [-44, 16.6]]) {
    g.add(bakeMeshes(range(5).map((i) => { const t = (i / 5) * PI * 2; const [x, yy, z] = on(a + Math.cos(t) * 9, y + Math.sin(t) * 0.72, 4.5); return ball(0.5, brass, { x, y: yy, z }, undefined, [6, 4]) }), '#c9483c'))
  }
  g.add(tassel(0, 2, lz, 11, '#b8352b', brass))
  return g
}

// ---------- 双头水晶壁灯：鎏金椭圆背板，两条 S 形臂托着玻璃碟和烛形灯，碟沿挂一圈水晶坠，珠串从顶上垂到两边 ----------

function crystalWall(p: string[]) {
  const [gold, panel, candle] = p
  const g = new THREE.Group()
  const cr: THREE.Mesh[] = []
  g.add(faceSlab(oval(5, 9, 0, 14, 36), 1.6, gold, 0, [], 0.4), faceSlab(oval(3.6, 7.4, 0, 14, 36), 0.8, panel, 0.9, [], 0.2), ball(1.5, gold, { y: 14, z: 1.8 }, [1, 1, 0.8]))
  g.add(...[-1, 0, 1].map((i) => leaf(i * 1.2, 21.6, 0.4, i * 0.75, 6.4 - Math.abs(i) * 1.2, 1.2, gold)), ...[-1, 1].map((s) => leaf(s * 1.4, 6, 0.4, PI - s * 0.6, 4.4, 1.1, gold)))
  for (const s of [-1, 1]) {
    const [x, y, z] = [s * 11, 16, 9.6]
    g.add(cappedTube([[s * 1, 13, 1.4], [s * 3.4, 8.6, 4], [s * 7.6, 7.4, 7.6], [s * 11, 10.4, 9.6], [x, y, z]], 0.65, gold, { seg: 28, radial: 8 }))
    g.add(cappedTube([[s * 5.4, 7.6, 5.8], [s * 6.4, 10.4, 6.4], [s * 8.2, 10.8, 7.6], [s * 8, 9.2, 7.8]], 0.4, gold, { seg: 14, radial: 6 }))
    // 玻璃碟 + 铜杯 + 烛管
    g.add(tagMat(clearMat(lathe([[0.001, 0], [2, 0], [4.4, 1], [4.6, 1.4], [4.2, 1.5], [1.9, 0.6], [0.001, 0.6]], CRYSTAL, 24).translateX(x).translateY(y - 0.4).translateZ(z), CRYSTAL, 0.85), 'glass'))
    g.add(lathe([[0.001, 0], [1.6, 0], [1.2, 0.8], [1.9, 2], [1.9, 2.4], [0.001, 2.4]], gold, 18).translateX(x).translateY(y).translateZ(z), cyl(1.15, 1.15, 7, candle, { x, y: y + 2.2, z }, 16), flame(x, y + 9.1, z))
    for (const i of range(7)) { const a = (i / 7) * PI * 2 + 0.2; const [dx, dz] = [Math.sin(a) * 4.3, Math.cos(a) * 4.3]; cr.push(...drop(x + dx, y + 0.9, z + dz, 4.8, 0.72)) }
    // 珠串
    const chain = (t: number): V3 => [s * (0.8 + 9.4 * t), 25 - 7.4 * t - Math.sin(t * PI) * 3.4, 1 + 7.4 * t]
    g.add(tube(range(9).map((i) => chain(i / 8)), 0.12, gold, { seg: 18, radial: 5 }))
    for (const i of range(9)) { const [bx, by, bz] = chain((i + 0.5) / 9); const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5)); m.position.set(bx, by, bz); cr.push(m) }
  }
  cr.push(...drop(0, 4.6, 1.6, 8.4, 1.3))
  g.add(rod3([0, 6.4, 1], [0, 4, 1.6], 0.25, gold, 6), crystals(cr, CRYSTAL))
  return g
}

// ---------- 白铁反光壁灯：放射压纹的圆铁盘当反光板，下面半圆小托盘上立一支烛形灯，外面罩玻璃筒 ----------

function tinWall(p: string[]) {
  const [tin, rim, candle] = p
  const g = new THREE.Group()
  const cy = 22
  g.add(faceSlab(mirrorHalf([[0, 0], ...smooth([[2.6, 0.2], [4, 2], [4.2, 6], [3.2, 12], [3.2, 18]], 12), [0, 18]]), 0.9, tin, 0, [], 0.2))
  // 反光盘：浅碟，沿口卷边，里面一圈放射压纹
  const dish = lathe([[0.001, 0], [8.4, 0], [10.8, 1.9], [10.6, 2.3], [8.2, 0.7], [0.001, 0.7]], tin, 40)
  dish.rotation.x = PI / 2
  g.add(at(0, cy, -0.4, dish, torus(10.8, 0.45, rim, { z: 2 }, PI * 2, [8, 40])))
  g.add(bakeMeshes(range(28).map((i) => { const a = (i / 28) * PI * 2; return rod3([Math.sin(a) * 3.2, cy + Math.cos(a) * 3.2, 0.3], [Math.sin(a) * 8, cy + Math.cos(a) * 8, 0.3], 0.28, tin, 6) }), shade(tin, 0.05)), cylZ(2.2, 0.8, rim, 0, cy, 0.5, 20))
  // 托盘 + 撑脚
  const z = 6.8
  g.add(lathe([[0.001, 0], [5, 0], [5.6, 1.5], [5.2, 1.7], [4.7, 0.6], [0.001, 0.6]], tin, 28).translateY(3).translateZ(z), torus(5.4, 0.3, rim, { y: 4.6, z, rx: PI / 2 }, PI * 2, [6, 28]))
  g.add(rbox(2.4, 0.7, 6, tin, { y: 2.6, z: 3 }, 0.2), cappedTube([[0, 1, 0.4], [0, 0.9, 3.2], [0, 2.9, 5.4]], 0.45, rim, { seg: 12, radial: 6 }))
  g.add(lathe([[0.001, 0], [1.9, 0], [1.4, 0.6], [1.7, 2.4], [0.001, 2.4]], rim, 18).translateY(3.5).translateZ(z), cyl(1.2, 1.2, 10, candle, { y: 5.6, z }, 16), flame(0, 15.5, z, 1.25))
  // 玻璃筒：有厚度，上口一圈磨边
  g.add(tagMat(clearMat(lathe([[3, 0], [3.3, 0], [4, 5], [3.2, 12], [3.2, 18.6], [2.9, 18.6], [2.9, 12], [3.7, 5], [3, 0]], GLASS, 28).translateY(3.5).translateZ(z), GLASS, 0.4), 'glass'), torus(3.05, 0.2, shade(GLASS, 0.08), { y: 22.1, z, rx: PI / 2 }, PI * 2, [6, 28]), torus(3.4, 0.35, rim, { y: 4.1, z, rx: PI / 2 }, PI * 2, [6, 28]))
  // 顶上的挂孔片：背后一根铁条连到盘背
  g.add(rbox(2, 9, 0.8, tin, { y: cy + 2.6 }, 0.2), faceSlab(oval(1.8, 1.8, 0, cy + 12.2, 18), 0.8, tin, 0, [oval(0.6, 0.6, 0, cy + 12.8, 12)], 0.15))
  return g
}

// ---------- 折扇灯屏：红木小座上立一面打开的折扇，扇面透光，上面几重淡墨的山和一轮日 ----------

function fanLamp(p: string[]) {
  const [wood, silk, brass, ink] = p
  const g = new THREE.Group()
  const [cy, r0, r1, half] = [8.6, 9, 21.6, 62]
  const pol = (deg: number, r: number): V2 => [Math.sin((deg * PI) / 180) * r, cy + Math.cos((deg * PI) / 180) * r]
  const sector = (a: number, ra: number, rb: number, n = 28): V2[] => [...range(n + 1).map((i) => pol(-a + (i / n) * a * 2, rb)), ...range(n + 1).map((i) => pol(a - (i / n) * a * 2, ra))]
  g.add(tagMat(litOutlined(faceSlab(sector(half, r0, r1), 1.2, silk, 0, [], 0.1), silk, 0.6), 'fabric'))
  // 扇面上下沿包边
  for (const [a, b] of [[r0 - 0.4, r0 + 0.6], [r1 - 0.6, r1 + 0.4]]) g.add(faceSlab(sector(half, a, b), 1.7, wood, 0, [], 0.2))
  // 扇骨：前后各一层细条，两边两根大骨
  for (const i of range(11)) {
    const a = -half + 0.6 + (i / 10) * (half * 2 - 1.2)
    const big = i === 0 || i === 10
    const [x0, y0] = pol(a, 0.4)
    const [x1, y1] = pol(a, r1 + (big ? 0.6 : 0))
    if (big) g.add(rod3([x0, y0, 0], [x1, y1, 0], 1, wood, 10))
    else for (const z of [-0.75, 0.75]) g.add(rod3([x0, y0, z], [x1, y1, z], 0.26, wood, 6))
  }
  // 山：三重，越远越淡；两面都有
  const hill = (lo: number, f: (d: number) => number, c: string, z: number) => faceSlab([...range(33).map((i) => pol(-half + 2 + (i / 32) * (half * 2 - 4), f(i / 32))), ...range(17).map((i) => pol(half - 2 - (i / 16) * (half * 2 - 4), lo))], 0.2, c, z, [], 0)
  for (const s of [-1, 1]) {
    g.add(hill(r0 + 0.5, (t) => 15 + 2.4 * Math.sin(t * 7 + 0.6) + 0.8 * Math.sin(t * 17), '#dccba6', s * 0.56))
    g.add(hill(r0 + 0.5, (t) => 12.6 + 1.9 * Math.sin(t * 9 + 3) + 0.5 * Math.sin(t * 23), ink, s * 0.62))
    g.add(cylZ(1.5, 0.24, '#d0573f', ...pol(22, 18.6), s * 0.58, 24))
  }
  // 扇轴 + 座
  g.add(cylZ(1.7, 4.2, brass, 0, cy, 0, 20), ball(0.8, brass, { y: cy, z: 2.2 }, [1, 1, 0.6]), ball(0.8, brass, { y: cy, z: -2.2 }, [1, 1, 0.6]))
  for (const s of [-1, 1]) g.add(faceSlab(mirrorHalf([[0, 2.4], ...smooth([[5.6, 2.4], [5, 4], [3, 5], [2.6, 7.6], [2.3, cy + 0.6], [1.4, cy + 2]], 14), [0, cy + 2.2]]), 1, wood, s * 1.7, [], 0.2))
  g.add(rbox(24, 1.8, 9.6, wood, { y: 1.4 }, 0.6), rbox(22, 0.7, 7.8, shade(wood, -0.07), { y: 0.9 }, 0.2), ...[-1, 1].map((s) => rbox(3, 1.2, 9, wood, { x: s * 9 }, 0.4)))
  g.add(cylZ(0.55, 0.8, brass, 9, 2.3, 4.9, 12))
  return g
}

// ---------- 双头书房灯：大理石圆座、鎏金立柱，两条弯臂各托一只百褶小罩 ----------

function twinLamp(p: string[]) {
  const [fabric, gold, stone] = p
  const g = new THREE.Group()
  g.add(puck(7.4, 2.4, stone, { y: 0.8 }), cyl(6.6, 7, 1, gold, {}, 32))
  g.add(turned([[0.001, 0], [4.4, 0], [4.2, 0.8], [2.4, 1.8], [1.3, 4], [1.9, 5.4], [1.3, 7], [1, 14], [1.4, 18], [2.4, 20], [2.4, 21.6], [1.2, 23.4], [0.8, 30], [0.8, 34], [1.9, 35.6], [0.9, 37], [2, 39.4], [1.3, 41], [0.4, 42], [0.001, 42.4]], gold, 20).translateY(3))
  for (const s of [-1, 1]) {
    const x = s * 11.6
    g.add(cappedTube([[s * 1.4, 23.6, 0], [s * 5, 19.8, 0], [s * 9.4, 20, 0], [x, 23.4, 0], [x, 26, 0]], 0.75, gold, { seg: 26, radial: 8 }))
    g.add(cappedTube([[s * 6.6, 19.8, 0], [s * 7, 22.8, 0], [s * 8.9, 23.2, 0], [s * 8.8, 21.6, 0]], 0.45, gold, { seg: 14, radial: 6 }))
    g.add(lathe([[0.001, 0], [1.2, 0], [2.7, 1], [2.6, 1.4], [1.3, 1.2], [1.2, 2.6], [0.001, 2.6]], gold, 20).translateX(x).translateY(25.6), cyl(0.95, 0.95, 4.4, '#f6eedd', { x, y: 28 }, 14), flame(x, 32.3, 0, 0.85))
    // 罩：两口滚边，上口一根横梁落在灯头的细柱上
    g.add(pleated(3.4, 6.3, 8.4, 26, fabric).translateX(x).translateY(29.6), torus(6.2, 0.28, gold, { x, y: 29.7, rx: PI / 2 }, PI * 2, [6, 32]), torus(3.3, 0.28, gold, { x, y: 38, rx: PI / 2 }, PI * 2, [6, 24]))
    g.add(rod3([x - 3.2, 37.8, 0], [x + 3.2, 37.8, 0], 0.18, gold, 6), rod3([x, 37.8, -3.2], [x, 37.8, 3.2], 0.18, gold, 6), rod3([x, 35.5, 0], [x, 39, 0], 0.18, gold, 6), ball(0.7, gold, { x, y: 39.4 }, undefined, [10, 8]))
  }
  return g
}

// ---------- 学生油灯：铜柱一边挂油壶、一边挑灯头，乳白玻璃罩，中间一支玻璃筒高出罩口 ----------

function studentLamp(p: string[]) {
  const [opal, brass, tank] = p
  const g = new THREE.Group()
  const dk = shade(brass, -0.08)
  g.add(lathe([[0.001, 0], [8.4, 0], [8.4, 0.8], [7.6, 1.6], [4, 2.4], [2, 4], [1.2, 5.6], [0.001, 5.6]], brass, 36), torus(8.1, 0.35, dk, { y: 0.9, rx: PI / 2 }, PI * 2, [6, 36]))
  g.add(cyl(0.75, 0.75, 36, brass, { y: 5 }, 14), torus(2, 0.45, brass, { y: 42.6 }, PI * 2, [8, 24]), cyl(1.3, 1.3, 1, dk, { y: 40 }, 16))
  // 横臂 + 夹头
  g.add(rod3([-9, 20.6, 0], [9, 20.6, 0], 0.75, brass, 12), rbox(3.4, 3.6, 3, dk, { y: 18.8 }, 0.6), cylZ(0.9, 2, brass, 0, 20.6, 2.2, 12))
  // 油壶
  g.add(turned([[0.001, 0], [2, 0], [3.8, 1], [4, 2.2], [4, 7], [4, 12.6], [3.3, 14.8], [1.5, 15.8], [1.2, 17], [0.001, 17]], tank, 28).translateX(-9).translateY(18.8), ...[21.4, 31].map((y) => torus(4, 0.3, brass, { x: -9, y, rx: PI / 2 }, PI * 2, [6, 28])), ball(0.8, brass, { x: -9, y: 36.2 }, undefined, [10, 8]))
  // 灯头
  const x = 9
  g.add(turned([[0.001, 0], [1.4, 0], [1, 1], [2.6, 2.6], [2.8, 4.6], [1.9, 6], [1.9, 8.4], [0.001, 8.4]], brass, 22).translateX(x).translateY(18.4), cylZ(0.7, 1.4, dk, x, 22.2, 3, 12))
  g.add(flame(x, 26.6, 0, 1.2), ...range(3).map((i) => { const a = (i / 3) * PI * 2 + 0.5; return rod3([x + Math.sin(a) * 1.6, 24.4, Math.cos(a) * 1.6], [x + Math.sin(a) * 8.2, 27.4, Math.cos(a) * 8.2], 0.25, brass, 6) }))
  g.add(torus(8.3, 0.4, brass, { x, y: 27.4, rx: PI / 2 }, PI * 2, [6, 36]))
  g.add(tagMat(litOutlined(lathe([[8.1, 0], ...smooth([[8.7, 0], [8.5, 2.6], [7.2, 5.8], [4.8, 8.3], [3.1, 9.4], [2.9, 10.6]], 14), ...smooth([[2.5, 10.6], [2.7, 9.1], [4.4, 7.9], [6.8, 5.5], [8, 2.5], [8.1, 0]], 12)], opal, 32).translateX(x).translateY(27.6), opal, 0.5), 'glass'))
  g.add(tagMat(clearMat(lathe([[1.5, 0], [1.7, 0], [2.1, 3], [1.5, 7], [1.5, 17.4], [1.25, 17.4], [1.25, 7], [1.85, 3], [1.5, 0]], GLASS, 20).translateX(x).translateY(26.4), GLASS, 0.5), 'glass'), torus(1.4, 0.16, shade(GLASS, 0.08), { x, y: 43.8, rx: PI / 2 }, PI * 2, [6, 20]))
  return g
}

// ---------- 墙面件 ----------

/** 镜面：薄片，朝前 */
const looking = (pts: V2[], z: number) => markMirror(noOutline(faceSlab(pts, 0.3, C.glass, z, [], 0.05)))
/** 封闭轮廓上走一圈的线脚 */
const bead = (pts: V2[], r: number, z: number, color: string, seg = pts.length) => tube(pts.map(([x, y]): V3 => [x, y, z]), r, color, { seg, radial: 6, closed: true })
const rect = (x0: number, y0: number, x1: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

// ---------- 海棠窗镜：四瓣海棠形的木框，里面套一面圆镜，中间一圈棂条和铜钱圈 ----------

/** 海棠形：四个圆弧瓣，整体往里收 k */
function begonia(k: number, cy: number): V2[] {
  const [d, R] = [13, 18 - k]
  const t = d * Math.SQRT1_2 + Math.sqrt(R * R - (d * d) / 2)
  const lim = Math.atan2(t * Math.SQRT1_2, t * Math.SQRT1_2 - d)
  return range(4).flatMap((q) => range(15).map((i): V2 => { const a = (q * PI) / 2 + -lim + (i / 15) * lim * 2; return [Math.cos((q * PI) / 2) * d + Math.cos(a) * R, cy + Math.sin((q * PI) / 2) * d + Math.sin(a) * R] }))
}
function begoniaMirror(p: string[]) {
  const [wood, brass, dark] = p
  const g = new THREE.Group()
  const cy = 31
  g.add(faceSlab(begonia(0, cy), 3, wood, 0, [begonia(3, cy)], 0.5), faceSlab(begonia(3.9, cy), 1.4, dark, 0.2, [begonia(4.7, cy)], 0.2), faceSlab(begonia(2.8, cy), 1, wood, 0.2, [begonia(4.1, cy)], 0.2))
  // 圆镜：背板、镜面、外圈
  g.add(cylZ(18, 1, dark, 0, cy, -0.6, 48), looking(oval(16.6, 16.6, 0, cy, 48), 0.1), faceSlab(oval(19, 19, 0, cy, 56), 2.6, wood, 0, [oval(16.2, 16.2, 0, cy, 48)], 0.5), at(0, cy, 1.3, torus(16.6, 0.35, brass, {}, PI * 2, [6, 48])))
  // 棂条：四瓣正中各一枚铜钱圈，两边两根直档；四个凹角各一根短档
  for (const q of range(4)) {
    const s = at(0, cy, 0)
    s.add(faceSlab(oval(3.3, 3.3, 0, 22.7, 24), 1.4, wood, 0, [oval(2.2, 2.2, 0, 22.7, 24)], 0.2), rbox(1.2, 2.4, 1.4, wood, { y: 25.6 }, 0.2), ...[-1, 1].flatMap((k) => [rbox(1.2, 9.6, 1.4, wood, { x: k * 8.2, y: 16.6 }, 0.2), rbox(5.4, 1.2, 1.4, wood, { x: k * 5.5, y: 22.1 }, 0.2)]))
    s.rotation.z = (q * PI) / 2
    const c = at(0, cy, 0, rbox(1.2, 3.6, 1.4, wood, { y: 18.4 }, 0.2), rbox(3, 3, 0.5, brass, { y: 22, z: 1.6 }, 0.2))
    c.rotation.z = ((q + 0.5) * PI) / 2
    g.add(s, c)
  }
  return g
}

// ---------- 鎏金花冠镜：椭圆镜面，一圈连珠，顶上贝壳托着卷叶，底下一束叶子 ----------

function crownMirror(p: string[]) {
  const [gold, inner] = p
  const g = new THREE.Group()
  const cy = 38
  const dk = shade(gold, -0.09)
  g.add(faceSlab(oval(22, 30, 0, cy, 60), 1, dk, -1.05, [], 0.2), looking(oval(20, 28, 0, cy, 60), -0.4))
  g.add(faceSlab(oval(25, 33, 0, cy, 64), 3, gold, -0.2, [oval(19.6, 27.6, 0, cy, 60)], 0.7), faceSlab(oval(22.9, 30.9, 0, cy, 60), 0.8, inner, 1.2, [oval(20.9, 28.9, 0, cy, 60)], 0.15), bead(oval(24, 32, 0, cy, 60), 0.75, 1.3, gold))
  g.add(bakeMeshes(range(58).map((i) => { const a = (i / 58) * PI * 2; return ball(0.72, gold, { x: Math.cos(a) * 20.3, y: cy + Math.sin(a) * 28.3, z: 1.2 }, undefined, [7, 4]) }), gold))
  // 花冠：贝壳 + 两边卷草
  const shell = at(0, 70, 0.6)
  shell.add(...range(7).map((i) => { const a = (i - 3) * 0.36; return leaf(0, 0, 0, a, 9.6 - Math.abs(i - 3) * 0.9, 1.5, gold) }), ball(2, gold, { z: 0.8 }, [1.2, 1, 0.8]))
  g.add(shell)
  for (const s of [-1, 1]) {
    g.add(cappedTube([[s * 1.6, 70.4, 0.8], [s * 7, 73.4, 0.8], [s * 13, 71.8, 0.8], [s * 16.6, 67.4, 0.8], [s * 15, 63.8, 1], [s * 12, 65, 1.2], [s * 12.8, 67.4, 1.2]], 0.95, gold, { seg: 34, radial: 8 }))
    for (const [x, y, a, l, w] of [[7, 73, 1.05, 5.4, 1.3], [12.2, 72, 1.5, 5.2, 1.3], [16.4, 67.6, 2.5, 6.4, 1.4], [23.4, 53, 2.95, 9, 1.5], [24.6, 40, 0.1, 8, 1.4], [24.2, 33, 3.05, 8, 1.4]]) g.add(leaf(s * x, y, 0.6, s * a, l, w, gold))
    g.add(...[0, 1, 2].map((i) => leaf(s * (2 + i * 3.4), 5.4 + i * 0.7, 0.8, s * (2.3 - i * 0.34), 6.4, 1.3, gold)))
  }
  g.add(leaf(0, 5.6, 1, PI, 6, 1.5, gold), ball(1.5, gold, { y: 5.4, z: 1.8 }, undefined, [12, 8]))
  return g
}

// ---------- 拱窗镜：旧窗扇改的镜子，拱顶里放射的窗棂，下面一道窄窗台 ----------

function archMirror(p: string[]) {
  const [paint, wood, iron] = p
  const g = new THREE.Group()
  const [hw, y0, y1] = [30, 3, 56]
  const arch = (k: number): V2[] => [[-hw + k, y0 + k], [hw - k, y0 + k], ...range(25).map((i): V2 => { const a = (i / 24) * PI; return [Math.cos(a) * (hw - k), y1 + Math.sin(a) * (hw - k)] })]
  const z = 0
  g.add(faceSlab(arch(1), 1, wood, z - 1.4, [], 0.1), looking(arch(2), z - 0.72))
  g.add(faceSlab(arch(0), 3, paint, z, [arch(4.4)], 0.5), faceSlab(arch(3.9), 1.8, shade(paint, -0.05), z, [arch(5.2)], 0.3))
  // 窗棂：两竖两横，拱里一段小圆弧接三根放射条
  for (const x of [-8.9, 8.9]) g.add(rbox(1.7, y1 - y0 - 4, 1.8, paint, { x, y: y0 + 4, z: z + 0.2 }, 0.4))
  for (const y of [21.4, 38.6]) g.add(rbox(hw * 2 - 8, 1.7, 1.6, paint, { y, z: z + 0.2 }, 0.4))
  g.add(rbox(hw * 2 - 8, 2.2, 2, paint, { y: y1 - 1.1, z: z + 0.35 }, 0.5))
  g.add(faceSlab([...range(17).map((i): V2 => { const a = (i / 16) * PI; return [Math.cos(a) * 10, y1 + Math.sin(a) * 10] }), ...range(17).map((i): V2 => { const a = PI - (i / 16) * PI; return [Math.cos(a) * 8.3, y1 + Math.sin(a) * 8.3] })], 1.7, paint, z + 0.2, [], 0.3))
  for (const a of [PI / 4, PI / 2, (PI * 3) / 4]) { const m = at(0, y1, 0, rbox(1.6, 17.4, 1.6, paint, { y: 9, z: 0.2 }, 0.4)); m.rotation.z = a - PI / 2; g.add(m) }
  // 窗台 + 托板 + 旧窗扣
  g.add(rbox(66, 2.4, 6.4, wood, { y: 1.6, z: 1.4 }, 0.5), rbox(58, 1.8, 3.6, paint, { z: 0 }, 0.4))
  g.add(rbox(1.2, 5.6, 0.6, iron, { x: hw - 2.2, y: 30, z: 1.7 }, 0.2), rod3([hw - 2.2, 33, 2], [hw - 5.4, 31.4, 2.4], 0.4, iron, 8), ball(0.65, iron, { x: hw - 5.4, y: 31.4, z: 2.4 }, undefined, [10, 8]), ...[12, 48].map((y) => rbox(1, 5, 0.6, iron, { x: -hw + 1, y, z: 1.6 }, 0.2)))
  return g
}

// ---------- 月洞多宝格：圆框里高高低低几层隔板，下沿一段花格 ----------

const MD = { R: 36, r: 33.6, d: 15.6, mount: 100 }
const MD_ZF = MD.d / 2
/** 圆洞内壁在相对圆心高度 y 处的半弦长 */
const chord = (y: number) => Math.sqrt(MD.r * MD.r - y * y)
function moonShelf(p: string[]) {
  const [wood, inner, brass] = p
  const g = new THREE.Group()
  const cy = MD.R
  g.add(faceSlab(oval(MD.R, MD.R, 0, cy, 72), MD.d - 0.6, wood, 0, [oval(MD.r, MD.r, 0, cy, 72)], 0.5), cylZ(MD.r + 0.6, 0.8, inner, 0, cy, -MD_ZF + 1, 64))
  g.add(at(0, cy, MD_ZF - 0.35, torus(MD.R - 1.2, 0.45, brass, {}, PI * 2, [6, 72])))
  // 隔板：[底, 从 x0 到 x1]，顶面在写的高度
  const board = (y: number, x0: number, x1: number) => rbox(x1 - x0, 1.6, 13.4, wood, { x: (x0 + x1) / 2, y: cy + y - 1.6, z: 0.4 }, 0.3)
  const post = (x: number, a: number, b: number) => rbox(1.6, b - a, 13.2, wood, { x, y: cy + a, z: 0.4 }, 0.3)
  g.add(board(-16, -chord(17.6) - 0.4, chord(17.6) + 0.4), board(2, -chord(2) - 0.6, 8.6), board(12, 7.4, chord(12) + 0.6), post(8, -16.2, 12), post(-10, 1.8, Math.sqrt(MD.r ** 2 - 121) + 0.4))
  // 下沿花格：三只圈、四根直档
  for (const x of [-14, 0, 14]) { const h = chord(x) - 17.6; const r = h / 2 - 0.2; g.add(faceSlab(oval(r + 0.6, r + 0.6, x, cy - 17.6 - h / 2, 28), 1.2, wood, 5, [oval(r - 0.6, r - 0.6, x, cy - 17.6 - h / 2, 28)], 0.2)) }
  for (const x of [-21.6, -7, 7, 21.6]) g.add(rbox(1.1, chord(x) - 17, 1.2, wood, { x, y: cy - chord(x) - 0.3, z: 5 }, 0.2))
  // 隔板头上的铜包角
  for (const [x, y] of [[8, 11.4], [-10, 1.4], [8, -16.6]]) g.add(rbox(3, 2.2, 0.5, brass, { x, y: cy + y - 1.6, z: 7.1 }, 0.15))
  return g
}
const MD_SURFS: SurfaceDef[] = ([[-16, -26, 6.6, 15.8], [-16, 9.4, 26, 25.8], [2, -25.6, -11.4, 16], [2, -8.6, 6.6, 28], [12, 9.4, 22, 11]] as const).map(([y, x0, x1, h]) => ({ y: MD.mount + MD.R + y, h, shape: [rectPoly(x0, -5.4, x1, 6.4)] }))

// ---------- 木格盘子架：两块曲边侧板夹两层搁板，盘子斜靠在横条上，前面一根细木档拦着；顶上还能放东西 ----------

const PR = { w: 80, d: 17.6, h: 57, mount: 116 }
/** 立着的盘子：盘心在 (x, y, z)，往后仰 tilt；边上一道色圈、中间一朵小花 */
function dish(x: number, y: number, z: number, r: number, tilt: number, glaze: string, line: string, petals: number) {
  const m = at(0, 0, 0,
    tagMat(lathe([[0.001, 0], [r * 0.56, 0], [r * 0.62, 0.3], [r, 1.5], [r - 0.15, 1.9], [r * 0.64, 0.95], [r * 0.56, 0.6], [0.001, 0.6]], glaze, 26), 'ceramic'),
    torus(r - 0.5, 0.2, line, { y: 1.72, rx: PI / 2 }, PI * 2, [4, 26]), torus(r * 0.6, 0.16, line, { y: 0.78, rx: PI / 2 }, PI * 2, [4, 20]),
    bakeMeshes(range(petals).map((i) => { const a = (i / petals) * PI * 2; const b = ball(1, line, { x: Math.sin(a) * r * 0.26, y: 0.6, z: Math.cos(a) * r * 0.26 }, [r * 0.07, 0.14, r * 0.17], [6, 4]); b.rotation.y = a; return b }), line), cyl(r * 0.09, r * 0.09, 0.25, line, { y: 0.55 }, 12))
  m.rotation.x = PI / 2 - tilt
  m.position.set(x, y, z)
  return m
}
function plateRack(p: string[]) {
  const [paint, wood, glaze, line] = p
  const g = new THREE.Group()
  const side: V2[] = [[-8, 0], ...smooth([[-4, 0], [-2, 2.4], [3, 4.4], [6.4, 8], [6.4, 14], [3.4, 20], [3.4, 24], [6.2, 28], [6.4, 36], [5, 42], [6, 48], [6.8, 54.6]], 30), [-8, 54.6]]
  for (const s of [-1, 1]) g.add(sideSlab(side, 2, paint, s * 36.4))
  // 顶板 + 线脚 + 两层搁板 + 背后横条
  g.add(rbox(PR.w, 2, PR.d - 0.8, wood, { y: PR.h - 2, z: 0 }, 0.6), rbox(74.4, 1.6, 14.6, paint, { y: 53.6, z: -0.6 }, 0.4))
  for (const y of [7, 31]) g.add(rbox(71.6, 1.8, 13, paint, { y: y - 1.8, z: -1.4 }, 0.4), cylX(0.75, 71.8, wood, 0, y + 4.4, 1.6, 12))
  g.add(...[1, 13.4, 21, 38, 45].map((y) => rbox(71.6, 3, 1.2, paint, { y, z: -7 }, 0.3)))
  // 盘子
  for (const i of range(4)) g.add(dish(-26.4 + i * 17.6, 7 + 7.8, -5.35, 8.5, 0.26, glaze, line, 6))
  for (const i of range(5)) g.add(dish(-28 + i * 14, 31 + 5.85, -5.65, 6.5, 0.26, i % 2 ? shade(glaze, -0.05) : glaze, line, 5))
  // 底下一排木钉
  g.add(...range(5).map((i) => at(-28 + i * 14, 2.5, -6.6, cylZ(0.7, 5, wood, 0, 0, 2, 10), ball(1.1, wood, { z: 4.6 }, undefined, [10, 8]))))
  return g
}

// ---------- 窗棂条屏：一堂三扇窄屏，上段回纹窗、下段漆画，三幅山水连成一片 ----------

function triScreen(p: string[]) {
  const [wood, ground, far, near] = p
  const g = new THREE.Group()
  const ridge = (x: number, k: number) => (k ? 21 + 6 * Math.sin(x * 0.09 + 1.2) + 2.4 * Math.sin(x * 0.23) : 31 + 8 * Math.sin(x * 0.07 - 1.4) + 2 * Math.sin(x * 0.31 + 1))
  for (const n of [-1, 0, 1]) {
    const cx = n * 27
    const s = at(cx, 0, 0)
    s.add(faceSlab(rect(-12, 0, 12, 76), 2, wood, 0, [rect(-9.6, 3, 9.6, 54), rect(-9.6, 56.6, 9.6, 73)], 0.4), rbox(21, 73, 0.8, ground, { y: 1.6, z: -0.5 }, 0.1))
    // 漆画：远山、近山、水纹；山脊按整堂的横坐标算，三扇连得上
    const hill = (k: number, c: string, z: number) => faceSlab([...range(17).map((i): V2 => { const x = (-9.7 + k * 0.06) * (1 - i / 8); return [x, ridge(cx + x, k)] }), [9.7 - k * 0.06, 9], [-9.7 + k * 0.06, 9]], 0.3, c, z, [], 0)
    s.add(hill(0, far, 0), hill(1, near, 0.2))
    s.add(...[4.4, 6, 7.6].map((y, i) => box(19.3 - ((i + n + 1) % 3) * 4, 0.35, 0.3, far, { x: ((i + n) % 2) * 2 - (i === 1 ? 1 : 0), y, z: -0.05 })))
    if (n === 1) s.add(cylZ(2.6, 0.4, '#c9a25a', 2, 45.6, 0, 28))
    if (n === -1) s.add(...[0, 1, 2].map((i) => at(-3 + i * 3.6, 47 + (i % 2) * 1.6, 0, ...[-1, 1].map((k) => { const m = box(1.7, 0.35, 0.3, near, { x: k * 0.75, y: 0.1 }); m.rotation.z = k * 0.42; return m }))))
    if (n === 0) s.add(faceSlab([[-3.4, 13], [3.6, 13], [2.6, 11.6], [-2.4, 11.6]], 0.3, '#c9a25a', 0.45, [], 0), rod3([0.4, 13, 0.45], [0.4, 18.4, 0.45], 0.16, '#c9a25a', 6), faceSlab([[0.7, 13.6], [3, 13.8], [0.7, 18]], 0.3, '#f2eadb', 0.45, [], 0))
    // 回纹窗
    const bar = (x0: number, y0: number, x1: number, y1: number) => rbox(Math.abs(x1 - x0) + 0.9, Math.abs(y1 - y0) + 0.9, 1, wood, { x: (x0 + x1) / 2, y: Math.min(y0, y1) - 0.45, z: 0.2 }, 0.15)
    const m = 64.8
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const [x0, y0, x1, y1] of [[0, 5.6, 6.6, 5.6], [6.6, 5.6, 6.6, 2.2], [6.6, 2.2, 3.4, 2.2], [3.4, 2.2, 3.4, 0], [6.6, 5.6, 9.8, 5.6], [3.4, 5.6, 3.4, 8.4]]) s.add(bar(a * x0, m + b * y0, a * x1, m + b * y1))
    s.add(bar(-9.6, m, 9.6, m))
    // 铜吊环
    s.add(rbox(3.4, 1.8, 0.5, '#c9a25a', { y: 74, z: 1 }, 0.15), at(0, 77, 0.6, torus(1.3, 0.28, '#c9a25a', {}, PI * 2, [6, 18])))
    g.add(s)
  }
  return g
}

// ---------- 描金瓷盘挂组：一大六小，各画各的花瓣和圈线，铜丝爪钩在墙上 ----------

const PLATES: [number, number, number, number][] = [[0, 0, 13.4, 0], [-24.4, 6, 9.2, 1], [24.4, 6, 9.2, 1], [-14, 24, 8.2, 2], [14, 24, 8.2, 2], [-16.4, -20.6, 9.4, 3], [16.4, -20.6, 9.4, 3]]
function plateWall(p: string[]) {
  const [glaze, blue, gold] = p
  const g = new THREE.Group()
  for (const [x, y, r, kind] of PLATES) {
    const m = at(x, y, 0)
    const body = lathe([[0.001, 0], [r * 0.55, 0], [r * 0.6, 0.4], [r, 1.7], [r - 0.15, 2.15], [r * 0.64, 1.15], [r * 0.58, 0.8], [0.001, 0.8]], glaze, 28)
    body.rotation.x = PI / 2
    m.add(tagMat(body, 'ceramic'), torus(r - 0.3, 0.26, gold, { z: 1.95 }, PI * 2, [4, 28]), torus(r * 0.62, 0.2, gold, { z: 1.05 }, PI * 2, [4, 22]))
    // 盘沿的花瓣：贴着斜面
    const rim = kind === 0 ? 20 : kind === 1 ? 12 : kind === 2 ? 16 : 10
    const slope = Math.atan2(1, r * 0.36)
    const petals = range(rim).map((i) => { const a = (i / rim) * PI * 2; const q = at(0, 0, 0, at(0, r * 0.81, 1.62, ball(1, blue, {}, [kind % 2 ? r * 0.12 : r * 0.07, r * 0.13, 0.22], [6, 3]))); q.children[0].rotation.x = slope; q.rotation.z = a; q.updateMatrixWorld(true); const b = q.children[0].children[0] as THREE.Mesh; b.matrixWorld.decompose(b.position, b.quaternion, b.scale); return b })
    m.add(bakeMeshes(petals, blue))
    // 盘心：花 / 八角星 / 同心圈 / 叶环
    const flower = (n: number, r0: number, w: number, l: number, c: string) => bakeMeshes(range(n).map((i) => { const a = (i / n) * PI * 2; const b = ball(1, c, { x: Math.sin(a) * r0, y: Math.cos(a) * r0, z: 0.8 }, [w, l, 0.24], [6, 3]); b.rotation.z = -a; return b }), c)
    if (kind === 0) m.add(flower(8, r * 0.3, r * 0.09, r * 0.17, blue), flower(8, r * 0.5, r * 0.03, r * 0.05, gold), cylZ(r * 0.1, 0.5, gold, 0, 0, 0.8, 16))
    if (kind === 1) m.add(faceSlab(range(16).map((i): V2 => { const a = (i / 16) * PI * 2; const q = i % 2 ? r * 0.2 : r * 0.46; return [Math.sin(a) * q, Math.cos(a) * q] }), 0.4, blue, 0.8, [], 0.08), cylZ(r * 0.09, 0.6, gold, 0, 0, 0.9, 14))
    if (kind === 2) m.add(torus(r * 0.44, 0.24, blue, { z: 0.85 }, PI * 2, [4, 26]), torus(r * 0.28, 0.24, blue, { z: 0.85 }, PI * 2, [4, 20]), cylZ(r * 0.12, 0.5, gold, 0, 0, 0.8, 16))
    if (kind === 3) m.add(flower(10, r * 0.42, r * 0.05, r * 0.11, blue), flower(5, r * 0.15, r * 0.07, r * 0.12, gold))
    // 挂盘的铜丝爪：背后一圈弹簧架，四只弯钩扣住盘沿
    m.add(torus(r * 0.5, 0.25, gold, { z: -0.2 }, PI * 2, [4, 18]))
    for (const a of [0.7, PI - 0.7, PI + 0.7, -0.7]) { const [sx, sy] = [Math.sin(a), Math.cos(a)]; m.add(cappedTube([[sx * r * 0.5, sy * r * 0.5, -0.2], [sx * r * 0.95, sy * r * 0.95, 0.7], [sx * (r + 0.35), sy * (r + 0.35), 1.7], [sx * (r - 0.2), sy * (r - 0.2), 2.4], [sx * (r - 0.9), sy * (r - 0.9), 2.1]], 0.2, gold, { seg: 7, radial: 4, capSeg: [4, 2] })) }
    g.add(m)
  }
  return g
}

// ---------- 拼布挂毯：九块锯齿星，中间隔着窄边，上沿布襻套在木杆上 ----------

function starQuilt(p: string[]) {
  const [ground, a, b, wood] = p
  const g = new THREE.Group()
  const [W, H, u] = [68, 68, 4.6]
  const top = H + 5
  g.add(tagMat(rbox(W, H, 1.2, b, {}, 0.4), 'fabric'), tagMat(rbox(W - 3, H - 3, 1.6, ground, { y: 1.5 }, 0.3), 'fabric'))
  const patches = new Map<string, THREE.Mesh[]>()
  const patch = (c: string, pts: V2[]) => { const m = faceSlab(pts, 0.5, c, 0.95, [], 0.12); (patches.get(c) ?? patches.set(c, []).get(c)!).push(m) }
  for (const i of range(3)) for (const j of range(3)) {
    const [cx, cy] = [(i - 1) * 21.4, H / 2 + (j - 1) * 21.4]
    const [m, n] = (i + j) % 2 ? [b, a] : [a, b]
    const k = 0.12
    patch(m, rect(cx - u + k, cy - u + k, cx + u - k, cy + u - k))
    // 八个星尖
    for (const q of range(4)) {
      const rot = ([x, y]: V2): V2 => { const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][q]; return [cx + x * c - y * s, cy + x * s + y * c] }
      patch(n, ([[-u + k, u + k], [-k, u + k], [-u + k, u * 2 - k * 2]] as V2[]).map(rot))
      patch(n, ([[u - k, u + k], [u - k, u * 2 - k * 2], [k, u + k]] as V2[]).map(rot))
      patch(shade(ground, -0.07), ([[u + k, u + k], [u * 2 - k, u + k], [u * 2 - k, u * 2 - k], [u + k, u * 2 - k]] as V2[]).map(rot))
    }
    // 星心一枚小方
    patch(ground, [[cx, cy - 2.6], [cx + 2.6, cy], [cx, cy + 2.6], [cx - 2.6, cy]].map(([x, y]): V2 => [x, y]))
  }
  for (const [c, ms] of patches) g.add(tagMat(bakeMeshes(ms, c), 'fabric').translateZ(c === ground ? 0.25 : 0))
  // 布襻 + 木杆 + 墙托
  for (const i of range(5)) g.add(at(-28 + i * 14, 0, 0, tagMat(rbox(5, 5.4, 0.5, a, { y: H - 1.4, z: 0.95 }, 0.15), 'fabric'), tagMat(rbox(5, 5.4, 0.5, a, { y: H - 1.4, z: -0.95 }, 0.15), 'fabric'), tagMat(rbox(5, 0.6, 2.4, a, { y: top - 1 }, 0.2), 'fabric')))
  g.add(cylX(0.9, 78, wood, 0, top - 1.8, 0, 14), ...[-1, 1].flatMap((s) => [ball(1.9, wood, { x: s * 39.6, y: top - 1.8 }), cyl(1.3, 1.3, 0.8, wood, {}, 14).translateX(s * 37.8).translateY(top - 1.8).rotateZ(PI / 2), rbox(2, 4.4, 1, wood, { x: s * 36, y: top - 4.4, z: -1.5 }, 0.3)]))
  return g
}

// ---------- 壁炉饰架：两只卷涡托着的石膏线饰架，架上摆着小座钟、一对烛台、一只瓷瓶和一摞旧书 ----------

function mantel(p: string[]) {
  const [paint, gold, glaze, book] = p
  const g = new THREE.Group()
  // 架：台面、两级线脚、花环横楣
  g.add(rbox(116, 2.6, 20, paint, { y: 17.4, z: 0 }, 0.8), rbox(110, 1.8, 17, paint, { y: 15.7, z: -1.2 }, 0.6), rbox(106, 1.6, 14.6, shade(paint, -0.03), { y: 14.2, z: -2.4 }, 0.5), rbox(102, 13.4, 5, paint, { y: 1, z: -7.4 }, 0.5), bakeMeshes([...[2.4, 12.6].map((y) => box(74, 0.6, 0.6, gold, { y, z: -4.8 })), ...[-1, 1].map((s) => box(0.6, 10.8, 0.6, gold, { x: s * 36.7, y: 2.4, z: -4.8 }))], gold))
  for (const s of [-1, 1]) {
    g.add(sideSlab([[-9.6, 14.6], [4, 14.6], ...smooth([[4, 14.6], [4.4, 12], [2.6, 9.4], [-1.6, 7.6], [-4, 4.4], [-5.4, 0.6], [-7.4, -0.6], [-9.6, 0]], 18)], 6.4, paint, s * 44, { bevel: 0.6 }))
    g.add(at(s * 44, 0, 0, ...range(3).map((i) => leaf(0, 11.6, 3.7 - i * 0.2, PI + (i - 1) * 0.42, 5.4, 1.1, gold))))
    // 花环：两段垂下来的叶链
    g.add(...range(7).map((i) => { const t = i / 6; const [x, y] = [s * (2 + t * 26), 10 - Math.sin(t * PI) * 4.4]; return leaf(x, y, -4.5, s * (PI / 2 + Math.cos(t * PI) * 0.6), 4.6, 0.95, gold) }))
  }
  g.add(ball(1.4, gold, { y: 9.6, z: -4.4 }, undefined, [12, 8]))
  const y = 19.9
  // 小座钟
  const ck = at(0, y, -1)
  ck.add(rbox(20, 2.2, 9, '#5e3a28', {}, 0.5), faceSlab(mirrorHalf([[0, 2], [8, 2], [8, 14], ...smooth([[7.4, 17.6], [4.4, 20.6], [0, 21.6]], 8)]), 7, '#5e3a28', 0, [], 0.5), torus(5.2, 0.55, gold, { y: 12.4, z: 3.6 }, PI * 2, [8, 32]), cylZ(5, 0.6, '#fbf6ea', 0, 12.4, 3.5, 32))
  ck.add(bakeMeshes(range(12).map((i) => { const a = (i / 12) * PI * 2; const m = box(0.36, i % 3 ? 0.8 : 1.3, 0.24, '#33302d', { z: 3.85 }); m.rotation.z = -a; m.position.x = Math.sin(a) * 4; m.position.y = 12.4 + Math.cos(a) * 4; return m }), '#33302d'))
  for (const [l, d, z] of [[2.5, 305, 4], [3.6, 54, 4.2]]) { const h = at(0, 12.4, z, box(0.4, l, 0.2, '#33302d', { y: -0.2 })); h.rotation.z = (-d * PI) / 180; ck.add(h) }
  ck.add(ball(0.5, gold, { y: 12.4, z: 4.2 }, undefined, [8, 6]), rbox(12, 0.7, 0.5, gold, { y: 3.6, z: 3.5 }, 0.15), turned([[0.001, 0], [1.6, 0], [0.8, 1], [1.6, 2.4], [0.6, 3.8], [0.001, 4.4]], gold, 16).translateY(21.3))
  g.add(ck)
  // 一对烛台：没点的蜡烛
  for (const s of [-1, 1]) g.add(at(s * 47, y, 0, turned([[0.001, 0], [4.2, 0], [4, 0.8], [1.6, 1.8], [0.9, 4], [1.8, 6], [0.9, 8], [0.8, 12], [1.7, 13.6], [1.2, 14.6], [2.6, 15.6], [2.6, 16.2], [0.001, 16.2]], gold, 16, 28), cyl(1, 1.1, s > 0 ? 9 : 11, '#f8f1e2', { y: 16 }, 14), rod3([0, s > 0 ? 24.8 : 26.8, 0], [0.2, s > 0 ? 26.2 : 28.2, 0], 0.13, '#4a4038', 6)))
  // 盖罐
  g.add(at(-26, y, -0.6, tagMat(turned([[0.001, 0], [3.4, 0], [3.2, 0.8], [5.6, 6], [6.2, 10.4], [4.8, 14], [3, 15.4], [3, 16.4], [0.001, 16.4]], glaze, 24, 22), 'ceramic'), tagMat(turned([[0.001, 0], [3.7, 0], [3.6, 0.8], [2.2, 2.2], [0.7, 2.8], [1.1, 3.8], [0.6, 4.6], [0.001, 4.8]], glaze, 20, 20), 'ceramic').translateY(16.2), torus(6.2, 0.22, gold, { y: 10.2, rx: PI / 2 }, PI * 2, [6, 32]), torus(3.7, 0.25, gold, { y: 16.5, rx: PI / 2 }, PI * 2, [6, 28]), torus(3.4, 0.25, gold, { y: 0.5, rx: PI / 2 }, PI * 2, [6, 28])))
  // 一摞旧书 + 放大镜大小的小铜盒
  let by = y
  for (const [i, [w, h, d, r]] of ([[17, 3, 12.6, 0.05], [15.4, 2.4, 11.4, -0.09], [14, 2.8, 10.4, 0.12]] as const).entries()) {
    const c = i === 1 ? gold : i === 2 ? shade(book, 0.08) : book
    const m = at(26, by, -0.4, rbox(w, 0.4, d, c, {}, 0.12), rbox(w, 0.4, d, c, { y: h - 0.4 }, 0.12), rbox(0.6, h, d, c, { x: -w / 2 + 0.3 }, 0.2), rbox(w - 1.2, h - 0.6, d - 0.9, '#f2e8d2', { x: 0.1, y: 0.3 }, 0.1))
    m.rotation.y = r
    g.add(m)
    by += h
  }
  g.add(at(26, by, -0.4, rbox(6.4, 3, 4.6, gold, {}, 0.5), rbox(6.8, 1, 5, shade(gold, -0.06), { y: 2.7 }, 0.4), ball(0.6, gold, { y: 4 }, undefined, [10, 8])))
  return g
}

// ---------- 素材表 ----------

const SCROLL_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#ffe9c4', CN.brass, '#5b4a3e']],
  ['chinese', [CN.ink, '#fbeccd', CN.brass, '#54483f']],
  ['chinese', ['#a5653f', '#fff0d2', CN.brass, '#4e6153']],
  ['chinese', [CN.walnut, '#f8dfb4', '#b08a4c', '#6b3a2a']],
]
const CRYSTAL_PALS: Pal[] = [
  ['classic', [CL.gold, CL.ivory, '#f8f1e2']],
  ['classic', ['#b9bcc0', CL.blue, '#f6f3ec']],
  ['classic', ['#a88a5a', CL.wine, '#f4ede0']],
  ['classic', ['#e6cf96', CL.sage, '#fbf6ea']],
]
const TIN_PALS: Pal[] = [
  ['farmhouse', ['#b4b8b9', '#85898b', '#f3ead6']],
  ['farmhouse', [F.iron, '#5c5854', '#efe2c4']],
  ['farmhouse', ['#b07a4c', '#855632', '#f6ecd4']],
  ['farmhouse', [F.white, F.barn, F.butter]],
]
const FAN_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#ffeac6', CN.brass, '#6f7f78']],
  ['chinese', [CN.ink, '#fdf0d6', CN.brass, '#6a6f78']],
  ['chinese', ['#a5653f', '#fff1d6', CN.brass, '#7fa48f']],
  ['chinese', [CN.walnut, '#fbe2b8', '#b08a4c', '#8a5a44']],
]
const TWIN_PALS: Pal[] = [
  ['classic', ['#f7ead0', CL.gold, '#3d4a42']],
  ['classic', ['#b9c6d2', CL.gold, '#ece5da']],
  ['classic', ['#b8505a', CL.gold, '#2f2b2c']],
  ['classic', ['#c4cdb6', '#a88a5a', '#d9cfc2']],
]
const STUDENT_PALS: Pal[] = [
  ['farmhouse', ['#f8f4e6', '#b98f4e', '#b98f4e']],
  ['farmhouse', ['#8fbf9c', '#a98445', '#a98445']],
  ['farmhouse', ['#f8f4e6', F.iron, F.navy]],
  ['farmhouse', ['#f3d9a4', '#8a6a4a', F.barn]],
]

const MIRROR_CN: Pal[] = [
  ['chinese', [CN.rosewood, CN.brass, '#532b1f']],
  ['chinese', ['#a5653f', CN.brass, CN.rosewood]],
  ['chinese', [CN.ink, CN.brass, CN.lacquer]],
  ['chinese', ['#b98a5a', '#8c7a4c', '#8f6238']],
]
const MIRROR_CL: Pal[] = [
  ['classic', [CL.gold, CL.ivory]],
  ['classic', ['#e6cf96', CL.blue]],
  ['classic', [CL.ivory, CL.gold]],
  ['classic', ['#a88a5a', CL.wine]],
]
const MIRROR_FH: Pal[] = [
  ['farmhouse', [F.white, F.oak, F.iron]],
  ['farmhouse', [F.sage, '#a97a4c', F.iron]],
  ['farmhouse', ['#a97a4c', '#8b6240', F.iron]],
  ['farmhouse', [F.navy, F.oak, '#a98445']],
]
const MOON_PALS: Pal[] = [
  ['chinese', [CN.rosewood, CN.ivory, CN.brass]],
  ['chinese', ['#a5653f', '#efe3cd', CN.brass]],
  ['chinese', [CN.ink, CN.celadon, CN.brass]],
  ['chinese', [CN.walnut, '#d9c6a4', '#b08a4c']],
]
const RACK_PALS: Pal[] = [
  ['farmhouse', [F.white, F.oak, '#fbf8f0', F.navy]],
  ['farmhouse', [F.sage, '#a97a4c', '#fbf6ea', F.barn]],
  ['farmhouse', ['#a97a4c', '#8b6240', '#f7f1e2', '#5f7f86']],
  ['farmhouse', [F.navy, F.oak, '#fbf8f0', '#c07a3a']],
]
const SCREEN_PALS: Pal[] = [
  ['chinese', [CN.rosewood, CN.ivory, '#b9c7b8', '#5f7d72']],
  ['chinese', [CN.ink, '#8f2c24', '#b9543f', '#3a2420']],
  ['chinese', ['#a5653f', '#f4ecd8', '#c3cdd0', '#51697a']],
  ['chinese', [CN.walnut, '#2f3a3a', '#6f8580', '#c9a25a']],
]
const PLATE_PALS: Pal[] = [
  ['classic', ['#fbf8f0', '#4d6d96', CL.gold]],
  ['classic', ['#fbf6ea', '#6f8a6a', CL.gold]],
  ['classic', ['#f7efe2', CL.wine, CL.gold]],
  ['classic', ['#dfe6ec', CL.navy, '#e6cf96']],
]
const QUILT_PALS: Pal[] = [
  ['farmhouse', [F.linen, F.navy, F.barn, F.oak]],
  ['farmhouse', [F.white, F.sage, '#c98a4a', F.oak]],
  ['farmhouse', ['#f3e7c8', F.barn, '#5f7f86', '#8b6240']],
  ['farmhouse', [F.white, '#5a7590', F.butter, '#a97a4c']],
]
const MANTEL_PALS: Pal[] = [
  ['classic', [CL.ivory, CL.gold, '#7d97b5', CL.wine]],
  ['classic', [CL.sage, CL.gold, '#f4efe2', CL.navy]],
  ['classic', ['#e2dcd2', '#a88a5a', '#6f8a6a', '#7a4a30']],
  ['classic', [CL.blue, '#e6cf96', '#f6efe2', '#5e3a28']],
]

const WALL_LAMP: Partial<AssetDef> = { type: 'wall-lamp', tags: ['lamp', 'light'] }
const DESK_LAMP: Partial<AssetDef> = { prop: true, type: 'desk-lamp', tags: ['lamp', 'light', 'table-lamp'] }

export const HERITAGE_LIGHTS: AssetDef[] = [
  define('hl-cn-scroll-wall', '画轴壁灯', 'lighting', [10.2, 13.9, 51], SCROLL_PALS, wall(scrollWall, 134, 13.9), { ...WALL_LAMP, mats: ['wood', 'fabric', 'metal', 'paint'], mount: 134 }),
  define('hl-cl-crystal-wall', '双头水晶壁灯', 'lighting', [31.7, 15.4, 33], CRYSTAL_PALS, wall(crystalWall, 142, 15.4), { ...WALL_LAMP, mats: ['metal', 'paint', 'plastic'], mount: 142 }),
  define('hl-fh-tin-wall', '白铁反光壁灯', 'lighting', [22.6, 13, 36], TIN_PALS, wall(tinWall, 140, 13), { ...WALL_LAMP, mats: ['metal', 'metal', 'plastic'], mount: 140 }),
  define('hl-cn-fan-lamp', '折扇灯屏', 'lighting', [39.9, 10.1, 30.6], FAN_PALS, fitBuild(fanLamp), { ...DESK_LAMP, mats: ['wood', 'fabric', 'metal', 'paint'] }),
  define('hl-cl-twin-lamp', '双头书房灯', 'lighting', [36.2, 14.8, 45.4], TWIN_PALS, fitBuild(twinLamp), { ...DESK_LAMP, mats: ['fabric', 'metal', 'stone'] }),
  define('hl-fh-student-lamp', '学生油灯', 'lighting', [31, 17.4, 45.1], STUDENT_PALS, fitBuild(studentLamp), { ...DESK_LAMP, mats: ['glass', 'metal', 'metal'] }),
  define('hl-cn-mirror', '海棠窗镜', 'deco', [61.9, 3.4, 61.9], MIRROR_CN, wall(begoniaMirror, 124, 3.4), { type: 'mirror', tags: ['mirror', 'decor'], mats: ['wood', 'metal', 'wood'], mount: 124 }),
  define('hl-cl-mirror', '鎏金花冠镜', 'deco', [53, 5, 81], MIRROR_CL, wall(crownMirror, 112, 5), { type: 'mirror', tags: ['mirror', 'decor'], mats: ['metal', 'paint'], mount: 112 }),
  define('hl-fh-mirror', '拱窗镜', 'deco', [66, 6.6, 86], MIRROR_FH, wall(archMirror, 108, 6.6), { type: 'mirror', tags: ['mirror', 'decor'], mats: ['paint', 'wood', 'metal'], mount: 108 }),
  define('hl-cn-moon-shelf', '月洞多宝格', 'storage', [72, MD.d, 72], MOON_PALS, wall(moonShelf, MD.mount, MD.d), { type: 'shelving', tags: ['cabinet', 'decor', 'open-shelf'], mats: ['wood', 'paint', 'metal'], mount: MD.mount, surfaces: MD_SURFS }),
  define('hl-fh-plate-rack', '木格盘子架', 'storage', [PR.w, PR.d, PR.h], RACK_PALS, wall(plateRack, PR.mount, PR.d), { type: 'shelving', tags: ['cabinet', 'decor'], mats: ['paint', 'wood', 'ceramic', 'ceramic'], mount: PR.mount, surface: PR.mount + PR.h, surfaceShape: [rectPoly(-38, -7.4, 38, 7.4)] }),
  define('hl-cn-tri-screen', '窗棂条屏', 'deco', [78, 2.3, 78.6], SCREEN_PALS, wall(triScreen, 106, 2.3), { type: 'wall-art', tags: ['decor'], mats: ['wood', 'paint', 'paint', 'paint'], mount: 106 }),
  define('hl-cl-plate-wall', '描金瓷盘挂组', 'deco', [67.2, 3.1, 62.2], PLATE_PALS, wall(plateWall, 118, 3.1), { type: 'wall-art', tags: ['decor'], mats: ['ceramic', 'ceramic', 'metal'], mount: 118 }),
  define('hl-fh-star-quilt', '锯齿星拼布挂毯', 'deco', [83, 3.9, 73.1], QUILT_PALS, wall(starQuilt, 110, 3.9), { type: 'wall-art', tags: ['decor'], mats: ['fabric', 'fabric', 'fabric', 'wood'], mount: 110 }),
  define('hl-cl-mantel', '壁炉饰架', 'deco', [116, 20, 48.7], MANTEL_PALS, wall(mantel, 98, 20), { type: 'decor', tags: ['decor'], mats: ['paint', 'metal', 'ceramic', 'leather'], mount: 98 }),
]
