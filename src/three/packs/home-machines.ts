// 家电和设备（hm- 前缀）：独立烤箱灶、落地洗碗机、餐具消毒柜、生啤柜、衣物护理柜、移动空调……
// 约定见 kit.ts 开头。带翻门的机身（烤箱、洗碗机）内胆是真空腔：四面板围出来，门上开窗能看进去。

import * as THREE from 'three'
import { ball, box, cup, cyl, markMirror, puck, rbox, shade, toon, torus } from '../toon'
import { C, drawerBox, drawerLevel, glow, holePanel, movable, rectPoly, slab, type AssetDef, type Poly, type SurfaceDef } from '../kit'
import { P, PI, bakeMeshes, cappedTube, cylX, cylZ, cylZFrom, fitBuild, glassPane, lathe, lit, mesh, noOutline, rod3, taperRod3, type V3 } from '../geo'
import { swingDoor } from '../cabinetKit'
import { CL, F, I, J, M, N, PROP, R, define, fronted, type Pal } from '../packkit'

const BRASS = '#c9a25a'
const STEEL = '#c3c7cc'
const LINER = '#dfe3e7'
const INK = '#2e3036'
const RAD = PI / 180
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 方钢丝编的篮筐：上下两圈边框 + 竖丝 + 底丝，烘成一个网格；(y) 为底，w × h × d 为外尺寸 */
function wireBasket(w: number, h: number, d: number, color: string, step = 5, t = 0.5) {
  const ms: THREE.Mesh[] = []
  for (const y of [0, h - t]) {
    for (const s of [-1, 1]) ms.push(box(w, t, t, color, { y, z: s * (d / 2 - t / 2) }), box(t, t, d - t * 2, color, { x: s * (w / 2 - t / 2), y }))
  }
  const nx = Math.round(w / step)
  const nz = Math.round(d / step)
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) ms.push(box(t * 0.8, h - t, t * 0.8, color, { x: -w / 2 + t / 2 + ((w - t) * i) / nx, y: t * 0.4, z: s * (d / 2 - t / 2) }))
  for (let i = 1; i < nz; i++) for (const s of [-1, 1]) ms.push(box(t * 0.8, h - t, t * 0.8, color, { x: s * (w / 2 - t / 2), y: t * 0.4, z: -d / 2 + t / 2 + ((d - t) * i) / nz }))
  for (let i = 1; i < nx; i++) ms.push(box(t * 0.8, t * 0.8, d - t, color, { x: -w / 2 + t / 2 + ((w - t) * i) / nx, y: t * 0.1 }))
  return bakeMeshes(ms, color)
}

/** 平的烤网 / 层架：边框 + 一排细条，(y) 为底 */
function wireShelf(w: number, d: number, color: string, y: number, z: number, n = 11) {
  const ms: THREE.Mesh[] = []
  for (const s of [-1, 1]) ms.push(box(w, 0.7, 0.7, color, { z: s * (d / 2 - 0.35) }), box(0.7, 0.7, d - 1.4, color, { x: s * (w / 2 - 0.35) }))
  for (let i = 1; i < n; i++) ms.push(box(0.45, 0.45, d - 0.8, color, { x: -w / 2 + (w * i) / n, y: 0.12 }))
  const m = bakeMeshes(ms, color)
  m.position.set(0, y, z)
  return m
}

/** 机身背面的检修板：一块薄板 + 一排散热缝 + 四颗螺丝，z 为机身背面的位置（板往外浮 0.5） */
function serviceBack(w: number, h: number, y: number, z: number, color: string) {
  const g = new THREE.Group()
  g.add(rbox(w, h, 0.9, shade(color, -0.03), { y, z }, 0.3))
  const n = Math.floor((h * 0.5) / 2)
  g.add(bakeMeshes(range(n).map((i) => box(w * 0.7, 0.8, 0.4, INK, { y: y + h * 0.3 + i * 2, z: z - 0.4 })), INK))
  for (const s of [-1, 1]) for (const k of [2, h - 2]) g.add(cylZ(0.6, 0.4, STEEL, s * (w / 2 - 2), y + k, z - 0.5, 10))
  return g
}

/** 波纹软管：沿路径的圆管，隔一圈鼓一圈 */
function corrugated(pts: V3[], r: number, color: string, rings: number, radial = 14) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal')
  const geo = new THREE.TubeGeometry(curve, rings, r, radial, false)
  const pos = geo.attributes.position
  const c = new THREE.Vector3()
  const v = new THREE.Vector3()
  for (let i = 0; i <= rings; i++) {
    if (i % 2) continue
    curve.getPointAt(i / rings, c)
    for (let k = 0; k <= radial; k++) {
      const j = i * (radial + 1) + k
      v.fromBufferAttribute(pos, j).sub(c).multiplyScalar(0.88).add(c)
      pos.setXYZ(j, v.x, v.y, v.z)
    }
  }
  geo.computeVertexNormals()
  return mesh(geo, color)
}

// ---------- 独立式烤箱灶：上面四眼灶，中间带窗的翻门烤箱（里面两层烤网、一盘面包），下面一只放烤盘的抽屉 ----------

const RG = { w: 60, d: 60, h: 101.8 }
/** 底下放烤盘的抽屉 */
const RG_DR = { x0: -25.8, x1: 25.8, y0: 6.4, y1: 25.6, z: 30, depth: 48, th: 3 }
function rangeCooker(p: string[]) {
  const [front, body, metal] = p
  const g = new THREE.Group()
  const cav = '#50535a'
  g.add(rbox(54, 6.4, 50, INK, { z: -2 }, 0.4))
  for (const s of [-1, 1]) g.add(rbox(5, 80.2, 56.6, body, { x: s * 27.5, y: 6, z: -1.7 }, 0.5))
  g.add(rbox(50.4, 80, 2.4, shade(body, -0.06), { y: 6, z: -28 }, 0.3), serviceBack(40, 30, 16, -29.3, body))
  // 炉膛：底、顶、两侧和后壁都贴一层深色搪瓷
  g.add(rbox(50.4, 4, 53.6, cav, { y: 26.6, z: -0.6 }, 0.3), rbox(50.4, 3, 53.6, cav, { y: 72, z: -0.6 }, 0.3))
  for (const s of [-1, 1]) {
    g.add(rbox(0.8, 41.8, 53, cav, { x: s * 24.7, y: 30.4, z: -0.6 }, 0.2))
    for (const y of [40.4, 54.4]) g.add(box(1, 0.8, 48, shade(cav, 0.12), { x: s * 23.9, y, z: -1 }))
  }
  g.add(rbox(49.4, 41.8, 0.8, cav, { y: 30.4, z: -27.1 }, 0.2))
  for (const y of [41.2, 55.2]) g.add(wireShelf(48, 46, STEEL, y, -2, 10))
  g.add(rbox(34, 1.6, 26, shade(cav, -0.12), { y: 41.8, z: -1 }, 0.5))
  for (const x of [-10.4, 0, 10.4]) g.add(rbox(8.4, 6, 20, '#d9a35c', { x, y: 43.2, z: -1 }, 2.8))
  // 抽屉：抽屉盒比面板窄（两边是机身侧板）
  g.add(drawerBox({ ...RG_DR, color: front, inner: shade(cav, 0.1), knob: false, front: (_w, h) => [rbox(59.4, h, 3, front, { z: -1.5 }, 0.6), rbox(34, 1.6, 2, metal, { y: h - 5, z: 0.8 }, 0.6)] }))
  // 翻门：上沿一根横把手
  const door = new THREE.Group()
  door.add(holePanel(59.4, 46.2, 3, front, [{ kind: 'rect', x: 0, y: 9, w: 42, h: 23, r: 3 }], {}, 1))
  door.add(holePanel(45, 26, 0.8, INK, [{ kind: 'rect', x: 0, y: 2.2, w: 40.4, h: 21.6, r: 2.4 }], { y: 7.6, z: 1.7 }, 2))
  door.add(glassPane(43, 24, 0.6, { y: 8.6, z: 0 }))
  for (const s of [-1, 1]) door.add(cylZFrom(1, 3.4, metal, s * 22, 40.6, 1.2, 12))
  door.add(cylX(1.1, 50, metal, 0, 40.6, 4.2, 16))
  door.position.set(0, 27.3, 28.5)
  g.add(movable(door, { kind: 'flap', angle: 85 * RAD }))
  // 控制面板：五只旋钮，中间一块时钟
  g.add(rbox(60, 12, 4, body, { y: 74.4, z: 28 }, 0.6))
  for (const x of [-24, -15.4, 15.4, 24]) g.add(cylZ(2.5, 2.6, metal, x, 80.4, 31, 20), box(0.5, 2, 0.3, INK, { x, y: 80.4, z: 32.35 }))
  g.add(rbox(15, 6, 0.8, INK, { y: 77.4, z: 30.2 }, 0.3))
  g.add(lit(rbox(8, 2.6, 0.4, '#ffb46a', { y: 79.1, z: 30.6 }, 0.1), '#ffb46a', 0.6))
  // 灶面
  g.add(rbox(60, 2, 60, metal, { y: 86 }, 0.6))
  g.add(rbox(60, 14, 2, body, { y: RG.h - 14, z: -29 }, 0.6))
  const bars: THREE.Mesh[] = []
  for (const s of [-1, 1]) {
    const cx = s * 14.6
    for (const x of [-12.6, 12.6]) bars.push(box(1.2, 1.2, 50, INK, { x: cx + x, y: 90.4, z: 1.4 }))
    for (const z of [-24.2, 1.4, 27]) bars.push(box(24, 1.2, 1.2, INK, { x: cx, y: 90.4, z: Math.min(z, 25.8) }))
    for (const x of [-12.6, 12.6]) for (const z of [-22.8, 25.6]) bars.push(box(1.2, 2.6, 1.2, INK, { x: cx + x, y: 87.9, z }))
    for (const z of [-11.2, 13.8]) {
      const r = s * z > 0 ? 4.4 : 3.4
      g.add(cyl(r, r + 0.5, 1.2, STEEL, { x: cx, y: 87.9, z }, 24), puck(r - 0.7, 1.2, INK, { x: cx, y: 89, z }, [20, 2]))
      for (const k of [-1, 1]) bars.push(box(9.6, 1.2, 1, INK, { x: cx + k * 7.4, y: 90.4, z }), box(1, 1.2, 9, INK, { x: cx, y: 90.4, z: z + k * 7.4 }))
    }
  }
  g.add(bakeMeshes(bars, INK))
  return g
}

// ---------- 落地洗碗机：翻门打开能看见两层碗篮，下层插着盘子，上层倒扣着杯子 ----------

const DW = { w: 60, d: 60, h: 85 }
function dishwasher(p: string[]) {
  const [front, body, metal] = p
  const g = new THREE.Group()
  g.add(rbox(56, 9.6, 50, INK, { z: -3 }, 0.4))
  for (const s of [-1, 1]) g.add(rbox(3, 73, 56.6, body, { x: s * 28.5, y: 9, z: -1.7 }, 0.4))
  g.add(rbox(54.4, 73, 2.4, shade(body, -0.06), { y: 9, z: -28.1 }, 0.3), serviceBack(42, 26, 13, -29.3, body))
  g.add(rbox(60, 3.2, 60, body, { y: DW.h - 3.2 }, 0.8))
  g.add(rbox(54.4, 3, 53.6, LINER, { y: 9.2, z: -0.6 }, 0.3), rbox(54.4, 2, 53.6, LINER, { y: 80, z: -0.6 }, 0.3), rbox(54, 68.4, 0.8, LINER, { y: 12, z: -27.2 }, 0.2))
  for (const s of [-1, 1]) g.add(rbox(0.8, 68.4, 53, LINER, { x: s * 26.8, y: 12, z: -0.6 }, 0.2))
  // 下层：篮筐架在四只小轮上，盘子一片片斜插着；旋转喷臂
  g.add(cyl(1.6, 2.2, 3, STEEL, { y: 12, z: -2 }, 16), rbox(40, 1.2, 4, STEEL, { y: 14.4, z: -2 }, 0.5))
  const lower = wireBasket(50, 12, 48, '#9aa1a8', 6.25)
  lower.position.set(0, 19, -2)
  g.add(lower)
  for (const x of [-24.8, 24.8]) for (const z of [-18, 14]) g.add(cylX(1.5, 1.4, '#6f757c', x, 18.4, z, 14), box(1.6, 1, 5, LINER, { x: x + Math.sign(x) * 0.9, y: 16.2, z }))
  for (const x of [-24.8, 24.8]) g.add(box(3, 0.9, 46, LINER, { x: x + Math.sign(x) * 0.6, y: 16.1, z: -2 }))
  for (const i of range(7)) {
    const m = cyl(10.4, 6.6, 1.2, i % 3 ? C.white : N.blue, {}, 28)
    m.position.set(-11, 29.2, -20 + i * 5.6)
    m.rotation.x = PI / 2 - 0.16
    g.add(m)
  }
  for (const i of range(4)) {
    const m = cup(7.4, 3.6, 6, 0.6, i % 2 ? '#e8d9bf' : C.white, {}, 24)
    m.position.set(13, 26.2, -18 + i * 9.4)
    m.rotation.x = PI / 2 + 0.3
    g.add(m)
  }
  // 上层：两侧滑轨托着，左半边倒扣着杯子，右半边空着能放
  const upper = wireBasket(50, 9, 48, '#9aa1a8', 6.25)
  upper.position.set(0, 52, -2)
  g.add(upper)
  for (const s of [-1, 1]) g.add(box(2.4, 1.4, 48, STEEL, { x: s * 25.8, y: 55, z: -2 }))
  for (const x of [-18, -6])
    for (const z of [-17, -5, 7]) {
      const c = cup(4, 3.2, 9, 0.5, (x + z) % 5 ? C.white : '#a8c8c4', {}, 14)
      c.position.set(x, 61.4, z)
      c.rotation.x = PI
      g.add(c)
    }
  // 翻门：内侧一层内胆板，带洗涤剂盒
  const door = new THREE.Group()
  door.add(rbox(59.4, 70.2, 3, front, {}, 0.6), rbox(50, 62, 1, LINER, { y: 3.6, z: -1.9 }, 0.4))
  door.add(rbox(12, 9, 0.8, '#8d949b', { x: -8, y: 34, z: -2.6 }, 0.3), cylZ(2.6, 0.8, '#a4abb2', 6, 38.5, -2.6, 18))
  door.add(rbox(59.4, 0.5, 0.5, shade(front, -0.25), { y: 60.4, z: 1.4 }, 0.1))
  door.add(rbox(30, 2, 2.2, metal, { y: 55.4, z: 2 }, 0.7))
  door.add(rbox(17, 4, 0.6, INK, { x: 0, y: 63.4, z: 1.5 }, 0.2), lit(rbox(6, 1.8, 0.4, '#9fe3ff', { x: -3, y: 64.5, z: 1.8 }, 0.1), '#9fe3ff', 0.6))
  for (const x of [13, 17, 21]) door.add(cylZ(1, 0.7, metal, x, 65.4, 1.7, 14))
  door.position.set(0, 11.2, 28.5)
  g.add(movable(door, { kind: 'flap', angle: 88 * RAD }))
  return g
}

// ---------- 餐具消毒柜：上下两扇茶色玻璃门，上层紫外线、下层高温，层架放碗盘 ----------

const SZ = { w: 45, d: 40, h: 88, foot: 4, mid: 46 }
const SZ_LV = [
  { y: 8.4, h: 16 },
  { y: 26.8, h: 16.6 },
  { y: 48.4, h: 14.6 },
  { y: 65.4, h: 14.6 },
]
function sterilizer(p: string[]) {
  const [front, body, metal] = p
  const g = new THREE.Group()
  const db = SZ.d - 2
  for (const x of [-18, 18]) for (const z of [-15, 13]) g.add(cyl(1.8, 1.5, SZ.foot + 0.3, INK, { x, z }, 14))
  for (const s of [-1, 1]) g.add(rbox(2.2, SZ.h - SZ.foot, db, body, { x: s * (SZ.w / 2 - 1.1), y: SZ.foot, z: -1 }, 0.5))
  g.add(rbox(40.4, SZ.h - SZ.foot - 1, 2, shade(body, -0.05), { y: SZ.foot + 0.5, z: -SZ.d / 2 + 1.7 }, 0.3), serviceBack(30, 26, 14, -SZ.d / 2 + 0.7, body))
  g.add(rbox(41, 4.4, db - 1, LINER, { y: SZ.foot, z: -0.5 }, 0.3), rbox(41, 2.4, db - 1, LINER, { y: SZ.mid, z: -0.5 }, 0.3))
  g.add(rbox(41, 5.4, db, body, { y: SZ.h - 5.4, z: -1 }, 0.5))
  g.add(rbox(40.6, 73.6, 0.7, LINER, { y: 8.6, z: -SZ.d / 2 + 2.7 }, 0.2))
  for (const s of [-1, 1]) g.add(rbox(0.7, 73.6, db - 3, LINER, { x: s * 20.1, y: 8.6, z: 0 }, 0.2))
  // 层架：冲孔的钢板
  for (const y of [SZ_LV[1].y, SZ_LV[3].y]) g.add(rbox(39.8, 1.4, 32, STEEL, { y: y - 1.4, z: -0.4 }, 0.3))
  // 灯管：上层蓝色紫外灯，下层红色石英管，都贴在后壁
  g.add(cylX(0.8, 30, '#c9b8ff', 0, 78.6, -16, 12), cylX(1.1, 2, STEEL, -15.6, 78.6, -16, 12), cylX(1.1, 2, STEEL, 15.6, 78.6, -16, 12))
  g.add(cylX(0.8, 30, '#ff9a6a', 0, 41, -16, 12), cylX(1.1, 2, STEEL, -15.6, 41, -16, 12), cylX(1.1, 2, STEEL, 15.6, 41, -16, 12))
  for (const y of [77.4, 39.8]) for (const s of [-1, 1]) g.add(box(1, 2.4, 2.4, STEEL, { x: s * 15.6, y, z: -17 }))
  // 两扇门
  const zf = SZ.d / 2
  const doorOf = (y0: number, y1: number, top: boolean) => {
    const h = y1 - y0
    const parts: THREE.Object3D[] = [
      holePanel(44.4, h, 1.8, front, [{ kind: 'rect', x: 0, y: top ? 8.4 : 5, w: 34.4, h: h - (top ? 13.4 : 10), r: 2.4 }], { y: y0, z: zf - 0.9 }, 1),
      glassPane(35.4, h - (top ? 12.4 : 9), 0.5, { y: y0 + (top ? 7.9 : 4.5), z: zf - 0.9 }, '#8a7f86'),
      rbox(1.4, 16, 1.8, metal, { x: 19.7, y: y0 + h / 2 - 8, z: zf + 0.8 }, 0.5),
    ]
    if (top) parts.push(rbox(16, 3.4, 0.5, INK, { x: -8, y: y0 + 2.4, z: zf + 0.1 }, 0.15), lit(rbox(5, 1.6, 0.3, '#9fe3ff', { x: -11, y: y0 + 3.3, z: zf + 0.4 }, 0.1), '#9fe3ff', 0.6), ...[4, 8.4].map((x) => cylZ(1, 0.6, metal, x, y0 + 4.1, zf + 0.2, 14)))
    return swingDoor(parts, -22.2, zf - 0.9, 'left', 105 * RAD)
  }
  g.add(doorOf(SZ.foot + 0.3, SZ.mid + 1, false), doorOf(SZ.mid + 1.6, SZ.h - 0.4, true))
  return g
}

// ---------- 生啤柜：带脚轮的冷柜，顶上酒塔和接水盘，围一圈栏杆；开门看见一只酒桶和气瓶 ----------

const KG = { w: 52, d: 58, base: 8, top: 84 }
function kegCooler(p: string[]) {
  const [front, body, metal] = p
  const g = new THREE.Group()
  const zf = KG.d / 2
  for (const x of [-21, 21])
    for (const z of [-23, 20]) {
      g.add(cylX(3, 2.4, INK, x, 3, z, 18), cylX(1.2, 3, STEEL, x, 3, z, 12))
      for (const s of [-1, 1]) g.add(box(0.5, 5.4, 2.6, STEEL, { x: x + s * 1.6, y: 2.6, z }))
      g.add(rbox(5, 0.8, 5, STEEL, { x, y: 7.5, z }, 0.2))
    }
  const h = KG.top - KG.base
  for (const s of [-1, 1]) g.add(rbox(3, h - 2, KG.d - 3.4, body, { x: s * (KG.w / 2 - 1.5), y: KG.base, z: -1.7 }, 0.6))
  g.add(rbox(46.8, h - 2, 3, body, { y: KG.base, z: -zf + 2.2 }, 0.3), serviceBack(36, 30, KG.base + 6, -zf + 0.7, shade(body, 0.1)))
  g.add(rbox(46.4, 3, KG.d - 5.4, LINER, { y: KG.base, z: -0.8 }, 0.3))
  g.add(rbox(KG.w, 3, KG.d, body, { y: KG.top - 3 }, 1))
  for (const s of [-1, 1]) g.add(rbox(0.8, h - 5.8, KG.d - 6.4, LINER, { x: s * 22.8, y: KG.base + 2.9, z: -1.2 }, 0.2))
  g.add(rbox(45.8, h - 5.8, 0.8, LINER, { y: KG.base + 2.9, z: -zf + 3.8 }, 0.2))
  // 酒桶：两圈凸箍，顶上带把手的圈和出酒阀
  const y0 = KG.base + 3
  g.add(lathe([[0, 0], [15.4, 0], [16, 0.8], [16, 5], [15.4, 6], [15.4, 13], [16.4, 14], [16.4, 16], [15.4, 17], [15.4, 29], [16.4, 30], [16.4, 32], [15.4, 33], [15.4, 40], [14, 44], [0, 45.4]], STEEL, 36).translateX(-6).translateY(y0).translateZ(3))
  g.add(lathe([[14.4, 43], [15.4, 43], [15.4, 51.4], [14.6, 51.8], [14, 51.4], [14, 43]], STEEL, 36).translateX(-6).translateY(y0).translateZ(3))
  g.add(cyl(2.6, 3.2, 6, INK, { x: -6, y: y0 + 44.8, z: 3 }, 18), rod3([-6, y0 + 49, 3], [2.4, y0 + 53.4, 3], 0.7, INK, 8))
  g.add(cappedTube([[-6, y0 + 50, 3], [-6, y0 + 58, 1], [-4, y0 + 64, -2], [0, y0 + 71, -5]], 0.6, '#cfd6da', { seg: 20, radial: 8 }))
  // 气瓶 + 减压表
  g.add(lathe([[0, 0], [5.2, 0], [5.6, 0.6], [5.6, 32], [4.6, 36], [2, 38.4], [1.5, 39], [1.5, 42], [0, 42]], '#6f9a80', 24).translateX(16).translateY(y0).translateZ(-14))
  g.add(rbox(4, 3, 3, BRASS, { x: 16, y: y0 + 41.4, z: -14 }, 0.5), cylZ(2.4, 1.2, C.white, 16, y0 + 46.4, -12.6, 18), cyl(0.6, 0.6, 3, BRASS, { x: 16, y: y0 + 43.8, z: -13.4 }, 8))
  g.add(cappedTube([[14.2, y0 + 42.8, -14], [8, y0 + 45, -13], [0, y0 + 49, -6], [-3.6, y0 + 47.6, 1]], 0.45, '#8f3a34', { seg: 20, radial: 6 }))
  // 台面：黑色皮垫、接水盘、酒塔
  const ty = KG.top
  g.add(rbox(KG.w - 6, 0.8, KG.d - 6, INK, { y: ty - 0.3 }, 0.3))
  g.add(cyl(4.6, 5.4, 1.6, metal, { y: ty + 0.3, z: -5 }, 28), cyl(3.8, 3.8, 32, metal, { y: ty + 1.6, z: -5 }, 28), puck(4.1, 2, metal, { y: ty + 33, z: -5 }))
  for (const s of [-1, 1]) {
    g.add(cylZ(1.5, 6, metal, s * 1.9, ty + 27, 0.6, 16), cappedTube([[s * 1.9, ty + 27, 3.2], [s * 1.9, ty + 26, 5], [s * 1.9, ty + 21.6, 5.6]], 0.9, metal, { seg: 12, radial: 10 }))
    g.add(cyl(0.5, 0.5, 3, metal, { x: s * 1.9, y: ty + 28, z: 2.4 }, 8), lathe([[0, 0], [0.9, 0.2], [1.5, 6], [1.7, 9], [1.2, 10.4], [0, 10.8]], s < 0 ? front : BRASS, 14).translateX(s * 1.9).translateY(ty + 30.6).translateZ(2.4))
  }
  g.add(rbox(26, 1.6, 15, STEEL, { y: ty + 0.3, z: 10 }, 0.4))
  g.add(bakeMeshes(range(9).map((i) => box(24, 0.4, 0.6, INK, { y: ty + 1.7, z: 4.2 + i * 1.45 })), INK))
  // 一杯刚接的
  g.add(lathe([[0, 0], [3, 0], [3.2, 0.4], [3.6, 9.6], [0, 9.6]], '#eab04a', 24).translateX(-1.9).translateY(ty + 2).translateZ(8.6), puck(3.5, 2, '#fff6e2', { x: -1.9, y: ty + 11.2, z: 8.6 }))
  g.add(cappedTube([[-5.2, ty + 9.6, 8.6], [-8, ty + 9.4, 8.6], [-8.2, ty + 5, 8.6], [-5, ty + 4.2, 8.6]], 0.5, '#dfe9ec', { seg: 14, radial: 8 }))
  // 栏杆：三面，前面敞开
  const ry = ty + 7
  g.add(cappedTube([[-23, ry, 22], [-23, ry, -20], [-22, ry, -24.6], [-18, ry, -26], [18, ry, -26], [22, ry, -24.6], [23, ry, -20], [23, ry, 22]], 0.8, metal, { seg: 56, radial: 8 }))
  for (const [x, z] of [[-23, 21], [-23, -2], [-18, -26], [18, -26], [23, -2], [23, 21]]) g.add(cyl(0.7, 0.9, 7.2, metal, { x, y: ty - 0.4, z }, 10))
  // 门
  const dh = h - 3.8
  g.add(swingDoor([rbox(51.4, dh, 3, front, { y: KG.base + 0.3, z: zf - 1.5 }, 0.8), rbox(43, dh - 8, 0.8, LINER, { y: KG.base + 4, z: zf - 3.3 }, 0.3), rbox(1.8, 26, 2.2, metal, { x: 21.6, y: KG.base + 34, z: zf + 0.9 }, 0.7), cylZ(6, 0.8, metal, 0, KG.base + 46, zf + 0.1, 28), cylZ(5, 0.6, shade(front, 0.12), 0, KG.base + 46, zf + 0.4, 28)], -25.7, zf - 1.5, 'left', 100 * RAD))
  return g
}

// ---------- 衣物护理柜：整面黑镜门，里面一根会晃的挂杆、下面一块透气搁板；底下翻门里两只水箱 ----------

const GC = { w: 46, d: 56, h: 186, sill: 32 }
function garmentCare(p: string[]) {
  const [front, body, metal] = p
  const g = new THREE.Group()
  const zf = GC.d / 2
  const db = GC.d - 2.4
  g.add(rbox(42, 5.4, 46, INK, { z: -2 }, 0.4))
  for (const s of [-1, 1]) g.add(rbox(2.4, GC.h - 5, db, body, { x: s * (GC.w / 2 - 1.2), y: 5, z: -1.2 }, 0.6))
  g.add(rbox(42, GC.h - 6, 2, shade(body, -0.04), { y: 5.4, z: -zf + 1.6 }, 0.3), serviceBack(32, 40, 14, -zf + 0.7, body))
  g.add(rbox(41.6, 3, db, body, { y: GC.h - 3.2, z: -1.2 }, 0.5), rbox(41.6, 2, db - 1, LINER, { y: 5, z: -1 }, 0.3))
  g.add(rbox(41.6, 3, db - 1, LINER, { y: GC.sill - 3.4, z: -1 }, 0.3))
  // 内胆 + 顶上一条灯
  for (const s of [-1, 1]) g.add(rbox(0.7, 150, db - 3, LINER, { x: s * 20.4, y: GC.sill - 1, z: -0.4 }, 0.2))
  g.add(rbox(41, 150, 0.7, LINER, { y: GC.sill - 1, z: -zf + 2.8 }, 0.2), rbox(41, 1.4, db - 3, LINER, { y: 180.6, z: -0.4 }, 0.2))
  g.add(lit(rbox(26, 0.8, 3, '#fff4d6', { y: 180, z: 14 }, 0.3), '#fff4d6', 0.7))
  // 挂杆：两端吊在顶上的摆臂里
  g.add(cylX(1.2, 36, metal, 0, 170, -1, 16))
  for (const s of [-1, 1]) g.add(rbox(2, 13.6, 4, metal, { x: s * 17, y: 167.6, z: -1 }, 0.6))
  // 透气搁板：五条喷汽缝
  g.add(rbox(40.2, 2, 44, body, { y: 36, z: -1.4 }, 0.5))
  g.add(bakeMeshes(range(5).map((i) => box(28, 0.4, 1.4, INK, { y: 37.8, z: -13 + i * 5.8 })), INK))
  g.add(cylX(1.6, 30, STEEL, 0, 34.6, -1.4, 12))
  // 水箱：一只清水、一只废水，前面有提手
  for (const s of [-1, 1]) {
    g.add(rbox(18, 17, 30, s < 0 ? '#bfe0ee' : '#c9ced3', { x: s * 9.8, y: 6.9, z: 8.4 }, 1.6))
    g.add(rbox(10, 2, 1.4, INK, { x: s * 9.8, y: 17.6, z: 23.6 }, 0.5), cyl(2.4, 2.4, 1.4, INK, { x: s * 9.8, y: 23.7, z: 14 }, 16))
  }
  // 底翻门
  const flap = new THREE.Group()
  flap.add(rbox(45.4, 25, 2.2, front, {}, 0.6), rbox(14, 1.2, 1.2, metal, { y: 21, z: 1.2 }, 0.4))
  flap.position.set(0, 5.6, zf - 1.1)
  g.add(movable(flap, { kind: 'flap', angle: 62 * RAD }))
  // 整面门：黑镜面、边框、竖把手、触控条；门背后一块压裤线的夹板
  const y0 = GC.sill - 0.6
  const dh = GC.h - y0 - 0.4
  const mirror = rbox(39.6, dh - 6, 0.6, '#5b6168', { y: y0 + 3, z: zf + 0.1 }, 0.25)
  markMirror(mirror)
  g.add(
    swingDoor(
      [
        rbox(45.4, dh, 2.2, front, { y: y0, z: zf - 1.1 }, 0.6),
        mirror,
        lit(rbox(9, 1.2, 0.3, '#bfe9ff', { y: 118, z: zf + 0.5 }, 0.1), '#bfe9ff', 0.7),
        rbox(1.6, 46, 2.2, metal, { x: 21.2, y: 84, z: zf + 0.9 }, 0.6),
        rbox(28, 74, 1.4, shade(body, 0.02), { y: 72, z: zf - 2.8 }, 0.5),
        ...[70, 144].map((y) => rbox(30, 3, 2.2, metal, { y, z: zf - 3 }, 0.6)),
      ],
      -GC.w / 2 + 0.3,
      zf - 1.1,
      'left',
      100 * RAD,
    ),
  )
  return g
}

// ---------- 移动空调：四只脚轮的立式机身，前面一片导风板，背后一根波纹排风管接到墙上的风口 ----------

function portableAc(p: string[]) {
  const [body, trim, acc] = p
  const g = new THREE.Group()
  for (const x of [-15, 15])
    for (const z of [-10, 10]) g.add(cylX(2.4, 1.8, INK, x, 2.4, z, 16), cyl(1.1, 1.1, 1.8, STEEL, { x, y: 3.6, z }, 10), rbox(4.4, 1, 4.4, STEEL, { x, y: 4.6, z }, 0.3))
  g.add(rbox(44, 68, 34, body, { y: 5.4 }, 6))
  g.add(rbox(36, 5, 30, trim, { y: 4.8 }, 1.4))
  // 出风口：深色风道 + 三片横百叶 + 半开的导风板
  g.add(rbox(34, 11, 1.4, INK, { y: 54, z: 16.6 }, 0.6))
  for (const i of range(3)) g.add(rbox(33, 0.6, 1.6, trim, { y: 56.4 + i * 2.8, z: 17.3, rx: 0.35 }, 0.2))
  g.add(rbox(33.6, 3.4, 0.7, acc, { y: 64, z: 18.2, rx: -1 }, 0.25))
  g.add(rbox(34.6, 0.6, 0.6, shade(body, -0.16), { y: 44, z: 16.9 }, 0.2), lit(rbox(7, 2.6, 0.5, '#aee6ff', { y: 47, z: 16.9 }, 0.2), '#aee6ff', 0.65))
  // 顶面按键、侧面提手槽、侧面进风格栅
  g.add(rbox(24, 1, 9, trim, { y: 72.8, z: 5 }, 0.4))
  for (const i of range(4)) g.add(cyl(1.2, 1.2, 0.5, i ? body : acc, { x: -7.8 + i * 5.2, y: 73.7, z: 5 }, 14))
  for (const s of [-1, 1]) {
    g.add(rbox(1.2, 3.4, 12, INK, { x: s * 21.7, y: 60 }, 0.5))
    g.add(bakeMeshes(range(9).map((i) => box(0.8, 0.9, 20, shade(body, -0.2), { x: s * 21.8, y: 18 + i * 3 })), shade(body, -0.2)))
  }
  // 背面：滤网格栅 + 排风接口
  g.add(rbox(32, 22, 1.2, trim, { y: 14, z: -16.8 }, 0.4))
  g.add(bakeMeshes([...range(10).map((i) => box(1, 18, 0.5, INK, { x: -13.5 + i * 3, y: 16, z: -17.4 }))], INK))
  g.add(cylZ(8.6, 3, trim, 0, 52, -17.6, 28))
  g.add(corrugated([[0, 52, -17], [0, 52.4, -22], [1.4, 58, -28.4], [4, 72, -30], [7, 92, -30], [9.6, 108, -30.4], [10, 114.6, -34], [10, 116, -39]], 6.6, '#e4e6e8', 84))
  g.add(cylZ(8.4, 2.4, trim, 10, 116, -38.6, 28), rbox(22, 22, 1.6, body, { x: 10, y: 105, z: -40.2 }, 0.7))
  for (const [x, y] of [[1.4, 107.4], [18.6, 107.4], [1.4, 124.6], [18.6, 124.6]]) g.add(cylZ(0.7, 0.5, STEEL, x, y, -39.2, 10))
  return g
}

// ---------- 移动智慧屏：圆底盘（盘底五只万向轮）、立杆、中段一只小托盘，屏幕能推着走 ----------

const RS = { w: 73, h: 43, y: 88, base: 21 }
function rollingScreen(p: string[]) {
  const [frame, stand, acc] = p
  const g = new THREE.Group()
  for (const i of range(5)) {
    const a = (i / 5) * PI * 2 + PI / 2
    g.add(ball(1.7, INK, { x: Math.cos(a) * 16, y: 1.7, z: Math.sin(a) * 16 }), cyl(2, 2, 1, STEEL, { x: Math.cos(a) * 16, y: 2.4, z: Math.sin(a) * 16 }, 14))
  }
  g.add(lathe([[0, 3.2], [20, 3.2], [RS.base, 4], [RS.base, 5.6], [20, 6.8], [8, 9], [4, 10], [0, 10]], stand, 40))
  g.add(cyl(2.3, 2.3, 58, stand, { y: 9 }, 20), cyl(1.7, 1.7, 40, STEEL, { y: 66 }, 18), cyl(2.9, 2.9, 3, acc, { y: 64.6 }, 20))
  g.add(cappedTube([[0, 9.4, -2.6], [0.4, 30, -2.8], [0, 62, -2.7], [0, 84, -2.8], [0, 98, -3.4]], 0.4, INK, { seg: 24, radial: 6 }))
  // 托盘
  g.add(rbox(6, 3.4, 6, acc, { y: 47, z: 0 }, 0.8), rbox(24, 1.2, 15, stand, { y: 49.4, z: 7 }, 0.5))
  for (const [x, z, w, d] of [[0, 14.1, 24, 0.8], [-11.6, 7, 0.8, 14], [11.6, 7, 0.8, 14]]) g.add(rbox(w, 1.8, d, stand, { x, y: 50.2, z }, 0.3))
  // 屏：背壳鼓一块，转轴接在立杆上
  g.add(rbox(8, 8, 3.6, INK, { y: 101, z: 0 }, 0.8), cylZ(3.4, 3, STEEL, 0, 105, 2, 20))
  const pn = new THREE.Group()
  pn.add(rbox(RS.w, RS.h, 2.6, frame, {}, 1), rbox(46, 26, 2.2, shade(frame, -0.04), { y: 8, z: -1.9 }, 0.9))
  pn.add(glow(RS.w - 3, RS.h - 3, '#26324a', { y: 1.5, z: 1.25 }, 0.5))
  pn.add(glow(30, 23, '#7fc4ff', { x: -17.4, y: 15, z: 1.7 }, 0.55), glow(30, 7.4, '#ffd27a', { x: -17.4, y: 4.6, z: 1.7 }, 0.55))
  for (const [i, c] of ['#ff9d8a', '#9fe0b4', '#c9b0ff', '#f7f7f7'].entries()) pn.add(glow(14, 10.6, c, { x: 8.4 + (i % 2) * 16.4, y: 27.4 - Math.floor(i / 2) * 12.4, z: 1.7 }, 0.5))
  pn.add(glow(30.4, 7.4, '#8fd3d0', { x: 16.6, y: 4.6, z: 1.7 }, 0.5))
  pn.position.set(0, RS.y, 5.4)
  g.add(pn)
  g.add(rbox(5, 1.4, 1.8, INK, { y: RS.y + RS.h - 0.1, z: 5.2 }, 0.5), noOutline(cylZ(0.4, 0.3, '#7f93a8', 0, RS.y + RS.h + 0.6, 6.15, 10)))
  return g
}

// ---------- 洗地机：立在自清洁底座里，机身前面两只水箱，底座后侧插着备用滚刷和清洁液 ----------

function floorWasher(p: string[]) {
  const [body, trim, acc] = p
  const g = new THREE.Group()
  // 底座：托盘 + 后侧的烘干座
  g.add(rbox(31, 3, 34, trim, { z: 1 }, 1.2), rbox(29, 9, 10, trim, { y: 2.4, z: -11 }, 1.6))
  for (const s of [-1, 1]) g.add(rbox(1.4, 3, 26, trim, { x: s * 14.7, y: 2, z: 4 }, 0.5))
  g.add(cup(2.9, 2.9, 4, 0.5, INK, { x: 10.6, y: 11, z: -11 }, 20), cyl(2.1, 2.1, 22, acc, { x: 10.6, y: 11.4, z: -11 }, 20), cyl(1.2, 1.2, 1.6, INK, { x: 10.6, y: 33.4, z: -11 }, 14))
  g.add(lathe([[0, 0], [3, 0], [3.2, 0.4], [3.2, 13], [2, 15.4], [1.3, 16], [1.3, 17.4], [0, 17.4]], '#9fd3e6', 22).translateX(-10.4).translateY(11.2).translateZ(-11), cyl(1.6, 1.6, 2.4, C.white, { x: -10.4, y: 28, z: -11 }, 14), rbox(4, 7, 0.4, C.white, { x: -10.4, y: 15, z: -7.9 }, 0.15))
  // 地刷：滚刷露在前面，上面一块透明盖
  g.add(cylX(3.6, 25, acc, 0, 6.2, 11.4, 24))
  for (const s of [-1, 1]) g.add(cylX(3.9, 1.4, body, s * 13, 6.2, 11.4, 24), cylX(3, 1.4, INK, s * 13.4, 5.6, 0.4, 18))
  g.add(rbox(27.4, 5.4, 11, body, { y: 3.6, z: 2 }, 1.8), rbox(25, 1.2, 6, trim, { y: 9.4, z: 8.6, rx: 0.12 }, 0.5))
  // 机身：从地刷的转轴往后仰一点
  const m = new THREE.Group()
  m.add(cylX(3.4, 9, trim, 0, 0, 0, 22), rbox(8, 9, 6, trim, { y: 0 }, 1.8))
  m.add(rbox(12, 40, 9.6, body, { y: 7.6 }, 3.6))
  // 污水箱（前）和清水箱（后）
  m.add(rbox(10.6, 19, 6, '#7f8a94', { y: 9.4, z: 4.6 }, 2.4), rbox(11, 3, 6.6, trim, { y: 27.6, z: 4.6 }, 1.2), rbox(3, 6, 1.2, acc, { y: 22, z: 7.8 }, 0.5))
  m.add(rbox(10, 17, 4, '#a9d3e4', { y: 25, z: -4.8 }, 1.6), rbox(4, 1.6, 1, trim, { y: 39.4, z: -6.6 }, 0.4))
  m.add(rbox(8.4, 8.4, 0.8, INK, { y: 35.4, z: 4.6 }, 0.4), lit(torus(2.6, 0.35, '#9fe3ff', { y: 39.6, z: 5.05 }), '#9fe3ff', 0.7))
  m.add(taperRod3([0, 47, 0], [0, 54, 0], 3, 1.6, trim, 18), cyl(1.5, 1.5, 38, STEEL, { y: 52 }, 16))
  // 握把：前倾，扳机一侧有按键
  m.add(cappedTube([[0, 88, 0], [0, 94, 0], [0, 99, 1.6], [0, 105, 4.6]], 2, trim, { seg: 14, radial: 14 }), rbox(1.6, 4.6, 1, acc, { y: 94.6, z: 1.9, rx: 0.2 }, 0.4))
  m.position.set(0, 9.4, 0)
  m.rotation.x = -0.05
  g.add(m)
  return g
}

// ---------- 铸铁外形的电暖炉：四只弯脚，拱形对开窗里一堆发光的木柴，顶盖前沿一排出风口 ----------

function stoveHeater(p: string[]) {
  const [iron, metal, wood] = p
  const g = new THREE.Group()
  const lt = shade(iron, 0.05)
  for (const x of [-19, 19]) for (const z of [-8, 8]) g.add(taperRod3([x, 9.6, z], [x + Math.sign(x) * 2.4, 0.9, z + Math.sign(z) * 1.6], 2, 1.2, iron, 12), puck(1.8, 1.2, iron, { x: x + Math.sign(x) * 2.5, z: z + Math.sign(z) * 1.6 }))
  g.add(rbox(48, 2.6, 27, lt, { y: 8.6 }, 0.9))
  // 炉体：前面板开拱形窗，两侧板、背板围出炉膛
  g.add(holePanel(44, 38, 2, iron, [{ kind: 'arch', x: 0, y: 6, w: 32, h: 27 }], { y: 11, z: 10.6 }, 1))
  for (const s of [-1, 1]) g.add(rbox(2, 38, 20.4, iron, { x: s * 21, y: 11, z: -0.4 }, 0.5), rbox(0.9, 26, 13, lt, { x: s * 22.1, y: 17, z: -0.4 }, 0.4))
  g.add(rbox(41, 38, 2, iron, { y: 11, z: -9.8 }, 0.4), serviceBack(30, 22, 18, -10.7, iron))
  g.add(rbox(41, 4, 19, '#3b2f2c', { y: 11, z: 0 }, 0.3), rbox(39.4, 33, 0.8, '#2f2a2b', { y: 15, z: -8.6 }, 0.2))
  // 顶盖 + 出风口
  g.add(rbox(48, 3, 27, lt, { y: 48.6 }, 1.1), rbox(42, 2, 22, iron, { y: 51.4 }, 0.8))
  g.add(rbox(30, 2.2, 0.8, INK, { y: 44.6, z: 11.5 }, 0.3))
  g.add(bakeMeshes(range(10).map((i) => box(0.8, 1.6, 0.4, metal, { x: -12.6 + i * 2.8, y: 44.9, z: 12 })), metal))
  // 柴堆：余火、三根木柴、几缕火苗
  g.add(lit(ball(1, '#ff7a3a', { y: 15, z: 0 }, [14, 2, 5.4], [18, 10]), '#ff7a3a', 0.6))
  g.add(cylX(2.2, 25, wood, 0, 18, -2.6, 12), P(cylX(2, 22, wood, 0, 0, 0, 12), -1, 18.4, 3, 0, 0.3, PI / 2 + 0.08), P(cylX(1.9, 20, wood, 0, 0, 0, 12), 1, 21.4, 0, 0, -0.42, PI / 2 - 0.12))
  for (const [x, h, z, k] of [[-8, 11, -1, 1], [-3, 16, -2, 1.2], [3, 18.6, -1.4, 1.3], [8, 12, -1.6, 1]]) {
    g.add(lit(lathe([[0, 0], [1.7 * k, 1.6], [2 * k, h * 0.25], [1.3 * k, h * 0.55], [0.5 * k, h * 0.82], [0, h]], '#ffa94a', 10).translateX(x).translateY(17.6).translateZ(z), '#ffa94a', 0.8))
    g.add(lit(lathe([[0, 0], [1 * k, 1.4], [1.1 * k, h * 0.18], [0.5 * k, h * 0.4], [0, h * 0.6]], '#ffe9a0', 8).translateX(x + 0.4).translateY(17.8).translateZ(z + 1.8), '#ffe9a0', 0.9))
  }
  // 拱窗：窗框一道圈、中间竖梃和一根横档，玻璃在后面
  g.add(glassPane(33, 28, 0.4, { y: 16.6, z: 10.2 }, '#ffd9b0'))
  g.add(rbox(1.6, 27, 1.2, lt, { y: 17, z: 11.6 }, 0.4), rbox(32.6, 1.4, 1.2, lt, { y: 27.4, z: 11.5 }, 0.4))
  g.add(torus(16.4, 0.9, metal, { y: 28, z: 11.7 }, PI, [8, 24]))
  for (const s of [-1, 1]) g.add(cyl(0.9, 0.9, 11, metal, { x: s * 16.4, y: 17, z: 11.7 }, 10))
  g.add(cylZ(1.3, 1.8, metal, 0, 23.6, 12.8, 16))
  g.add(rbox(34.6, 1.6, 1.8, metal, { y: 15.6, z: 11.8 }, 0.5))
  // 侧面旋钮
  for (const y of [38, 31.6]) g.add(cylX(1.9, 1.6, metal, 23, y, 0, 18))
  return g
}

// ---------- 真空封口机：长条机身、带观察窗的压盖，前面一只封到一半的食品袋 ----------

function vacuumSealer(p: string[]) {
  const [body, trim, acc] = p
  const g = new THREE.Group()
  for (const x of [-16, 16]) for (const z of [-7, 1]) g.add(cyl(1.2, 1.2, 0.8, INK, { x, z }, 12))
  g.add(rbox(38, 5.4, 14, body, { y: 0.6, z: -3 }, 1.6))
  // 前沿的封口台：黑色加热条
  g.add(rbox(36, 2.2, 5, trim, { y: 0.6, z: 5.4 }, 0.7), rbox(33, 0.5, 1.2, INK, { y: 2.6, z: 5.6 }, 0.15))
  // 压盖：微微翘着，下面压着袋口
  g.add(rbox(37, 2.6, 9, trim, { y: 3.4, z: 3, rx: 0.06 }, 1))
  g.add(rbox(20, 0.5, 4, '#6f7f8c', { y: 5.7, z: 3.4, rx: 0.06 }, 0.2))
  for (const s of [-1, 1]) g.add(rbox(3.6, 3.4, 4.4, acc, { x: s * 17.2, y: 2.6, z: 4 }, 0.9))
  for (const i of range(4)) g.add(cyl(1.1, 1.1, 0.6, i ? trim : acc, { x: -9 + i * 6, y: 5.8, z: -6 }, 16))
  g.add(lit(rbox(4.6, 0.3, 1.6, '#9fe3b0', { x: 14, y: 5.9, z: -6 }, 0.1), '#9fe3b0', 0.6))
  // 食品袋：两层膜夹着三块鱼排，袋口伸进压盖下面
  g.add(rbox(24, 0.5, 19, '#e4eef2', { y: 0.1, z: 17 }, 0.2))
  g.add(rbox(24, 0.4, 4.2, '#e4eef2', { y: 1.3, z: 7.8, rx: 0.62 }, 0.15))
  for (const i of range(3)) g.add(rbox(5.6, 2, 13, '#f08e6c', { x: -7 + i * 7, y: 0.4, z: 17.4 }, 0.9), ...range(3).map((k) => box(4.4, 0.2, 0.5, '#ffd3bd', { x: -7 + i * 7, y: 2.34, z: 14 + k * 3.2 })))
  const film = rbox(23.6, 2.6, 17.6, '#dff0f7', { y: 0.35, z: 17.2 }, 1.1)
  film.material = toon('#dff0f7', { transparent: 0.3 })
  film.castShadow = false
  g.add(noOutline(film))
  return g
}

// ---------- 食物风干机：底座吹热风，五层镂空托盘摞着，盘里铺着果片，顶上一只带提手的盖 ----------

function dehydrator(p: string[]) {
  const [body, tray, acc] = p
  const g = new THREE.Group()
  for (const i of range(4)) g.add(cyl(1.6, 1.6, 0.8, INK, { x: Math.cos(i * PI / 2 + PI / 4) * 11, z: Math.sin(i * PI / 2 + PI / 4) * 11 }, 12))
  g.add(lathe([[0, 0.6], [14.6, 0.6], [15.4, 1.4], [16, 6.4], [15.6, 7.4], [0, 7.4]], body, 40))
  g.add(rbox(12, 4.4, 1.6, INK, { y: 1.8, z: 15.2 }, 0.5), lit(rbox(4.6, 1.8, 0.4, '#ffb46a', { x: -2.4, y: 3.1, z: 16 }, 0.1), '#ffb46a', 0.6), cylZ(1.3, 1.2, acc, 3.4, 4, 16.2, 16))
  // 托盘：外圈 + 一圈支柱留出风缝，底是放射状的条
  for (const i of range(5)) {
    const y = 7.3 + i * 4
    g.add(lathe([[14.6, 0], [15.8, 0], [15.8, 1.5], [14.6, 1.5], [14.6, 0]], tray, 40).translateY(y))
    if (i < 4) g.add(bakeMeshes(range(16).map((k) => box(0.8, 2.7, 1, tray, { x: Math.cos((k / 16) * PI * 2) * 15.2, y: y + 1.4, z: Math.sin((k / 16) * PI * 2) * 15.2, ry: (-k / 16) * PI * 2 })), tray))
    g.add(bakeMeshes([...range(4).map((k) => box(29.6, 0.5, 0.9, tray, { y: y + 0.3, ry: (k / 4) * PI })), torus(5, 0.3, tray, { y: y + 0.5, rx: PI / 2 }, PI * 2, [4, 20]), torus(10, 0.3, tray, { y: y + 0.5, rx: PI / 2 }, PI * 2, [4, 28])], tray))
    const c = ['#f2b45a', '#ef8f6a', '#cfe08a', '#f2b45a', '#e8787a'][i]
    if (i < 4) for (const k of range(9)) g.add(cyl(2.3, 2.3, 0.5, c, { x: Math.cos((k / 9) * PI * 2 + i) * 11, y: y + 0.75, z: Math.sin((k / 9) * PI * 2 + i) * 11 }, 14))
  }
  // 盖：中间一圈出风口
  g.add(lathe([[0, 24.4], [15.8, 24.4], [15.8, 25.4], [13, 27.6], [6, 28.6], [0, 28.8]], body, 40))
  for (const k of range(10)) g.add(rbox(3.2, 0.5, 0.9, INK, { x: Math.cos((k / 10) * PI * 2) * 9.6, y: 27.8, z: Math.sin((k / 10) * PI * 2) * 9.6, ry: (-k / 10) * PI * 2, rz: 0 }, 0.15))
  g.add(cappedTube([[-3.6, 28.2, 0], [-3.4, 30.8, 0], [0, 31.6, 0], [3.4, 30.8, 0], [3.6, 28.2, 0]], 0.8, acc, { seg: 16, radial: 8 }))
  return g
}

// ---------- 气泡水机：弯脖子机身后面藏着气瓶，瓶口下挂着一瓶正在冒泡的水 ----------

function sodaMaker(p: string[]) {
  const [body, trim, acc] = p
  const g = new THREE.Group()
  g.add(rbox(13.6, 2, 22, body, { y: 0 }, 0.9), rbox(10, 0.6, 10.6, trim, { y: 1.8, z: 4.4 }, 0.2))
  g.add(bakeMeshes(range(5).map((i) => box(8.4, 0.3, 0.6, INK, { y: 2.35, z: 1 + i * 1.7 })), INK))
  // 机身：后立柱 + 前伸的机头
  g.add(rbox(12.6, 38, 8.4, body, { y: 1.4, z: -6.4 }, 2.6), rbox(12.6, 9.4, 19, body, { y: 31, z: -1 }, 2.8))
  g.add(rbox(8, 24, 0.7, trim, { y: 5, z: -10.6 }, 0.3), rbox(3, 1, 0.6, INK, { y: 26, z: -11 }, 0.2))
  // 顶上的压柄、瓶口卡座
  g.add(rbox(7.4, 1.6, 9, acc, { y: 40, z: 2 }, 0.7), cyl(1.6, 1.6, 1, trim, { y: 39.6, z: 2 }, 16))
  g.add(cyl(3, 2.6, 2.6, trim, { y: 28.9, z: 4.4 }, 24))
  g.add(lit(rbox(4.4, 0.8, 0.4, '#9fe3ff', { y: 35.4, z: 8.4 }, 0.1), '#9fe3ff', 0.6))
  // 瓶子：瓶身透明，水到八分满，上下各一道色圈
  g.add(noOutline(lathe([[0, 3.1], [3.7, 3.1], [3.9, 3.6], [3.9, 17.6], [0, 17.6]], '#bfe4f2', 24).translateZ(4.4)))
  const glass = lathe([[4.1, 3], [4.3, 4], [4.3, 19], [3.6, 22.6], [1.9, 25.6], [1.8, 29.2]], C.glass, 28)
  glass.material = toon(C.glass, { transparent: 0.32 })
  glass.castShadow = false
  // 车削的接缝转到背面；细长的打气管从瓶口伸进水里
  glass.rotation.y = PI
  glass.position.z = 4.4
  g.add(noOutline(glass), cyl(0.3, 0.3, 14, STEEL, { y: 15, z: 4.4 }, 8))
  g.add(cyl(4.4, 4.3, 2.6, trim, { y: 2.3, z: 4.4 }, 28), cyl(2.3, 2.3, 1.8, trim, { y: 27.4, z: 4.4 }, 20))
  for (const i of range(9)) g.add(noOutline(ball(0.28 + (i % 3) * 0.1, C.white, { x: Math.cos(i * 2.4) * 3.75, y: 6 + i * 1.25, z: 4.4 + Math.sin(i * 2.4) * 3.75 }, undefined, [6, 4])))
  return g
}

// ---------- 烘鞋机：底座四根吹风管，两根撑着一双运动鞋倒扣着烘，另外两根空着 ----------

/** 鞋底轮廓：后跟窄、前掌宽，脚趾一头收圆 */
const SOLE: Poly = [[-2.4, -4.6], [2.4, -4.6], [3.3, -3], [3.3, 3], [3.1, 6], [3.8, 11], [3.7, 14.4], [2.6, 17], [1, 18.1], [-1, 18.1], [-2.6, 17], [-3.7, 14.4], [-3.8, 11], [-3.1, 6], [-3.3, 3], [-3.3, -3]]
/** 倒扣着烘的一只鞋：鞋底朝上、鞋口朝下套在管子上，(原点在鞋口中心) */
function dryingShoe(upper: string, sole: string) {
  const g = new THREE.Group()
  // 鞋口在后半：空心的鞋帮圈，管子从里面穿上去
  g.add(cup(3.6, 3.5, 8, 0.7, upper, { y: 8, rx: PI }, 22))
  g.add(ball(3.7, upper, { y: 6.7, z: 7.4 }, [0.98, 0.72, 2.2], [18, 12]))
  g.add(slab(SOLE, 1.8, sole, 8))
  g.add(bakeMeshes(range(6).map((i) => box(5.4, 0.4, 1.4, sole, { y: 9.7, z: -1.8 + i * 3.4 })), shade(sole, -0.18)))
  for (const i of range(3)) g.add(P(rbox(4, 0.8, 0.9, sole, {}, 0.2), 0, 4.3 - 0.36 * [0, 0.5, 0.9][i] * 0.2, 5.6 + i * 2.2))
  return g
}
function shoeDryer(p: string[]) {
  const [body, trim, shoe] = p
  const g = new THREE.Group()
  g.add(rbox(36, 9, 22, body, { y: 0.8, z: -3 }, 2.4), rbox(32, 1.2, 18, INK, { z: -3 }, 0.4))
  g.add(rbox(12, 5, 0.8, INK, { y: 2.8, z: 8 }, 0.3), cylZ(1.7, 1.6, trim, -2.6, 5.3, 8.8, 18), lit(rbox(3.4, 1.6, 0.4, '#ffb46a', { x: 2.8, y: 4.5, z: 8.4 }, 0.1), '#ffb46a', 0.6))
  for (const s of [-1, 1]) g.add(bakeMeshes(range(5).map((i) => box(0.5, 4.6, 1, INK, { x: s * 17.9, y: 3, z: -9 + i * 3 })), INK))
  for (const [i, x] of [-12.6, -4.2, 4.2, 12.6].entries()) {
    const long = i < 2
    const y = long ? 27 : 18
    g.add(cyl(2.3, 2.6, 1.6, trim, { x, y: 9.4, z: -5 }, 20), cyl(1.5, 1.5, y - 10, trim, { x, y: 10.4, z: -5 }, 16))
    if (long) {
      const o = dryingShoe(shoe, C.white)
      o.position.set(x, y - 6.8, -5)
      g.add(o)
    } else {
      // 空着的管头：斜口，侧面两道出风缝
      g.add(cup(1.8, 1.7, 3, 0.4, trim, { x, y, z: -5 }, 18))
      for (const k of [0, 1]) g.add(box(1.4, 0.6, 0.3, INK, { x, y: 13.2 + k * 1.6, z: -3.5 }))
    }
  }
  return g
}

// ---------- 素材表 ----------

const RANGE_PALS: Pal[] = [
  ['modern', [M.light, M.silver, M.gray]],
  ['retro', [R.cream, R.teal, M.silver]],
  ['farmhouse', [F.navy, F.white, BRASS]],
  ['classic', [CL.wine, CL.ivory, CL.gold]],
  ['nordic', [N.white, N.white, N.gray]],
]
const DISH_PALS: Pal[] = [
  ['modern', [M.light, M.gray, M.char]],
  ['nordic', [N.white, N.white, N.gray]],
  ['retro', [R.teal, R.cream, M.silver]],
  ['japanese', [J.wood, J.sumi, J.dark]],
]
const STER_PALS: Pal[] = [
  ['modern', [M.char, M.gray, M.silver]],
  ['nordic', [N.white, N.white, N.gray]],
  ['retro', [R.cream, R.orange, R.caramel]],
  ['cute', [C.mint, C.white, C.pink]],
]
const KEG_PALS: Pal[] = [
  ['industrial', [I.iron, I.iron, I.steel]],
  ['modern', [M.silver, M.black, M.silver]],
  ['retro', [R.red, R.cream, M.silver]],
  ['farmhouse', [F.oak, F.iron, BRASS]],
]

const CARE_PALS: Pal[] = [
  ['modern', [M.char, M.gray, M.silver]],
  ['nordic', [N.linen, N.white, N.oak]],
  ['classic', [CL.sage, CL.ivory, CL.gold]],
  ['japanese', [J.wood, J.washi, J.sumi]],
]
const PAC_PALS: Pal[] = [
  ['modern', [M.white, M.light, M.gray]],
  ['nordic', [N.linen, N.white, N.oak]],
  ['retro', [R.cream, R.caramel, R.teal]],
  ['cute', [C.sakura, C.white, C.pink]],
]
const SCREEN_PALS: Pal[] = [
  ['modern', [M.white, M.light, M.silver]],
  ['modern', [M.black, M.char, M.gray]],
  ['nordic', [N.white, N.oakL, N.oak]],
  ['cute', [C.white, C.sakura, C.pink]],
]
const WASHER_PALS: Pal[] = [
  ['modern', [M.white, M.char, '#5aa9e6']],
  ['nordic', [N.linen, N.gray, N.sage]],
  ['retro', [R.cream, R.caramel, R.orange]],
  ['cute', [C.lilac, C.white, C.pink]],
]
const STOVE_PALS: Pal[] = [
  ['industrial', [I.iron, I.steel, I.walnut]],
  ['farmhouse', [F.white, F.iron, F.oak]],
  ['classic', [CL.wine, CL.gold, CL.walnut]],
  ['nordic', [N.sage, N.white, N.oak]],
  ['retro', [R.teal, BRASS, R.caramel]],
]

const SEAL_PALS: Pal[] = [
  ['modern', [M.light, M.char, M.gray]],
  ['nordic', [N.white, N.gray, N.sage]],
  ['retro', [R.cream, R.teal, R.orange]],
]
const DEHY_PALS: Pal[] = [
  ['modern', [M.char, M.light, M.silver]],
  ['nordic', [N.white, N.linen, N.oak]],
  ['farmhouse', [F.sage, F.linen, F.iron]],
  ['cute', [C.peach, C.white, C.pink]],
]
const SODA_PALS: Pal[] = [
  ['modern', [M.white, M.gray, M.char]],
  ['nordic', [N.sage, N.white, N.oak]],
  ['retro', [R.red, R.cream, M.silver]],
  ['cute', [C.sky, C.white, C.pink]],
]
const SHOE_PALS: Pal[] = [
  ['modern', [M.white, M.gray, '#5a7fb0']],
  ['nordic', [N.linen, N.oak, N.sage]],
  ['industrial', [I.iron, I.steel, I.rust]],
  ['cute', [C.mint, C.white, C.pink]],
]

export const HOME_MACHINES: AssetDef[] = [
  fronted(3.8, 'hm-range-cooker', '独立式烤箱灶', 'appliance', [RG.w, RG.d, RG.h], RANGE_PALS, rangeCooker, {
    type: 'cookware',
    tags: ['appliance'],
    mats: ['metal', 'metal', 'metal'],
    // 抽屉放锅和烤盘；炉膛上层烤网空着
    surfaces: [drawerLevel(RG_DR), { y: 55.9, h: 15, inside: true, shape: [rectPoly(-22, -23, 22, 19)] }],
    openable: true,
  }),
  fronted(1.6, 'hm-dishwasher', '落地洗碗机', 'appliance', [DW.w, DW.d, DW.h], DISH_PALS, dishwasher, {
    type: 'appliance',
    tags: ['spot-kitchen'],
    mats: ['metal', 'metal', 'metal'],
    surface: DW.h,
    surfaceShape: [rectPoly(-29, -28.5, 29, 28.5)],
    surfaces: [{ y: 52.5, h: 24, inside: true, shape: [rectPoly(1, -24, 23.6, 20)] }],
    openable: true,
  }),
  fronted(1.7, 'hm-sterilizer', '餐具消毒柜', 'kitchenware', [SZ.w, SZ.d, SZ.h], STER_PALS, sterilizer, {
    type: 'appliance',
    tags: ['cabinet', 'spot-kitchen'],
    mats: ['metal', 'metal', 'metal'],
    surface: SZ.h,
    surfaceShape: [rectPoly(-21, -18, 21, 17)],
    surfaces: SZ_LV.map((l): SurfaceDef => ({ ...l, inside: true, glass: true, shape: [rectPoly(-19, -14.6, 19, 15)] })),
    openable: true,
  }),
  fronted(2, 'hm-keg-cooler', '生啤柜', 'appliance', [KG.w, KG.d, 125.4], KEG_PALS, kegCooler, {
    type: 'kitchenware',
    tags: ['appliance', 'spot-dining'],
    mats: ['metal', 'metal', 'metal'],
    // 酒桶右边的空地：立几瓶酒
    surfaces: [{ y: KG.base + 3, h: 38, inside: true, shape: [rectPoly(11.5, -7, 21.6, 20)] }],
    openable: true,
  }),
  fronted(2, 'hm-garment-care', '衣物护理柜', 'appliance', [GC.w, GC.d, GC.h], CARE_PALS, garmentCare, {
    type: 'cabinet',
    tags: ['appliance', 'spot-bedroom'],
    mats: ['metal', 'metal', 'metal'],
    surfaces: [
      { y: 38.3, h: 118, inside: true, shape: [rectPoly(-19, -21, 19, 19)] },
      { y: 171.65, kind: 'hook', inside: true, h: 130, shape: [rectPoly(-14.6, -2.7, 14.6, 0.3)] },
    ],
    openable: true,
  }),
  define('hm-portable-ac', '移动空调（带排风管）', 'appliance', [44.4, 61, 127], PAC_PALS, fitBuild(portableAc), {
    // 不标 aircon：那是挂墙的内机，按它的件数给户型配室外机、算空调检查项
    type: 'appliance',
    tags: ['spot-bedroom'],
    mats: ['plastic', 'plastic', 'plastic'],
  }),
  define('hm-rolling-screen', '移动智慧屏', 'appliance', [RS.w, RS.base * 2, 132.3], SCREEN_PALS, rollingScreen, {
    type: 'tv',
    tags: ['spot-bedroom'],
    mats: ['plastic', 'metal', 'plastic'],
    surfaces: [{ y: 50.6, h: 30, shape: [rectPoly(-10.8, 3.4, 10.8, 13.4)] }],
    screens: [{ x: 0, y: RS.y, z: 5.4, w: RS.w, h: RS.h, t: 2.6 }],
  }),
  define('hm-floor-washer', '洗地机（带自清洁底座）', 'appliance', [31, 34, 116.5], WASHER_PALS, fitBuild(floorWasher), {
    type: 'vacuum',
    tags: ['appliance', 'cleaning', 'spot-utility'],
    mats: ['plastic', 'plastic', 'fabric'],
  }),
  define('hm-stove-heater', '炉火电暖炉', 'appliance', [48, 27, 53.4], STOVE_PALS, stoveHeater, {
    type: 'heater',
    tags: ['appliance', 'spot-living'],
    mats: ['metal', 'metal', 'wood'],
  }),
  define('hm-vacuum-sealer', '真空封口机', 'kitchenware', [38, 36.6, 6.4], SEAL_PALS, fitBuild(vacuumSealer), { ...PROP, type: 'kitchenware', tags: ['appliance', 'spot-counter'], mats: ['plastic', 'plastic', 'plastic'] }),
  define('hm-dehydrator', '食物风干机', 'kitchenware', [32, 33, 32.4], DEHY_PALS, fitBuild(dehydrator), { ...PROP, type: 'cookware', tags: ['appliance', 'kitchenware', 'spot-counter'], mats: ['plastic', 'plastic', 'plastic'] }),
  define('hm-soda-maker', '气泡水机', 'kitchenware', [13.6, 22, 41.6], SODA_PALS, fitBuild(sodaMaker), { ...PROP, type: 'kitchenware', tags: ['appliance', 'spot-counter'], mats: ['plastic', 'plastic', 'plastic'] }),
  define('hm-shoe-dryer', '烘鞋机', 'entrance', [36.4, 26.8, 30.2], SHOE_PALS, fitBuild(shoeDryer), { ...PROP, type: 'appliance', tags: ['spot-entry'], mats: ['plastic', 'plastic', 'fabric'] }),
]
