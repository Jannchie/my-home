// 客厅、卧室、玄关的中大件（cz- 前缀）：开放层架、床头柜、花箱、衣柜、鞋柜这几类一套房子里出现得多，
// 新中式、欧式古典、美式乡村、北欧却只有个别专属款，这里各补一件靠造型认得出风格的。
// 占地和对应类型的默认款接近，一键布置按风格换款时换得进来（decorate.ts sameShapeSlot）。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, rbox, shade, torus } from '../toon'
import { hangingPipe, pipeHook, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { drawerLv, drawerOf, hollow, swingDoor } from '../cabinetKit'
import { PI, at, bakeMeshes, cappedTube, cylX, cylZ, lathe, mesh, outlineSlab, range, cornerRing, sideSlab, smooth, softLoft, strutBox, taperRod3, type LoftRing, type V2, type V3 } from '../geo'
import { tagMat } from '../mats'
import { CL, CN, F, J, M, N, define, fronted, type Pal } from '../packkit'

const SWING = (96 * PI) / 180

/** 右半边轮廓镜像成整圈（从底边中间走到顶边中间） */
const mirrorHalf = (r: V2[]): V2[] => [...r, ...[...r].reverse().filter(([x]) => x > 0.001).map(([x, y]): V2 => [-x, y])]
const disc = (rx: number, ry: number, cx = 0, cy = 0, n = 36): V2[] => range(n).map((i): V2 => [cx + Math.cos((i / n) * PI * 2) * rx, cy + Math.sin((i / n) * PI * 2) * ry])
/** 壸门牙板的轮廓：上沿平，下沿两头垂、中间起尖；半宽 hw，上沿 y，垂下 h */
const kunmen = (hw: number, y: number, h: number): V2[] =>
  mirrorHalf([[0, y - h * 0.42], ...smooth([[hw * 0.08, y - h * 0.5], [hw * 0.45, y - h * 0.36], [hw * 0.72, y - h * 0.55], [hw * 0.9, y - h * 0.8], [hw, y - h]], 12), [hw, y]])
/** 四个角各来一件 */
const corners = (x: number, z: number, f: (sx: number, sz: number) => THREE.Object3D[]) => [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => f(a * x, b * z)))
/** 小圆拉手：底托 + 圆头，贴在 z 面上 */
const knob = (x: number, y: number, z: number, r: number, c: string) => tagMat(at(x, y, z, cylZ(r * 0.8, 0.4, c, 0, 0, 0.15, 16), cylZ(r * 0.4, r, c, 0, 0, r * 0.5, 10), ball(r, c, { z: r * 1.15 }, [1, 1, 0.75], [14, 10])), 'metal')
/** 三块板拼的木台面：宽 w 深 d 厚 t，底面 y */
const planks = (w: number, d: number, t: number, c: string, y: number, n = 3) => range(n).map((i) => rbox(w, t, d / n, i % 2 ? shade(c, -0.04) : c, { y, z: ((i + 0.5) / n - 0.5) * d }, 0.4))
/** 车旋腿：总高 h、粗 r，底在 y = 0 */
const turnedLeg = (h: number, r: number, c: string) => lathe([[0.001, 0], [r * 0.5, 0], [r * 0.62, h * 0.03], [r * 0.5, h * 0.09], [r * 0.72, h * 0.12], [r * 0.5, h * 0.15], [r * 0.62, h * 0.24], [r * 0.95, h * 0.55], [r * 1.02, h * 0.68], [r * 0.7, h * 0.8], [r * 0.55, h * 0.84], [r, h * 0.88], [r, h * 0.92], [r * 0.6, h * 0.95], [r * 0.8, h], [0.001, h]], c, 18)

// ---------- 直棂层架（新中式）：四柱三层，层板下带壸门牙子，两侧和后面围一道直棂栏 ----------

const LR = { w: 62, d: 32, h: 92, sh: [13, 52] }
function latticeRack(p: string[]) {
  const [wood, panel, brass] = p
  const g = new THREE.Group()
  const [x, z] = [28.8, 13.8]
  g.add(...corners(x, z, (a, b) => [rbox(3, 90, 3, wood, { x: a, z: b }, 0.6), rbox(3.5, 2.6, 3.5, brass, { x: a * 1.003, z: b * 1.005 }, 0.3)]))
  g.add(rbox(LR.w, 2.6, LR.d, wood, { y: LR.h - 2.6 }, 0.9), rbox(54, 0.8, 24, panel, { y: LR.h - 3.1 }, 0.2))
  for (const s of [-1, 1]) g.add(outlineSlab(kunmen(27.6, 89.8, 7), 1.2, wood, { at: s * z }), sideSlab(kunmen(12.6, 89.8, 7), 1.2, wood, s * x))
  for (const y of LR.sh) {
    g.add(rbox(55.6, 1.6, 25.6, panel, { y: y - 1.6 }, 0.3))
    for (const s of [-1, 1]) {
      g.add(rbox(55, 2.4, 1.8, wood, { y: y - 2.2, z: s * z }, 0.4), rbox(1.8, 2.4, 25, wood, { x: s * x, y: y - 2.2 }, 0.4))
      if (y < 20) g.add(outlineSlab(kunmen(27.6, y - 2, 6), 1.2, wood, { at: s * z }), sideSlab(kunmen(12.6, y - 2, 6), 1.2, wood, s * x))
      // 侧面直棂
      g.add(rbox(1.5, 1.6, 25, wood, { x: s * x, y: y + 13 }, 0.35), bakeMeshes(range(7).map((i) => box(0.9, 13.4, 0.9, wood, { x: s * x, y, z: (i - 3) * 3.2 })), wood))
    }
    g.add(rbox(55, 1.6, 1.5, wood, { y: y + 13, z: -z }, 0.35), bakeMeshes(range(15).map((i) => box(0.9, 13.4, 0.9, wood, { x: (i - 7) * 3.5, y, z: -z })), wood))
  }
  return g
}

// ---------- 黄铜层架（欧式古典）：黄铜圆柱、石板层，四角挑尖顶，层间一圈矮栏杆，后面一轮圆环卷草 ----------

const BR = { w: 62, d: 32, h: 94, sh: [10, 47, 85] }
function brassRack(p: string[]) {
  const [brass, stone] = p
  const g = new THREE.Group()
  const [x, z] = [28.6, 13.6]
  g.add(...corners(x, z, (a, b) => [at(a, 0, b, tagMat(lathe([[0.001, 0], [1.5, 0], [2.1, 1], [1.9, 2.4], [1, 3.4], [1, 86.4], [1.7, 86.8], [1.7, 87.6], [0.9, 88.2], [1.5, 89.4], [1.7, 90.6], [1.1, 92.2], [0.4, 93.4], [0.001, 94]], brass, 12), 'metal'))]))
  for (const y of BR.sh) {
    g.add(tagMat(outlineSlab(cornerRing(61.6, 31.6, 3), 1.2, brass, { axis: 'y', at: y - 2.2, bevel: 0.3 }), 'metal'), tagMat(outlineSlab(cornerRing(60.4, 30.4, 2.6), 1.6, stone, { axis: 'y', at: y - 1.6, bevel: 0.35, seg: 2 }), 'stone'))
    g.add(...corners(x, z, (a, b) => [tagMat(at(a, y, b, lathe([[1, -0.1], [1.7, -0.1], [1.7, 0.5], [1, 1.1]], brass, 14), lathe([[1, -3.4], [1.6, -2.8], [1.6, -2.1], [1, -2.1]], brass, 14)), 'metal')]))
    // 矮栏杆：两侧和后面
    g.add(...[-1, 1].map((s) => tagMat(strutBox([s * x, y + 3.6, -z], [s * x, y + 3.6, z], 0.8, 0.8, brass, 0.3), 'metal')), tagMat(cylX(0.42, x * 2, brass, 0, y + 3.6, -z, 10), 'metal'))
    g.add(tagMat(bakeMeshes([...[-1, 1].flatMap((s) => range(5).map((i) => ball(0.62, brass, { x: s * x, y: y + 1.6, z: (i - 2) * 4.5 }, [0.7, 2.7, 0.7], [6, 4]))), ...range(9).map((i) => ball(0.62, brass, { x: (i - 4) * 5.6, y: y + 1.6, z: -z }, [0.7, 2.7, 0.7], [6, 4]))], brass), 'metal'))
  }
  // 后面：每层中间一轮圆环，两边卷草撑到立柱
  for (const [y0, y1] of [[13.6, 44.8], [50.6, 82.8]]) {
    const cy = (y0 + y1) / 2
    const r = (y1 - y0) / 2
    g.add(tagMat(torus(r - 0.2, 0.45, brass, { y: cy, z: -z }, PI * 2, [6, 36]), 'metal'), tagMat(torus(r * 0.52, 0.36, brass, { y: cy, z: -z }, PI * 2, [5, 26]), 'metal'))
    g.add(tagMat(bakeMeshes(range(8).map((i) => { const a = (i / 8) * PI * 2 + PI / 8; return strutBox([Math.cos(a) * r * 0.52, cy + Math.sin(a) * r * 0.52, -z], [Math.cos(a) * (r - 0.3), cy + Math.sin(a) * (r - 0.3), -z], 0.5, 0.5, brass, 0.1) }), brass), 'metal'))
    for (const s of [-1, 1]) g.add(tagMat(cappedTube(([[28.4, r * 0.86], [22, r * 0.8], [17.8, r * 0.34], [15.6, 0], [17.8, -r * 0.34], [22, -r * 0.8], [28.4, -r * 0.86]] as V2[]).map(([a, b]): V3 => [s * a, cy + b, -z]), 0.42, brass, { seg: 22, radial: 6, capSeg: [6, 4] }), 'metal'))
  }
  return g
}

// ---------- 谷仓层架（美式乡村）：厚木板拼的三层，粗方柱，两侧和背后交叉撑，铁角码 ----------

const FR = { w: 64, d: 34, h: 90, sh: [12, 50] }
function barnRack(p: string[]) {
  const [wood, frame, iron] = p
  const g = new THREE.Group()
  const [x, z] = [28, 13.4]
  g.add(...corners(x, z, (a, b) => [rbox(4.6, 87.4, 4.6, frame, { x: a, z: b }, 0.6)]))
  g.add(...planks(FR.w, FR.d, 3, wood, FR.h - 3))
  for (const y of [...FR.sh, FR.h]) {
    const t = y === FR.h ? 3 : 2.4
    for (const s of [-1, 1]) g.add(rbox(51.6, 3.4, 2.2, frame, { y: y - t - 3.3, z: s * z }, 0.4), rbox(2.2, 3.4, 22.4, frame, { x: s * x, y: y - t - 3.3 }, 0.4))
    if (y !== FR.h) g.add(...planks(51.4, 31.4, 2.4, wood, y - 2.4))
  }
  // 交叉撑：两侧每层一副，背后上层一副
  const cross = (a: V3, b: V3, c: V3, e: V3, sx: number, sz: number) => [strutBox(a, b, sx, sz, frame, 0.3), strutBox(c, e, sx * 0.96, sz * 0.8, frame, 0.3)]
  for (const [y0, y1] of [[13, 43.6], [51, 83.2]]) for (const s of [-1, 1]) g.add(...cross([s * x, y0, -11.4], [s * x, y1, 11.4], [s * x, y0, 11.4], [s * x, y1, -11.4], 1.8, 2.4))
  g.add(...cross([-26, 51.4, -z], [26, 83, -z], [26, 51.4, -z], [-26, 83, -z], 2.6, 1.8))
  // 铁角码 + 铆钉
  g.add(...corners(x, z, (a, b) => { const s = Math.sign(b); return [84, 44.3, 6.3].flatMap((y) => [tagMat(rbox(3.4, 3.4, 0.5, iron, { x: a, y, z: b + s * 2.35 }, 0.15), 'metal'), cylZ(0.6, 0.4, shade(iron, 0.18), a, y + 1.7, b + s * 2.65, 10)]) }))
  return g
}

// ---------- 圈口亮格床头柜（新中式）：上面一只抽屉，下面敞着的亮格口上镶一圈起尖的圈口牙子 ----------

const RN = { w: 45, d: 36, h: 52, z: 16.4 }
function ringNight(p: string[]) {
  const [wood, panel, brass] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.07)
  g.add(...corners(19.6, 14.9, (a, b) => [rbox(3, 50, 3, wood, { x: a, z: b }, 0.6)]))
  g.add(rbox(RN.w, 2.6, RN.d, wood, { y: RN.h - 2.6 }, 0.9), rbox(42.6, 1, 33.4, panel, { y: 48.6 }, 0.3))
  // 柜身：两侧、背、底、隔板
  g.add(hollow(39, 39, 30.8, wood, { y: 10 }, 1.4, inner), rbox(36.4, 1.4, 28.8, wood, { y: 34.6, z: 0.8 }, 0.2))
  for (const s of [-1, 1]) g.add(sideSlab([[-12.4, 14], [12.4, 14], [12.4, 46], [-12.4, 46]], 0.8, panel, s * 19.6, { bevel: 0.2 }), sideSlab(kunmen(13.6, 11, 6.6), 1.4, wood, s * 19.6), outlineSlab(kunmen(18.3, 11, 6.6), 1.4, wood, { at: s * 14.9 }))
  g.add(outlineSlab(cornerRing(34, 32, 0.2, 0, 30), 0.8, panel, { at: -15.5 }))
  // 圈口：外方内曲（外框用直角：圆角比倒角小时轮廓自交，三角化会坏）
  const half: V2[] = [[0, 13.6], [12.6, 13.6], ...smooth([[13.6, 14.4], [15.4, 16.2], [15.8, 21], [15.8, 27], [14.6, 30.2], [11.8, 31], [9.6, 30.6], [6, 32], [2.2, 32.2], [0, 33.4]], 26)]
  g.add(outlineSlab(cornerRing(36.4, 24.6, 0, 0, 23.1), 1.2, wood, { at: 14.9, holes: [mirrorHalf(half)], bevel: 0.25 }))
  // 抽屉
  g.add(drawerOf([rbox(35.6, 11.2, 1.4, wood, { y: 36.4, z: 15.4 }, 0.4), rbox(31, 7.4, 0.5, panel, { y: 38.3, z: 16.1 }, 0.2), tagMat(at(0, 42, 16.3, outlineSlab(disc(2.6, 1.5, 0, 0, 24), 0.4, brass, { at: 0.15 }), torus(1.2, 0.22, brass, { y: -0.5, z: 0.7 }, PI * 2, [6, 20]), ball(0.42, brass, { y: 0.7, z: 0.6 }, undefined, [8, 6])), 'metal')], -18, 18, 36.2, 11.4, 14.7, 27, inner))
  return g
}

// ---------- 圆柱床头柜（欧式古典）：一截凹槽柱身，石头台面，正面弧门连着柱身的竖槽，铜圈腰线 ----------

const CO = { r: 18.6, h: 53, a: 0.92 }
function columnNight(p: string[]) {
  const [body, stone, gold] = p
  const g = new THREE.Group()
  const { r, a } = CO
  const inner = shade(body, 0.05)
  const [y0, y1] = [7.4, 47]
  g.add(tagMat(outlineSlab(cornerRing(39.6, 39.6, 1), 2.6, stone, { axis: 'y', at: 0, bevel: 0.4 }), 'stone'))
  g.add(lathe([[0.001, 2.5], [19.6, 2.5], [19.8, 3.4], [19.3, 4.6], [18.9, 5.6], [19.2, 6.6], [18.8, 7.4], [0.001, 7.4]], body, 44))
  g.add(lathe([[0.001, 46.9], [18.8, 46.9], [19.2, 47.8], [18.9, 48.8], [19.6, 49.8], [19.8, 50.6], [0.001, 50.6]], body, 44), tagMat(lathe([[0.001, 50.5], [20, 50.5], [20.3, 50.9], [20.3, 52.4], [19.9, 53], [0.001, 53]], stone, 48), 'stone'))
  for (const y of [7.3, 46.5]) g.add(tagMat(torus(18.75, 0.36, gold, { y: y + 0.1, rx: PI / 2 }, PI * 2, [6, 48]), 'metal'))
  // 柱身：门洞以外的一段（内外两层壁）
  const wall = (c: string, r0: number, r1: number, from: number, len: number, seg: number) => lathe([[r0, y0], [r1, y0], [r1, y1], [r0, y1], [r0, y0]], c, seg, [from, len])
  g.add(wall(body, r - 1.6, r - 0.5, a, PI * 2 - a * 2, 36), lathe([[0.001, 0], [r - 1.3, 0], [r - 1.3, 1.2], [0.001, 1.2]], inner, 36).translateY(26))
  const reed = (q: number) => cyl(0.95, 0.95, y1 - y0 - 1.6, body, { x: Math.sin(q) * (r - 0.65), y: y0 + 0.8, z: Math.cos(q) * (r - 0.65) }, 8)
  const n = 26
  g.add(bakeMeshes(range(n).map((i) => reed(a + 0.12 + (i / (n - 1)) * (PI * 2 - a * 2 - 0.24))), body))
  // 门洞两边的立框
  for (const s of [-1, 1]) { const m = rbox(1.2, y1 - y0, 2.2, body, { x: Math.sin(s * (a + 0.035)) * (r - 1.1), y: y0, z: Math.cos(a + 0.035) * (r - 1.1) }, 0.25); m.rotation.y = s * a; g.add(m) }
  // 弧门：内外壁 + 两头封边 + 竖槽 + 一只圆拉手
  const da = a - 0.035
  const end = (s: number) => { const m = rbox(0.5, y1 - y0 - 1, 1.3, body, { x: Math.sin(s * (da - 0.012)) * (r - 1.05), y: y0 + 0.5, z: Math.cos(da - 0.012) * (r - 1.05) }, 0.12); m.rotation.y = s * da; return m }
  const door: THREE.Object3D[] = [
    lathe([[r - 1.6, y0 + 0.5], [r - 0.5, y0 + 0.5], [r - 0.5, y1 - 0.5], [r - 1.6, y1 - 0.5], [r - 1.6, y0 + 0.5]], body, 22, [-da, da * 2]), end(-1), end(1),
    bakeMeshes(range(11).filter((i) => i !== 9).map((i) => reed(((i - 5) / 5) * (da - 0.09))), body),
    (() => { const q = 0.8 * (da - 0.09); const k = knob(0, 0, 0, 0.95, gold); k.position.set(Math.sin(q) * (r - 0.6), 28, Math.cos(q) * (r - 0.6)); k.rotation.y = q; return k })(),
  ]
  g.add(swingDoor(door, -Math.sin(da) * (r - 0.5), Math.cos(da) * (r - 0.5), 'left', (105 * PI) / 180))
  return g
}

// ---------- 旋木腿床头柜（美式乡村）：四条车旋腿、一只带铁斗拉手的抽屉，腿间一层条板 ----------

const TN = { w: 45, d: 36, h: 56 }
function turnedNight(p: string[]) {
  const [paint, wood, iron] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.06)
  g.add(...corners(18.6, 14, (a, b) => [turnedLeg(38.4, 2.4, paint).translateX(a).translateZ(b), rbox(4.6, 15.4, 4.6, paint, { x: a, y: 38, z: b }, 0.5)]))
  g.add(...planks(TN.w, TN.d, 2.8, wood, TN.h - 2.8), rbox(41.6, 0.8, 32.6, paint, { y: 52.6 }, 0.2))
  for (const s of [-1, 1]) g.add(rbox(1.8, 13.6, 24.6, paint, { x: s * 19.2, y: 39.4 }, 0.3))
  g.add(rbox(33.4, 13.6, 1.6, paint, { y: 39.4, z: -14.8 }, 0.3), rbox(33.4, 1.4, 28, inner, { y: 39.4, z: 0.4 }, 0.2), rbox(33.6, 1.5, 2, paint, { y: 51.4, z: 14.6 }, 0.3), rbox(33.6, 1.7, 2.2, paint, { y: 39.3, z: 14.6 }, 0.3))
  // 腿间条板：腿上在鼓肚下面有两根横档托着
  for (const s of [-1, 1]) g.add(rbox(1.8, 2, 28, paint, { x: s * 18.6, y: 9.6 }, 0.4))
  g.add(...range(6).map((i) => rbox(39, 1.3, 4, wood, { y: 11.4, z: (i - 2.5) * 4.7 }, 0.3)))
  // 抽屉：面板带一圈线，铁斗拉手
  const cup = lathe([[0.4, 0], [2.7, 0], [2.6, 0.9], [1.7, 1.7], [0.4, 2]], iron, 16, [-PI / 2, PI])
  cup.scale.set(1.15, 1, 0.68)
  g.add(drawerOf([rbox(32.8, 10, 1.6, paint, { y: 41.1, z: 15 }, 0.4), rbox(29, 6.6, 0.5, shade(paint, 0.05), { y: 42.8, z: 15.8 }, 0.2), tagMat(at(0, 45.4, 15.9, cup, rbox(6.8, 0.6, 0.5, iron, { y: 1.8, z: 0.1 }, 0.15)), 'metal')], -16.6, 16.6, 41, 10.2, 14.3, 27, inner))
  return g
}

// ---------- 藤门床头柜（北欧）：四角大圆弧的柜身，上面一道敞口格，下面一扇藤编门，斜撇细圆腿 ----------

const KN = { w: 44, d: 36, h: 48 }
/** 藤编面：底色薄板 + 斜交细条；中心 (cx, cy)，正面朝 +z，前面在 z */
function canePanel(w: number, h: number, cx: number, cy: number, z: number, cane: string, pitch = 2.2) {
  const strips: THREE.Mesh[] = []
  const dark = shade(cane, -0.16)
  for (const i of range(Math.floor(w / pitch))) strips.push(box(0.34, h, 0.24, dark, { x: cx + (i + 0.5 - Math.floor(w / pitch) / 2) * pitch, y: cy - h / 2, z: z + 0.04 }))
  for (const i of range(Math.floor(h / pitch))) strips.push(box(w, 0.34, 0.24, dark, { x: cx, y: cy - 0.17 + (i + 0.5 - Math.floor(h / pitch) / 2) * pitch, z: z + 0.1 }))
  return [rbox(w, h, 0.6, cane, { x: cx, y: cy - h / 2, z: z - 0.3 }, 0.1), tagMat(bakeMeshes(strips, dark), 'fabric')]
}
function caneNight(p: string[]) {
  const [wood, cane, metal] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.05)
  const [w, d, r, t, zf] = [44, 34.4, 9, 1.6, 17.2]
  const arc = (rr: number, k: number) => range(8).map((i): V2 => { const a = PI / 2 + (i / 7) * (PI / 2); return [-(w / 2 - r) + Math.cos(a) * rr, k * ((d / 2 - r) + Math.sin(a) * rr)] })
  // 柜身：平面是开口朝前的 U 形，四角圆弧
  const left: V2[] = [...arc(r, 1), ...[...arc(r, -1)].reverse()]
  const leftIn: V2[] = [...arc(r - t, 1), ...[...arc(r - t, -1)].reverse()]
  const u: V2[] = [...left, ...[...left].reverse().map(([x, z]): V2 => [-x, z]), ...leftIn.map(([x, z]): V2 => [-x, z]), ...[...leftIn].reverse()]
  g.add(outlineSlab(u, 30.6, wood, { axis: 'y', at: 15, bevel: 0.15 }))
  g.add(outlineSlab(cornerRing(w, d, r, 0, 0, 8), 1.8, wood, { axis: 'y', at: 13.6, bevel: 0.4, seg: 2 }), outlineSlab(cornerRing(w, KN.d, r, 0, 0, 8), 2, wood, { axis: 'y', at: 46 - 0.6, bevel: 0.5, seg: 2 }))
  g.add(outlineSlab(cornerRing(w - 2.4, d - 2.4, r - 1.2, 0, 0, 8), 1.4, inner, { axis: 'y', at: 34.6, bevel: 0.2 }))
  g.add(...corners(15.4, 11, (a, b) => [taperRod3([a, 14.2, b], [a * 1.2, 0.28, b * 1.24], 1.7, 1, wood, 12)]))
  // 门：木框 + 藤面，铰链在左
  const [dw, y0, y1] = [25.6, 15.8, 34.2]
  const frame = outlineSlab(cornerRing(dw, y1 - y0, 0.8, 0, (y0 + y1) / 2), 1.6, wood, { at: zf - 0.9, holes: [cornerRing(dw - 5, y1 - y0 - 5, 1.2, 0, (y0 + y1) / 2)], bevel: 0.25 })
  g.add(swingDoor([frame, ...canePanel(dw - 4.4, y1 - y0 - 4.4, 0, (y0 + y1) / 2, zf - 0.7, cane, 2), knob(11.4, 25, zf - 0.1, 0.7, metal)], -dw / 2, zf - 0.1, 'left', SWING))
  return g
}

// ---------- 兰草叶：从 (x, y, z) 长出去的一片窄叶，朝 dir 方向弯下来；截面是压扁的菱形 ----------

function blade(x: number, y: number, z: number, dir: number, len: number, bend: number, w: number, color: string) {
  const n = 9
  const pos: number[] = []
  const idx: number[] = []
  const [ux, uz] = [Math.cos(dir), Math.sin(dir)]
  let [q, h, a] = [0, 0, PI / 2 - 0.12]
  for (const i of range(n + 1)) {
    const t = i / n
    const hw = Math.max(0.04, w * Math.sin(PI * (0.18 + t * 0.82)) * 0.5)
    const [cx, cy, cz] = [x + ux * q, y + h, z + uz * q]
    pos.push(cx - uz * hw, cy, cz + ux * hw, cx - ux * 0.12 * Math.sin(a), cy + 0.12, cz - uz * 0.12 * Math.sin(a), cx + uz * hw, cy, cz - ux * hw, cx + ux * 0.12 * Math.sin(a), cy - 0.12, cz + uz * 0.12 * Math.sin(a))
    q += (Math.cos(a) * len) / n
    h += (Math.sin(a) * len) / n
    a -= bend / n
  }
  for (const i of range(n)) for (const k of range(4)) { const [p, r] = [i * 4 + k, i * 4 + ((k + 1) % 4)]; idx.push(p, p + 4, r, r, p + 4, r + 4) }
  const m = n * 4
  idx.push(0, 1, 2, 0, 2, 3, m, m + 2, m + 1, m, m + 3, m + 2)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, color)
}

// ---------- 石花槽（欧式古典）：两只卷脚托着鼓肚石槽，槽身挂花彩、中间一朵花饰，里面黄杨球和玫瑰 ----------

const SP = { w: 66, d: 26, h: 50 }
/** 一朵重瓣花：朝外开（从花丛中心 (0, 31, 0) 往外），外圈五片、里圈四片，中间一粒花心 */
function bloomAt(x: number, y: number, z: number, r: number, c: string) {
  const petals = (n: number, q: number, k: number, up: number, col: string, a0: number) => bakeMeshes(range(n).map((i) => { const a = a0 + (i / n) * PI * 2; const m = ball(k, col, { x: Math.cos(a) * q, y: up, z: Math.sin(a) * q }, [0.8, 0.42, 1], [7, 4]); m.rotation.set(0, -a, 0.45); return m }), col)
  const g = at(x, y, z, petals(5, r * 0.62, r * 0.72, 0, c, 0), petals(4, r * 0.32, r * 0.5, r * 0.3, shade(c, 0.08), 0.4), ball(r * 0.24, '#f0c95c', { y: r * 0.5 }, undefined, [8, 5]))
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y - 31, z).normalize())
  return tagMat(g, 'plant')
}
function stoneTrough(p: string[]) {
  const [stone, flower, green] = p
  const g = new THREE.Group()
  const body: LoftRing[] = [[27, 8, 8, 5], [28.6, 9, 8.8, 5], [28.6, 9, 10, 5], [27.4, 8.2, 11, 5], [28.8, 9.4, 14, 5], [30.6, 11, 19, 5], [31, 11.4, 23, 5], [30.4, 10.8, 25.6, 5], [30.4, 10.8, 26.4, 5]]
  g.add(tagMat(softLoft(body, stone, { bottom: true, seg: 40 }), 'stone'))
  // 槽沿：一圈带洞的厚边，里面是土
  g.add(tagMat(outlineSlab(cornerRing(SP.w, SP.d, 4), 2.8, stone, { axis: 'y', at: 26.2, holes: [cornerRing(58, 18, 2.6)], bevel: 0.7, seg: 2 }), 'stone'), outlineSlab(cornerRing(59, 19, 2.8), 1.4, '#6b5140', { axis: 'y', at: 26, bevel: 0.2 }))
  // 卷脚
  for (const s of [-1, 1]) g.add(tagMat(sideSlab([[-9.6, 0], [9.6, 0], [9.6, 2], [8, 3.4], [6.6, 5.6], [8, 8.6], [-8, 8.6], [-6.6, 5.6], [-8, 3.4], [-9.6, 2]], 9, stone, s * 19, { bevel: 0.6, bevelSeg: 2 }), 'stone'))
  // 花彩：三段垂下来的叶串，结在四颗圆钉上；前后都有
  const zf = (y: number) => 9.4 + Math.min(1, (y - 14) / 7) * 1.9
  for (const s of [-1, 1]) {
    for (const k of [-1, 0, 1]) g.add(tagMat(bakeMeshes(range(9).map((i) => { const t = i / 8; const y = 23.6 - Math.sin(t * PI) * 5; return ball(0.75 + Math.sin(t * PI) * 0.55, stone, { x: k * 17 + (t - 0.5) * 17, y, z: s * (zf(y) + 0.1) }, [1.25, 1, 0.7], [6, 5]) }), shade(stone, 0.05)), 'stone'))
    g.add(...[-1.5, -0.5, 0.5, 1.5].map((k) => tagMat(at(k * 17, 23.6, s * zf(23.6), cylZ(1.5, 1, stone, 0, 0, s * 0.3, 14), ball(0.8, shade(stone, 0.06), { z: s * 0.9 }, undefined, [10, 6])), 'stone')))
  }
  // 植物：三颗黄杨球，中间塞满玫瑰
  for (const [x, r] of [[-19, 8.6], [19, 8.6]] as const) g.add(tagMat(at(x, 27.2 + r * 0.92, 0, ball(r, green, {}, [1, 1, 0.98], [16, 11]), bakeMeshes(range(20).map((i) => { const u = 1 - ((i + 0.5) / 20) * 1.7; const a = i * 2.4; const q = Math.sqrt(1 - u * u); return ball(1.5, shade(green, i % 2 ? 0.08 : -0.06), { x: Math.cos(a) * q * (r - 0.5), y: u * (r - 0.5), z: Math.sin(a) * q * (r - 0.5) }, undefined, [6, 4]) }), green)), 'plant'))
  g.add(tagMat(at(0, 31, 0, ball(8.4, shade(green, -0.08), {}, [1.12, 0.92, 0.95], [16, 12])), 'plant'))
  for (const [x, y, z, r] of [[0, 39.6, 1, 2.8], [-5.4, 37, 3.6, 2.5], [5.2, 37.4, 3.2, 2.6], [-1.4, 34.6, 7.2, 2.5], [7.4, 33.4, 4.6, 2.2], [-7.6, 33, 4, 2.2], [0.8, 37.4, -5, 2.6], [-6, 35.8, -4.4, 2.3], [6.2, 35.2, -5, 2.4]]) g.add(bloomAt(x, y, z, r, flower))
  return g
}

// ---------- 几座兰草盆（新中式）：矮几座托一只长方瓷盆，盆里三丛兰草、一块湖石、几粒铺面石子 ----------

const OP = { w: 64, d: 25, h: 52 }
function orchidTrough(p: string[]) {
  const [wood, glaze, bloom] = p
  const g = new THREE.Group()
  const green = '#5f8a58'
  // 几座：马蹄腿 + 壸门牙板
  g.add(rbox(OP.w, 2.2, OP.d, wood, { y: 11 }, 0.8), rbox(60.4, 1.2, 21.4, shade(wood, -0.08), { y: 10 }, 0.3))
  g.add(...corners(28.6, 9.1, (a, b) => { const [sx, sz] = [Math.sign(a), Math.sign(b)]; return [rbox(3.4, 10.6, 3.4, wood, { x: a, z: b }, 0.7), rbox(4.4, 2.4, 4.2, wood, { x: a - sx * 0.7, z: b - sz * 0.5 }, 0.9)] }))
  for (const s of [-1, 1]) g.add(outlineSlab(kunmen(27.4, 10.4, 5), 1.2, wood, { at: s * 9.4 }), sideSlab(kunmen(8, 10.4, 5), 1.2, wood, s * 28.9))
  // 瓷盆：四只云头矮脚，往上微微外撇
  g.add(...corners(22, 6.4, (a, b) => [tagMat(rbox(6, 2.2, 3.6, glaze, { x: a, y: 13 }, 0.7).translateZ(b), 'ceramic')]))
  g.add(tagMat(softLoft([[25.4, 7.8, 14.6, 8], [26, 8.4, 15.4, 8], [27.6, 9.6, 26, 8], [27.6, 9.6, 27, 8]], glaze, { seg: 48 }), 'ceramic'))
  g.add(tagMat(outlineSlab(cornerRing(58.6, 22.4, 1.6), 1.8, glaze, { axis: 'y', at: 26.4, holes: [cornerRing(51, 15.4, 1.2)], bevel: 0.5, seg: 2 }), 'ceramic'), outlineSlab(cornerRing(52, 16.4, 1.2), 1.1, '#6b5140', { axis: 'y', at: 26.2, bevel: 0.2 }))
  // 开光：盆身前后一圈细线
  for (const s of [-1, 1]) { const m = outlineSlab(cornerRing(42, 6.6, 1.6, 0, 0), 0.5, shade(glaze, -0.14), { holes: [cornerRing(41, 5.6, 1.3)], bevel: 0.08 }); m.position.set(0, 20.8, s * 9.06); m.rotation.x = s * 0.113; g.add(m) }
  // 兰草：三丛，每丛叶子绕一圈
  for (const [cx, cz, n, k] of [[-15.6, 0.4, 13, 0.98], [15.7, 0, 12, 0.9], [4, 1.6, 8, 0.7]] as const) {
    g.add(tagMat(bakeMeshes(range(n).map((i) => { const a = (i / n) * PI * 2 + cx; const side = Math.abs(Math.sin(a)); return blade(cx + Math.cos(a) * 0.9, 27, cz + Math.sin(a) * 0.9, a, (21 + (i % 3) * 3) * k * (1 - side * 0.4), 1.15 + (i % 4) * 0.34 - side * 0.1, 1.5, i % 2 ? green : shade(green, 0.08)) }), green), 'plant'))
  }
  // 两枝兰花
  for (const [x, z, h, s] of [[-15, 1, 23.6, 1], [16, 0, 22, -1]] as const) {
    const tip: V3 = [x + s * 5, 27 + h, z + 1]
    g.add(tagMat(cappedTube([[x, 26.6, z], [x + s * 0.8, 27 + h * 0.5, z + 0.4], [x + s * 3, 27 + h * 0.86, z + 0.8], tip], 0.26, shade(green, 0.12), { seg: 14, radial: 5, capSeg: [5, 4] }), 'plant'))
    for (const [t, dx, dy] of [[0, 0, 0], [1, -2.2, -2.8], [2, -3.6, -6.6]]) g.add(tagMat(at(tip[0] + s * dx, tip[1] + dy - 0.4, tip[2] + 0.3 - t * 0.1, ...range(5).map((i) => { const m = ball(0.95, bloom, { x: Math.sin((i / 5) * PI * 2) * 1.05, y: Math.cos((i / 5) * PI * 2) * 1.05 }, [0.62, 1.05, 0.34], [8, 5]); m.rotation.z = -(i / 5) * PI * 2; return m }), ball(0.5, '#e8c45c', { z: 0.35 }, undefined, [8, 6])), 'plant'))
  }
  // 湖石：几块叠着，带一个透眼；石子
  const rock = '#aab0ad'
  g.add(tagMat(at(-2.6, 27, -2, ball(3.4, rock, { y: 1.6 }, [1.3, 0.9, 0.9], [9, 7]), ball(2.4, shade(rock, 0.05), { x: -2, y: 5.6, z: -0.2 }, [0.8, 1.6, 0.8], [8, 6]), ball(2.1, shade(rock, -0.04), { x: 1.9, y: 5.2, z: 0.2 }, [0.72, 1.5, 0.8], [8, 6]), ball(2.3, rock, { x: 0, y: 9 }, [1.25, 0.8, 0.8], [8, 6])), 'stone'))
  g.add(tagMat(bakeMeshes(range(24).map((i) => ball(0.75 + (i % 3) * 0.18, i % 2 ? '#d9d4c8' : '#c4c2ba', { x: -23.4 + i * 2.04, y: 27.3, z: (i % 2 ? 5.2 : -5.6) + Math.sin(i * 2.7) * 1.2 }, [1.2, 0.6, 1], [7, 5])), '#d9d4c8'), 'stone'))
  return g
}

/** 四边框 + 芯板的门：左下角 (x0, y0)，宽 w 高 h，门板背面在 z，厚 1.8；core 画芯板（中心 cx、底 y、宽、高、芯板前面 z） */
function framedDoor(x0: number, y0: number, w: number, h: number, z: number, color: string, b: number, rails: number[], core: (cx: number, y: number, w: number, h: number, z: number, i: number) => THREE.Object3D[]) {
  const cx = x0 + w / 2
  const out: THREE.Object3D[] = [-1, 1].map((s) => rbox(b, h, 1.8, color, { x: cx + s * (w / 2 - b / 2), y: y0, z: z + 0.9 }, 0.35))
  const ys = [0, ...rails, h - b]
  for (const y of ys) out.push(rbox(w - b * 2 + 0.2, b, 1.7, color, { x: cx, y: y0 + y, z: z + 0.87 }, 0.3))
  ys.slice(0, -1).forEach((y, i) => out.push(...core(cx, y0 + y + b, w - b * 2, ys[i + 1] - y - b, z + 1.1, i)))
  return out
}

// ---------- 木檐衣柜（美式乡村）：厚檐板、扣板门、底下两只抽屉，托脚裙边，黑铁拉手和长铰链 ----------

const FW = { w: 106, d: 60, h: 194, bw: 98, zb: -28.6, zf: 26.4 }
function farmWardrobe(p: string[]) {
  const [paint, wood, iron] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.08)
  const { bw, zf } = FW
  const zc = -1.1
  const bd = 55
  g.add(hollow(bw, 174, bd, paint, { y: 9, z: zc }, 2.2, inner))
  // 托脚裙边：前面和两侧，中间起拱
  const skirt = (hw: number): V2[] => mirrorHalf([[0, 6.4], ...smooth([[hw * 0.5, 6.4], [hw * 0.74, 5.6], [hw - 9, 2.4], [hw - 8, 0]], 10), [hw, 0], [hw, 10.4], [0, 10.4]].slice(0, -1) as V2[])
  g.add(outlineSlab(skirt(bw / 2 + 1), 2, paint, { at: zf + 0.2 }), outlineSlab(skirt(bw / 2 + 0.2), 1.6, paint, { at: FW.zb + 0.8 }))
  for (const s of [-1, 1]) g.add(sideSlab(skirt(27).map(([z, y]): V2 => [z + zc, y]), 2, paint, s * (bw / 2 - 0.2)))
  g.add(rbox(bw - 5, 170, 0.6, shade(paint, -0.04), { y: 11, z: FW.zb - 0.1 }, 0.15), rbox(bw - 5, 3, 0.9, paint, { y: 94, z: FW.zb - 0.2 }, 0.2))
  // 檐板：三级往外挑
  g.add(rbox(bw + 2, 3, bd + 1.6, paint, { y: 182.4, z: zc + 0.6 }, 0.5), rbox(bw + 5, 3.4, bd + 3, paint, { y: 185.2, z: -0.5 }, 1.2), rbox(FW.w, 2.8, 59.4, wood, { y: 188.4, z: -0.1 }, 0.9), rbox(bw + 1, 3, bd - 1, shade(wood, -0.06), { y: 191, z: zc }, 0.5))
  // 柜内：隔板、挂杆、顶层板
  g.add(rbox(bw - 4, 1.8, bd - 3, inner, { y: 32.4, z: zc + 1 }, 0.3), rbox(bw - 4, 1.8, bd - 6, inner, { y: 163.2, z: zc }, 0.3), hangingPipe(-47, 47, 156, -1, iron), rbox(2, 22.4, bd - 3, paint, { y: 10.6, z: zc + 0.8 }, 0.3))
  // 侧面扣板条
  for (const s of [-1, 1]) g.add(rbox(0.6, 138, 44, shade(paint, 0.04), { x: s * (bw / 2 + 0.05), y: 38, z: zc }, 0.15), bakeMeshes(range(7).map((i) => box(0.3, 137, 0.6, shade(paint, -0.14), { x: s * (bw / 2 + 0.35), y: 38.5, z: zc + (i - 3) * 6.2 })), shade(paint, -0.14)))
  // 抽屉
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-46.8, -1] : [1, 46.8]
    g.add(drawerOf([rbox(47.6, 21, 1.8, paint, { x: s * 24.1, y: 11.8, z: zf + 0.9 }, 0.4), rbox(41, 14.6, 0.6, shade(paint, 0.04), { x: s * 24.1, y: 15, z: zf + 1.9 }, 0.25), ...[-10, 10].map((dx) => tagMat(at(s * 24.1 + dx, 22.4, zf + 2.1, rbox(7, 1.8, 0.5, iron, { y: 0, z: 0.1 }, 0.2), cappedTube([[-2.6, 0.9, 0.2], [-2.4, 0.1, 1.3], [0, -0.3, 1.5], [2.4, 0.1, 1.3], [2.6, 0.9, 0.2]], 0.34, iron, { seg: 12, radial: 6, capSeg: [6, 4] })), 'metal'))], x0, x1, 11.8, 19.6, zf, 48, inner))
  }
  // 门：扣板芯
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -47.9 : 0.3
    const parts = framedDoor(x0, 34, 47.6, 147.6, zf, paint, 7, [58], (cx, y, w, h, z) => [rbox(w + 0.8, h + 0.8, 0.8, shade(paint, 0.04), { x: cx, y: y - 0.4, z: z - 0.5 }, 0.15), bakeMeshes(range(6).map((i) => box(0.6, h, 0.3, shade(paint, -0.14), { x: cx + (i - 2.5) * 5.5, y, z: z - 0.08 })), shade(paint, -0.14))])
    parts.push(tagMat(at(s * 3.9, 96, zf + 1.8, rbox(2.2, 12, 0.5, iron, { y: -6, z: 0.1 }, 0.2), cappedTube([[0, 4.6, 0.2], [0, 4, 1.4], [0, 0, 1.7], [0, -4, 1.4], [0, -4.6, 0.2]], 0.42, iron, { seg: 14, radial: 6, capSeg: [6, 4] })), 'metal'))
    for (const y of [48, 166]) parts.push(tagMat(at(s * 38.4, y, zf + 1.95, outlineSlab(mirrorHalf([[0, -1.1], [1, -1.1], [1, 1.1]]).map(([a, b]): V2 => [a * 9, b * (a * s > 0 ? 1 : 0.62)]), 0.4, iron, { bevel: 0.1 }), ...[-5, 0, 5].map((dx) => cylZ(0.42, 0.4, shade(iron, 0.2), dx, 0, 0.25, 8))), 'metal'))
    g.add(swingDoor(parts, s * 47.9, zf + 1.8, s > 0 ? 'right' : 'left', SWING))
  }
  return g
}
const FW_SURFS: SurfaceDef[] = [
  { y: 34.2, h: 118, inside: true, shape: [rectPoly(-45, -25, 45, 23)] },
  pipeHook(-47, 47, 156, -1, 120),
  { y: 165, h: 14, inside: true, shape: [rectPoly(-45, -24, 45, 21)] },
  ...([[-46.8, -1], [1, 46.8]] as const).map(([a, b]) => drawerLv(a, b, 11.8, 19.6, FW.zf, 48)),
]

// ---------- 藤门衣柜（北欧）：圆角的木框柜身架在细圆腿上，两扇嵌门上半藤面、下半木面 ----------

const CW = { w: 100, d: 56, h: 188, y0: 18, zf: 28 }
function caneWardrobe(p: string[]) {
  const [wood, cane, metal] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.06)
  const { w, h, y0, zf } = CW
  const H = h - y0
  const cy = y0 + H / 2
  const [r, t] = [10, 3]
  g.add(outlineSlab(cornerRing(w, H, r, 0, cy, 8), CW.d, wood, { holes: [cornerRing(w - t * 2, H - t * 2, r - t, 0, cy, 8)], bevel: 0.6, seg: 2 }))
  g.add(outlineSlab(cornerRing(w - t * 2 + 0.6, H - t * 2 + 0.6, r - t + 0.3, 0, cy, 8), 1.4, inner, { at: -26.6 }))
  g.add(rbox(w - 7, 2.4, 4, wood, { y: y0 - 2.2, z: 18 }, 0.6), rbox(w - 7, 2.4, 4, wood, { y: y0 - 2.2, z: -18 }, 0.6))
  g.add(...corners(40, 18, (a, b) => [strutLeg([a, y0 - 0.8, b], [a * 1.1, 0.46, b * 1.24], 2.5, 1.4, wood)]))
  g.add(rbox(w - t * 2 + 0.4, 1.8, 48, inner, { y: 158, z: -1.6 }, 0.3), hangingPipe(-47, 47, 151, -1, metal))
  // 门：嵌在框里，外侧上下角跟着框圆过去
  const oh = H - t * 2 - 0.8
  for (const s of [-1, 1]) {
    const dw = w / 2 - t - 0.6
    const cx = s * (0.2 + dw / 2)
    const q = r - t - 0.3
    const rr: [number, number, number, number] = s > 0 ? [q, 0.3, 0.3, q] : [0.3, q, q, 0.3]
    const zc = zf - 1.2
    const win: [number, number, number, number] = s > 0 ? [3, 0.8, 0.8, 0.8] : [0.8, 3, 0.8, 0.8]
    const [cy1, ch] = [y0 + t + 0.4 + 60 + (oh - 65) / 2, oh - 65]
    g.add(swingDoor([
      outlineSlab(cornerRing(dw, oh, rr, cx, cy, 8), 1.8, wood, { at: zc, holes: [cornerRing(dw - 10, ch, win, cx, cy1)], bevel: 0.25 }),
      ...canePanel(dw - 9.4, ch + 0.6, cx, cy1, zc + 0.1, cane, 2.9),
      rbox(dw - 10, 0.5, 0.3, shade(wood, -0.14), { x: cx, y: y0 + t + 55, z: zc + 0.9 }, 0.1),
      tagMat(at(s * 2.8, 84, zc + 0.9, cylZ(0.45, 1.6, metal, 0, 5, 0.7, 10), cylZ(0.45, 1.6, metal, 0, -5, 0.7, 10), cappedTube([[0, -7, 1.6], [0, 0, 1.6], [0, 7, 1.6]], 0.6, metal, { seg: 4, radial: 10 })), 'metal'),
    ], s * (0.2 + dw), zc + 0.9, s > 0 ? 'right' : 'left', SWING))
  }
  return g
}
/** 上粗下细的斜圆腿：a 顶端、b 落地 */
function strutLeg(a: V3, b: V3, r0: number, r1: number, color: string) {
  const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const m = cyl(r1, r0, va.distanceTo(vb), color, {}, 14)
  const g = new THREE.Group()
  g.add(m)
  g.position.copy(va)
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize())
  return g
}
const CW_SURFS: SurfaceDef[] = [
  { y: CW.y0 + 3, h: 126, inside: true, shape: [rectPoly(-40, -24, 40, 22)] },
  pipeHook(-47, 47, 151, -1, 128),
  { y: 159.8, h: 20, inside: true, shape: [rectPoly(-40, -24, 40, 20)] },
]

// ---------- 椭圆线脚鞋柜（欧式古典）：石台面、两只抽屉，双门各一圈椭圆线脚，两边凹槽壁柱，球爪矮脚 ----------

const CS = { w: 86, d: 37, h: 98, zf: 14.6, sh: [31.4, 50.6] }
const CS_DR: [number, number][] = [[-33.4, -0.6], [0.6, 33.4]]
function classicShoe(p: string[]) {
  const [body, stone, gold] = p
  const g = new THREE.Group()
  const inner = shade(body, 0.05)
  const { zf } = CS
  g.add(...corners(37.6, 13.4, (a, b) => [lathe([[0.001, 0], [1.4, 0], [2.6, 1.2], [2.8, 2.8], [1.8, 4.4], [1.5, 5.4], [2.8, 6.6], [3.2, 8], [0.001, 8]], gold, 16).translateX(a).translateZ(b)]))
  g.add(rbox(83, 3.4, 35, body, { y: 7.6, z: -0.6 }, 1), rbox(81, 1.4, 33.4, body, { y: 10.6, z: -0.8 }, 0.5))
  g.add(hollow(78, 81.6, 32, body, { y: 11.6, z: -1.4 }, 1.6, inner), rbox(75.2, 1.6, 30, body, { y: 76, z: -0.6 }, 0.2), rbox(1.2, 14.8, 29.8, body, { y: 77.4, z: -0.6 }, 0.2))
  for (const y of CS.sh) g.add(rbox(75.2, 1.4, 28, inner, { y: y - 1.4, z: -2 }, 0.2))
  g.add(rbox(81, 1.2, 33.4, body, { y: 92.6, z: -0.8 }, 0.4), rbox(83.4, 1.4, 35, body, { y: 93.6, z: -0.5 }, 0.6), tagMat(rbox(CS.w, 3, 36.8, stone, { y: CS.h - 3, z: -0.1 }, 1), 'stone'))
  // 壁柱：三道凹槽 + 柱头柱础
  for (const s of [-1, 1]) {
    g.add(rbox(4.8, 80.6, 2, body, { x: s * 36.8, y: 12, z: zf + 0.7 }, 0.3), bakeMeshes([-1.2, 0, 1.2].map((dx) => box(0.5, 62, 0.3, shade(body, -0.16), { x: s * 36.8 + dx, y: 20, z: zf + 1.7 })), shade(body, -0.16)))
    for (const y of [12, 86]) g.add(rbox(5.4, 5, 2.6, body, { x: s * 36.8, y, z: zf + 0.8 }, 0.5), tagMat(at(s * 36.8, y + 2.5, zf + 2.1, ball(1.1, gold, {}, [1, 1, 0.4], [12, 6])), 'metal'))
    g.add(sideSlab([[-13.4, 17], [11, 17], [11, 87], [-13.4, 87]], 1, shade(body, 0.04), s * 39, { bevel: 0.35 }))
  }
  g.add(rbox(72, 72, 0.8, shade(body, 0.04), { y: 15, z: -17.5 }, 0.2))
  // 抽屉
  for (const [x0, x1] of CS_DR) {
    const cx = (x0 + x1) / 2
    g.add(drawerOf([rbox(33, 13.6, 1.6, body, { x: cx, y: 78, z: zf + 0.8 }, 0.4), outlineSlab(cornerRing(28.6, 9.4, 1.4, cx, 84.8), 0.6, gold, { at: zf + 1.75, holes: [cornerRing(27.6, 8.4, 1, cx, 84.8)], bevel: 0.15 }), knob(cx, 84.8, zf + 1.6, 1.1, gold)], x0, x1, 78, 14, zf, 28, inner))
  }
  // 门：椭圆线脚 + 四角小花
  for (const s of [-1, 1]) {
    const cx = s * 17
    const cy = 44.6
    const parts: THREE.Object3D[] = [
      rbox(33, 62.6, 1.6, body, { x: cx, y: 13.4, z: zf + 0.8 }, 0.4),
      outlineSlab(disc(12.4, 25, cx, cy, 44), 0.8, body, { at: zf + 1.8, holes: [disc(11, 23.6, cx, cy, 44)], bevel: 0.25 }),
      outlineSlab(disc(10.9, 23.5, cx, cy, 44), 0.5, gold, { at: zf + 1.75, holes: [disc(10.3, 22.9, cx, cy, 44)], bevel: 0.12 }),
      ...[-1, 1].flatMap((a) => [-1, 1].map((b) => tagMat(outlineSlab(smooth([[0, 0], [5, 0.6], [2.4, 2.2], [0.6, 6], [0, 0]], 14).map(([u, v]): V2 => [cx - a * (14 - u), cy - b * (28.6 - v)]), 0.5, gold, { at: zf + 1.75, bevel: 0.12 }), 'metal'))),
      knob(s * 2.4, cy, zf + 1.6, 0.95, gold),
    ]
    g.add(swingDoor(parts, s * 33.5, zf + 1.6, s > 0 ? 'right' : 'left', SWING))
  }
  return g
}
const CS_SURFS: SurfaceDef[] = [
  { y: 13.2, h: 16.2, inside: true, shape: [rectPoly(-36, -15, 36, 11.4)] },
  { y: CS.sh[0], h: 17.2, inside: true, shape: [rectPoly(-36, -15, 36, 11.4)] },
  { y: CS.sh[1], h: 24, inside: true, shape: [rectPoly(-36, -15, 36, 11.4)] },
  ...CS_DR.map(([a, b]) => drawerLv(a, b, 78, 14, CS.zf, 28)),
]

// ---------- 素材表 ----------

const CN_PALS: Pal[] = [
  ['chinese', [CN.rosewood, shade(CN.rosewood, 0.08), CN.brass]],
  ['chinese', [CN.walnut, CN.ivory, CN.brass]],
  ['chinese', [CN.ink, '#7a4a34', CN.brass]],
  ['japanese', [J.wood, J.hinoki, J.dark]],
]
const CLASSIC_PALS: Pal[] = [
  ['classic', [CL.ivory, '#ece7df', CL.gold]],
  ['classic', [CL.walnut, '#e9dfd0', CL.gold]],
  ['classic', [CL.blue, '#f1eee8', CL.gold]],
  ['classic', [CL.sage, '#ece7df', '#b08f55']],
]
const BRASS_PALS: Pal[] = [
  ['classic', [CL.gold, '#f1ede6']],
  ['classic', ['#b08f55', '#5f7d6e']],
  ['classic', ['#8a6446', '#e4d2bd']],
  ['modern', [M.black, '#ece9e4']],
]
const FARM_PALS: Pal[] = [
  ['farmhouse', [F.white, F.oak, F.iron]],
  ['farmhouse', [F.sage, F.oak, F.iron]],
  ['farmhouse', [F.navy, '#a77848', F.iron]],
  ['farmhouse', [F.barn, F.oak, F.iron]],
  ['farmhouse', [F.butter, '#8a5f3c', F.iron]],
]
const BARN_PALS: Pal[] = [
  ['farmhouse', [F.oak, F.white, F.iron]],
  ['farmhouse', ['#a77848', '#8a5f3c', F.iron]],
  ['farmhouse', [F.oak, F.sage, F.iron]],
  ['farmhouse', ['#8a5f3c', F.navy, F.iron]],
]
const CANE_PALS: Pal[] = [
  ['nordic', [N.oakL, '#ecd9b0', N.oak]],
  ['nordic', [N.white, '#e3c894', N.oak]],
  ['modern', [M.walnut, '#dcc08c', M.black]],
  ['japanese', [J.hinoki, '#e6d3a6', J.dark]],
  ['nordic', [N.sage, '#ecd9b0', N.oak]],
]
const TROUGH_PALS: Pal[] = [
  ['classic', ['#e6e0d4', '#e79aa6', '#6f9a62']],
  ['classic', ['#cfc8bc', '#fbf4ea', '#5f8a58']],
  ['classic', ['#d8c6a6', '#c85a6a', '#7a9a58']],
  ['farmhouse', ['#c9c4bb', '#b9a3d6', '#7f9a78']],
]
const ORCHID_PALS: Pal[] = [
  ['chinese', [CN.rosewood, CN.celadon, '#fbf4ea']],
  ['chinese', [CN.walnut, '#f1ece2', '#e79aa6']],
  ['chinese', [CN.ink, '#4a6a94', '#fbf4ea']],
  ['japanese', [J.dark, '#8a5a46', '#f3d98c']],
]

const RACK: Partial<AssetDef> = { type: 'open-rack', tags: ['cabinet', 'open-shelf'] }
const NIGHT: Partial<AssetDef> = { type: 'nightstand', tags: ['cabinet'], openable: true }
const PLANTER: Partial<AssetDef> = { type: 'planter', tags: ['high-ok', 'multi-ok', 'plant', 'toilet-shelf-ok'] }
const WARD: Partial<AssetDef> = { type: 'wardrobe', tags: ['cabinet', 'multi-ok'], openable: true }

export const CALM_CORNERS: AssetDef[] = [
  define('cz-rack-lattice', '直棂开放层架', 'storage', [LR.w, LR.d, LR.h], CN_PALS, latticeRack, { ...RACK, sizeLabel: '60×32 · 3 层', mats: ['wood', 'wood', 'metal'], surface: LR.h, surfaces: LR.sh.map((y) => ({ y, h: 28.5, shape: [rectPoly(-26.4, -12, 26.4, 12.4)] })) }),
  define('cz-rack-brass', '黄铜石板层架', 'storage', [BR.w, BR.d, BR.h], BRASS_PALS, brassRack, { ...RACK, sizeLabel: '60×32 · 3 层', mats: ['metal', 'stone'], surface: BR.sh[2], surfaceShape: [rectPoly(-26.4, -12, 26.4, 14.4)], surfaces: BR.sh.slice(0, 2).map((y) => ({ y, h: 30, shape: [rectPoly(-26.4, -12, 26.4, 14.4)] })) }),
  define('cz-rack-barn', '谷仓木板层架', 'storage', [FR.w, FR.d, FR.h], BARN_PALS, barnRack, { ...RACK, sizeLabel: '60×34 · 3 层', mats: ['wood', 'wood', 'metal'], surface: FR.h, surfaces: FR.sh.map((y, i) => ({ y, h: i ? 32 : 30, shape: [rectPoly(-25, -11.6, 25, 14.4)] })) }),
  fronted(1.6, 'cz-ns-ring', '床头柜', 'bedroom', [RN.w, RN.d, RN.h], CN_PALS, ringNight, { ...NIGHT, sizeLabel: '圈口亮格', mats: ['wood', 'wood', 'metal'], surface: RN.h, surfaces: [{ y: 11.4, h: 19, shape: [rectPoly(-13.6, -13, 13.6, 13.4)] }, drawerLv(-18, 18, 36.2, 11.4, 14.7, 27)] }),
  define('cz-ns-column', '床头柜', 'bedroom', [40.6, 40.6, CO.h], CLASSIC_PALS, columnNight, { ...NIGHT, sizeLabel: '凹槽圆柱', mats: ['paint', 'stone', 'metal'], surface: CO.h, surfaceShape: [disc(19.4, 19.4)], surfaces: [{ y: 7.4, h: 17.6, inside: true, shape: [rectPoly(-11.6, -11.4, 11.6, 11.4)] }, { y: 27.2, h: 18.6, inside: true, shape: [rectPoly(-11.6, -11.4, 11.6, 11.4)] }] }),
  fronted(1.4, 'cz-ns-turned', '床头柜', 'bedroom', [TN.w, TN.d, TN.h], FARM_PALS, turnedNight, { ...NIGHT, sizeLabel: '旋木腿', mats: ['paint', 'wood', 'metal'], surface: TN.h, surfaces: [{ y: 12.7, h: 25, shape: [rectPoly(-15.4, -12, 15.4, 12)] }, drawerLv(-16.6, 16.6, 41, 10.2, 14.3, 27)] }),
  define('cz-ns-cane', '床头柜', 'bedroom', [KN.w, KN.d, 47.4], CANE_PALS, caneNight, { ...NIGHT, sizeLabel: '藤门圆角', mats: ['wood', 'fabric', 'metal'], surface: 47.4, surfaceShape: [cornerRing(43, 35, 8.6)], surfaces: [{ y: 15.4, h: 18.4, inside: true, shape: [rectPoly(-12, -14.4, 12, 14)] }, { y: 36, h: 9, shape: [rectPoly(-12.6, -14.4, 12.6, 14.6)] }] }),
  define('cz-planter-stone', '花箱', 'outdoor', [SP.w, SP.d, 44.6], TROUGH_PALS, stoneTrough, { ...PLANTER, sizeLabel: '石花槽', mats: ['stone', 'plant', 'plant'] }),
  define('cz-planter-orchid', '花箱', 'outdoor', [OP.w, OP.d, OP.h], ORCHID_PALS, orchidTrough, { ...PLANTER, sizeLabel: '几座兰草', mats: ['wood', 'ceramic', 'plant'] }),
  fronted(1.4, 'cz-wd-farm', '木檐扣板衣柜', 'bedroom', [FW.w, FW.d, FW.h], FARM_PALS, farmWardrobe, { ...WARD, mats: ['paint', 'wood', 'metal'], surfaces: FW_SURFS }),
  fronted(1.2, 'cz-wd-cane', '圆角藤门衣柜', 'bedroom', [CW.w, CW.d, CW.h], CANE_PALS, caneWardrobe, { ...WARD, mats: ['wood', 'fabric', 'metal'], surfaces: CW_SURFS }),
  define('cz-shoe-oval', '椭圆线脚鞋柜', 'entrance', [CS.w, CS.d, CS.h], CLASSIC_PALS, classicShoe, { type: 'shoe-storage', tags: ['cabinet', 'multi-ok'], openable: true, mats: ['paint', 'stone', 'metal'], surface: CS.h, surfaces: CS_SURFS }),
]
