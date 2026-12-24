// 来客和换季的家居（gs- 前缀）：三折客床垫、充气床垫、行李架、茶点推车、折叠餐椅挂架、换季被褥收纳凳……
// 约定见 kit.ts 开头。壁挂件在 build 里自己放到 mount 高度，背面在 -d/2。

import * as THREE from 'three'
import { ball, box, cup, cyl, rbox, shade, torus } from '../toon'
import { C, movable, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { PI, bakeMeshes, bentPipe, cappedTube, cylX, cylZ, fitBuild, lathe, mesh, noOutline, rod3, tube, type V2, type V3 } from '../geo'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, M, N, PROP, R, define, fronted, type Pal } from '../packkit'

const STEEL = '#c3c7cc'
const DARK = '#3d3f44'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 挪到位的小组合 */
function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  g.position.set(x, y, z)
  return g
}
/** 整组转一下 */
function turn<T extends THREE.Object3D>(o: T, rx: number, ry = 0, rz = 0): T {
  o.rotation.set(rx, ry, rz)
  return o
}
/** 枕头：四角收尖、中间鼓起，平放；w × d，厚 h */
function pillow(w: number, d: number, h: number, color: string) {
  const geo = new THREE.SphereGeometry(1, 28, 16)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    const r = Math.hypot(x, z)
    const k = r > 1e-4 ? r / (Math.abs(x / r) ** 5 + Math.abs(z / r) ** 5) ** 0.2 / r : 0
    pos.setXYZ(i, (x * k * w) / 2, h * 0.44 + (y * h) / 2 * (y < 0 ? 0.88 : 1.12) * (1 - 0.12 * r ** 4), (z * k * d) / 2)
  }
  geo.computeVertexNormals()
  return tagMat(mesh(geo, color), 'bedding')
}
/** 叠好的一摞布：每层一条，前沿是圆的折边（侧面看得见一层层） */
function foldStack(w: number, d: number, t: number, n: number, color: string, mat: 'bedding' | 'fabric' | 'pile' = 'bedding') {
  return at(0, 0, 0, ...range(n).map((i) => tagMat(rbox(w - (i % 2) * 0.8, t, d - (i % 3) * 0.6, i % 2 ? shade(color, -0.025) : color, { y: i * (t - 0.12), z: (i % 2) * 0.2 }, t * 0.48), mat)))
}

// ---------- 三折客床垫：三节软垫靠布铰链连着；铺开配枕头和叠好的薄被，收起时三节摞齐、一条带提手的绑带勒住 ----------

const TF = { w: 96, d: 64, t: 9 }
/** 一节垫子：四边滚边 + 上面两道绗缝 */
function tfPad(cover: string, pipe: string, y: number, z: number) {
  const { w, d, t } = TF
  const g = at(0, y, z, tagMat(rbox(w, t, d - 0.4, cover, {}, 2.6), 'fabric'))
  for (const h of [1.6, t - 1.6]) g.add(tagMat(noOutline(tube(rim(w / 2 - 0.12, d / 2 - 0.32, h, 2.6), 0.3, pipe, { seg: 64, radial: 5, closed: true })), 'fabric'))
  return g
}
/** 圆角矩形的一圈（控制点沿四角加密） */
function rim(hw: number, hd: number, y: number, r: number): V3[] {
  const out: V3[] = []
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, PI * 1.5]] as V3[]) for (const i of range(5)) { const a = a0 + (i / 4) * (PI / 2); out.push([sx * (hw - r) + Math.cos(a) * r, y, sz * (hd - r) + Math.sin(a) * r]) }
  return out
}
const trifold = (open: boolean) => (p: string[]) => {
  const [cover, pipe, quilt] = p
  const g = new THREE.Group()
  const { w, d, t } = TF
  if (!open) {
    for (const i of range(3)) g.add(tfPad(i === 1 ? shade(cover, -0.03) : cover, pipe, 0.3 + i * (t - 0.1), 0))
    const top = t * 3 + 0.1
    // 布铰链：前后各一条，把相邻两节连着
    g.add(tagMat(rbox(w - 8, 5, 0.6, shade(cover, -0.08), { y: t - 2.3, z: d / 2 - 0.25 }, 0.2), 'fabric'), tagMat(rbox(w - 8, 5, 0.6, shade(cover, -0.08), { y: t * 2 - 2.4, z: -d / 2 + 0.25 }, 0.2), 'fabric'))
    // 两道绑带 + 提手
    for (const s of [-1, 1]) g.add(...[1, -1].map((k) => rbox(3.6, top - 0.2, 0.5, pipe, { x: s * 24, y: 0.2, z: k * (d / 2 + 0.25) }, 0.15)), rbox(3.6, 0.5, d + 0.9, pipe, { x: s * 24, y: top - 0.1 }, 0.15), rbox(3.6, 0.5, d + 0.9, pipe, { x: s * 24 }, 0.15), rbox(4.6, 3, 0.9, DARK, { x: s * 24, y: 15, z: d / 2 + 0.6 }, 0.3))
    g.add(tagMat(tube([[-22.4, top + 0.3, 4], [-15, top + 1.6, 4], [-7, top + 4.4, 4], [7, top + 4.4, 4], [15, top + 1.6, 4], [22.4, top + 0.3, 4]], 0.9, pipe, { seg: 28, radial: 8 }), 'fabric'))
    return g
  }
  for (const i of range(3)) g.add(tfPad(cover, pipe, 0, (i - 1) * d))
  for (const s of [-1, 1]) g.add(tagMat(rbox(w - 8, 0.5, 7, shade(cover, -0.08), { y: s > 0 ? t - 0.35 : 0, z: (s * d) / 2 }, 0.2), 'fabric'))
  // 枕头 + 叠好的薄被，被角翻出里子
  g.add(at(0, t - 0.3, -d * 1.5 + 20, pillow(62, 38, 12, C.white)))
  const q = at(0, t - 0.15, d + 8, foldStack(82, 34, 3.4, 4, quilt))
  q.add(tagMat(rbox(82.3, 3.7, 11, C.white, { y: 9.7, z: -11.4 }, 1.7), 'bedding'))
  g.add(q)
  return g
}

// ---------- 充气床垫：上下两层气室夹着一圈腰线，植绒顶面一道道横向气枕，床头高起一条；侧面嵌着气泵 ----------

const AM = { w: 100, d: 196, h1: 19, h: 40 }
function airMattress(p: string[]) {
  const [flock, side, blanket] = p
  const g = new THREE.Group()
  const { w, d, h1, h } = AM
  // 下气室、腰线、上气室
  g.add(rbox(w - 1, h1, d - 1, side, { y: 0 }, 6), rbox(w - 7, 3, d - 7, shade(side, -0.1), { y: h1 - 1.6 }, 1), rbox(w, h - h1 - 2, d, side, { y: h1 }, 6.4))
  // 侧面竖向压线
  const ribs: THREE.Mesh[] = []
  for (const s of [-1, 1]) for (const i of range(9)) for (const [y, hh, o] of [[4.4, 9.4, 0.5], [h1 + 5, 9.6, 0]] as V3[]) ribs.push(box(0.5, hh, 0.7, shade(side, -0.14), { x: s * (w / 2 - o + 0.02), y, z: (i - 4) * 20.4 }))
  for (const s of [-1, 1]) for (const i of range(4)) for (const [y, hh, o] of [[4.4, 9.4, 0.5], [h1 + 5, 9.6, 0]] as V3[]) ribs.push(box(0.7, hh, 0.5, shade(side, -0.14), { x: (i - 1.5) * 20.4, y, z: s * (d / 2 - o + 0.02) }))
  g.add(noOutline(bakeMeshes(ribs, shade(side, -0.14))))
  // 顶面：植绒层，一排横向气枕；床头加高的枕条
  const top = h - 2.6
  g.add(tagMat(rbox(w - 5, 2.2, d - 5, flock, { y: top - 1.2 }, 1), 'pile'))
  const n = 10
  const step = (d - 34) / n
  for (const i of range(n)) g.add(tagMat(rbox(w - 9, 3.4, step - 0.5, i % 2 ? flock : shade(flock, -0.02), { y: top - 0.8, z: -d / 2 + 30 + (i + 0.5) * step }, 1.65), 'pile'))
  g.add(tagMat(rbox(w - 7, 9, 25, flock, { y: top - 1, z: -d / 2 + 16 }, 4.2), 'pile'))
  // 枕头、折起来的毯子
  g.add(turn(at(0, top + 6.8, -d / 2 + 18, pillow(60, 36, 11, C.white)), 0.12))
  const bl = at(0, top + 2.4, d / 2 - 28, foldStack(84, 36, 3, 4, blanket))
  bl.add(...[-1, 1].map((s) => tagMat(rbox(84.4, 3.2, 1.6, shade(blanket, 0.14), { y: 8.55, z: 12 + s * 2 }, 0.7), 'bedding')))
  g.add(bl)
  // 内置气泵：右侧靠床头，嵌进侧壁的黑色面板，旋钮和电线盒盖
  const px = w / 2 - 0.4
  g.add(at(px, h1 + 3.4, -d / 2 + 26, rbox(1.4, 12, 19, DARK, {}, 0.6), cylX(3.6, 1, shade(DARK, 0.08), 0.8, 6, -4.2, 24), rbox(0.8, 6.4, 1.4, STEEL, { x: 1.4, y: 2.8, z: -4.2 }, 0.3), rbox(0.6, 7, 6.4, shade(DARK, 0.06), { x: 0.6, y: 2.4, z: 4.4 }, 0.2), ...range(4).map((i) => noOutline(box(0.3, 0.5, 5, '#24252a', { x: 0.86, y: 3.6 + i * 1.4, z: 4.4 })))))
  return g
}

// ---------- 行李架：交叉腿的折叠架，三道宽织带兜住一只平放的旅行箱，后面一道靠墙的护栏；下层横杆上搭着客用毛巾 ----------

const LR = { w: 64, hz: 20, y: 46 }
function luggageRack(p: string[]) {
  const [wood, strap, shellC, metal] = p
  const g = new THREE.Group()
  const { w, hz, y } = LR
  const dk = shade(wood, -0.06)
  for (const s of [-1, 1]) {
    // 每侧两条交叉腿错开一个腿厚，中间一只铜铆钉
    const x = s * (w / 2 - 4)
    g.add(...[-1, 1].map((k) => {
      const xx = x + k * 1.15 * s
      const a: V3 = [xx, 1, k * hz]
      const b: V3 = [xx, y, -k * hz]
      const len = Math.hypot(b[1] - a[1], b[2] - a[2])
      return turn(at(xx, (a[1] + b[1]) / 2, 0, rbox(2.2, len + 1.4, 4, k > 0 ? wood : dk, { y: -(len + 1.4) / 2 }, 0.5)), Math.atan2(b[2] - a[2], b[1] - a[1]))
    }), cylX(1, 5.4, metal, x, (y + 1) / 2, 0, 14))
  }
  // 上横杆两根、下撑两根
  for (const k of [-1, 1]) g.add(cylX(1.9, w, wood, 0, y + 0.6, k * hz, 18), cylX(1.2, w - 8, dk, 0, 10.4, k * 11.6, 14))
  // 护栏：后横杆上起两根短柱、一道横档
  for (const s of [-1, 1]) g.add(rbox(2.4, 22, 2, wood, { x: s * (w / 2 - 9), y: y + 0.6, z: -hz - 0.4 }, 0.5))
  g.add(rbox(w - 12, 5, 2, wood, { y: y + 18, z: -hz - 0.4 }, 0.7), rbox(w - 16, 3, 1.4, dk, { y: y + 10, z: -hz - 0.4 }, 0.4))
  // 织带：绕过两根横杆，面上微微下垂
  for (const x of [-19, 0, 19]) {
    const sh: V2[] = [[-hz - 2, y - 0.6], [-hz - 1.6, y + 2], [-hz, y + 2.7], [-hz / 2, y + 1.9], [0, y + 1.7], [hz / 2, y + 1.9], [hz, y + 2.7], [hz + 1.6, y + 2], [hz + 2, y - 0.6]]
    g.add(tagMat(strip(sh, 6.4, 0.4, strap, x), 'fabric'), ...[-1, 1].map((k) => tagMat(rbox(6.4, 5, 0.5, strap, { x, y: y - 5, z: k * (hz + 1.9) }, 0.15), 'fabric')), ...[-1, 1].map((k) => rbox(6.4, 0.5, 4, strap, { x, y: y - 1.8, z: k * hz }, 0.15)))
  }
  // 旅行箱：横躺，壳面凹筋、拉链、四只万向轮在左侧，提手朝前
  const c = at(0, y + 1.9, 0.6)
  c.add(rbox(58, 11.2, 38, shellC, {}, 3.4), rbox(58, 11.2, 38, shellC, { y: 11.8 }, 3.4), rbox(57, 1.6, 37, DARK, { y: 10.7 }, 0.5))
  for (const z of range(6)) c.add(rbox(47, 1, 2.4, shade(shellC, -0.05), { y: 22.4, z: (z - 2.5) * 5.4 }, 0.45))
  c.add(cappedTube([[-8, 9.6, 19], [-7.4, 9.8, 21], [7.4, 9.8, 21], [8, 9.6, 19]], 0.8, DARK, { seg: 24, radial: 8 }), ...[-8, 8].map((x) => rbox(3.4, 3, 1.4, DARK, { x, y: 8.2, z: 19 }, 0.4)))
  for (const yy of [4, 19]) for (const z of [-13, 13]) c.add(rbox(2.4, 3.6, 4, DARK, { x: -29.4, y: yy - 1.8, z }, 0.6), cylZ(1.9, 2.4, shade(DARK, 0.1), -31.4, yy, z, 16))
  c.add(rbox(15, 3.4, 1, DARK, { x: 29, y: 9.8, z: 0 }, 0.4).rotateY(PI / 2))
  // 行李牌：细带系在提手上，垂在箱子前面
  c.add(tube([[5, 9.6, 21], [6, 8, 21.9], [6.4, 6.4, 21.6]], 0.2, metal, { seg: 10, radial: 5 }), turn(rbox(3.8, 6, 0.4, strap, { x: 6.6, y: 0.9, z: 21.5 }, 0.15), 0, 0, 0.05), noOutline(box(2.6, 3, 0.1, '#f6f1e4', { x: 6.6, y: 2, z: 21.75 })))
  g.add(c)
  // 下横杆上搭着一条毛巾
  g.add(tagMat(strip([[11.6 - 1.7, 3.6], [11.6 - 1.6, 9.8], [11.6 - 1, 11.7], [11.6, 12.1], [11.6 + 1, 11.7], [11.6 + 1.6, 9.8], [11.6 + 1.9, 2.4]], 25, 0.7, C.white, -6), 'fabric'), ...[0, 1].map((i) => tagMat(rbox(25.1, 1, 0.3, strap, { x: -6, y: 4 + i * 1.8, z: 13.85 - i * 0.04 }, 0.1), 'fabric')))
  return g
}
/** 软的窄条：侧视轮廓中线 [z, y]，厚 t，沿 x 宽 w，中心在 x */
function strip(line: V2[], w: number, t: number, color: string, x = 0) {
  const pts = new THREE.CatmullRomCurve3(line.map(([z, y]) => new THREE.Vector3(z, y, 0)), false, 'centripetal').getPoints(line.length * 3).map((q): V2 => [q.x, q.y])
  const n = pts.length
  const side = (s: number) => pts.map(([z, y], i): V2 => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [z - ((b[1] - a[1]) / l) * s * (t / 2), y + ((b[0] - a[0]) / l) * s * (t / 2)]
  })
  const sh = new THREE.Shape([...side(1), ...side(-1).reverse()].map(([z, y]) => new THREE.Vector2(z, y)))
  return mesh(new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(-PI / 2).translate(x, 0, 0), color)
}

// ---------- 待客茶点推车：两头圆的双层车，铜管车架带围栏，后面两只大轮；上层茶壶、茶杯和三层点心架，下层盘子、餐巾、保温壶 ----------

const TT = { hw: 38, hd: 21, y0: 24, y1: 68 }
/** 两头圆的跑道形：半宽 hw、半深 hd */
const track = (hw: number, hd: number, n = 12): V2[] => [-1, 1].flatMap((s) => range(n + 1).map((i): V2 => { const a = (s > 0 ? -PI / 2 : PI / 2) + (i / n) * PI; return [s * (hw - hd) + Math.cos(a) * hd, Math.sin(a) * hd] }))
function trackSlab(hw: number, hd: number, t: number, color: string, y: number) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(track(hw, hd).map(([x, z]) => new THREE.Vector2(x, -z))), { depth: t - 0.6, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelOffset: -0.3, bevelSegments: 1 })
  return mesh(geo.rotateX(-PI / 2).translate(0, y + 0.3, 0), color)
}
/** 茶杯碟：原点在台面 */
function teaCup(ware: string, trim: string) {
  return [lathe([[0.001, 0], [3, 0], [6.4, 1], [6.3, 1.3], [3, 0.5], [0.001, 0.5]], ware, 24), noOutline(torus(6.2, 0.18, trim, { y: 1.2, rx: PI / 2 }, PI * 2, [5, 28])), cup(4, 2, 4.8, 0.3, ware, { y: 0.45 }, 24), cyl(3.4, 3, 0.3, '#a4622f', { y: 4 }, 20), tube([[3.4, 4.4, 0], [5, 4.6, 0], [5.2, 3.2, 0], [4.2, 2, 0], [2.7, 1.9, 0]], 0.3, trim, { seg: 14, radial: 6 })]
}
function teaTrolley(p: string[]) {
  const [wood, metal, ware, linen] = p
  const g = new THREE.Group()
  const { hw, hd, y0, y1 } = TT
  const loop = (y: number, r: number, o = 0) => tube(track(hw - o, hd - o, 6).map(([x, z]): V3 => [x, y, z]), r, metal, { seg: 56, radial: 6, closed: true })
  for (const y of [y0, y1]) {
    g.add(trackSlab(hw, hd, 2, wood, y), loop(y + 7.4, 0.55, 1), ...track(hw - 1, hd - 1, 4).map(([x, z]) => cyl(0.4, 0.4, 6.2, metal, { x, y: y + 1.6, z }, 8)))
  }
  // 立柱：四根落到轮轴；推手从后面两根柱顶接出去
  const px = 25
  const pz = hd - 1.6
  for (const s of [-1, 1]) for (const k of [-1, 1]) g.add(cyl(0.95, 0.95, y1 + 8 - 6, metal, { x: s * px, y: 6, z: k * (pz) }, 14))
  g.add(bentPipe([[-px, y1 + 6, -pz], [-px, y1 + 13, -pz], [-hw - 4, y1 + 17, -pz], [-hw - 4, y1 + 17, pz], [-px, y1 + 13, pz], [-px, y1 + 6, pz]], 0.95, metal, 4, false, 12), cylZ(1.6, 22, wood, -hw - 4, y1 + 17, 0, 16))
  // 左边一对大轮带辐条，右边一对小脚轮
  for (const k of [-1, 1]) {
    const z = k * (pz + 0.2)
    g.add(torus(8.6, 0.9, DARK, { x: -px, y: 9.5, z }, PI * 2, [8, 36]), cylZ(1.5, 2.2, metal, -px, 9.5, z, 16), ...range(4).map((i) => turn(at(-px, 9.5, z, rbox(0.6, 16.6, 0.6, metal, { y: -8.3 }, 0.2)), 0, 0, (i * PI) / 4)))
    g.add(cylZ(2.9, 1.8, DARK, px + 1.4, 2.9, k * (pz - 0.2), 20), ...[-1, 1].map((m) => rbox(2, 5, 0.5, metal, { x: px + 1, y: 2.2, z: k * (pz - 0.2) + m * 1.3 }, 0.2)), rbox(3, 1, 3.4, metal, { x: px + 0.6, y: 6.4, z: k * (pz - 0.2) }, 0.3))
  }
  g.add(cylZ(0.7, pz * 2, metal, -px, 9.5, 0, 12))
  // 上层：餐巾垫、茶壶、两套杯碟、三层点心架
  const t1 = y1 + 2
  g.add(tagMat(rbox(30, 0.3, 24, linen, { x: -16, y: t1 - 0.05 }, 0.1), 'fabric'))
  const pot = at(-23, t1 + 0.2, -3, lathe([[0.001, 0], [4, 0], [4.4, 0.6], [6.9, 3], [7.6, 6], [6.8, 9], [4.4, 11], [3.6, 11.4], [0.001, 11.4]], ware, 30), lathe([[4.1, 11], [3.8, 12.1], [2, 13.1], [0.9, 13.4], [0.8, 14], [1.4, 14.8], [0.8, 15.6], [0.001, 11.6]], ware, 24), noOutline(torus(4, 0.25, metal, { y: 11.3, rx: PI / 2 }, PI * 2, [5, 26])))
  pot.add(cappedTube([[6.6, 4.6, 0], [9, 5.6, 0], [10.2, 8.6, 0], [11.8, 11, 0]], 1.1, ware, { seg: 14, radial: 10 }), tube([[-6, 9.4, 0], [-9.6, 10, 0], [-10.6, 7, 0], [-9, 4, 0], [-6.6, 3.4, 0]], 0.7, ware, { seg: 18, radial: 8 }))
  g.add(turn(pot, 0, -0.5), turn(at(-8.4, t1 + 0.2, 7.4, ...teaCup(ware, metal)), 0, -0.4), turn(at(-24, t1 + 0.2, 11.6, ...teaCup(ware, metal)), 0, 0.7))
  const st = at(16, t1, 0)
  st.add(cyl(0.5, 0.5, 27, metal, { y: 0.6 }, 10), torus(2, 0.4, metal, { y: 29.2 }, PI * 2, [8, 20]))
  for (const [i, [y, r]] of ([[1.4, 12.4], [11, 10], [20, 7.4]] as V2[]).entries()) {
    st.add(at(0, y, 0, lathe([[0.001, 0], [r * 0.55, 0], [r, 1.1], [r - 0.1, 1.5], [r * 0.55, 0.6], [0.001, 0.6]], ware, 32), noOutline(torus(r - 0.1, 0.2, metal, { y: 1.35, rx: PI / 2 }, PI * 2, [4, 28]))))
    const n = [6, 6, 4][i]
    for (const k of range(n)) {
      const a = (k / n) * PI * 2 + i * 0.4
      const q = r * 0.62
      const it = i === 0 ? [box(4.6, 1.1, 2.6, '#f4e6c8'), box(4.4, 0.6, 2.4, k % 2 ? '#9cb86c' : '#e8a08c', { y: 1.05 }), box(4.6, 1.1, 2.6, '#f4e6c8', { y: 1.6 })] : i === 1 ? [cyl(2, 1.7, 1.7, '#c98a4c', {}, 14), ball(1.7, '#e0aa66', { y: 1.8 }, [1.05, 0.7, 1.05], [9, 6])] : [cyl(1.7, 1.4, 1.5, '#b87a48', {}, 12), ball(1.6, k % 2 ? '#f0b8c0' : '#fff4e4', { y: 1.7 }, [1, 0.8, 1], [9, 6]), ball(0.6, '#c8404a', { y: 3.1 }, undefined, [8, 6])]
      st.add(turn(at(Math.cos(a) * q, y + 0.75, Math.sin(a) * q, ...it), 0, -a + PI / 2))
    }
  }
  st.add(cyl(1.6, 2.6, 1.6, metal, {}, 18))
  g.add(st)
  // 下层：一摞盘子、卷好的餐巾、保温壶、饼干罐
  const t0 = y0 + 2
  g.add(at(-14, t0, 0, ...range(6).map((i) => lathe([[0.001, 0], [5.6, 0], [10, 1], [9.9, 1.3], [5.6, 0.5], [0.001, 0.5]], i % 2 ? shade(ware, -0.03) : ware, 24).translateY(i * 0.5))))
  g.add(...range(3).map((i) => tagMat(cylX(1.7, 13, linen, 6, t0 + 1.7, -6 + i * 3.7, 16), 'fabric')), ...range(3).map((i) => cylX(1.9, 1.6, metal, 6, t0 + 1.7, -6 + i * 3.7, 16)))
  g.add(at(24, t0, 0, cyl(5, 5.4, 15, ware, {}, 28), cyl(4, 5, 3, metal, { y: 14.8 }, 28), cyl(2.6, 2.6, 1.6, metal, { y: 17.6 }, 20), rbox(3.4, 2, 2.4, metal, { x: 4.4, y: 15.4 }, 0.6), tube([[-4.8, 13.6, 0], [-8.4, 13.4, 0], [-8.6, 6, 0], [-5.2, 3.6, 0]], 0.75, metal, { seg: 18, radial: 8 })))
  return g
}

// ---------- 折叠餐椅挂架：墙上一条木背板伸出两根包胶挂臂，四把折好的木椅一把挨一把挂着；背板上沿一道小搁板 ----------

const CK = { w: 56, d: 33.2, mount: 86, bar: 166, n: 4, step: 6.1 }
/** 折平的木椅：原点在靠背顶横档下沿、椅子厚度的后面；往 -y 垂 */
function foldedChair(wood: string, seat: string, metal: string) {
  const g = new THREE.Group()
  const dk = shade(wood, -0.05)
  for (const s of [-1, 1]) g.add(rbox(3, 84, 2, wood, { x: s * 19.6, y: -80, z: 1.1 }, 0.6), rbox(2.6, 68, 1.8, dk, { x: s * 16.4, y: -78, z: 3 }, 0.5), cylX(0.8, 7, metal, s * 18, -34, 2.2, 12))
  // 靠背：顶上弯出一点的宽横档、下面一根窄档
  g.add(rbox(41, 7, 1.8, wood, { y: 0, z: 1.1 }, 0.7), rbox(36.4, 4, 1.4, wood, { y: -13, z: 1.1 }, 0.4))
  // 座面贴着腿架折上来：木框 + 软垫
  g.add(rbox(30, 36, 1.5, dk, { y: -50, z: 3 }, 0.5), tagMat(rbox(27, 32, 1.7, seat, { y: -48, z: 4.1 }, 0.8), 'fabric'))
  g.add(cylX(0.9, 38, wood, 0, -70, 1.1, 12), cylX(0.9, 32, dk, 0, -64, 3, 12))
  return g
}
function chairRack(p: string[]) {
  const [wood, chair, seat, metal] = p
  const g = new THREE.Group()
  const zb = -CK.d / 2
  const y = CK.bar
  g.add(rbox(CK.w, 13, 2.2, wood, { y: y - 5, z: zb + 1.1 }, 0.6), ...[-24, 24].flatMap((x) => [-2, 5].map((k) => cylZ(0.9, 0.5, metal, x, y + k, zb + 2.3, 12))))
  // 小搁板 + 前沿矮条
  g.add(rbox(CK.w, 1.8, 14, wood, { y: y + 7.4, z: zb + 7 }, 0.5), rbox(CK.w, 2, 0.9, wood, { y: y + 9, z: zb + 13.5 }, 0.3))
  // 挂臂：两根钢臂从背板伸出，末端翘起，下面一道斜撑
  for (const s of [-1, 1]) {
    const x = s * 9
    const ze = zb + 3.4 + CK.n * CK.step + 3
    g.add(rbox(5, 9, 0.8, metal, { x, y: y - 4, z: zb + 2.5 }, 0.3), cylZ(1.3, ze - zb - 2.4, metal, x, y - 1.3, (ze + zb + 2.4) / 2, 14), rod3([x, y - 1.6, ze - 0.4], [x, y + 3.4, ze + 0.8], 1.3, DARK, 14), ball(1.6, DARK, { x, y: y + 3.6, z: ze + 0.8 }), ball(1.3, metal, { x, y: y - 1.3, z: ze }))
  }
  for (const i of range(CK.n)) g.add(at(0, y, zb + 3.2 + i * CK.step, foldedChair(i % 2 ? shade(chair, -0.03) : chair, seat, metal)))
  return g
}
const CK_SURFS: SurfaceDef[] = [{ y: CK.bar + 9.2, h: 24, shape: [rectPoly(-27, -16, 27, -4)] }]

// ---------- 换季被褥收纳凳：掀盖长凳，盖面软包打扣，箱身框芯板；里面左半边叠着换季的厚被，右半边空着 ----------

const QB = { w: 112, d: 48, h: 48, box: 38, leg: 6, hz: 9 }
function quiltBench(p: string[]) {
  const [wood, cushion, metal, quilt] = p
  const g = new THREE.Group()
  const { w, d, leg } = QB
  const top = QB.box
  const z1 = d / 2
  // 箱身：底板、四壁（内外两面都看得见），外面前后和两侧做框芯
  g.add(rbox(w - 4, 1.8, d - 4, shade(wood, 0.04), { y: leg }, 0.3))
  const wall = (len: number, sign: number, back = false) => {
    const q = at(0, leg, 0, rbox(len, top - leg, 1.6, wood, {}, 0.3))
    const f = shade(wood, back ? -0.02 : 0.02)
    for (const s of [-1, 1]) q.add(rbox(5, top - leg - 0.4, 0.9, f, { x: s * (len / 2 - 2.6), y: 0.2, z: sign * 1.1 }, 0.25), rbox(len - 10, 5, 0.9, f, { y: s > 0 ? top - leg - 5.2 : 0.2, z: sign * 1.1 }, 0.25))
    return q
  }
  const fr = wall(w - 3, 1)
  fr.position.z = z1 - 2.6
  for (const x of [-18, 18]) fr.add(rbox(4, top - leg - 9, 0.9, shade(wood, 0.02), { x, y: 4.6, z: 1.1 }, 0.25))
  const bk = wall(w - 3, -1, true)
  bk.position.z = -z1 + 2.6
  g.add(fr, bk)
  for (const s of [-1, 1]) { const q = turn(wall(d - 6.6, 1), 0, (s * PI) / 2); q.position.set(s * (w / 2 - 3.1), leg, 0); g.add(q) }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(lathe([[0.001, 0], [1.9, 0], [2.4, 1.4], [3.1, 3.6], [2.4, 5.2], [2.7, 6.3], [0.001, 6.3]], shade(wood, -0.08), 18).translateX(sx * (w / 2 - 6)).translateZ(sz * (z1 - 6)))
  // 盖子的铰链在后面 hz 处：后沿一条固定的窄台不动，盖子掀起来不会顶到墙
  g.add(rbox(w, 2, QB.hz - 0.3, wood, { y: top, z: -z1 + (QB.hz - 0.3) / 2 }, 0.4))
  const ld = d - QB.hz - 0.2
  const lid = at(0, top + 2, -z1 + QB.hz + 0.2)
  lid.add(rbox(w, 2, ld, wood, { y: -2, z: ld / 2 }, 0.4), tagMat(rbox(w - 2, QB.h - top - 1.8, ld - 1.6, cushion, { y: -0.2, z: ld / 2 - 0.1 }, 2.8), 'fabric'))
  // 拉扣：两排浅窝，用同色小钮
  for (const i of range(6)) for (const k of range(2)) lid.add(ball(1, shade(cushion, -0.08), { x: (i - 2.5) * 17.6, y: QB.h - top - 2.1, z: ld / 2 + (k - 0.5) * 15 }, [1, 0.45, 1], [10, 6]))
  lid.add(rbox(w - 10, 0.3, ld - 8, shade(wood, 0.05), { y: -2.2, z: ld / 2 }, 0.1), tagMat(rbox(7, 0.7, 2.6, metal, { y: -1.4, z: ld + 0.4 }, 0.3), 'leather'))
  g.add(movable(lid, { kind: 'flap', angle: -(82 * PI) / 180 }))
  g.add(...[-36, 0, 36].map((x) => cylX(0.55, 7, STEEL, x, top + 2, -z1 + QB.hz + 0.1, 10)))
  // 前脸两只铜环 / 皮拉手都不要：正中一块小锁牌
  g.add(rbox(5, 6, 0.4, metal, { y: top - 12.4, z: z1 - 1.75 }, 0.15), cylZ(0.7, 0.3, DARK, 0, top - 8.4, z1 - 1.5, 12))
  // 里面：左半边两床叠好的厚被，用布带扎着
  const q = at(-28, leg + 1.8, 1, foldStack(46, 33, 5.2, 3, quilt), at(0, 15, 0, foldStack(44, 31, 4, 3, C.white)))
  q.add(...[-10, 10].map((x) => rbox(2.6, 0.4, 32, cushion, { x, y: 26.5 }, 0.1)), ...[-10, 10].map((x) => rbox(2.6, 11.6, 0.4, cushion, { x, y: 15.1, z: 15.7 }, 0.1)))
  g.add(q)
  return g
}
const QB_SURFS: SurfaceDef[] = [{ y: QB.leg + 1.8, h: 28, inside: true, shape: [rectPoly(-3.6, -18.6, 50, 18.6)] }]

// ---------- 暖脚箱：斜顶的木条箱，脚从前面伸进去踩在长绒垫上，里头后壁两根发热管带护网，侧面一只温控旋钮 ----------

const FW = { w: 48, d: 40, y0: 31, y1: 22 }
function footWarmer(p: string[]) {
  const [wood, plush, metal] = p
  const g = new THREE.Group()
  const { w, d, y0, y1 } = FW
  const z1 = d / 2
  const dk = shade(wood, -0.06)
  const topAt = (z: number) => y0 + ((y1 - y0) * (z + z1)) / d
  // 两块侧板（后高前低）、底板、背板
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(([[-z1, 1.6], [z1, 1.6], [z1, y1], [-z1, y0]] as V2[]).map(([z, y]) => new THREE.Vector2(-z, y)))
    g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelOffset: -0.3, bevelSegments: 1 }).translate(0, 0, -0.7).rotateY(PI / 2).translate(s * (w / 2 - 1), 0, 0), wood))
    for (const z of [-z1 + 5, z1 - 5]) g.add(cyl(1.6, 1.8, 1.8, DARK, { x: s * (w / 2 - 3.4), z }, 14))
  }
  g.add(rbox(w - 3, 1.6, d - 1.4, dk, { y: 1.7, z: -0.2 }, 0.3), rbox(w - 3, y0 - 3.4, 1.4, dk, { y: 2.4, z: -z1 + 1.1 }, 0.3))
  // 顶上的木条：顺着坡一根根排，搭在侧板内侧的托条上
  const a = Math.atan2(y0 - y1, d)
  for (const s of [-1, 1]) g.add(turn(at(s * (w / 2 - 2.5), topAt(0) - 2.8, 0, rbox(1.4, 1.6, d - 3, dk, {}, 0.3)), a))
  for (const i of range(7)) { const z = -z1 + 3.4 + i * 5.5; g.add(turn(at(0, topAt(z) - 1.5, z, rbox(w - 3, 1.3, 3.9, i % 2 ? wood : shade(wood, 0.025), {}, 0.45)), a)) }
  // 长绒垫：前沿鼓出一道圆边
  g.add(tagMat(rbox(w - 5, 3, d - 9, plush, { y: 3, z: 2.6 }, 1.4), 'pile'))
  for (const s of [-1, 1]) g.add(tagMat(rbox(12, 1.6, 26, shade(plush, -0.05), { x: s * 8.4, y: 5.1, z: 3.6 }, 0.75), 'pile'))
  // 后壁发热管 + 反光板 + 护网
  g.add(rbox(w - 8, 13, 0.6, STEEL, { y: 9, z: -z1 + 2 }, 0.15))
  for (const y of [12.4, 18]) g.add(cylX(0.9, w - 12, '#ff9a4d', 0, y, -z1 + 4, 14), ...[-1, 1].map((s) => rbox(1.6, 3, 2.8, DARK, { x: s * (w / 2 - 6.4), y: y - 1.5, z: -z1 + 3.4 }, 0.3)))
  g.add(...[9.4, 15.2, 21].map((y) => cylX(0.25, w - 7, metal, 0, y, -z1 + 6.4, 6)), ...range(10).map((i) => cyl(0.2, 0.2, 13, metal, { x: (i - 4.5) * 4, y: 8.6, z: -z1 + 6.4 }, 6)), ...[-1, 1].flatMap((s) => [9.4, 21].map((y) => cylZ(0.3, 5, metal, s * 18, y, -z1 + 4.2, 6))))
  // 右侧温控旋钮、电源线卷在后面
  g.add(cylX(3.2, 0.8, metal, w / 2 - 0.05, 14, 4, 24), cylX(2.2, 1.8, DARK, w / 2 + 0.9, 14, 4, 20), noOutline(box(0.2, 1.8, 0.4, '#f6f1e4', { x: w / 2 + 1.8, y: 14.2, z: 4 })), cylX(0.7, 0.8, '#ff9a4d', w / 2 + 0.1, 19, 4, 10))
  return g
}

// ---------- 湿伞甩水桶：高筒里一圈吸水绒条夹着伞转几下就甩干，外筒透窗看得见水位；筒底是接水盘，旁边挂钩挂一把折叠伞 ----------

const DR = { r: 15, h: 50 }
/** 收拢的长柄伞：伞尖在原点，伞柄朝上 */
function closedUmbrella(cloth: string, wood: string) {
  const g = at(0, 0, 0, cyl(0.35, 0.2, 5, STEEL, {}, 10), cyl(0.55, 0.55, 74, DARK, { y: 4 }, 10))
  g.add(tagMat(lathe([[0.4, 4.4], [1.5, 7], [2.6, 16], [3.3, 32], [3.7, 48], [3.3, 56], [2.2, 60], [0.6, 60.6]], cloth, 12), 'fabric'))
  for (const i of range(6)) { const a = (i * PI) / 3; g.add(tagMat(rod3([Math.cos(a) * 1.4, 7, Math.sin(a) * 1.4], [Math.cos(a) * 3.75, 48, Math.sin(a) * 3.75], 0.42, shade(cloth, -0.08), 6), 'fabric'), cyl(0.3, 0.3, 2, STEEL, { x: Math.cos(a) * 3, y: 57.4, z: Math.sin(a) * 3 }, 6)) }
  g.add(tagMat(torus(3.75, 0.45, shade(cloth, -0.16), { y: 44, rx: PI / 2 }, PI * 2, [6, 20]), 'fabric'))
  g.add(cappedTube([[0, 76, 0], [0, 84, 0], [0.6, 88, 0], [3.4, 90.4, 0], [6.4, 88.6, 0], [7, 85, 0]], 1.15, wood, { seg: 28, radial: 10 }))
  return g
}
function dripBucket(p: string[]) {
  const [shell, trim, cloth, wood] = p
  const g = new THREE.Group()
  const { r, h } = DR
  // 接水盘
  g.add(lathe([[0.001, 0], [r + 2, 0], [r + 3, 0.6], [r + 3, 3.4], [r + 2.4, 3.4], [r + 2.2, 1.4], [0.001, 1.4]], trim, 44), noOutline(cyl(r + 2.2, r + 2.2, 0.3, '#9cc4d4', { y: 1.9 }, 40)))
  // 筒身：下面架起三只小脚，筒底有沥水孔；中段一圈竖条孔
  for (const i of range(3)) { const a = (i * PI * 2) / 3 + PI / 2; g.add(cyl(1.4, 1.6, 4, trim, { x: Math.cos(a) * 11, y: 1.3, z: Math.sin(a) * 11 }, 12)) }
  g.add(lathe([[0.001, 5], [r - 1.6, 5], [r - 1, 5.6], [r, h], [r - 0.8, h], [r - 1.8, 6.4], [0.001, 6.4]], shell, 48))
  for (const y of [9, 41]) { const q = r - 1 + (y - 5.6) / (h - 5.6); g.add(lathe([[q - 0.3, y], [q + 0.3, y], [q + 0.34, y + 1.8], [q - 0.3, y + 1.8], [q - 0.3, y]], trim, 44)) }
  // 雨滴花纹：三颗贴在正面
  for (const [x, y, s] of [[-3.4, 24, 1.5], [3.2, 21, 1.1], [1, 30, 1.9]] as V3[]) {
    const q = r - 1 + (y - 5.6) / (h - 5.6)
    const sh = new THREE.Shape()
    sh.moveTo(0, s * 1.7)
    sh.bezierCurveTo(s * 0.4, s * 0.8, s, s * 0.3, s, -s * 0.4)
    sh.bezierCurveTo(s, -s * 1.3, -s, -s * 1.3, -s, -s * 0.4)
    sh.bezierCurveTo(-s, s * 0.3, -s * 0.4, s * 0.8, 0, s * 1.7)
    g.add(noOutline(turn(at(x, y, Math.sqrt(q * q - x * x) - 0.35, mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false, curveSegments: 8 }), trim)), 0, Math.asin(x / q))))
  }
  // 筒口：压圈 + 一圈朝里的绒条
  g.add(lathe([[r - 1.6, h - 0.6], [r + 0.7, h - 0.6], [r + 0.7, h + 1.4], [r - 1.6, h + 1.4], [r - 1.6, h - 0.6]], trim, 48))
  for (const i of range(16)) { const a = (i / 16) * PI * 2; g.add(tagMat(turn(at(Math.cos(a) * 9.6, h - 6.4, Math.sin(a) * 9.6, rbox(9.4, 6.6, 2.2, i % 2 ? '#e9ecec' : '#d5dcde', {}, 0.9)), 0, -a), 'pile')) }
  g.add(at(0, 6.3, 0, closedUmbrella(cloth, wood)))
  // 右侧小钩挂着折叠伞：腕带套在钩上
  const hx = r + 0.2
  g.add(rbox(1.2, 4, 3, trim, { x: hx, y: 35, z: 0 }, 0.4), rod3([hx + 0.4, 36.4, 0], [hx + 3.4, 36.4, 0], 0.5, trim, 8), ball(0.8, trim, { x: hx + 3.6, y: 36.4 }))
  g.add(tube([[hx + 2, 36.9, 0], [hx + 2, 35.6, 1], [hx + 2, 32.6, 0.6], [hx + 2, 31.4, 0], [hx + 2, 32.6, -0.6], [hx + 2, 35.6, -1], [hx + 2, 36.9, 0]], 0.22, DARK, { seg: 24, radial: 5 }))
  g.add(at(hx + 2, 11, 0, cyl(1.5, 1.4, 4, DARK, { y: 17 }, 14), tagMat(lathe([[0.001, 0], [1.2, 0], [1.9, 1.4], [2.1, 14], [1.6, 17.4], [0.001, 17.6]], shade(cloth, 0.1), 14), 'fabric'), tagMat(torus(2.05, 0.35, shade(cloth, -0.1), { y: 9, rx: PI / 2 }, PI * 2, [6, 18]), 'fabric')))
  return g
}

// ---------- 宠物降温垫：一格格鼓起的凝胶垫，三面围着薄靠边，角上一只冰格水碗和一只布骨头 ----------

const CM = { w: 86, d: 62 }
function coolMat(p: string[]) {
  const [gel, edge, bowl] = p
  const g = new THREE.Group()
  const { w, d } = CM
  // 底布：四角跟着靠边一起圆过去
  const base = new THREE.ExtrudeGeometry(new THREE.Shape(rim(w / 2, d / 2, 0, 10).map(([x, , z]) => new THREE.Vector2(x, -z))), { depth: 0.8, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 2 })
  g.add(tagMat(mesh(base.rotateX(-PI / 2).translate(0, 0.5, 0), edge), 'fabric'))
  const [nx, nz] = [7, 5]
  const [cx, cz] = [(w - 14) / nx, (d - 11) / nz]
  const cells = range(nx).flatMap((i) => range(nz).map((k) => rbox(cx - 0.5, 2, cz - 0.5, (i + k) % 2 ? gel : shade(gel, 0.03), { x: (i - (nx - 1) / 2) * cx, y: 1.2, z: (k - (nz - 1) / 2) * cz + 2.6 }, 0.95)))
  g.add(...cells)
  // 靠边：后面一条、两侧各一条，角上圆着接起来
  const [ex, ez] = [w / 2 - 4, d / 2 - 4]
  g.add(tagMat(cappedTube([[-ex, 4.6, ez - 3], [-ex, 4.6, 0], [-ex, 4.6, -ez + 8], [-ex + 2.4, 4.6, -ez + 2.4], [-ex + 8, 4.6, -ez], [0, 4.6, -ez], [ex - 8, 4.6, -ez], [ex - 2.4, 4.6, -ez + 2.4], [ex, 4.6, -ez + 8], [ex, 4.6, 0], [ex, 4.6, ez - 3]], 3.9, edge, { seg: 64, radial: 14 }), 'fabric'))
  // 水碗：里面有水和两块冰
  g.add(at(25, 3, 16, lathe([[0.001, 0], [7.4, 0], [8, 0.6], [6.9, 5], [6.3, 5], [5.8, 1.4], [0.001, 1.4]], bowl, 32), noOutline(cyl(6.2, 6.2, 0.3, '#a9d3e2', { y: 3.6 }, 28)), turn(rbox(2.4, 2.2, 2.4, '#e4f3f8', { x: -1.6, y: 2.4, z: 0.6 }, 0.5), 0.1, 0.5), turn(rbox(2.2, 2, 2.2, '#e4f3f8', { x: 2, y: 2.5, z: -1 }, 0.5), 0, 0.2, 0.1)))
  // 布骨头
  const bone = turn(at(-18, 2.9, 12), 0, 0.5)
  bone.add(...[tagMat(cylX(1.6, 10, C.white, 0, 1.9, 0, 14), 'fabric'), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => tagMat(ball(2.1, C.white, { x: s * 5.6, y: 1.9, z: k * 1.6 }, undefined, [14, 10]), 'fabric')))])
  g.add(bone)
  return g
}

// ---------- 桌面小风扇组：一台圆网罩的台式小扇、一台插在充电座上的手持扇、一台方框循环扇 ----------

/** 扇头：圆环网罩 + 扇叶 + 电机，中心在原点，朝 +z */
function fanHead(r: number, body: string, blade: string, depth: number, bars: number) {
  const g = at(0, 0, 0, torus(r, 0.5, body, { z: depth / 2 }, PI * 2, [6, 32]), torus(r, 0.5, body, { z: -depth / 2 }, PI * 2, [6, 32]), lathe([[r + 0.25, -depth / 2], [r + 0.4, 0], [r + 0.25, depth / 2], [r - 0.25, depth / 2], [r - 0.1, 0], [r - 0.25, -depth / 2], [r + 0.25, -depth / 2]], body, 32).rotateX(PI / 2))
  for (const s of [-1, 1]) {
    const z = (s * depth) / 2
    g.add(...range(bars).map((i) => { const a = (i / bars) * PI * 2; return rod3([Math.cos(a) * 1.2, Math.sin(a) * 1.2, z + s * 0.5], [Math.cos(a) * r, Math.sin(a) * r, z], 0.16, body, 5) }), cylZ(1.7, 0.7, body, 0, 0, z + s * 0.5, 18), torus(r * 0.6, 0.15, body, { z: z + s * 0.26 }, PI * 2, [5, 28]))
  }
  g.add(cylZ(1.3, depth + 0.5, blade, 0, 0, 0, 14))
  for (const i of range(5)) {
    const sh = new THREE.Shape()
    const q = r - 1
    sh.moveTo(0.8, -0.6)
    sh.bezierCurveTo(q * 0.4, -q * 0.36, q * 0.8, -q * 0.3, q, 0)
    sh.bezierCurveTo(q * 0.95, q * 0.3, q * 0.6, q * 0.34, 0.8, 0.8)
    g.add(turn(at(0, 0, 0, turn(at(0, 0, 0, mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.12), blade)), 0.3)), 0, 0, (i / 5) * PI * 2))
  }
  return g
}
function deskFans(p: string[]) {
  const [body, blade, accent] = p
  const g = new THREE.Group()
  // 台式小扇：圆底座、细颈、U 形托臂
  const a = at(-13, 0, -1, lathe([[0.001, 0], [6.4, 0], [6.6, 0.5], [6, 1.6], [1.6, 2.4], [1.1, 3.4], [1.1, 9], [0.001, 9]], body, 32), ...[-1.6, 1.6].map((x) => cyl(0.6, 0.7, 0.6, accent, { x, y: 1.5, z: 4.3 }, 12)))
  a.add(tube([[-10.4, 19, 0], [-10.2, 15, 0], [-7, 10.4, 0], [0, 8.6, 0], [7, 10.4, 0], [10.2, 15, 0], [10.4, 19, 0]], 0.55, accent, { seg: 36, radial: 8 }), ...[-1, 1].map((s) => cylX(1, 1.6, accent, s * 10.1, 19, 0, 14)), turn(at(0, 19, 0, fanHead(9, body, blade, 4.4, 16)), -0.16))
  // 手持扇：立在充电底座上
  const b = at(3.6, 0, 3, lathe([[0.001, 0], [3.8, 0], [4, 0.5], [3.5, 1.8], [1.9, 2.4], [1.9, 1.4], [0.001, 1.4]], accent, 26), lathe([[0.001, 1.3], [1.5, 1.3], [1.7, 3], [1.5, 9], [1.3, 11.4], [0.001, 11.4]], blade, 20), cylZ(0.7, 0.5, accent, 0, 7.4, 1.6, 14))
  b.add(at(0, 15.6, 0, fanHead(4.8, blade, accent, 2.6, 12)))
  // 方框循环扇：圆角方框两面开圆口，里头一只扇头
  const c = at(16.4, 0, -2)
  const fr = new THREE.Shape(([[-7.4, 0], [7.4, 0], [7.4, 14.8], [-7.4, 14.8]] as V2[]).map(([x, y]) => new THREE.Vector2(x, y)))
  const hole = new THREE.Path()
  hole.absarc(0, 7.4, 6.2, 0, PI * 2, true)
  fr.holes.push(hole)
  c.add(mesh(new THREE.ExtrudeGeometry(fr, { depth: 5.6, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 2, curveSegments: 28 }).translate(0, 1.2, -2.8), accent), ...[-1, 1].map((s) => rbox(3, 1.6, 6, DARK, { x: s * 4.6, y: 0 }, 0.4)), at(0, 8.6, 0, fanHead(5.9, body, blade, 3.6, 14)), cyl(1, 1, 0.8, body, { x: 4.4, y: 15.9, z: 0 }, 14))
  g.add(a, b, turn(c, 0, -0.18))
  return g
}

// ---------- 电热毯叠放：叠成方块的绗缝毯，翻开的一角露出走线，上面压着温控器和盘好的电源线 ----------

function heatBlanket(p: string[]) {
  const [cloth, lining, ctl] = p
  const g = new THREE.Group()
  g.add(foldStack(48, 38, 3.4, 4, cloth, 'pile'))
  const top = 4 * 3.28 + 0.12
  // 前沿翻起的一角：里子上看得见一排排走线
  g.add(tagMat(rbox(47.4, 0.9, 15, lining, { y: top - 0.3, z: 11 }, 0.4), 'fabric'))
  g.add(...range(5).map((i) => noOutline(box(44, 0.12, 0.3, shade(lining, -0.16), { y: top + 0.55, z: 5.8 + i * 2.6 }))))
  // 温控器：圆角小盒，屏、旋钮、指示灯
  const c = turn(at(9, top - 0.2, -8.4), 0, 0.22)
  c.add(rbox(8, 2.6, 14, ctl, {}, 1), noOutline(rbox(5, 0.3, 3.6, '#2e3a3c', { y: 2.45, z: -3.6 }, 0.12)), noOutline(box(2.6, 0.12, 0.9, '#ff9a4d', { y: 2.7, z: -3.6 })), cyl(2.2, 2.3, 1, lining, { y: 2.4, z: 2.2 }, 20), noOutline(box(0.4, 0.14, 1.4, DARK, { y: 3.35, z: 1.3 })))
  g.add(c)
  // 盘着的线：三圈叠起来，一头接进温控器
  const pts: V3[] = [[7.8, top + 1.1, -15.4], [5.4, top + 0.8, -16.6], [0, top + 0.6, -16], ...range(27).map((i): V3 => { const a = -PI / 3 - (i / 9) * PI * 2; const r = 6.6 - (i % 9) * 0.04; return [-9 + Math.cos(a) * r, top + 0.35 + (i / 26) * 1.7, -8 + Math.sin(a) * r] })]
  g.add(tube(pts, 0.42, DARK, { seg: 110, radial: 6 }))
  const e = pts[pts.length - 1]
  g.add(turn(at(e[0], e[1] - 0.5, e[2], rbox(2.4, 1.6, 3.4, DARK, {}, 0.5), ...[-0.6, 0.6].map((x) => rbox(0.3, 0.7, 1.6, STEEL, { x, y: 0.5, z: 2.2 }, 0.08))), 0, 1.1))
  return g
}

// ---------- 节日餐桌布置：流苏桌旗上一圈常青枝和红果，四支长烛，两头各一套叠盘、餐巾和刀叉 ----------

function feastTable(p: string[]) {
  const [runner, ware, metal, berry] = p
  const g = new THREE.Group()
  const top = 0.5
  g.add(tagMat(rbox(98, 0.5, 32, runner, {}, 0.18), 'fabric'), ...[-1, 1].flatMap((s) => [44.6, 46.6].map((x) => tagMat(noOutline(box(0.8, 0.1, 31.4, metal, { x: s * x, y: 0.46 })), 'fabric'))))
  g.add(tagMat(noOutline(bakeMeshes([-1, 1].flatMap((s) => range(16).map((i) => box(3, 0.35, 1.1, metal, { x: s * 50.2, z: (i - 7.5) * 2 }))), metal)), 'fabric'))
  // 花环：两圈错开的针叶枝、红果、几只松果
  const green = '#4d7350'
  g.add(noOutline(torus(9.4, 1.3, shade(green, -0.08), { y: top + 1.2, rx: PI / 2 }, PI * 2, [8, 32])))
  const leaves: THREE.Object3D[] = []
  for (const i of range(27)) { const a = (i / 27) * PI * 2; const o = i % 3; leaves.push(turn(at(Math.cos(a) * (9.4 + (o - 1) * 1.7), top + 1.5 + (o === 1 ? 1 : 0.1), Math.sin(a) * (9.4 + (o - 1) * 1.7), cylX(0.55, 5, green, 0, 0, 0, 5)), 0, -a + PI / 2 + (o - 1) * 0.6, 0.16)) }
  g.add(...leaves)
  for (const i of range(12)) { const a = (i / 12) * PI * 2 + 0.2; g.add(ball(0.95, berry, { x: Math.cos(a) * (9 + (i % 3)), y: top + 3 - (i % 3) * 0.5, z: Math.sin(a) * (9 + (i % 3)) }, undefined, [10, 8])) }
  // 中央大蜡烛和两侧两对长烛
  const flame = (y: number) => [cyl(0.12, 0.12, 0.9, DARK, { y }, 5), ball(0.62, '#ffc76a', { y: y + 1.5 }, [0.8, 1.6, 0.8], [8, 8])]
  g.add(at(0, top - 0.05, 0, cyl(5.2, 5.4, 0.8, metal, {}, 28), cyl(3.6, 3.6, 10, C.white, { y: 0.7 }, 26), ...flame(10.6)))
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    const h = k > 0 ? 6 : 9
    g.add(at(s * 17.6, top - 0.05, k * 7, lathe([[0.001, 0], [3.2, 0], [3.3, 0.5], [0.9, 1.4], [0.6, 2.4], [0.6, h - 1.6], [1.5, h - 0.5], [1.6, h + 0.8], [1, h + 0.8], [0.001, h + 0.4]], metal, 20), cyl(0.7, 0.95, 15, k > 0 ? berry : C.white, { y: h + 0.3 }, 12), ...flame(h + 15.2)))
  }
  // 两套餐位：人坐在桌子两端，刀叉分在盘子两边
  for (const s of [-1, 1]) {
    const e = turn(at(s * 32, top, 0), 0, (s * PI) / 2)
    e.add(lathe([[0.001, -0.05], [6.6, -0.05], [10.8, 0.9], [10.7, 1.2], [6.6, 0.4], [0.001, 0.4]], ware, 34), noOutline(torus(10.5, 0.2, metal, { y: 1.12, rx: PI / 2 }, PI * 2, [5, 36])), lathe([[0.001, 0.35], [4.6, 0.35], [7.8, 1.3], [7.7, 1.6], [4.6, 0.8], [0.001, 0.8]], shade(ware, -0.03), 30))
    e.add(tagMat(rbox(4.6, 1, 13, berry, { y: 1.27 }, 0.4), 'fabric'), rbox(5.2, 1.6, 1.8, metal, { y: 1.05 }, 0.5), cylX(0.4, 4.4, green, 0, 2.8, 0, 6), ball(0.6, C.white, { x: 1, y: 3.1 }, undefined, [8, 6]))
    // 叉在左、刀在右
    e.add(at(-13.3, -0.05, 0, rbox(0.9, 0.4, 10, metal, { z: 3 }, 0.15), rbox(2, 0.4, 2.2, metal, { z: -2.6 }, 0.15), ...[-0.75, 0, 0.75].map((x) => rbox(0.36, 0.36, 4.4, metal, { x, z: -5.4 }, 0.1))), at(13.3, -0.05, 0, rbox(1, 0.5, 8, metal, { z: 4 }, 0.2), rbox(1.5, 0.3, 9, STEEL, { x: 0.1, z: -4 }, 0.12)))
    g.add(e)
  }
  return g
}

// ---------- 竹凉席套组：一卷扎好的竹片凉席、一只拱面竹枕、一床叠好的夏凉被 ----------

function summerMat(p: string[]) {
  const [bamboo, edge, quilt] = p
  const g = new THREE.Group()
  const dk = shade(bamboo, -0.07)
  // 席卷：外圈一根根竹片，两头看得见一层层的卷
  const R = 8.4
  const n = 30
  const roll = at(0, R + 0.8, -9.4)
  roll.add(cylX(R - 0.5, 91, dk, 0, 0, 0, 32), ...range(n).map((i) => { const a = (i / n) * PI * 2; return turn(at(0, Math.cos(a) * (R - 0.2), Math.sin(a) * (R - 0.2), box(91.6, 1.1, 1.5, i % 2 ? bamboo : shade(bamboo, 0.03), { y: -0.55 })), a) }))
  for (const s of [-1, 1]) {
    // 卷端：布包边的一圈螺旋
    const sp = range(40).map((i): V3 => { const a = (i / 13) * PI * 2; const r = 1.4 + (i / 39) * 6; return [s * 45.5, Math.cos(a) * r, Math.sin(a) * r] })
    roll.add(noOutline(tube(sp, 0.42, bamboo, { seg: 90, radial: 5 })))
    roll.add(tagMat(cylX(R + 0.8, 3, edge, s * 27, 0, 0, 40), 'fabric'), tagMat(turn(at(s * 27, R + 0.6, 1, rbox(1.2, 0.8, 3.2, edge, { x: -1, z: 0.6 }, 0.3), rbox(1.2, 0.8, 3.2, edge, { x: 1, z: 0.6 }, 0.3), rbox(2, 1.3, 1.6, shade(edge, -0.06), { y: -0.1 }, 0.4)), 0.1), 'fabric'))
  }
  g.add(roll)
  // 夏凉被：薄薄四层，一角滚边
  const q = at(-21, 0, 13.4, foldStack(44, 24, 2.2, 4, quilt))
  q.add(tagMat(rbox(44.2, 2.3, 3, edge, { y: 6.2, z: 9.6 }, 1), 'bedding'))
  g.add(q)
  // 竹枕：两块弧形端板 + 一排竹条拱面
  const pl = at(25, 0, 12.6)
  const arch = (z: number) => 5.4 + 4 * Math.cos((z / 9) * (PI / 2) * 0.86)
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape([new THREE.Vector2(-9, 0), new THREE.Vector2(9, 0), ...range(13).map((i) => { const z = 9 - (i * 18) / 12; return new THREE.Vector2(z, arch(z) - 0.5) })])
    pl.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false }).translate(0, 0, -0.8).rotateY(-PI / 2).translate(s * 16.4, 0, 0), dk))
  }
  for (const i of range(11)) { const z = (i - 5) * 1.68; const sl = (arch(z + 0.5) - arch(z - 0.5)); pl.add(turn(at(0, arch(z) - 0.75, z, rbox(37.4, 0.9, 1.4, i % 2 ? bamboo : shade(bamboo, 0.03), {}, 0.3)), -Math.atan(sl))) }
  pl.add(...[-6, 6].map((z) => cylX(0.8, 33, dk, 0, 2, z, 10)))
  g.add(pl)
  return g
}

// ---------- 素材表 ----------

const TRI_PALS: Pal[] = [
  ['nordic', [N.gray, N.white, N.blue]],
  ['modern', ['#6d7178', M.light, M.white]],
  ['japanese', [J.tatami, J.sumi, J.washi]],
  ['cute', [C.sakura, C.white, C.mint]],
]
const AIR_PALS: Pal[] = [
  ['modern', ['#7c8896', '#aab3bd', '#dfe3e6']],
  ['nordic', [N.blue, N.linen, N.mustard]],
  ['retro', [R.teal, R.cream, R.orange]],
  ['farmhouse', [F.navy, F.linen, F.barn]],
]
const LUG_PALS: Pal[] = [
  ['classic', [CL.walnut, CL.navy, CL.wine, CL.gold]],
  ['nordic', [N.oak, '#8d9296', N.sage, '#8d9296']],
  ['modern', [M.walnut, M.char, M.silver, M.gray]],
  ['chinese', [CN.rosewood, CN.ivory, '#4f6a5c', CN.brass]],
  ['farmhouse', [F.white, F.navy, F.oak, F.iron]],
]
const TROL_PALS: Pal[] = [
  ['classic', [CL.walnut, CL.gold, CL.ivory, CL.blue]],
  ['modern', [M.walnut, M.black, M.white, M.gray]],
  ['nordic', [N.oak, '#8d9296', N.white, N.sage]],
  ['chinese', [CN.rosewood, CN.brass, CN.celadon, CN.ivory]],
  ['farmhouse', [F.white, F.iron, F.linen, F.barn]],
]
const HANG_PALS: Pal[] = [
  ['nordic', [N.oak, N.oak, N.linen, '#8d9296']],
  ['farmhouse', [F.white, F.sage, F.linen, F.iron]],
  ['industrial', [I.walnut, I.walnut, I.leather, I.iron]],
  ['chinese', [CN.walnut, CN.walnut, CN.ivory, CN.brass]],
]
const BENCH_PALS: Pal[] = [
  ['farmhouse', [F.white, F.navy, '#b99a5e', F.barn]],
  ['nordic', [N.oak, N.gray, '#a8794f', N.sage]],
  ['chinese', [CN.rosewood, '#5f7f6f', CN.brass, '#a5463a']],
  ['classic', [CL.ivory, CL.blue, CL.gold, CL.wine]],
  ['modern', [M.walnut, '#c9c6be', M.char, '#7f8b96']],
]

const WARM_PALS: Pal[] = [
  ['japanese', [J.hinoki, J.washi, J.sumi]],
  ['farmhouse', [F.oak, F.linen, F.iron]],
  ['chinese', [CN.walnut, CN.ivory, CN.brass]],
  ['classic', [CL.walnut, CL.wine, CL.gold]],
]
const DRIP_PALS: Pal[] = [
  ['modern', [M.white, '#5b6068', '#4a6a8c', M.walnut]],
  ['nordic', [N.sage, N.white, N.mustard, N.oak]],
  ['industrial', ['#4a4c50', I.steel, '#8a3f34', I.walnut]],
  ['farmhouse', [F.linen, F.navy, F.barn, F.oak]],
]
const COOL_PALS: Pal[] = [
  ['modern', ['#8cbcd4', '#e4e6e6', '#6d7a86']],
  ['cute', [C.mint, C.white, C.sakura]],
  ['nordic', ['#9fc0c4', N.linen, N.mustard]],
]
const FANS_PALS: Pal[] = [
  ['modern', [M.white, '#c8d4dc', '#5b6068']],
  ['cute', [C.white, C.sakura, C.mint]],
  ['retro', [R.cream, R.teal, R.orange]],
  ['classic', [CL.gold, CL.ivory, CL.navy]],
]
const HEAT_PALS: Pal[] = [
  ['nordic', [N.gray, N.linen, N.white]],
  ['classic', [CL.wine, CL.ivory, '#e8e2d4']],
  ['farmhouse', [F.navy, F.linen, '#e8e2d4']],
  ['cute', [C.sakura, C.white, C.white]],
]
const FEAST_PALS: Pal[] = [
  ['classic', [CL.wine, CL.ivory, CL.gold, '#b8323a']],
  ['farmhouse', [F.linen, F.white, '#b99a5e', F.barn]],
  ['chinese', ['#a5342c', CN.ivory, CN.brass, '#c8402f']],
  ['nordic', [N.sage, N.white, '#c9a25a', '#c0504a']],
]
const MAT_PALS: Pal[] = [
  ['chinese', ['#c9a86a', '#4f6a5c', CN.ivory]],
  ['japanese', ['#d6bc84', J.sumi, J.washi]],
  ['nordic', ['#dcc594', N.blue, N.white]],
  ['farmhouse', ['#c9a86a', F.navy, F.sage]],
]

export const SEASON_GUEST: AssetDef[] = [
  define('gs-trifold', '三折客床垫', 'bedroom', [97, 192.8, 22.3], TRI_PALS, fitBuild(trifold(true)), { type: 'bedding', mats: ['fabric', 'fabric', 'bedding'], series: 'gs-trifold', form: 'open', formLabel: '铺开' }),
  define('gs-trifold-folded', '三折客床垫', 'bedroom', [97, 65.5, 32.9], TRI_PALS, fitBuild(trifold(false)), { type: 'bedding', mats: ['fabric', 'fabric', 'bedding'], series: 'gs-trifold', form: 'folded', formLabel: '收起' }),
  define('gs-air-mattress', '充气床垫', 'bedroom', [101.7, 196.5, 55.5], AIR_PALS, fitBuild(airMattress), { type: 'bedding', mats: ['pile', 'plastic', 'bedding'] }),
  define('gs-luggage-rack', '行李架', 'bedroom', [65.3, 45.6, 71.9], LUG_PALS, fitBuild(luggageRack), { type: 'luggage', tags: ['spot-bedroom'], mats: ['wood', 'fabric', 'plastic', 'metal'] }),
  define('gs-tea-trolley', '待客茶点推车', 'dining', [81.6, 42.5, 101.6], TROL_PALS, fitBuild(teaTrolley), { type: 'tea-set', tags: ['kitchenware', 'spot-dining'], mats: ['wood', 'metal', 'ceramic', 'fabric'] }),
  define('gs-chair-rack', '折叠餐椅挂架', 'dining', [CK.w, CK.d, 91], HANG_PALS, chairRack, { type: 'hook-rack', tags: ['cabinet', 'spot-utility'], mats: ['wood', 'wood', 'fabric', 'metal'], mount: CK.mount, surfaces: CK_SURFS }),
  fronted(1.7, 'gs-quilt-bench', '换季被褥收纳凳', 'bedroom', [QB.w, QB.d, 48.4], BENCH_PALS, quiltBench, { type: 'seat', tags: ['seat', 'cabinet', 'spot-bedroom'], mats: ['wood', 'fabric', 'metal', 'bedding'], surfaces: QB_SURFS, openable: true }),
  define('gs-foot-warmer', '暖脚箱', 'living', [50, 40, 31], WARM_PALS, fitBuild(footWarmer), { type: 'heater', tags: ['spot-living'], mats: ['wood', 'pile', 'metal'] }),
  define('gs-drip-bucket', '湿伞甩水桶', 'storage', [37.7, 36, 97.8], DRIP_PALS, fitBuild(dripBucket), { type: 'umbrella-stand', tags: ['spot-entry'], mats: ['plastic', 'plastic', 'fabric', 'wood'] }),
  define('gs-cool-mat', '宠物降温垫', 'pets', [86.4, 62.4, 8.5], COOL_PALS, fitBuild(coolMat), { type: 'pet-supply', tags: ['cat', 'dog'], mats: ['plastic', 'fabric', 'ceramic'] }),
  define('gs-desk-fans', '桌面小风扇组', 'tabletop', [48.2, 14.6, 28.7], FANS_PALS, fitBuild(deskFans), { ...PROP, type: 'fan', tags: ['fan', 'spot-counter', 'spot-shelf'], mats: ['plastic', 'plastic', 'plastic'] }),
  define('gs-heat-blanket', '叠好的电热毯', 'bedroom', [48, 38.2, 16.5], HEAT_PALS, fitBuild(heatBlanket), { ...PROP, type: 'bedding', tags: ['bed-ok', 'spot-shelf'], mats: ['pile', 'fabric', 'plastic'] }),
  define('gs-feast-table', '节日餐桌布置', 'tabletop', [103.4, 32, 27.1], FEAST_PALS, fitBuild(feastTable), { ...PROP, type: 'tableware', tags: ['tableware', 'no-stow', 'spot-table'], mats: ['fabric', 'ceramic', 'metal', 'fabric'] }),
  define('gs-summer-mat', '竹凉席套组', 'bedroom', [91.8, 44.2, 19.4], MAT_PALS, fitBuild(summerMat), { ...PROP, type: 'bedding', tags: ['bed-ok'], mats: ['wood', 'fabric', 'bedding'] }),
]
