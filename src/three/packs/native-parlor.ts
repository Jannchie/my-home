// 新中式、和风、乡村的沙发，古典和乡村的电视柜，新中式、乡村、工业的窄边桌，新中式、乡村的圆毯和门口脚垫（nv- 前缀）：
// 一键布置在这几种风格里几乎每户都摆、却只有一两款自己造型的客厅和玄关件。占地贴着 sofa3、tv-board、tbl-console、rug-round，换款时换得进来。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, rbox, shade, torus } from '../toon'
import { paintMat, paintOn, paintPanel, projectUV, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { PI, at, bakeMeshes, cornerRing, cylX, cylZ, ellipseRing, fitBuild, flipFaces, kunmen, lathe, loftSolid, mesh, mirrorHalf, outlineSlab, range, sideSlab, signedVolume, smooth, strutBox, tube, turn, type V2, type V3 } from '../geo'
import { pillowMesh } from '../bedding'
import { drawerLv, drawerOf, hollow, swingDoor } from '../cabinetKit'
import { goldfish, inCm, leaf, peony, through, type Ctx } from '../brush'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, define, fronted, type Pal } from '../packkit'

const metal = <T extends THREE.Object3D>(o: T) => tagMat(o, 'metal')
const cloth = <T extends THREE.Object3D>(o: T) => tagMat(o, 'fabric')
const spot = (c: Ctx, x: number, y: number, r: number) => (c.beginPath(), c.arc(x, y, r, 0, PI * 2))

/** 软垫的横截面 [z, y]：圆角矩形，顶面多几个点好鼓起来 */
function padRing(d: number, h: number, r: number, k: number): V2[] {
  const [hd, lo, hi, q] = [d / 2 - k, k, h - k, Math.max(0.05, r - k)]
  const arc = (cz: number, cy: number, a0: number) => range(4).map((i): V2 => { const a = a0 + (i / 3) * (PI / 2); return [cz + Math.cos(a) * q, cy + Math.sin(a) * q] })
  return [...arc(hd - q, hi - q, 0), ...[0.5, 0, -0.5].map((t): V2 => [t * (hd - q) * 1.3, hi]), ...arc(-hd + q, hi - q, PI / 2), ...arc(-hd + q, lo + q, PI), ...arc(hd - q, lo + q, PI * 1.5)]
}
/**
 * 坐垫：宽 w、高 h、深 d，底面在 y = 0、x / z 居中，顶面往上鼓 crown。
 * bands 是沿 x 一条条的织带 [宽, 颜色]（总宽按比例铺满 w）：条纹是布本身的颜色，四面都接得上
 */
function cushion(w: number, h: number, d: number, bands: [number, string][], o: { r?: number; crown?: number } = {}) {
  const r = Math.min(o.r ?? 2.6, h / 2 - 0.1)
  const crown = o.crown ?? 1
  const sum = bands.reduce((s, b) => s + b[0], 0)
  // 每道截面 [x, 往里收多少, 从这道到下一道的颜色]
  const cut: [number, number, string][] = []
  const [e0, e1] = [-w / 2 + r, w / 2 - r]
  for (const i of range(4)) { const a = (1 - i / 4) * (PI / 2); cut.push([e0 - Math.sin(a) * r, r - Math.cos(a) * r, bands[0][1]]) }
  let x = -w / 2
  for (const [bw, c] of bands) {
    const [a, b] = [Math.max(e0, x), Math.min(e1, x + (bw / sum) * w)]
    x += (bw / sum) * w
    if (b - a < 0.02) continue
    const n = Math.max(1, Math.round((b - a) / 16))
    for (const i of range(n)) cut.push([a + ((b - a) * i) / n, 0, c])
  }
  const last = bands[bands.length - 1][1]
  for (const i of range(5)) { const a = (i / 4) * (PI / 2); cut.push([e1 + Math.sin(a) * r, r - Math.cos(a) * r, last]) }
  const rings = cut.map(([cx, k]) => padRing(d, h, r, k).map(([z, y]): V3 => {
    const lift = y > h / 2 ? crown * Math.max(0, 1 - Math.abs((2 * cx) / w) ** 5) * Math.max(0, 1 - Math.abs((2 * z) / d) ** 4) : 0
    return [cx, y + lift, z]
  }))
  const m = rings[0].length
  const pos = rings.flat(2)
  const by = new Map<string, number[]>()
  const put = (c: string, ...t: number[]) => { if (!by.has(c)) by.set(c, []); by.get(c)!.push(...t) }
  for (const i of range(rings.length - 1)) for (const j of range(m)) {
    const [a, b] = [i * m + j, i * m + ((j + 1) % m)]
    put(cut[i][2], a, b, b + m, a, b + m, a + m)
  }
  const cap = pos.length / 3
  for (const k of [0, rings.length - 1]) pos.push(rings[k][0][0], h / 2, 0)
  for (const j of range(m)) { const k = (rings.length - 1) * m; const q = (j + 1) % m; put(bands[0][1], cap, q, j); put(last, cap + 1, k + j, k + q) }
  const inside = signedVolume(pos, [...by.values()].flat()) < 0
  const whole = new THREE.BufferGeometry()
  whole.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  whole.setIndex([...by.values()].flatMap((v) => (inside ? flipFaces(v) : v)))
  whole.computeVertexNormals()
  const nor = whole.getAttribute('normal')
  const g = new THREE.Group()
  // 按颜色拆开，法线用整只垫子算好的：条纹之间不起棱
  for (const [c, v] of by) {
    const seen = new Map<number, number>()
    const [P, N, ix]: [number[], number[], number[]] = [[], [], []]
    for (const i of inside ? flipFaces(v) : v) {
      if (!seen.has(i)) { seen.set(i, P.length / 3); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); N.push(nor.getX(i), nor.getY(i), nor.getZ(i)) }
      ix.push(seen.get(i)!)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
    geo.setIndex(ix)
    g.add(mesh(geo, c))
  }
  return cloth(g)
}
/** 靠垫：竖起来往后仰 lean，下沿中点在 (x, y, z) */
const backPad = (w: number, h: number, t: number, bands: [number, string][], x: number, y: number, z: number, lean: number) => at(x, y, z, turn(at(0, 0, 0, cushion(w, t, h, bands, { r: 3, crown: 1.4 }).translateZ(-h / 2)), PI / 2 - lean))

const box4 = (x0: number, y0: number, x1: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]

// ---------- 云石罗汉榻（新中式）：三面围屏一高两低，屏心嵌着水墨山水似的云石，鼓腿马蹄足，软垫配两只圆枕 ----------

const LH = { w: 204, d: 84, seat: 38.4, h: 82.4 }
/** 云石：灰白底上几重墨色山影 */
function marbleHills(c: Ctx, w: number, h: number, stone: string, seed: number) {
  c.fillStyle = stone
  c.fillRect(0, 0, w, h)
  for (const k of range(4)) {
    const base = h * (0.42 + k * 0.15)
    const pts = range(25).map((i): V2 => { const x = (i / 24) * (w + 8) - 4; return [x, base - h * 0.2 * (0.5 + 0.5 * Math.sin(x * 0.075 + seed * 2.1 + k * 1.9)) * (0.6 + 0.4 * Math.sin(x * 0.19 + k + seed)) - Math.sin(x * 0.52 + k * 3 + seed) * 0.7] })
    through(c, pts)
    c.lineTo(w + 4, h + 4)
    c.lineTo(-4, h + 4)
    c.closePath()
    const f = c.createLinearGradient(0, base - h * 0.2, 0, base + h * 0.24)
    f.addColorStop(0, shade(stone, -0.46 + k * 0.05))
    f.addColorStop(1, shade(stone, -0.02))
    c.globalAlpha = 0.72
    c.fillStyle = f
    c.fill()
  }
  // 石筋
  c.globalAlpha = 0.35
  c.strokeStyle = shade(stone, -0.24)
  for (const k of range(6)) {
    c.lineWidth = 0.12 + (k % 3) * 0.08
    through(c, range(9).map((i): V2 => [(i / 8) * w * 0.6 + ((k * 23 + seed * 11) % (w * 0.6)), h * (0.1 + 0.13 * k) + Math.sin(i * 1.3 + k + seed) * 1.5 - i * 0.5]))
    c.stroke()
  }
  c.globalAlpha = 1
}
function luohanSofa(p: string[]) {
  const [wood, silk, trim, stone] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const { w, d, seat } = LH
  g.add(rbox(w, 6, d, wood, { y: seat - 6 }, 1.8), rbox(w - 15, 3.6, d - 15, dk, { y: seat - 9.2 }, 0.3))
  // 鼓腿：往外鼓一肚子，脚往里收成马蹄
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const leg = ([[33, 5.2, 0], [27, 5.1, 0.5], [21, 4.7, 0.9], [14, 4.1, 0.6], [8, 3.8, -0.3], [4.4, 4.1, -1.1], [2, 4.4, -1.6], [0, 4, -1.9]] as V3[]).map(([y, r, out]) => cornerRing(r * 2, r * 2, 1.2, a * (w / 2 - 6.4 + out), b * (d / 2 - 6.4 + out), 3).map(([x, z]): V3 => [x, y, z]))
    g.add(loftSolid(leg, wood))
  }
  // 壸门牙条，四面都有
  for (const s of [-1, 1]) g.add(outlineSlab(kunmen(w / 2 - 9.4, seat - 5.4, 10), 2.2, wood, { at: s * (d / 2 - 5.6), bevel: 0.5 }), turn(at(s * (w / 2 - 5.6), 0, 0, outlineSlab(kunmen(d / 2 - 9.4, seat - 5.4, 10), 2.2, wood, { bevel: 0.5 })), 0, PI / 2))
  // 围屏：攒框嵌石，背面是整块木心板
  const screen = (pw: number, ph: number, seed: number, both = false) => {
    const q = new THREE.Group()
    const [iw, ih] = [pw - 8.4, ph - 8.4]
    q.add(outlineSlab(cornerRing(pw, ph, [2.6, 2.6, 0, 0], 0, ph / 2, 5), 4, wood, { bevel: 0.7, seg: 2, holes: [cornerRing(iw, ih, 1.6, 0, ph / 2, 4)] }), box(iw + 1, ih + 1, 1.6, dk, { y: 3.7 }))
    const draw = inCm(iw + 0.6, (c, a, b) => marbleHills(c, a, b, stone, seed))
    for (const s of both ? [1, -1] : [1]) q.add(tagMat(paintPanel(iw + 0.6, ih + 0.6, `nv-hills-${stone}-${seed}-${Math.round(iw)}`, draw, { y: 3.9, z: s * 0.86, ry: s > 0 ? 0 : PI, hd: 1024 }), 'stone'))
    return q
  }
  const zb = -d / 2 + 3
  const y = seat - 0.2
  g.add(at(0, y, zb, screen(94, 44.2, 1)))
  for (const s of [-1, 1]) g.add(at(s * 73.9, y, zb, screen(54, 35, 2 + s)), turn(at(s * (w / 2 - 3.2), y, 0.9, screen(74, 25, 5 + s, true)), 0, PI / 2))
  // 软垫、三只靠枕、两只圆枕
  g.add(cushion(191, 7.4, 73, [[4, trim], [0.7, shade(silk, -0.1)], [90, silk], [90, silk], [0.7, shade(silk, -0.1)], [4, trim]], { crown: 0.8 }).translateY(seat).translateZ(1.6))
  for (const x of [-1, 0, 1]) g.add(cloth(pillowMesh(50, 13, 34, x ? silk : trim, { x: x * 53, y: seat + 16.6, z: -26.4, rx: PI / 2 - 0.17 })))
  for (const s of [-1, 1]) {
    const roll = lathe([[0.001, -28], [2, -28], [6, -27.2], [7.2, -25.6], [7.4, -22], [7.4, 22], [7.2, 25.6], [6, 27.2], [2, 28], [0.001, 28]], silk, 24)
    const q = at(s * 87.6, seat + 15, 7, roll, ...[-1, 1].flatMap((e) => [torus(7.42, 0.5, trim, { y: e * 20, rx: PI / 2 }, PI * 2, [6, 24]), ball(1.5, trim, { y: e * 28 }, [1, 0.6, 1], [12, 8])]))
    g.add(cloth(turn(q, PI / 2)))
  }
  return g
}

// ---------- 高背长椅沙发（乡村）：两块耳朵形侧板夹着一排竖板高背，箱式座，床垫布条纹坐垫 ----------

const ST = { w: 188, h: 104, box: 33.6 }
function settleSofa(p: string[]) {
  const [paint, ground, stripe, accent] = p
  const g = new THREE.Group()
  const dk = shade(paint, -0.06)
  const { w, h } = ST
  const iw = w - 9.6
  // 侧板：上面是挡风的耳朵，弯下来接扶手，脚下挖一道弧
  const ear = smooth([[37.4, 54], [36.6, 59.4], [31, 62.4], [19, 62.8], [7, 66], [-2, 75], [-6.4, 88], [-11, 98.6], [-19, 103.6]], 34)
  const side: V2[] = [[-39, 0], [-26, 0], ...smooth([[-25, 2.6], [-19, 6.4], [0, 7.6], [19, 6.4], [25, 2.6]], 14), [26, 0], [37.8, 0], ...ear, [-24, h], [-39, h]]
  for (const s of [-1, 1]) {
    g.add(sideSlab(side, 4.8, paint, s * (w / 2 - 2.6), { bevel: 0.9, bevelSeg: 2 }))
    // 扶手面上贴一条原木垫手
    g.add(tagMat(rbox(6.4, 1.8, 30, accent, { x: s * (w / 2 - 3.2), y: 61.9, z: 20.6 }, 0.8), 'wood'))
  }
  // 竖板高背：一块块留缝，前后各两道横档
  const n = 15
  g.add(bakeMeshes(range(n).map((i) => rbox(iw / n - 0.35, 78, 2, paint, { x: ((i + 0.5) / n - 0.5) * iw, y: 22, z: -35.6 }, 0.5)), paint))
  g.add(rbox(iw + 0.4, 77, 0.9, dk, { y: 22.4, z: -35.6 }, 0.1), rbox(iw + 0.4, 4.6, 6.2, paint, { y: 98.6, z: -35.2 }, 1.2), rbox(iw + 0.4, 7, 1.6, dk, { y: 60, z: -37.2 }, 0.4), rbox(iw + 0.4, 7, 1.6, dk, { y: 26, z: -37.2 }, 0.4))
  // 箱式座：三格镶板
  g.add(rbox(iw + 0.4, 2.6, 70, paint, { y: ST.box - 2.6, z: 0.6 }, 0.6), rbox(iw + 0.4, 23.6, 1.6, dk, { y: 7.6, z: 32.6 }, 0.2), rbox(iw + 0.4, 23.6, 1.6, dk, { y: 7.6, z: -35.5 }, 0.2), rbox(iw + 0.4, 1.8, 67, dk, { y: 7.6, z: -1.6 }, 0.2))
  for (const [y0, hh] of [[7.4, 4.4], [27, 4.2]]) g.add(rbox(iw + 0.4, hh, 2, paint, { y: y0, z: 33.8 }, 0.5))
  for (const i of range(4)) g.add(rbox(5, 17, 1.8, paint, { x: (i / 3 - 0.5) * (iw - 5.2), y: 10.8, z: 33.7 }, 0.4))
  // 条纹坐垫：宽窄两道蓝线一组
  const tick = (k: number): [number, string][] => range(k).flatMap((): [number, string][] => [[2.8, ground], [0.8, stripe], [0.9, ground], [2, stripe], [0.9, ground], [0.8, stripe], [2.8, ground]])
  g.add(cushion(iw - 1.4, 11, 68.6, tick(12), { crown: 1.2 }).translateY(ST.box - 0.1).translateZ(1.6))
  for (const x of [-1, 0, 1]) g.add(backPad(57.6, 40, 12, tick(4), x * 58.8, ST.box + 11, -21, 0.13))
  for (const s of [-1, 1]) g.add(cloth(pillowMesh(38, 13, 34, shade(accent, s * 0.03), { x: s * 66, y: ST.box + 21, z: -5, rx: PI / 2 - 0.3 })))
  return g
}

// ---------- 竖格木框沙发（和风）：方料框架，靠背和扶手一排细竖格，坐垫两头包着榻榻米边 ----------

const KS = { w: 186, d: 78, h: 72, arm: 56 }
function koshiSofa(p: string[]) {
  const [wood, linen, edge] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const { w, d, h, arm } = KS
  const [X, Z] = [w / 2 - 2.6, d / 2 - 2.6]
  for (const s of [-1, 1]) {
    g.add(rbox(5.2, arm - 2, 5.2, wood, { x: s * X, z: Z }, 0.8), rbox(5.2, h, 5.2, wood, { x: s * X, z: -Z }, 0.8))
    // 扶手：宽板，前端出头
    g.add(rbox(8, 3.2, d - 5, wood, { x: s * (X - 1.4), y: arm - 2.8, z: 2.5 }, 0.9), rbox(3.6, 6.6, d - 9, wood, { x: s * X, y: 17.6 }, 0.6))
    g.add(bakeMeshes(range(14).map((i) => box(1.7, arm - 26, 1.7, dk, { x: s * X, y: 23.9, z: (i - 6.5) * 4.7 })), dk))
  }
  for (const s of [-1, 1]) g.add(rbox(w - 9, 6.6, 3.6, wood, { y: 17.6, z: s * Z }, 0.6))
  g.add(rbox(w - 9, 4.4, 4.4, wood, { y: h - 5.2, z: -Z }, 0.9), rbox(w - 9, 2.6, 3.2, wood, { y: 44, z: -Z }, 0.5))
  const n = 37
  g.add(bakeMeshes(range(n).map((i) => box(1.7, h - 28.6, 1.7, dk, { x: ((i + 0.5) / n - 0.5) * (w - 10.4), y: 23.9, z: -Z })), dk))
  // 坐板：一根根横木条，垫子搁在上面
  g.add(...range(7).map((i) => rbox(w - 9, 2, 8.6, dk, { y: 22, z: -30 + i * 10 }, 0.3)))
  const cw = (w - 12) / 2
  const band: [number, string][] = [[4.6, edge], [cw - 9.2, linen], [4.6, edge]]
  for (const s of [-1, 1]) {
    g.add(cushion(cw - 0.6, 15, 71, band, { crown: 1.4, r: 3 }).translateX((s * cw) / 2).translateY(23.9).translateZ(1.7))
    g.add(backPad(cw - 3, 36, 13, band, (s * cw) / 2, 38.8, -18.6, 0.16))
  }
  return g
}

// ---------- 放射纹弓形电视柜（欧式古典）：中段往前鼓的云石台面，两侧门心一圈太阳光芒，束腰凹槽柱，车旋鎏金脚 ----------

const BW = { w: 156, h: 56.4, y0: 12, y1: 52.6, zb: -22, zf: 16.6, dx: 27 }
/** 台面轮廓：中段鼓出去，两头方；k 往里收 */
function bowPlan(k: number): V2[] {
  const X = BW.w / 2 - k
  const bulge = (x: number) => { const u = Math.min(1, Math.abs(x) / 38); return 19.6 - k + 3.4 * (0.5 + 0.5 * Math.cos(u * PI)) }
  return [[-X, BW.zb + k * 0.3], [X, BW.zb + k * 0.3], [X, 19.6 - k], ...range(25).map((i): V2 => { const x = 40 - (i / 24) * 80; return [x, bulge(x)] }), [-X, 19.6 - k]]
}
function sunburstTv(p: string[]) {
  const [paint, gold, stone] = p
  const g = new THREE.Group()
  const dk = shade(paint, -0.05)
  const inn = shade(paint, -0.03)
  const { w, h, y0, y1, zb, zf, dx } = BW
  g.add(tagMat(outlineSlab(bowPlan(0), 2.6, stone, { axis: 'y', at: h - 2.6, bevel: 0.8, seg: 2 }), 'stone'), metal(outlineSlab(bowPlan(1.2), 1.4, gold, { axis: 'y', at: h - 3.9, bevel: 0.3 })))
  g.add(outlineSlab(bowPlan(2.4), 3, paint, { axis: 'y', at: y1 - 3, bevel: 0.3 }), outlineSlab(bowPlan(2), 3.4, paint, { axis: 'y', at: y0, bevel: 0.8, seg: 2 }))
  const H = y1 - y0 - 5.4
  const D = zf - zb - 1.4
  const zc = (zf + zb) / 2 + 0.2
  for (const x of [-1, 1]) g.add(rbox(2, H, D, paint, { x: x * (w / 2 - 4), y: y0 + 3, z: zc }, 0.3), rbox(2, H, D, paint, { x: x * dx, y: y0 + 3, z: zc }, 0.3))
  g.add(rbox(w - 7.4, H, 1.2, dk, { y: y0 + 3, z: zb + 1.8 }, 0.1), rbox(dx * 2 - 1.6, 1.8, D - 3, inn, { y: 32, z: zc - 1 }, 0.3))
  // 凹槽柱：底座、柱身三道金线、柱头
  for (const x of [-(w / 2 - 4.8), -dx, dx, w / 2 - 4.8]) g.add(rbox(5, H, 2, paint, { x, y: y0 + 3, z: zf + 0.6 }, 0.3), metal(bakeMeshes([-1.3, 0, 1.3].map((k) => cyl(0.34, 0.34, H - 8, gold, { x: x + k, y: y0 + 7, z: zf + 1.6 }, 8)), gold)), metal(bakeMeshes([y0 + 4.4, y1 - 5.4].map((y) => box(5.2, 1.2, 0.5, gold, { x, y, z: zf + 1.7 })), gold)))
  // 脚：车旋的陀螺脚，前后各三只
  for (const x of [-(w / 2 - 6), 0, w / 2 - 6]) for (const z of [zb + 5, x ? zf - 1 : zf + 2]) g.add(lathe([[0.001, 0.8], [1.5, 0.8], [2.1, 3.4], [3, 7.2], [3.3, 9.4], [2.2, 10.4], [2.2, 11], [3.6, 11.4], [3.6, 12.6], [0.001, 12.6]], paint, 14).translateX(x).translateZ(z), metal(lathe([[0.001, 0], [1.2, 0], [1.75, 0.6], [1.85, 2], [0.001, 2]], gold, 16).translateX(x).translateZ(z)), metal(torus(2.4, 0.4, gold, { x, y: 10.7, z, rx: PI / 2 }, PI * 2, [5, 14])))
  // 门：框里椭圆开光，光芒从中间的金扣射出来
  const [a, b] = [dx + 2.8, w / 2 - 7.6]
  for (const s of [-1, 1]) {
    const cx = (s * (a + b)) / 2
    const cy = y0 + 3.4 + (H - 1) / 2
    const [dw, dh] = [b - a, H - 1]
    const z = zf + 0.5
    const parts: THREE.Object3D[] = [
      outlineSlab(box4(cx - dw / 2, cy - dh / 2, cx + dw / 2, cy + dh / 2), 1.8, paint, { at: z, bevel: 0.4, holes: [ellipseRing(15.4, 12.6, cx, cy, 44)] }),
      rbox(33, 27.4, 0.8, dk, { x: cx, y: cy - 13.7, z: z - 0.4 }, 0.1),
      bakeMeshes(range(36).map((i) => { const q = (i / 36) * PI * 2; const [ex, ey] = [Math.cos(q) * 15.6, Math.sin(q) * 12.8]; const L = Math.hypot(ex, ey) - 2; const t = Math.atan2(ey, ex); const m = cyl(0.62, 0.16, L, paint, { rz: t - PI / 2 }, 6); m.scale.z = 0.8; m.position.set(cx + Math.cos(t) * (2 + L / 2), cy + Math.sin(t) * (2 + L / 2), z + 0.1); return m }), paint),
      metal(tube(ellipseRing(15.6, 12.8, cx, cy, 36).map(([x, y]): V3 => [x, y, z + 1]), 0.5, gold, { closed: true, seg: 44, radial: 5 })),
      metal(at(cx, cy, z + 0.4, cylZ(2.5, 0.8, gold, 0, 0, 0.1, 22), ball(1.6, gold, { z: 0.4 }, [1, 1, 0.6], [14, 10]))),
      metal(at(cx - s * (dw / 2 - 2), cy, z + 0.9, cylZ(0.4, 1.4, gold, 0, 0, 0.5, 8), ball(0.95, gold, { z: 1.5 }, undefined, [12, 8]))),
    ]
    g.add(swingDoor(parts, s * (b + 0.2), z, s > 0 ? 'right' : 'left'))
  }
  // 中间开放格下沿的卷草牙条
  g.add(outlineSlab(mirrorHalf([[0, y0 - 3.6], ...smooth([[4, y0 - 3], [9, y0 - 1.2], [15, y0 - 2.6], [21, y0 - 0.4], [30, y0 + 0.2]], 16), [30, y0 + 1.6]] as V2[]), 1.4, paint, { at: zf + 1.6 }), metal(ball(1.5, gold, { y: y0 - 0.8, z: zf + 2.4 }, [1, 1, 0.5], [14, 10])))
  return g
}
const BW_SURFS: SurfaceDef[] = [
  ...[-1, 1].map((s): SurfaceDef => ({ y: BW.y0 + 3.4, h: 33, inside: true, shape: [rectPoly(s > 0 ? BW.dx + 1.6 : -72, -19.5, s > 0 ? 72 : -BW.dx - 1.6, 14.1)] })),
  { y: BW.y0 + 3.4, h: 15.8, shape: [rectPoly(-25.4, -19.5, 25.4, 14.1)] },
  { y: 33.8, h: 15, shape: [rectPoly(-25.4, -19, 25.4, 12.5)] },
]

// ---------- 拼板电视柜（乡村）：厚拼板台面包铁角，三只抽屉配半月铁拉手，两头斜十字撑，底下一层条板 ----------

const PK = { w: 160, d: 42, h: 58, zf: 18.4 }
const PK_DR = [[-72.4, -24.6], [-23.9, 23.9], [24.6, 72.4]] as const
/** 半月形的铁拉手：半只碗扣在抽屉面上 */
const cupPull = (x: number, y: number, z: number, c: string) => metal(at(x, y, z, turn(mesh(new THREE.SphereGeometry(1, 18, 8, 0, PI, 0, PI), c), 0).translateY(-0.4), rbox(8, 1, 0.4, c, { y: 1.5, z: 0.1 }, 0.15)))
function plankTv(p: string[]) {
  const [top, body, iron] = p
  const g = new THREE.Group()
  const inn = shade(top, 0.08)
  const { w, d, h, zf } = PK
  // 台面：三条拼板，两头横着的收边板，铁角包住四角
  for (const i of range(3)) g.add(rbox(w - 16.4, 4, d / 3 - 0.25, i === 1 ? shade(top, -0.04) : top, { y: h - 4, z: (i - 1) * (d / 3) }, 0.5))
  for (const s of [-1, 1]) {
    g.add(rbox(8, 4.2, d, shade(top, -0.02), { x: s * (w / 2 - 4), y: h - 4.2 }, 0.6))
    for (const b of [-1, 1]) g.add(metal(rbox(0.4, 3, 7, iron, { x: s * (w / 2 + 0.05), y: h - 3.5, z: b * (d / 2 - 4) }, 0.1)), metal(rbox(7, 3, 0.4, iron, { x: s * (w / 2 - 4), y: h - 3.5, z: b * (d / 2 + 0.05) }, 0.1)), metal(bakeMeshes([2.6, 5.6].map((k) => ball(0.42, iron, { x: s * (w / 2 - k), y: h - 2, z: b * (d / 2 + 0.25) }, [1, 1, 0.6], [8, 6])), shade(iron, 0.12))))
  }
  // 方腿、抽屉箱
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(rbox(5.6, h - 3.8, 5.6, body, { x: a * (w / 2 - 4.8), z: b * (d / 2 - 4) }, 0.7))
  g.add(hollow(w - 14.6, 15.4, 34.8, body, { y: h - 19.4, z: 0.4 }, 1.5, inn))
  g.add(rbox(w - 15.4, 14.6, 0.6, body, { y: h - 19, z: -17.2 }, 0.1))
  for (const s of [-1, 1]) g.add(rbox(0.7, 12.6, 33, body, { x: s * 24.25, y: h - 18, z: 0.8 }, 0.1))
  for (const [x0, x1] of PK_DR) {
    const cx = (x0 + x1) / 2
    const fw = x1 - x0 - 0.5
    const face = [rbox(fw, 11.6, 1.6, body, { x: cx, y: h - 17.6, z: zf + 0.2 }, 0.4), rbox(fw - 5, 7, 0.6, shade(body, 0.05), { x: cx, y: h - 15.3, z: zf + 1 }, 0.25)]
    const pull = cupPull(cx, h - 11.6, zf + 1.2, iron)
    pull.children[0].scale.set(3.6, 2.1, 1.7)
    g.add(drawerOf([...face, pull], x0 + 0.4, x1 - 0.4, h - 17.7, 11.8, zf - 0.6, 32, inn))
  }
  // 两头的斜十字撑、底层条板
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 4.8)
    g.add(strutBox([x, 13.6, -15.4], [x, 38.2, 15.4], 2.4, 3.6, body, 0.4), strutBox([x + s * 0.1, 13.6, 15.4], [x + s * 0.1, 38.2, -15.4], 2.2, 3.4, body, 0.4))
    g.add(rbox(4, 4, d - 13, body, { x, y: 9 }, 0.5), metal(cylX(1.5, 3.4, iron, x, 25.9, 0, 6)))
  }
  for (const s of [-1, 1]) g.add(rbox(w - 14, 3.6, 2.4, body, { y: 9.2, z: s * (d / 2 - 4) }, 0.4))
  g.add(...range(4).map((i) => rbox(w - 11.6, 1.8, 7.4, top, { y: 12.7, z: (i - 1.5) * 7.9 }, 0.4)))
  return g
}
const PK_SURFS: SurfaceDef[] = [{ y: 14.5, h: 23, shape: [rectPoly(-71, -14.6, 71, 14.6)] }, ...PK_DR.map(([a, b]) => drawerLv(a + 0.4, b - 0.4, PK.h - 17.7, 11.8, PK.zf - 0.6, 32))]

// ---------- 翘头小条案（新中式）：案面两头翘起，夹头榫腿，灵芝卷云牙头，腿间圆开光挡板 ----------

const QT = { w: 100, d: 30, top: 79.4, h: 83.4, lx: 33 }
function altarConsole(p: string[]) {
  const [wood, panel, brass] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const { w, d, top, h, lx } = QT
  const prof = mirrorHalf([[0, top - 3.4], [w / 2 - 4, top - 3.4], [w / 2 - 1.6, top - 2.6], ...smooth([[w / 2 - 0.4, top], [w / 2, top + 2.4], [w / 2 - 0.5, h]], 8), ...smooth([[w / 2 - 1.8, h - 0.7], [w / 2 - 3.4, top + 1.4], [w / 2 - 6.4, top]], 8), [0, top]] as V2[])
  g.add(outlineSlab(prof, d, wood, { bevel: 0.7, seg: 2 }))
  for (const s of [-1, 1]) {
    const x = s * lx
    g.add(sideSlab([[-13.6, 0], [-8, 0], [-6, 1.6], [6, 1.6], [8, 0], [13.6, 0], [13.6, 2.4], [12, 4], [-12, 4], [-13.6, 2.4]], 5, wood, x, { bevel: 0.5 }))
    for (const b of [-1, 1]) {
      g.add(rbox(4, top - 6, 3.6, wood, { x, y: 3.4, z: b * 9.8 }, 1.1))
      // 牙头：两片卷云从腿上张开，中间压一粒铜钉
      const head: V2[] = [[s * (lx - 15), top - 3], [s * (lx + 11), top - 3], [s * (lx + 11), top - 5], ...smooth([[lx + 9, top - 5.4], [lx + 6.6, top - 7.4], [lx + 7.2, top - 10.4], [lx + 4.6, top - 12.6], [lx + 2.6, top - 11.4], [lx + 1.4, top - 17], [lx - 1.4, top - 17], [lx - 2.6, top - 11.4], [lx - 5, top - 13.2], [lx - 8, top - 10.8], [lx - 7, top - 7.8], [lx - 11, top - 5.8], [lx - 15, top - 5.2]], 40).map(([a, y]): V2 => [s * a, y])]
      g.add(outlineSlab(head, 1.5, wood, { at: b * 11.4, bevel: 0.3 }), metal(cylZ(0.8, 0.5, brass, x, top - 8.4, b * 12.25, 14)))
    }
    // 挡板：圆开光
    g.add(turn(at(x, 0, 0, outlineSlab(box4(-8.4, 3.6, 8.4, top - 2.8), 1.4, panel, { holes: [ellipseRing(5.8, 5.8, 0, top - 22, 28), cornerRing(10, 26, 2.4, 0, 24, 5)] })), 0, PI / 2))
  }
  g.add(outlineSlab(box4(-(lx - 14.6), top - 5.6, lx - 14.6, top - 3), 1.4, wood, { at: 11.4, bevel: 0.3 }), outlineSlab(box4(-(lx - 14.6), top - 5.6, lx - 14.6, top - 3), 1.4, wood, { at: -11.4, bevel: 0.3 }))
  g.add(...[-1, 1].map((b) => rbox(lx * 2 - 3, 2.4, 2, dk, { y: 17.4, z: b * 9.6 }, 0.5)), rbox(lx * 2 - 1.8, 1.4, 18.4, panel, { y: 18.8 }, 0.2))
  return g
}

// ---------- 车旋腿边桌（乡村）：原木拼板面，刷漆的车旋腿，两只瓷钮抽屉，底下条板搁架 ----------

const TC = { w: 102, d: 31, h: 80, zf: 12.2 }
const TC_DR = [[-42, -0.4], [0.4, 42]] as const
function turnedConsole(p: string[]) {
  const [top, paint, knob] = p
  const g = new THREE.Group()
  const inn = shade(top, 0.06)
  const { w, d, h, zf } = TC
  for (const i of range(3)) g.add(rbox(w - 12.2, 2.8, d / 3 - 0.2, i === 1 ? shade(top, -0.05) : top, { y: h - 2.8, z: (i - 1) * (d / 3) }, 0.4))
  for (const s of [-1, 1]) g.add(rbox(6, 3, d, shade(top, -0.02), { x: s * (w / 2 - 3), y: h - 3 }, 0.5))
  const [X, Z] = [45, 11]
  const leg: V2[] = [[0.001, 0], [1.5, 0], [2.2, 1.4], [1.7, 3.4], [2.3, 4.6], [2.3, 5.4], [0.001, 5.4]]
  const spin: V2[] = [[0.001, 21.8], [2.2, 21.8], [2.5, 23], [1.5, 24.6], [1.6, 26], ...smooth([[2.3, 30], [2.9, 37], [2.6, 45], [1.7, 51.6]], 14), [2.4, 53], [2.4, 54.2], [1.6, 55.2], [2.5, 56.8], [2.5, 58.2], [0.001, 58.2]]
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(lathe(leg, paint, 18).translateX(a * X).translateZ(b * Z), rbox(5, 17, 5, paint, { x: a * X, y: 5, z: b * Z }, 0.6), lathe(spin, paint, 18).translateX(a * X).translateZ(b * Z), rbox(5, h - 60.4, 5, paint, { x: a * X, y: 57.8, z: b * Z }, 0.6))
  // 抽屉箱、抽屉
  g.add(hollow(86, 16, 24, paint, { y: h - 18.6 }, 1.4, inn), rbox(0.8, 13.4, 22, paint, { y: h - 17.3, z: 0.6 }, 0.1), rbox(85.2, 15.2, 0.6, paint, { y: h - 18.2, z: -11.9 }, 0.1))
  for (const [x0, x1] of TC_DR) {
    const cx = (x0 + x1) / 2
    g.add(drawerOf([rbox(x1 - x0 - 0.6, 12.4, 1.4, paint, { x: cx, y: h - 16.9, z: zf + 0.3 }, 0.5), rbox(x1 - x0 - 6, 7.6, 0.6, shade(paint, 0.05), { x: cx, y: h - 14.5, z: zf + 1 }, 0.25), tagMat(at(cx, h - 10.7, zf + 1.2, cylZ(0.7, 1.2, knob, 0, 0, 0.5, 12), ball(1.35, knob, { z: 1.7 }, [1, 1, 0.75], [16, 10])), 'ceramic')], x0, x1, h - 17.1, 12.8, zf - 0.4, 21, inn))
  }
  // 底层搁架
  for (const b of [-1, 1]) g.add(rbox(X * 2 - 4, 3.4, 2, paint, { y: 13.4, z: b * Z }, 0.4), rbox(2, 3.4, Z * 2 - 4, paint, { x: b * X, y: 13.4 }, 0.4))
  g.add(...range(3).map((i) => rbox(X * 2 + 1.8, 1.6, 6.3, top, { y: 16.6, z: (i - 1) * 5.6 * 1.02 }, 0.3)).map((m, i) => ((m.scale.z = i === 1 ? 0.86 : 0.8), m)))
  return g
}
const TC_SURFS: SurfaceDef[] = [{ y: 18.2, h: 42, shape: [rectPoly(-41, -8, 41, 8)] }, ...TC_DR.map(([a, b]) => drawerLv(a, b, TC.h - 17.1, 12.8, TC.zf - 0.4, 21))]

// ---------- 桁架边桌（工业）：前后两片铆接桁架像一段小铁桥，上面压厚木板，下层铺木条 ----------

const TR = { w: 100, d: 31, h: 80 }
function trussConsole(p: string[]) {
  const [iron, wood, bolt] = p
  const g = new THREE.Group()
  const { w, d, h } = TR
  const [X, Z] = [w / 2 - 4, 11]
  const [y0, y1] = [23.6, h - 8]
  const dk = shade(iron, -0.05)
  // 台面：两条厚木板，端头各一道铁箍
  for (const s of [-1, 1]) g.add(rbox(w, 4.6, d / 2 - 0.2, s > 0 ? wood : shade(wood, -0.05), { y: h - 4.6, z: (s * d) / 4 }, 0.7))
  for (const s of [-1, 1]) g.add(metal(outlineSlab(cornerRing(d + 0.8, 5.4, 0.8, 0, h - 2.3, 3), 3, iron, { bevel: 0.15, holes: [cornerRing(d - 0.2, 4.4, 0.4, 0, h - 2.3, 3)] }).rotateY(PI / 2).translateZ(s * (w / 2 - 7))))
  // 立柱：角铁直落到地，底下一块脚板
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(metal(rbox(4, h - 4.6, 0.8, iron, { x: a * X, z: b * (Z + 1.4) }, 0.15)), metal(rbox(0.8, h - 4.6, 3.6, iron, { x: a * (X + 1.6), z: b * (Z - 0.6) }, 0.15)), metal(rbox(6.4, 0.8, 5.6, dk, { x: a * X, z: b * Z }, 0.2)))
  const bolts: THREE.Mesh[] = []
  for (const b of [-1, 1]) {
    const z = b * (Z + 0.6)
    const n = 4
    const step = (X * 2) / n
    for (const y of [y0, y1]) g.add(metal(rbox(X * 2 + 3.4, 3.2, 0.8, iron, { y: y - 1.6, z }, 0.15)))
    // 斜杆：一根接一根的折线，节点压一块节点板
    for (const i of range(n)) {
      const [xa, xb] = [-X + i * step, -X + (i + 1) * step]
      const up = i % 2 === 0
      g.add(metal(strutBox([xa, up ? y0 : y1, z - b * 0.7], [xb, up ? y1 : y0, z - b * 0.7], 2.2, 0.7, iron, 0.15)))
    }
    for (const i of range(n + 1)) {
      const x = -X + i * step
      const y = i % 2 ? y1 : y0
      if (i && i < n) g.add(metal(outlineSlab(mirrorHalf([[0, y + (i % 2 ? -7 : 7)], [3, y + (i % 2 ? -7 : 7)], [6.4, y], [6.4, y + (i % 2 ? 1.4 : -1.4)], [0, y + (i % 2 ? 1.4 : -1.4)]] as V2[]).map(([a, c]): V2 => [x + a, c]), 0.6, dk, { at: z + b * 0.6, bevel: 0.1 })))
      const at1: V2[] = i && i < n ? [[-4.4, 0], [0, 0], [4.4, 0], [-1.6, i % 2 ? -4.6 : 4.6], [1.6, i % 2 ? -4.6 : 4.6]] : []
      bolts.push(...at1.map(([a, c]) => ball(0.6, bolt, { x: x + a, y: y + c, z: z + b * 0.95 }, [1, 1, 0.65], [8, 6])))
    }
    for (const a of [-1, 1]) for (const y of [y0, y1, 6]) for (const e of [-0.9, 0.9]) bolts.push(ball(0.55, bolt, { x: a * X + e, y: y + e * 0.8, z: b * (Z + 1.85) }, [1, 1, 0.65], [8, 6]))
  }
  g.add(metal(bakeMeshes(bolts, bolt)))
  // 两头的横撑、下层木条
  for (const a of [-1, 1]) for (const y of [y0, y1]) g.add(metal(rbox(0.8, 3, Z * 2 + 2, iron, { x: a * (X + 0.7), y: y - 1.5 }, 0.15)))
  g.add(...range(4).map((i) => rbox(X * 2 - 1.6, 1.8, 4.9, i % 2 ? shade(wood, -0.05) : wood, { y: y0 + 1.4, z: (i - 1.5) * 5.2 }, 0.35)))
  g.add(...[-1, 1].map((a) => metal(rbox(2, 0.8, Z * 2 + 0.8, dk, { x: a * (X - 6), y: y0 + 0.7 }, 0.1))))
  return g
}

// ---------- 圆毯、脚垫 ----------

/** 平铺的织物：轮廓挤出的毯身，正面盖一张画（画布边长 2 × half，顶边朝后） */
function wovenPad(ring: V2[], h: number, color: string, half: number, key: string, draw: (c: Ctx, w: number) => void, px = 1536) {
  const g = new THREE.Group()
  g.add(tagMat(outlineSlab(ring, h, color, { axis: 'y', bevel: Math.min(0.5, h * 0.3) }), 'pile'))
  const face = ring.map(([x, z]) => new THREE.Vector2(x * (1 - 0.6 / half), -z * (1 - 0.6 / half)))
  const geo = new THREE.ShapeGeometry(new THREE.Shape(face)).rotateX(-PI / 2).translate(0, h + 0.06, 0)
  g.add(tagMat(paintOn(projectUV(geo, half, 'y'), paintMat(key, px, px, inCm(half * 2, (c, w) => draw(c, w)))), 'pile'))
  return g
}
/** 经纬线：淡淡的横竖细纹 */
function weave(c: Ctx, w: number, ink: string, step = 0.7) {
  c.globalAlpha = 0.09
  c.strokeStyle = ink
  c.lineWidth = step * 0.42
  for (let k = 0; k < w; k += step) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, w); c.moveTo(0, k); c.lineTo(w, k); c.stroke() }
  c.globalAlpha = 1
}

/** 宝相花圆毯：八瓣花形的边，一圈如意云头，中间层层莲瓣托着牡丹 */
function lotusRug(p: string[]) {
  const [ground, deep, petal, gold] = p
  const R = 75
  const ring = range(96).map((i): V2 => { const a = (i / 96) * PI * 2; const r = R - 3.6 * (1 - Math.abs(Math.cos(a * 4)) ** 0.6); return [Math.cos(a) * r, Math.sin(a) * r] })
  const g = new THREE.Group()
  g.add(wovenPad(ring, 1.7, deep, 76, `nv-lotus-${p.join('')}`, (c, w) => {
    c.fillStyle = deep
    c.fillRect(0, 0, w, w)
    c.translate(w / 2, w / 2)
    const lobes = (r: number, k: number, fill: string, line = gold, lw = 0.7) => {
      c.beginPath()
      for (const i of range(145)) { const a = (i / 144) * PI * 2; const q = r - k * (1 - Math.abs(Math.cos(a * 4)) ** 0.6); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q) }
      c.closePath()
      c.fillStyle = fill
      c.fill()
      c.strokeStyle = line
      c.lineWidth = lw
      c.stroke()
    }
    lobes(70.6, 3.4, deep)
    lobes(56.6, 3, ground)
    const petals = (n: number, r0: number, r1: number, hw: number, fill: string, off: number, vein: string) => {
      for (const i of range(n)) {
        c.save()
        c.rotate(((i + off) / n) * PI * 2)
        for (const [k, col] of [[1, fill], [0.62, shade(fill, 0.1)]] as const) {
          c.beginPath()
          c.moveTo(r0, 0)
          c.bezierCurveTo(r0 + (r1 - r0) * 0.2, hw * 1.35 * k, r0 + (r1 - r0) * 0.8 * k, hw * 1.1 * k, r0 + (r1 - r0) * k, 0)
          c.bezierCurveTo(r0 + (r1 - r0) * 0.8 * k, -hw * 1.1 * k, r0 + (r1 - r0) * 0.2, -hw * 1.35 * k, r0, 0)
          c.fillStyle = col
          c.fill()
          c.strokeStyle = vein
          c.lineWidth = 0.5
          c.stroke()
        }
        c.restore()
      }
    }
    // 外圈的如意云头，一朵隔一朵换色
    for (const i of range(16)) {
      c.save()
      c.rotate((i / 16) * PI * 2 + PI / 16)
      c.translate(61.4, 0)
      c.rotate(PI / 2)
      const col = i % 2 ? petal : gold
      c.strokeStyle = col
      c.lineWidth = 0.9
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 3.6); c.bezierCurveTo(s * 6.4, 4, s * 7, -2.4, s * 3.4, -2.6); c.bezierCurveTo(s * 1.2, -2.4, s * 1.8, 0.6, s * 3.4, 0.2); c.stroke() }
      c.fillStyle = col
      spot(c, 0, -3.4, 1.1)
      c.fill()
      c.restore()
    }
    petals(16, 30, 50, 5.2, shade(deep, 0.14), 0.5, gold)
    petals(8, 22, 51, 9, petal, 0, gold)
    petals(8, 16, 36, 7, shade(petal, 0.16), 0.5, shade(petal, -0.16))
    c.fillStyle = gold
    spot(c, 0, 0, 20.6)
    c.fill()
    c.fillStyle = ground
    spot(c, 0, 0, 19.6)
    c.fill()
    for (const i of range(5)) { const a = (i / 5) * PI * 2 + 0.3; leaf(c, Math.cos(a) * 11, Math.sin(a) * 11, a, 9, shade(deep, 0.1), gold, 0.36) }
    peony(c, 0, 0, 13, { petal, deep: shade(petal, -0.14), line: shade(petal, -0.26), core: gold }, 0.2)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.scale(1536 / w, 1536 / w)
    weave(c, w, '#2a1f1a')
  }))
  return g
}

/** 辫编圆毯：旧布条编成辫子一圈圈盘起来，每圈鼓起一道，颜色隔几圈一换 */
function braidRug(p: string[]) {
  const g = new THREE.Group()
  const [R, n] = [75.6, 18]
  const t = R / n
  const prof: V2[] = [[R - 0.5, 0.02], [R, 0.7], [R - 0.3, 1.2], ...range(n).flatMap((i): V2[] => { const c = R - (i + 0.5) * t; return i === n - 1 ? [[c + t * 0.1, 1.9], [0.001, 1.95]] : [[c + t * 0.2, 1.9], [c - t * 0.2, 1.9], [c - t * 0.5, 1.45]] })]
  const geo = projectUV(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 72), R, 'y')
  const order = [0, 0, 1, 0, 2, 2, 0, 1, 1, 0, 3, 0, 2, 0, 1, 1, 0, 2]
  g.add(tagMat(paintOn(geo, paintMat(`nv-braid-${p.join('')}`, 1536, 1536, inCm(R * 2, (c, w) => {
    c.fillStyle = shade(p[0], -0.12)
    c.fillRect(0, 0, w, w)
    c.translate(w / 2, w / 2)
    for (const i of range(n)) {
      const r = R - (i + 0.5) * t
      const col = p[order[i]]
      const m = Math.max(5, Math.round((r * PI * 2) / 3.6))
      // 一股压一股：左右两排斜着的布结
      for (const k of range(m)) for (const s of [-1, 1]) {
        c.save()
        c.rotate(((k + (s > 0 ? 0.5 : 0)) / m) * PI * 2)
        c.translate(r + s * t * 0.21, 0)
        c.rotate(s * 0.62)
        c.beginPath()
        c.ellipse(0, 0, t * 0.27, 1.75, 0, 0, PI * 2)
        c.fillStyle = shade(col, ((k * 7 + i * 3) % 5) * 0.022 - 0.05 + s * 0.018)
        c.fill()
        c.strokeStyle = shade(col, -0.2)
        c.lineWidth = 0.16
        c.stroke()
        c.restore()
      }
    }
  }))), 'fabric'))
  // 底面：深色衬布
  g.add(tagMat(cyl(R - 0.5, R - 0.5, 0.4, shade(p[0], -0.12), { y: 0 }, 72), 'fabric'))
  return g
}

/** 如意形的轮廓：左右两头是云头，上下中间各收一道腰 */
const cloudMat = (k: number): V2[] => {
  const q = smooth([[0, 18.6], [8, 19.4], [16, 21.4], [24, 21], [30.6, 16.4], [33, 9.6], [31, 4], [32.6, 0]], 26)
  const half = [...q, ...[...q].reverse().slice(1).map(([x, y]): V2 => [x, -y])]
  return [...half, ...[...half].reverse().slice(1, -1).map(([x, y]): V2 => [-x, y])].map(([x, y]): V2 => [x * (1 - k / 33), y * (1 - k / 21)])
}
/** 双鱼如意脚垫 */
function fishMat(p: string[]) {
  const [ground, border, fish, gold] = p
  const g = new THREE.Group()
  g.add(wovenPad(cloudMat(0), 1.6, border, 34, `nv-fishmat-${p.join('')}`, (c, w) => {
    c.fillStyle = border
    c.fillRect(0, 0, w, w)
    c.translate(w / 2, w / 2)
    const path = (k: number) => { c.beginPath(); cloudMat(k).forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath() }
    for (const [k, col] of [[2.2, gold], [2.9, border], [4.2, gold], [4.7, ground]] as const) { c.fillStyle = col; path(k); c.fill() }
    // 水波
    c.save()
    path(4.7)
    c.clip()
    c.strokeStyle = shade(ground, -0.1)
    c.lineWidth = 0.3
    for (const j of range(12)) { through(c, range(30).map((i): V2 => [i * 2.4 - 35, j * 3.4 - 19 + Math.sin(i * 1.25 + j * 1.9) * 0.55])); c.stroke() }
    c.restore()
    // 两条鱼头尾相接，围着一枚方胜
    goldfish(c, -11.4, -3.6, 17, 0.25, fish, shade(fish, 0.12), shade(fish, -0.22))
    goldfish(c, 11.4, 3.6, 17, PI + 0.25, fish, shade(fish, 0.12), shade(fish, -0.22))
    c.strokeStyle = gold
    c.lineWidth = 0.7
    for (const s of [-1, 1]) { c.save(); c.translate(s * 1.5, s * -0.2); c.rotate(PI / 4); c.strokeRect(-2.2, -2.2, 4.4, 4.4); c.restore() }
    for (const [x, y] of [[-24, 9], [24, -9], [-3, 12.4], [3, -12.4]]) { leaf(c, x, y, x < 0 ? 0.5 : PI + 0.5, 5.4, border, gold, 0.42); leaf(c, x, y, x < 0 ? 2.5 : PI + 2.5, 5, border, gold, 0.42) }
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.scale(1536 / w, 1536 / w)
    weave(c, w, '#2a1f1a', 0.5)
  }))
  return g
}

/** 棕垫叠格布：底下一块粗格子布四边露流苏，上面压一块棕毛垫，印着一圈麦穗 */
function coirMat(p: string[]) {
  const [coir, check, print] = p
  const g = new THREE.Group()
  const [W, D] = [71, 46]
  g.add(wovenPad(cornerRing(W, D, 0.4, 0, 0, 2), 0.7, '#f3ecdc', W / 2, `nv-gingham-${p.join('')}`, (c, w) => {
    c.fillStyle = '#f3ecdc'
    c.fillRect(0, 0, w, w)
    c.fillStyle = check
    c.globalAlpha = 0.5
    for (const i of range(16)) { const q = (i - 8) * 4.6 + w / 2 + 1.15; c.fillRect(q, 0, 2.3, w); c.fillRect(0, q, w, 2.3) }
    c.globalAlpha = 1
    weave(c, w, check, 0.4)
  }, 1024))
  // 流苏：两条短边一缕一缕
  g.add(cloth(bakeMeshes(range(24).flatMap((i) => [-1, 1].map((s) => box(2.6, 0.3, 0.7, '#f3ecdc', { x: s * (W / 2 + 0.9), y: 0.05, z: ((i + 0.5) / 24 - 0.5) * (D - 1), ry: ((i * 37) % 9) * 0.04 - 0.16 }))), '#f3ecdc')))
  g.add(at(0, 0.62, 0, wovenPad(cornerRing(60, 35, 1.4, 0, 0, 3), 1.5, coir, 30, `nv-coir-${p.join('')}`, (c, w) => {
    c.fillStyle = coir
    c.fillRect(0, 0, w, w)
    // 棕毛：短短的乱纹
    for (const i of range(2600)) {
      const [x, y, a] = [(i * 0.61803) % 1, (i * 0.75488) % 1, (i * 0.31) % PI]
      c.strokeStyle = shade(coir, ((i * 13) % 7) * 0.03 - 0.1)
      c.lineWidth = 0.13
      c.beginPath()
      c.moveTo(x * w, y * w)
      c.lineTo(x * w + Math.cos(a) * 0.9, y * w + Math.sin(a) * 0.9)
      c.stroke()
    }
    c.translate(w / 2, w / 2)
    c.strokeStyle = print
    c.lineWidth = 0.7
    c.beginPath()
    c.roundRect(-27.6, -15.2, 55.2, 30.4, 1)
    c.stroke()
    // 两束麦穗弯成一圈，下面打个结，中间一间小谷仓
    for (const s of [-1, 1]) for (const k of range(9)) {
      const a = PI / 2 - s * (0.32 + k * 0.29)
      const [x, y] = [Math.cos(a) * 15.6, Math.sin(a) * 10.8]
      const dir = a - s * (PI / 2)
      for (const e of [-0.55, 0.55]) leaf(c, x, y, dir + e, 4.4, print, print, 0.34)
    }
    c.fillStyle = print
    c.beginPath()
    for (const [i, [x, y]] of ([[-6, 5.4], [-6, -1.6], [-4.4, -4.8], [0, -7], [4.4, -4.8], [6, -1.6], [6, 5.4]] as V2[]).entries()) c[i ? 'lineTo' : 'moveTo'](x, y)
    c.fill()
    c.fillStyle = coir
    c.fillRect(-2.6, -0.6, 5.2, 6)
    c.strokeStyle = print
    c.lineWidth = 0.6
    c.strokeRect(-2.3, -0.3, 4.6, 5.4)
    c.beginPath()
    c.moveTo(-2.3, -0.3)
    c.lineTo(2.3, 5.1)
    c.moveTo(2.3, -0.3)
    c.lineTo(-2.3, 5.1)
    c.stroke()
  }, 1024)))
  return g
}

// ---------- 配色 ----------

const LUOHAN_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#d9cba8', '#8c3a30', '#dcdcd6']],
  ['chinese', ['#3f322c', '#9fb5a4', '#c9a25a', '#e4e0d6']],
  ['chinese', ['#a5673f', '#51677a', '#e3d6b8', '#d3d8d6']],
]
const SETTLE_PALS: Pal[] = [
  ['farmhouse', ['#eee8da', '#f3ecdc', '#46597a', '#b88d5e']],
  ['farmhouse', [F.sage, '#f3ecdc', '#7a5a48', '#a5794f']],
  ['farmhouse', ['#54687c', '#efe6d2', '#a24a3c', '#c09a68']],
]
const KSOFA_PALS: Pal[] = [
  ['japanese', [J.wood, '#e6dfcb', '#33507c']],
  ['japanese', [J.hinoki, '#a9b58f', '#5a4636']],
  ['japanese', [J.dark, '#d8cbb0', '#8c3f34']],
]
const SUN_PALS: Pal[] = [
  ['classic', [CL.ivory, CL.gold, '#e9e4da']],
  ['classic', ['#a9b8c0', CL.gold, '#f1ece2']],
  ['classic', ['#8a5f42', '#c9a35a', '#d9cdb8']],
]
const PLANK_PALS: Pal[] = [
  ['farmhouse', ['#b88d5e', '#f0ebdf', F.iron]],
  ['farmhouse', ['#a57a52', '#8fa387', F.iron]],
  ['farmhouse', ['#c9a477', '#4f6278', '#8a6a42']],
]
const ALTAR_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#8a4f33', CN.brass]],
  ['chinese', ['#3a2f2b', '#5a4438', '#c9a35a']],
  ['chinese', ['#b07a4a', '#c99a66', CN.brass]],
]
const TURNED_PALS: Pal[] = [
  ['farmhouse', ['#b88d5e', '#f0ebdf', '#4f6278']],
  ['farmhouse', ['#a5794f', '#93a78a', '#f6f1e6']],
  ['farmhouse', ['#c9a477', '#a24a3c', '#f6f1e6']],
]
const TRUSS_PALS: Pal[] = [
  ['industrial', [I.iron, I.walnut, '#a9adb2']],
  ['industrial', ['#7d4634', '#8a6a4a', '#c3b18a']],
  ['industrial', ['#4f6468', '#a47148', '#c9ced2']],
]
const LOTUS_PALS: Pal[] = [
  ['chinese', ['#ead9b4', '#2f4662', '#c4574a', '#cda455']],
  ['chinese', ['#efe4c8', '#8a2f2a', '#e3a08f', '#d2ab5a']],
  ['chinese', ['#e6e0c8', '#456b5e', '#d98f80', '#c7a25c']],
]
const BRAID_PALS: Pal[] = [
  ['farmhouse', ['#e3d6ba', '#5a7089', '#a5564a', '#c9a35a']],
  ['farmhouse', ['#dccfb2', '#6f8262', '#8a6a4a', '#e6c987']],
  ['farmhouse', ['#c9b59a', '#9e4238', '#3f5068', '#efe4cc']],
]
const FISH_PALS: Pal[] = [
  ['chinese', ['#ead9b4', '#8a2f2a', '#d2573f', '#d2ab5a']],
  ['chinese', ['#dfe3d2', '#2f4a62', '#d9694a', '#cda455']],
  ['chinese', ['#efe2c2', '#3f6656', '#c94f3c', '#d2ab5a']],
]
const COIR_PALS: Pal[] = [
  ['farmhouse', ['#b9925e', '#3c3a38', '#3c3430']],
  ['farmhouse', ['#c09a68', '#9e4238', '#5a3028']],
  ['farmhouse', ['#b08a58', '#4f6680', '#2f4058']],
]

const SOFA: Partial<AssetDef> = { type: 'sofa', tags: ['sofa'] }
const TV: Partial<AssetDef> = { type: 'tv-stand', tags: ['cabinet', 'tv-stand'], openable: true }
const CONSOLE: Partial<AssetDef> = { type: 'table', tags: ['table'] }
const MAT: Partial<AssetDef> = { type: 'rug', mat: 'pile', mats: ['pile', 'pile', 'pile', 'pile'] }

export const NATIVE_PARLOR: AssetDef[] = [
  define('nv-sofa-luohan', '云石罗汉榻', 'living', [LH.w, LH.d, LH.h], LUOHAN_PALS, luohanSofa, { ...SOFA, mats: ['wood', 'fabric', 'fabric', 'stone'] }),
  define('nv-sofa-settle', '高背长椅沙发', 'living', [ST.w, 76.8, ST.h], SETTLE_PALS, fitBuild(settleSofa), { ...SOFA, mats: ['paint', 'fabric', 'fabric', 'wood'] }),
  define('nv-sofa-koshi', '竖格木框沙发', 'living', [KS.w, KS.d, 76.6], KSOFA_PALS, koshiSofa, { ...SOFA, mats: ['wood', 'fabric', 'fabric'] }),
  define('nv-tv-sunburst', '放射纹电视柜', 'living', [BW.w, 45, BW.h], SUN_PALS, fitBuild(sunburstTv), { ...TV, mats: ['paint', 'metal', 'stone'], surface: BW.h, surfaceShape: [rectPoly(-77, -21.9, 77, 18.5)], surfaces: BW_SURFS }),
  define('nv-tv-plank', '拼板电视柜', 'living', [PK.w + 0.6, PK.d + 1, PK.h], PLANK_PALS, plankTv, { ...TV, mats: ['wood', 'paint', 'metal'], surface: PK.h, surfaces: PK_SURFS }),
  define('nv-console-altar', '翘头小条案', 'entrance', [QT.w, QT.d, QT.h], ALTAR_PALS, altarConsole, { ...CONSOLE, mats: ['wood', 'wood', 'metal'], surface: QT.top, surfaceShape: [rectPoly(-43, -14, 43, 14)], surfaces: [{ y: 20.2, h: 52, shape: [rectPoly(-31, -8.6, 31, 8.6)] }] }),
  fronted(0.6, 'nv-console-turned', '车旋腿边桌', 'entrance', [TC.w, TC.d, TC.h], TURNED_PALS, turnedConsole, { ...CONSOLE, openable: true, mats: ['wood', 'paint', 'ceramic'], surface: TC.h, surfaces: TC_SURFS }),
  define('nv-console-truss', '桁架边桌', 'entrance', [TR.w, TR.d + 0.8, TR.h + 0.4], TRUSS_PALS, trussConsole, { ...CONSOLE, mats: ['metal', 'wood', 'metal'], surface: TR.h, surfaceShape: [rectPoly(-41, -15, 41, 15)], surfaces: [{ y: 26.8, h: 42, shape: [rectPoly(-44, -9.6, 44, 9.6)] }] }),
  define('nv-rug-lotus', '宝相花圆毯', 'living', [150, 150, 1.8], LOTUS_PALS, lotusRug, { ...MAT, surface: 1.7 }),
  define('nv-rug-braid', '辫编圆毯', 'living', [151.2, 151.2, 2], BRAID_PALS, braidRug, { type: 'rug', mat: 'fabric', mats: ['fabric', 'fabric', 'fabric', 'fabric'], surface: 1.9 }),
  define('nv-doormat-fish', '双鱼如意脚垫', 'entrance', [65.9, 43.2, 1.7], FISH_PALS, fitBuild(fishMat), { ...MAT, surface: 1.6 }),
  define('nv-doormat-coir', '麦穗棕垫', 'entrance', [75.5, 46, 2.2], COIR_PALS, fitBuild(coirMat), { ...MAT, surface: 2.1 }),
]
