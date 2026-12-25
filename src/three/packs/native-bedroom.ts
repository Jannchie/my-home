// 可爱、和风、北欧的床，复古床头柜，复古和可爱的衣柜（nb- 前缀）：卧室大件以前在这几种风格里只有通用款换色。
// 床按 Single / Double 两个尺寸出，床垫宽和 bed-single、bed-double 相同，占地差一成以内，一键布置换得进来。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, markMirror, rbox, shade, torus } from '../toon'
import { C, hangingPipe, paintPanel, pipeHook, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { duvet, pillowMesh } from '../bedding'
import { drawerLv, drawerOf, hollow, swingDoor } from '../cabinetKit'
import { PI, at, bakeMeshes, cornerRing, cylZ, ellipseRing, faceSlab, lathe, mirrorHalf, noOutline, outlineSlab, range, smooth, taperRod3, tube, turn, type V2, type V3 } from '../geo'
import { inCm, through, type Ctx } from '../brush'
import { tagMat } from '../mats'
import { J, N, define, fronted, type Pal } from '../packkit'

const metal = <T extends THREE.Object3D>(o: T) => tagMat(o, 'metal')
const cloth = <T extends THREE.Object3D>(o: T) => tagMat(o, 'fabric')

// ---------- 床品 ----------

/** 床垫 + 枕头 + 被子：床垫底在 y、床头端在 z0。宽不到 120 的放一只枕头 */
function dressBed(g: THREE.Group, o: { mw: number; ml: number; mh: number; y: number; z0: number; cover: string; sheet: string; drop: number; seed: number }) {
  const top = o.y + o.mh
  const over = 3.4
  const b = new THREE.Group()
  b.add(rbox(o.mw, o.mh, o.ml, o.sheet, { y: o.y, z: o.z0 + o.ml / 2 }, 5))
  const two = o.mw >= 120
  const pw = two ? (o.mw - 14) / 2 - 4 : o.mw * 0.64
  for (const s of two ? [-1, 1] : [0]) b.add(pillowMesh(pw, 14, 40, C.white, { x: (s * (pw + 6)) / 2, y: top - 1, z: o.z0 + 25, rx: -0.3 }))
  const zs = o.z0 + 55
  const z1 = o.z0 + o.ml + over
  b.add(duvet({ w: o.mw + over * 2, len: z1 - zs, top: top + 4, z1, drop: o.drop, sway: 0.5, color: o.cover, seed: o.seed }))
  // 翻折的被头
  b.add(pillowMesh(o.mw + over * 2 + 0.4, 5, 18, shade(o.cover, 0.08), { y: top + 2.5, z: zs + 9 }, 0.5))
  g.add(tagMat(b, 'bedding'))
}
/** 床面可以放东西的地方：被子上，避开枕头和四边 */
const bedTop = (o: { mw: number; ml: number; mh: number; y: number; z0: number }): Partial<AssetDef> => ({ surface: o.y + o.mh + 4, surfaceShape: [rectPoly(-o.mw / 2 + 4, o.z0 + 76, o.mw / 2 - 4, o.z0 + o.ml - 2)] })

// ---------- 云朵床（可爱）：软包床头是一团云，里面再叠一层浅色的小云，床身一圈波浪边 ----------

const CB = { d: 214, h: 101, y: 27, mh: 20, ml: 200, z0: -97, pad: 12 }
/** 云的上沿：几个圆叠起来取最高；k 往里收 */
function cloudEdge(W: number, k: number, y0: number): V2[] {
  const q = W / 152
  const lobes: [number, number, number][] = [[0, 70, 30.6], [-34, 64, 25], [34, 64, 25], [-60, 55, 16], [60, 55, 16]]
  const top = (x: number) => Math.max(...lobes.map(([cx, cy, r]) => { const u = (x / q - cx) / (r - k); return u * u < 1 ? cy + (r - k) * Math.sqrt(1 - u * u) : -99 }))
  const hw = (76 - k) * q
  const n = 56
  // 横坐标按余弦取，两头的竖直边也圆
  return [[-hw, y0], ...range(n + 1).map((i): V2 => { const x = -Math.cos((i / n) * PI) * hw * 0.99999; return [x, Math.max(y0, top(x))] }), [hw, y0]]
}
/** 一条波浪边：上沿平，下沿一个个半圆；沿 x 居中 */
function scallops(w: number, n: number, y: number, h: number): V2[] {
  const p = w / n
  return [[-w / 2, y], ...range(n).flatMap((i) => range(7).map((j): V2 => { const a = PI + (j / 6) * PI; return [-w / 2 + p * (i + 0.5) + Math.cos(a) * p * 0.4999, y - h + p * 0.42 + Math.sin(a) * p * 0.42] })), [w / 2, y]]
}
const cloudBed = (mw: number) => (p: string[]) => {
  const [cover, sheet, frame, trim] = p
  const g = new THREE.Group()
  const W = mw + CB.pad
  const zb = -CB.d / 2
  // 床头：大云 + 小云，小云沿边走一道滚绳
  const inner = cloudEdge(W, 6.4, 24)
  g.add(cloth(outlineSlab(cloudEdge(W, 0, 7), 8.4, frame, { at: zb + 4.2, bevel: 2.4, seg: 2 })), cloth(outlineSlab(inner, 3.4, trim, { at: zb + 8.8, bevel: 1.3, seg: 1 })))
  g.add(cloth(tube(inner.map(([x, y]): V3 => [x, y, zb + 9]), 0.62, shade(frame, -0.05), { seg: 110, radial: 5 })))
  // 床身：圆边软包箱 + 波浪边 + 滚绳
  const [L, zc] = [CB.d - 10, 3.4]
  g.add(cloth(rbox(W, 19, L, frame, { y: 7.4, z: zc }, 4)))
  const [ns, nl] = [Math.round((W - 10) / 12), Math.round((L - 14) / 12)]
  g.add(cloth(outlineSlab(scallops(W - 10, ns, 24, 10), 1.2, trim, { at: CB.d / 2 - 1.8, bevel: 0.35 })))
  for (const s of [-1, 1]) g.add(cloth(turn(at(s * (W / 2 - 0.1), 0, zc + 1, outlineSlab(scallops(L - 14, nl, 24, 10), 1.2, trim, { bevel: 0.35 })), 0, PI / 2)))
  const cord = cornerRing(W + 0.6, L + 0.6, 4.6, 0, zc, 5)
  g.add(cloth(tube(cord.filter(([, z]) => z > zb + 9).map(([x, z]): V3 => [x, 24, z]), 0.75, shade(frame, -0.05), { seg: 64, radial: 5 })))
  for (const s of [-1, 1]) for (const z of [zb + 14, 0, CB.d / 2 - 14]) g.add(lathe([[0.001, 0], [2.6, 0], [3.8, 1.6], [4, 3.6], [3.2, 5.6], [2.4, 6.4], [2.4, 8.4], [0.001, 8.4]], '#fff6ec', 18).translateX(s * (W / 2 - 12)).translateZ(z))
  dressBed(g, { ...CB, mw, cover, sheet, drop: 10, seed: 4 })
  return g
}

// ---------- 麻叶格子床（和风）：矮台床，床头上段是麻叶组子衬和纸，下段一排竖棂 ----------

const KB = { d: 214, h: 84, y: 22.4, mh: 18, ml: 198, z0: -100, pad: 14 }
/** 麻叶纹组子：一排正三角，每个三角里三根短条从中心接到顶点。铺在 x ±hw、y0..y0+h */
function asanoha(hw: number, y0: number, h: number, z: number, t: number, color: string) {
  const s0 = h / (Math.sqrt(3) / 2)
  const n = Math.max(2, Math.round((hw * 2) / s0))
  const s = (hw * 2) / n
  const out: THREE.Mesh[] = []
  const bar = (a: V2, b: V2, w: number) => {
    const m = box(w, Math.hypot(b[0] - a[0], b[1] - a[1]), t, color, { x: (a[0] + b[0]) / 2, z, rz: -Math.atan2(b[0] - a[0], b[1] - a[1]) })
    m.position.y = (a[1] + b[1]) / 2
    out.push(m)
  }
  const clampX = (q: V2): V2 => [Math.max(-hw, Math.min(hw, q[0])), q[1]]
  const [lo, hi] = [y0, y0 + h]
  for (const i of range(2 * n + 1)) {
    // 第 i 个三角：偶数尖朝上，奇数尖朝下
    const x = -hw + (i * s) / 2 - s / 2
    const up = i % 2 === 0
    const tri: V2[] = up ? [[x, lo], [x + s, lo], [x + s / 2, hi]] : [[x, hi], [x + s, hi], [x + s / 2, lo]]
    const c: V2 = [x + s / 2, up ? lo + h / 3 : hi - h / 3]
    if (Math.abs(c[0]) < hw + 0.01) for (const v of tri) if (Math.abs(v[0]) <= hw + 0.01) bar(c, v, 0.62)
    // 斜边（整根主条）
    const [a, b]: [V2, V2] = up ? [[x + s / 2, hi], [x + s, lo]] : [[x + s / 2, lo], [x + s, hi]]
    if (Math.max(a[0], b[0]) <= hw + 0.01 && Math.min(a[0], b[0]) >= -hw - 0.01) bar(clampX(a), clampX(b), 0.95)
  }
  return bakeMeshes(out, color)
}
const koshiBed = (mw: number) => (p: string[]) => {
  const [cover, sheet, wood, paper] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const W = mw + KB.pad
  const zb = -KB.d / 2
  const z = zb + 2.6
  // 床头：两根方柱、压顶、两根横枨
  for (const s of [-1, 1]) g.add(rbox(5, 80, 5, wood, { x: s * (W / 2 - 3.5), z }, 0.8))
  g.add(rbox(W, 4.2, 6.4, wood, { y: KB.h - 4.2, z: zb + 3.2 }, 1.2))
  const iw = W - 12
  for (const [y, h] of [[60.4, 2.8], [19.6, 6]]) g.add(rbox(iw + 1, h, 3.4, wood, { y, z }, 0.5))
  // 麻叶组子 + 背后的和纸板
  const paperMat = tagMat(rbox(iw + 0.6, 17.4, 0.7, paper, { y: 62.8, z: z - 0.9 }, 0.1), 'paper')
  g.add(paperMat, asanoha(iw / 2, 63.4, 16, z + 0.3, 1.5, dk))
  // 竖棂：前面一排细棂，背板托着
  const n = Math.round(iw / 4.4)
  g.add(rbox(iw + 0.6, 36, 1, dk, { y: 25, z: z - 0.9 }, 0.15), bakeMeshes(range(n).map((i) => rbox(1.7, 35.6, 1.5, wood, { x: ((i + 0.5) / n) * iw - iw / 2, y: 25.2, z: z + 0.3 }, 0.25)), wood))
  // 台面：四边宽框，中间铺板；底下六只方墩往里缩
  const [L, zc] = [KB.d - 5, 2.5]
  for (const s of [-1, 1]) g.add(rbox(10, 6, L, wood, { x: s * (W / 2 - 5), y: 16.4, z: zc }, 0.9))
  g.add(rbox(W - 19.6, 6, 10, wood, { y: 16.4, z: KB.d / 2 - 5 }, 0.9), rbox(W - 19.6, 3, L - 12, dk, { y: 18.6, z: zc - 4 }, 0.3))
  // 框角的燕尾榫片
  for (const s of [-1, 1]) g.add(turn(at(s * (W / 2 - 10), 22.36, KB.d / 2 - 5, faceSlab([[-3, -1.7], [0, -0.7], [3, -1.7], [3, 1.7], [0, 0.7], [-3, 1.7]], 0.3, dk, 0, [], 0.05)), -PI / 2))
  for (const s of [-1, 1]) for (const zz of [zb + 26, 2, KB.d / 2 - 26]) g.add(rbox(9, 16.8, 9, dk, { x: s * (W / 2 - 17), z: zz }, 0.8))
  for (const s of [-1, 1]) g.add(rbox(3, 5, L - 46, dk, { x: s * (W / 2 - 17), y: 11.6, z: 2 }, 0.4))
  dressBed(g, { ...KB, mw, cover, sheet, drop: 9, seed: 6 })
  return g
}

// ---------- 圆棒栏杆床（北欧）：四根圆柱、弧形顶枨、一排细圆棒，床尾搭一条羊毛毯 ----------

const PB = { d: 214, h: 98, y: 30, mh: 18, ml: 194, z0: -100, pad: 10 }
const spindleBed = (mw: number) => (p: string[]) => {
  const [cover, sheet, wood, wool] = p
  const g = new THREE.Group()
  const X = (mw + PB.pad) / 2 - 2.7
  const Z = PB.d / 2 - 2.7
  const post = (h: number): V2[] => [[0.001, 0], [1.7, 0], [2.5, 12], [2.7, 28], [2.7, h - 8], [2.2, h - 5], [2.2, h - 4.2], [2.6, h - 2.6], [2.1, h - 0.7], [0.001, h]]
  for (const s of [-1, 1]) {
    g.add(lathe(post(93), wood, 20).translateX(s * X).translateZ(-Z), lathe(post(52), wood, 20).translateX(s * X).translateZ(Z))
    g.add(rbox(2.4, 13, PB.d - 9, wood, { x: s * X, y: 20.6 }, 0.8))
  }
  // 床头的弧形顶枨：中间高，两头插进柱子
  const arch = (x: number) => 84 + 11.6 * (1 - (x / X) ** 2)
  g.add(tube(range(13).map((i): V3 => { const x = -X + (i / 12) * 2 * X; return [x, arch(x), -Z] }), 2.1, wood, { seg: 40, radial: 12 }))
  const rail = (y: number, z: number, r: number) => turn(at(0, y, z, cyl(r, r, X * 2, wood, { y: -X }, 14)), 0, 0, PI / 2)
  g.add(rail(34, -Z, 1.7), rail(26, Z, 1.7), rail(46.4, Z, 1.9))
  // 圆棒：中间略鼓
  const n = Math.round((X * 2) / 9.6)
  const spin = (x: number, y0: number, y1: number, z: number) => lathe([[0.62, 0], [0.86, 0.3], [1.02, 0.5], [0.86, 0.7], [0.62, 1]].map(([r, t]): V2 => [r, t * (y1 - y0)]), wood, 10).translateX(x).translateY(y0).translateZ(z)
  g.add(bakeMeshes(range(n - 1).flatMap((i) => { const x = -X + ((i + 1) / n) * 2 * X; return [spin(x, 34, arch(x), -Z), spin(x, 26, 46.4, Z)] }), wood))
  // 床板
  g.add(...range(9).map((i) => rbox(mw + 3.4, 1.8, 11, shade(wood, 0.05), { y: 28.4, z: PB.z0 + 12 + i * 21.2 }, 0.3)), rbox(4, 6, PB.d - 10, shade(wood, -0.05), { y: 22.6 }, 0.6), cyl(2, 1.8, 23, shade(wood, -0.05), {}, 14))
  dressBed(g, { ...PB, mw, cover, sheet, drop: 9.5, seed: 11 })
  // 羊毛毯：搭在床尾，比被子大一圈
  g.add(cloth(duvet({ w: mw + 9.6, len: 46, top: PB.y + PB.mh + 5.4, z1: PB.z0 + PB.ml + 4.9, drop: 9, sway: 0.4, color: wool, seed: 11 })))
  return g
}

// ---------- 竖棱圆角床头柜（复古）：前面两角是一排半圆木棱，奶油色贴面的台面包铜边，一抽一门，铜脚套 ----------

const RN = { w: 45, d: 36, h: 52, y0: 15, y1: 49.6, zf: 17.6, ix: 13.4 }
function reededNight(p: string[]) {
  const [wood, top, brass] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const inn = shade(wood, 0.09)
  const { y0, y1, zf, ix } = RN
  const H = y1 - y0
  const zb = -RN.d / 2
  const plan = (k: number): V2[] => cornerRing(44 - k * 2, zf - zb - k * 2, [9 - k, 9 - k, 0.8, 0.8], 0, (zf + zb) / 2, 9)
  g.add(outlineSlab(plan(0), 1.8, wood, { axis: 'y', at: y0, bevel: 0.4 }), outlineSlab(plan(0), 1.6, wood, { axis: 'y', at: y1 - 1.6, bevel: 0.3 }))
  g.add(outlineSlab(cornerRing(RN.w, RN.d, [9.6, 9.6, 1, 1], 0, 0, 10), 2.2, brass, { axis: 'y', at: y1, bevel: 0.5, seg: 2 }), outlineSlab(cornerRing(RN.w - 1.2, RN.d - 1.2, [9, 9, 0.8, 0.8], 0, 0, 10), 2.3, top, { axis: 'y', at: y1 + 0.1, bevel: 0.2 }))
  // 两侧的实心角：外圈弧面上一排半圆木棱
  for (const s of [-1, 1]) {
    const q: V2[] = [[ix, zb + 0.6], [21, zb + 0.6], ...range(8).map((i): V2 => { const a = (i / 7) * (PI / 2); return [13.4 + Math.cos(a) * 7.8, zf - 9 + Math.sin(a) * 7.8] }), [ix, zf - 1.2]]
    g.add(outlineSlab(q.map(([x, z]): V2 => [s * x, z]), H - 3, dk, { axis: 'y', at: y0 + 1.5, bevel: 0.05 }))
    const ribs = range(8).map((i) => { const a = ((i + 0.5) / 8) * (PI / 2); return cyl(1.02, 1.02, H - 3.2, wood, { x: s * (13.4 + Math.cos(a) * 7.7), y: y0 + 1.6, z: zf - 9 + Math.sin(a) * 7.7 }, 10) })
    const flat = range(12).map((i) => cyl(1.02, 1.02, H - 3.2, wood, { x: s * 21.1, y: y0 + 1.6, z: zf - 10.2 - i * 2 }, 10))
    g.add(bakeMeshes([...ribs, ...flat], wood))
    // 脚：外撇的锥脚 + 铜套
    for (const z of [-1, 1]) {
      const [a, b]: V3[] = [[s * 19, 0.36, z * 14.4], [s * 15.4, y0 + 0.6, z * 11.4]]
      const m: V3 = [a[0] + (b[0] - a[0]) * 0.26, 4, a[2] + (b[2] - a[2]) * 0.26]
      g.add(taperRod3(a, b, 0.95, 1.9, wood, 14), metal(taperRod3(a, m, 1.08, 1.34, brass, 14)))
    }
  }
  g.add(rbox(ix * 2 + 14, H - 3, 1.2, dk, { y: y0 + 1.5, z: zb + 0.9 }, 0.2), rbox(ix * 2 + 0.6, 1.4, 31.4, inn, { y: 37.6, z: 0.4 }, 0.2))
  // 抽屉
  const pull = metal(at(0, 43.2, zf + 0.5, cylZ(0.55, 1.4, brass, -4, 0, 0.6, 10), cylZ(0.55, 1.4, brass, 4, 0, 0.6, 10), turn(at(0, 0, 1.5, cyl(0.62, 0.62, 11.4, brass, { y: -5.7 }, 12)), 0, 0, PI / 2)))
  g.add(drawerOf([rbox(ix * 2 - 0.6, 8.6, 1.6, wood, { y: 39.2, z: zf - 0.5 }, 0.5), pull], -ix + 0.2, ix - 0.2, 38.9, 9, zf - 1.2, 28, inn))
  // 门：木棱板，左铰链
  const dn = 12
  const dw = ix * 2 - 0.6
  g.add(swingDoor([
    rbox(dw, 20.4, 1.2, dk, { y: 16.9, z: zf - 0.9 }, 0.2),
    bakeMeshes(range(dn).map((i) => cyl(1.04, 1.04, 20.2, wood, { x: ((i + 0.5) / dn) * dw - dw / 2, y: 17, z: zf - 0.5 }, 10)), wood),
    metal(at(ix - 3.6, 28.4, zf + 0.4, cylZ(1.7, 0.4, brass, 0, 0, 0.3, 20), cylZ(0.6, 1.2, brass, 0, 0, 1, 12), ball(1.2, brass, { z: 1.8 }, [1, 1, 0.7], [14, 10]))),
  ], -ix + 0.3, zf - 0.4, 'left'))
  return g
}
const RN_SURFS: SurfaceDef[] = [{ y: RN.y0 + 1.8, h: 20, inside: true, shape: [rectPoly(-12.6, -15, 12.6, 14.6)] }, drawerLv(-RN.ix + 0.2, RN.ix - 0.2, 38.9, 9, RN.zf - 1.2, 28)]

// ---------- 昭和洋服箪笥（复古）：对开门拼着左右对称的树瘤木皮，右门嵌椭圆镜，底下两只抽屉，圆角宽檐 ----------

const SWD = { bw: 98, bd: 55, zf: 25.9, zc: -1, y: 9, top: 183 }
/** 对拼的树瘤木皮：一条条弯纹从中缝往两边长，左右镜像 */
function burlVeneer(c: Ctx, w: number, h: number, wood: string, flip: number) {
  c.fillStyle = wood
  c.fillRect(0, 0, w, h)
  const [lo, hi] = [shade(wood, -0.08), shade(wood, 0.07)]
  for (const s of [-1, 1]) {
    c.save()
    c.translate(w / 2, 0)
    c.scale(s, 1)
    c.beginPath()
    c.rect(0, 0, w / 2 + 0.2, h)
    c.clip()
    // 山形纹：顶点落在拼缝上，越往外越平
    for (const i of range(46)) {
      const y = (i / 45) * (h + 50) - 30
      const k = 0.5 + 0.5 * Math.sin(i * 1.7 + flip)
      c.strokeStyle = i % 3 ? lo : hi
      c.lineWidth = 0.22 + k * 0.5
      c.globalAlpha = 0.28 + 0.4 * k
      through(c, range(12).map((j): V2 => { const x = (j / 11) * (w / 2 + 2); return [x, y + 26 * Math.exp(-x / 9) + Math.sin(x * 0.55 + i * 0.5 + flip) * 1.3 - Math.cos(y * 0.06 + flip) * x * 0.16] }))
      c.stroke()
    }
    // 瘤眼：一圈圈小涡
    for (const i of range(7)) {
      const [x, y] = [4 + ((i * 5.3 + flip * 3) % (w / 2 - 6)), ((i * 0.618 + 0.11 + flip * 0.23) % 1) * h]
      for (const r of [2.3, 1.6, 0.9]) {
        c.strokeStyle = lo
        c.globalAlpha = 0.5
        c.lineWidth = 0.35
        c.beginPath()
        c.ellipse(x, y, r, r * 1.35, 0.3, 0, PI * 2)
        c.stroke()
      }
    }
    c.restore()
  }
  c.globalAlpha = 1
}
const veneer = (w: number, h: number, wood: string, flip: number, o: { x: number; y: number; z: number }) => tagMat(paintPanel(w, h, `nb-burl-${wood}-${flip}`, inCm(w, (c, a, b) => burlVeneer(c, a, b, wood, flip)), { ...o, hd: 1024 }), 'wood')
function showaWardrobe(p: string[]) {
  const [wood, burl, brass] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const inn = '#e2cfae'
  const { bw, bd, zf, zc, y, top } = SWD
  g.add(hollow(bw, top - y, bd - 1.4, wood, { y, z: zc }, 2.4, inn))
  // 前面两角的圆柱棱和侧面的护板
  for (const s of [-1, 1]) {
    g.add(cyl(2.3, 2.3, top - y - 0.4, dk, { x: s * (bw / 2 - 1.6), y: y + 0.2, z: zf - 1.2 }, 18))
    g.add(rbox(0.8, 126, 42, dk, { x: s * (bw / 2 + 0.05), y: 45, z: zc - 1 }, 0.2), rbox(0.9, 119, 35, shade(wood, 0.03), { x: s * (bw / 2 + 0.3), y: 48.5, z: zc - 1 }, 0.3))
  }
  g.add(rbox(bw - 0.6, top - y - 0.4, 0.8, dk, { y: y + 0.1, z: zc - bd / 2 + 0.4 }, 0.1))
  // 檐：两级圆角往外挑，前沿压一道铜线
  const cap = (k: number): V2[] => cornerRing(bw + k * 2, bd + k * 2, [6, 6, 1, 1], 0, zc + (k ? 0.2 : 0), 7)
  g.add(outlineSlab(cap(0), 2, dk, { axis: 'y', at: top - 0.4, bevel: 0.5 }), outlineSlab(cap(1.4), 4.4, wood, { axis: 'y', at: top + 1.4, bevel: 1.5, seg: 3 }), metal(outlineSlab(cap(0.5), 0.5, brass, { axis: 'y', at: top + 1.2, bevel: 0.1 })))
  // 底：裙板 + 四只短锥脚
  const skirt = mirrorHalf([[0, 6.4], ...smooth([[22, 6.4], [36, 5.6], [44, 3.4]], 10), [bw / 2 - 1, 3.4], [bw / 2 - 1, y + 0.6]] as V2[])
  g.add(outlineSlab(skirt, 2, dk, { at: zf - 1.6 }))
  for (const s of [-1, 1]) for (const z of [zc - bd / 2 + 5, zf - 5]) g.add(cyl(3.2, 2.2, y + 0.4, dk, { x: s * (bw / 2 - 5), z }, 16), metal(cyl(2.4, 2.24, 1.6, brass, { x: s * (bw / 2 - 5), z }, 16)))
  // 里面：抽屉上的隔板、挂杆、帽子搁板
  g.add(rbox(bw - 4.4, 1.8, bd - 5, inn, { y: 41, z: zc }, 0.3), rbox(bw - 4.4, 1.6, bd - 8, inn, { y: 164, z: zc - 1 }, 0.3), hangingPipe(-bw / 2 + 2.4, bw / 2 - 2.4, 156, zc, brass), rbox(2, 30, bd - 6, wood, { y: 11.2, z: zc }, 0.3))
  // 抽屉：横着拼的木皮，两只铜环
  for (const s of [-1, 1]) {
    const cx = s * 23
    const ring = (dx: number) => metal(at(cx + dx, 27, zf + 1.4, cylZ(1.7, 0.4, brass, 0, 0, 0.15, 20), ball(0.6, brass, { y: 0.5, z: 0.6 }, undefined, [10, 8]), torus(1.7, 0.24, brass, { y: -1.1, z: 0.75 }, PI * 2, [6, 22])))
    g.add(drawerOf([rbox(44.6, 29.4, 1.8, wood, { x: cx, y: 11.8, z: zf + 0.5 }, 0.6), veneer(39, 23.4, burl, s > 0 ? 5 : 4, { x: cx, y: 14.8, z: zf + 1.44 }), ring(-10.6), ring(10.6)], s < 0 ? -45.4 : 0.6, s < 0 ? -0.6 : 45.4, 11.6, 28.6, zf - 0.4, 46, inn))
  }
  // 门：木框里嵌木皮，四周一道浅色嵌线
  for (const s of [-1, 1]) {
    const cx = s * 23
    const [y0, h] = [42.4, 139]
    const line = outlineSlab(cornerRing(38.4, h - 8, 3, cx, y0 + h / 2), 0.3, shade(burl, 0.2), { at: zf + 1.5, bevel: 0.05, holes: [cornerRing(37.4, h - 9, 2.6, cx, y0 + h / 2)] })
    const parts: THREE.Object3D[] = [rbox(45.4, h, 1.8, wood, { x: cx, y: y0, z: zf + 0.5 }, 0.6), veneer(40.4, h - 6, burl, s > 0 ? 1.3 : 0, { x: cx, y: y0 + 3, z: zf + 1.44 }), noOutline(line)]
    if (s > 0) {
      const cy = y0 + 86
      parts.push(outlineSlab(ellipseRing(13.6, 33, cx, cy, 56), 1.4, wood, { at: zf + 1.9, bevel: 0.5, seg: 2, holes: [ellipseRing(11.4, 30.8, cx, cy, 56)] }), markMirror(noOutline(faceSlab(ellipseRing(11.8, 31.2, cx, cy, 56), 0.4, C.glass, zf + 1.75, [], 0.05))))
    }
    // 把手：竖的铜牌 + 垂环
    const px = s * 4.4
    parts.push(metal(at(px, 100, zf + 1.6, outlineSlab(mirrorHalf([[0, -8], [1.1, -7.2], [1.5, -5.6], [1.2, -3], [1.2, 3], [1.5, 5.6], [1.1, 7.2], [0, 8]]), 0.4, brass, { at: 0.15, bevel: 0.12 }), ball(0.75, brass, { y: 2.4, z: 0.7 }, undefined, [10, 8]), torus(2, 0.28, brass, { y: 0.5, z: 0.8 }, PI * 2, [6, 24]))))
    g.add(swingDoor(parts, s * 45.8, zf + 0.5, s > 0 ? 'right' : 'left'))
  }
  return g
}
const SWD_SURFS: SurfaceDef[] = [
  { y: 42.8, h: 108, inside: true, shape: [rectPoly(-44, -25, 44, 21)] },
  pipeHook(-46, 46, 156, SWD.zc, 110),
  { y: 165.6, h: 14, inside: true, shape: [rectPoly(-44, -24, 44, 18)] },
  ...([[-45.4, -0.6], [0.6, 45.4]] as const).map(([a, b]) => drawerLv(a, b, 11.6, 28.6, SWD.zf - 0.4, 46)),
]

// ---------- 花边顶衣柜（可爱）：波浪檐顶，两扇拱形镶板门，门心竖线条，陶瓷花朵拉手，球脚 ----------

const LW = { bw: 96, bd: 54, zf: 25.4, zc: -1.6, y: 9, top: 176, h: 193 }
/** 拱顶门芯：宽 w，从 y0 到拱脚 y1，拱再高 k */
const archRing = (cx: number, w: number, y0: number, y1: number, k: number, n = 20): V2[] => [[cx - w / 2, y0], [cx + w / 2, y0], ...range(n + 1).map((i): V2 => { const a = (i / n) * PI; return [cx + (Math.cos(a) * w) / 2, y1 + Math.sin(a) * k] })]
function scallopWardrobe(p: string[]) {
  const [body, panel, accent, gold] = p
  const g = new THREE.Group()
  const { bw, bd, zf, zc, y, top } = LW
  const dk = shade(body, -0.05)
  const inn = shade(body, -0.02)
  g.add(hollow(bw, top - y, bd - 1.4, body, { y, z: zc }, 2.2, inn), rbox(bw - 0.6, top - y - 0.4, 0.8, dk, { y: y + 0.1, z: zc - bd / 2 + 0.4 }, 0.1))
  // 侧面的浅镶板
  for (const s of [-1, 1]) g.add(turn(at(s * (bw / 2 + 0.1), 0, zc, outlineSlab(archRing(0, 38, 46, 146, 16), 0.8, panel, { bevel: 0.25 })), 0, (s * PI) / 2))
  // 檐：线脚 + 三面的波浪花冠，中间高起一朵
  g.add(outlineSlab(cornerRing(bw + 5, bd + 2.6, [3, 3, 0.8, 0.8], 0, zc + 0.9), 3, body, { axis: 'y', at: top - 0.6, bevel: 1, seg: 2 }))
  const n = 9
  const pitch = (bw + 1) / n
  const crest = (hw: number, cnt: number, rise: (t: number) => number): V2[] => [[-hw, top + 1.6], [hw, top + 1.6], ...range(cnt).flatMap((i) => { const c = hw - pitch * (i + 0.5); return range(8).map((j): V2 => { const a = (j / 7) * PI; return [c + Math.cos(a) * pitch * 0.4999, top + 3 + rise(c / hw) + Math.sin(a) * pitch * 0.5] }) })]
  const up = (t: number) => 8.4 * Math.max(0, Math.cos((t * PI) / 2)) ** 1.6
  g.add(outlineSlab(crest((bw + 1) / 2, n, up), 1.8, body, { at: zf - 0.4, bevel: 0.5, seg: 2 }))
  for (const s of [-1, 1]) g.add(turn(at(s * (bw / 2 - 0.4), 0, zf - 1.3 - pitch * 2.25, outlineSlab(crest(pitch * 2.25, 4, () => 0).map(([a, b]): V2 => [a, b]), 1.6, body, { bevel: 0.4 })), 0, PI / 2))
  // 花冠正中一朵瓷花
  const flower = (r: number, o: { x: number; y: number; z: number }) => tagMat(at(o.x, o.y, o.z, ...range(5).map((i) => { const a = (i / 5) * PI * 2 + PI / 2; return ball(r * 0.52, accent, { x: Math.cos(a) * r * 0.56, y: Math.sin(a) * r * 0.56 }, [1, 1, 0.5], [10, 6]) }), ball(r * 0.34, gold, { z: r * 0.2 }, [1, 1, 0.7], [10, 6])), 'ceramic')
  g.add(flower(3.6, { x: 0, y: top + 11.2, z: zf + 1 }))
  // 底：波浪裙板 + 四只球脚
  const skirt: V2[] = [[-(bw / 2 - 1), y + 0.8], ...range(n).flatMap((i) => { const c = -(bw / 2 - 1) + ((bw - 2) / n) * (i + 0.5); return range(6).map((j): V2 => { const a = PI + (j / 5) * PI; return [c + Math.cos(a) * ((bw - 2) / n) * 0.4999, y - 1.4 + Math.sin(a) * 2.6] }) }), [bw / 2 - 1, y + 0.8]]
  g.add(outlineSlab(skirt, 1.6, body, { at: zf - 1.4, bevel: 0.35 }))
  for (const s of [-1, 1]) for (const z of [zc - bd / 2 + 6, zf - 6]) g.add(lathe([[0.001, 0], [2.4, 0], [3.8, 1.6], [4.1, 3.8], [3.4, 6], [2.4, 7], [2.4, 9.6], [0.001, 9.6]], body, 18).translateX(s * (bw / 2 - 6)).translateZ(z))
  // 里面
  g.add(rbox(bw - 4, 1.8, bd - 5, inn, { y: 34, z: zc }, 0.3), rbox(bw - 4, 1.6, bd - 8, inn, { y: 158, z: zc - 1 }, 0.3), hangingPipe(-bw / 2 + 2.2, bw / 2 - 2.2, 150, zc, gold), rbox(2, 23, bd - 6, body, { y: 11, z: zc }, 0.3))
  for (const s of [-1, 1]) {
    const cx = s * 23.6
    g.add(drawerOf([rbox(46.6, 23.4, 1.8, body, { x: cx, y: 10.8, z: zf + 0.5 }, 0.6), outlineSlab(cornerRing(38, 15, 4, cx, 22.5), 0.8, panel, { at: zf + 1.6, bevel: 0.25 }), flower(1.9, { x: cx, y: 22.5, z: zf + 2.6 })], s < 0 ? -45.6 : 0.8, s < 0 ? -0.8 : 45.6, 11, 22.4, zf - 0.4, 45, inn))
    // 门：拱形门洞里嵌浅色芯板，芯板上起竖线
    const hole = archRing(cx, 32, 44, 144, 15)
    const parts: THREE.Object3D[] = [
      outlineSlab([[cx - 23.3, 35], [cx + 23.3, 35], [cx + 23.3, top - 1.6], [cx - 23.3, top - 1.6]], 1.9, body, { at: zf + 0.5, bevel: 0.35, holes: [hole] }),
      outlineSlab(archRing(cx, 33, 43.4, 144, 15.6), 0.9, panel, { at: zf + 0.1, bevel: 0.1 }),
      bakeMeshes(range(7).map((i) => { const x = (i - 3) * 4.4; return box(0.5, 99 + 15 * Math.sqrt(1 - (x / 16) ** 2), 0.3, shade(panel, -0.06), { x: cx + x, y: 44.4, z: zf + 0.6 }) }), shade(panel, -0.06)),
      // 金线：拱弧一段、两边和底各一根直的，拐角压一颗小圆珠
      metal(bakeMeshes([
        tube(range(17).map((i): V3 => { const a = (i / 16) * PI; return [cx + Math.cos(a) * 16.2, 144 + Math.sin(a) * 15.2, zf + 1.45] }), 0.42, gold, { seg: 24, radial: 6 }),
        ...[-1, 1].flatMap((e) => [cyl(0.42, 0.42, 100, gold, { x: cx + e * 16.2, y: 44, z: zf + 1.45 }, 6), ball(0.7, gold, { x: cx + e * 16.2, y: 44, z: zf + 1.45 }, undefined, [8, 6])]),
        cyl(0.42, 0.42, 32.4, gold, { x: cx, y: 27.8, z: zf + 1.45, rz: PI / 2 }, 6),
      ], gold)),
      flower(2.1, { x: cx - s * 19.8, y: 96, z: zf + 2.2 }),
    ]
    g.add(swingDoor(parts, s * 46.8, zf + 0.5, s > 0 ? 'right' : 'left'))
  }
  return g
}
const LW_SURFS: SurfaceDef[] = [
  { y: 35.8, h: 108, inside: true, shape: [rectPoly(-44, -25, 44, 21)] },
  pipeHook(-45, 45, 150, LW.zc, 110),
  { y: 159.6, h: 13, inside: true, shape: [rectPoly(-44, -24, 44, 18)] },
  ...([[-45.6, -0.8], [0.8, 45.6]] as const).map(([a, b]) => drawerLv(a, b, 11, 22.4, LW.zf - 0.4, 45)),
]

// ---------- 配色 ----------

const CLOUD_PALS: Pal[] = [
  ['cute', ['#ffd3dd', '#fffaf4', '#f7b8c8', '#fff1f0']],
  ['cute', ['#d5e8f8', '#fffaf4', '#a9cdea', '#f1f8fd']],
  ['cute', ['#e4d9f6', '#fffaf4', '#c6b2e8', '#f7f2fd']],
]
const KUMIKO_PALS: Pal[] = [
  ['japanese', ['#4a6484', '#f4efe2', J.hinoki, '#fbf5e6']],
  ['japanese', ['#8f9a72', '#f4efe2', J.wood, '#fbf5e6']],
  ['japanese', ['#c9bda4', '#f6f1e6', J.dark, '#f6edd8']],
]
const SPINDLE_PALS: Pal[] = [
  ['nordic', [N.white, '#f8f6f1', N.oak, '#8fa3b2']],
  ['nordic', ['#c9d3cb', '#f8f6f1', N.oakL, '#d8a948']],
  ['nordic', ['#e6ddcf', '#f8f6f1', '#f4f1ea', '#9fae98']],
]
const REED_PALS: Pal[] = [
  ['retro', ['#a5673c', '#f3e6c8', '#c9a25a']],
  ['retro', ['#7a4a30', '#9cc0b4', '#c9a25a']],
  ['retro', ['#c08a4c', '#e9b44a', '#c9a25a']],
]
const TANSU_PALS: Pal[] = [
  ['retro', ['#7d4a2e', '#a8683a', '#c9a25a']],
  ['retro', ['#5e3a28', '#8a4f33', '#c9a25a']],
  ['retro', ['#a87445', '#c8935a', '#b9954f']],
]
const LACE_PALS: Pal[] = [
  ['cute', ['#fffaf4', '#ffd9e2', '#ff9fb8', '#e8c27a']],
  ['cute', ['#fffaf4', '#d5eafa', '#8fc3ec', '#e8c27a']],
  ['cute', ['#fdeef2', '#fff8ee', '#b9a2e2', '#e8c27a']],
]

const BED: Partial<AssetDef> = { type: 'bed', mats: ['bedding', 'bedding', 'wood'] }
const WARDROBE: Partial<AssetDef> = { type: 'wardrobe', tags: ['cabinet', 'multi-ok'], openable: true }
const SIZES = [['single', 97, 'Single'], ['double', 140, 'Double']] as const

export const NATIVE_BEDROOM: AssetDef[] = [
  ...SIZES.map(([k, mw, label]) => define(`nb-bed-cloud-${k}`, '云朵软包床', 'bedroom', [mw + CB.pad + 3.8, CB.d, CB.h], CLOUD_PALS, cloudBed(mw), { ...BED, series: 'nb-bed-cloud', sizeLabel: label, mats: ['bedding', 'bedding', 'fabric', 'fabric'], ...bedTop({ ...CB, mw }) })),
  ...SIZES.map(([k, mw, label]) => define(`nb-bed-kumiko-${k}`, '麻叶组子床', 'bedroom', [mw + KB.pad, KB.d, KB.h], KUMIKO_PALS, koshiBed(mw), { ...BED, series: 'nb-bed-kumiko', sizeLabel: label, mats: ['bedding', 'bedding', 'wood', 'paper'], ...bedTop({ ...KB, mw }) })),
  ...SIZES.map(([k, mw, label]) => define(`nb-bed-spindle-${k}`, '圆棒栏杆床', 'bedroom', [mw + PB.pad, PB.d, PB.h], SPINDLE_PALS, spindleBed(mw), { ...BED, series: 'nb-bed-spindle', sizeLabel: label, mats: ['bedding', 'bedding', 'wood', 'fabric'], ...bedTop({ ...PB, mw }), surfaceShape: [rectPoly(-mw / 2 + 4, PB.z0 + 76, mw / 2 - 4, PB.z0 + 148)] })),
  fronted(2.6, 'nb-ns-reeded', '床头柜', 'bedroom', [RN.w, RN.d, RN.h], REED_PALS, reededNight, { type: 'nightstand', tags: ['cabinet'], openable: true, sizeLabel: '竖棱圆角', mats: ['wood', 'plastic', 'metal'], surface: RN.h, surfaceShape: [cornerRing(RN.w - 2, RN.d - 2, [9, 9, 1, 1])], surfaces: RN_SURFS }),
  define('nb-wd-showa', '木皮对开衣柜', 'bedroom', [101, 59.4, 189], TANSU_PALS, showaWardrobe, { ...WARDROBE, mats: ['wood', 'wood', 'metal'], surfaces: SWD_SURFS }),
  define('nb-wd-scallop', '花边顶衣柜', 'bedroom', [101, 58, LW.h], LACE_PALS, scallopWardrobe, { ...WARDROBE, mats: ['paint', 'paint', 'ceramic', 'metal'], surfaces: LW_SURFS }),
]
