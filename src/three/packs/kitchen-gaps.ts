// 厨卫补缺（kn- 前缀）：一键布置里天天出现、造型却只有两三款的厨房、洗衣、卫浴用品，各补一两款不一样的。
// 尺寸和标签照原款，挑款时换得进来。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cup, cyl, puck, rbox, shade, torus } from '../toon'
import { C, holePanel, paintPanel, rectPoly, type AssetDef, type Hole } from '../kit'
import { PI, at, bakeMeshes, cappedTube, cylX, cylZ, fitBuild, lathe, mesh, noOutline, outlineSlab, range, cornerRing, sideSlab, smooth, softLoft, strutBox, tiltFrame, tube, turn, type LoftRing, type V2, type V3 } from '../geo'
import { rimGlass } from '../clearEdge'
import { rearPanel } from '../rear'
import { swingDoor } from '../cabinetKit'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, M, N, PROP, R, define, fronted, type Pal } from '../packkit'

const INK = '#3a3c42'
const STEEL = '#c3c7cc'

/**
 * 贴在曲面上的一片（标签、印花）：轮廓往中心收几圈，每个点按 zf(x, y) 落到曲面外 lift 处，最外一圈压进曲面里，边上不露缝。
 * 轮廓要对中心呈星形；back 时贴在背面（zf 给的是正数，取负）
 */
function decal(pts: V2[], zf: (x: number, y: number) => number, color: string, o: { lift?: number; back?: boolean } = {}) {
  const lift = o.lift ?? 0.14
  const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length
  const cy = pts.reduce((s, q) => s + q[1], 0) / pts.length
  const area = pts.reduce((s, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return s + x * v - u * y }, 0)
  // 长边按 0.8 一段细分：曲面上只有角点的话，边中间会陷进去
  const q = (area < 0 ? [...pts].reverse() : pts).flatMap((a, i, all): V2[] => { const b = all[(i + 1) % all.length]; const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8)); return range(m).map((k): V2 => [a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m]) })
  const sg = o.back ? -1 : 1
  const pos = [cx * sg, cy, sg * (zf(cx, cy) + lift)]
  const ks = [0.34, 0.67, 0.985, 1]
  ks.forEach((k, r) => { for (const [x, y] of q) { const [u, v] = [cx + (x - cx) * k, cy + (y - cy) * k]; pos.push(u * sg, v, sg * (zf(u, v) + (r === 3 ? -0.12 : lift))) } })
  const n = q.length
  const idx: number[] = []
  for (const i of range(n)) {
    const j = (i + 1) % n
    idx.push(0, 1 + i, 1 + j)
    for (const r of range(ks.length - 1)) { const [a, b, c, d] = [1 + r * n + i, 1 + r * n + j, 1 + (r + 1) * n + i, 1 + (r + 1) * n + j]; idx.push(a, c, b, b, c, d) }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return noOutline(mesh(geo, color))
}
/** 圆柱 / 圆台面在 (x, y) 处的前表面 */
const round = (r: (y: number) => number) => (x: number, y: number) => Math.sqrt(Math.max(0, r(y) ** 2 - x * x))
const disc = (r: number, cx = 0, cy = 0, n = 20, ry = r): V2[] => range(n).map((i): V2 => { const a = (i / n) * PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * ry] })

// ---------- 纸包卷纸：三只独立纸包的卷纸，两只垫底、一只骑在上面 ----------

/** 一只纸包卷纸：横放（轴沿 z），两头的纸压成一圈放射褶、中间贴圆封签；底在 y = 0 */
function wrappedRoll(paper: string, band: string, seal: string, roll: number) {
  const g = new THREE.Group()
  const r = 5.5
  const body = lathe([[0.001, 0.5], [2, 0.45], [4.5, 0.12], [5.1, 0.18], [5.5, 0.7], [5.5, 9.9], [5.1, 10.42], [4.5, 10.48], [2, 10.15], [0.001, 10.1]], paper, 32)
  const cover = lathe([[5.42, 0], [5.6, 0], [5.6, 5], [5.42, 5], [5.42, 0]], band, 32).translateY(2.8)
  const lines = [3.6, 6.7].map((y) => lathe([[5.5, 0], [5.68, 0], [5.68, 0.3], [5.5, 0.3], [5.5, 0]], paper, 32).translateY(y))
  const inner = at(0, 0, 0, body, cover, ...lines)
  for (const s of [-1, 1]) {
    const y = s > 0 ? 10.14 : 0.46
    // 褶：外高内低，顺着封口的坡
    inner.add(bakeMeshes(range(16).map((i) => { const a = (i / 16) * PI * 2; const m = box(2.7, 0.14, 0.22, paper, { x: Math.cos(a) * 3.2, y: y + s * 0.18 - 0.07, z: Math.sin(a) * 3.2, ry: -a }); return m }), shade(paper, -0.12)))
    inner.add(cyl(1.9, 1.9, 0.3, seal, { y: s > 0 ? 10.05 : 0.25 }, 20))
  }
  inner.position.y = -5.3
  g.add(at(0, r, 0, turn(at(0, 0, 0, inner), PI / 2, 0, 0)))
  g.children[0].rotation.z = roll
  return g
}
function wrappedRolls(p: string[]) {
  const [paper, band, seal] = p
  const g = new THREE.Group()
  const dx = 5.58
  g.add(at(-dx, 0.1, 0, wrappedRoll(paper, band, seal, 0.3)), at(dx, 0.1, 0.3, wrappedRoll(paper, band, seal, -0.4)), at(0, 0.1 + Math.sqrt(11.12 ** 2 - dx ** 2), -0.2, wrappedRoll(paper, band, seal, 0.1)))
  return g
}

// ---------- 棉绳篮卷纸：一圈圈盘起来的棉绳篮，两卷立着、一卷横搭在上面 ----------

/** 一卷纸：立着，底在 y = 0；外圈有一截松开的纸头 */
function tpRoll(paper: string, core: string) {
  const g = at(0, 0, 0, lathe([[1.9, 0.1], [2, 0], [5, 0], [5.25, 0.25], [5.25, 9.95], [5, 10.2], [2, 10.2], [1.9, 10.1], [1.9, 0.1]], paper, 28))
  g.add(lathe([[1.62, 0.2], [1.96, 0.2], [1.96, 10], [1.62, 10], [1.62, 0.2]], core, 20))
  for (const y of [0, 10.2]) g.add(...[3.1, 4.2].map((r) => noOutline(torus(r, 0.06, shade(paper, -0.1), { y, rx: PI / 2 }, PI * 2, [3, 24]))))
  // 纸头：贴着外圈的一段加厚
  g.add(lathe([[5.2, 0.3], [5.42, 0.3], [5.42, 9.9], [5.2, 9.9], [5.2, 0.3]], paper, 8, [0.1, 0.7]))
  return g
}
function ropeBasketRolls(p: string[]) {
  const [rope, trim, paper] = p
  const g = new THREE.Group()
  const loop = (k: number, y: number) => cornerRing(22.7 + k * 2, 11.9 + k * 2, 5.4 + k, 0, 0, 5).map(([x, z]): V3 => [x, y, z])
  g.add(tagMat(outlineSlab(cornerRing(22.7, 11.9, 5.4), 1, rope, { axis: 'y', at: 0.1, bevel: 0.2 }), 'fabric'))
  for (const i of range(8)) g.add(tagMat(tube(loop(Math.sin((i / 7) * PI) * 0.3, 0.7 + i * 1.12), 0.68, i > 4 ? trim : rope, { seg: 40, radial: 5, closed: true }), 'fabric'))
  // 两头的绳提手 + 皮标
  for (const s of [-1, 1]) g.add(tagMat(cappedTube([[s * 11.6, 7.4, -2.6], [s * 12, 9.8, -2.3], [s * 12.2, 11.4, 0], [s * 12, 9.8, 2.3], [s * 11.6, 7.4, 2.6]], 0.42, rope, { seg: 18, radial: 6, capSeg: [6, 4] }), 'fabric'))
  g.add(rbox(3.6, 2.4, 0.4, '#a9754a', { x: 5, y: 3, z: 6.85 }, 0.1), ...[-1, 1].map((s) => ball(0.22, '#7a5236', { x: 5 + s * 1.3, y: 4.2, z: 7.06 }, [1, 1, 0.5], [6, 4])))
  const core = '#c8a57c'
  g.add(at(-5.4, 1.1, 0, turn(tpRoll(paper, core), 0, 0.4)), at(5.4, 1.1, 0, turn(tpRoll(paper, core), 0, 2.2)))
  // 横搭的一卷：轴沿 z
  g.add(at(0, 11.28 + 5.25, -5.1, turn(tpRoll(paper, core), PI / 2, 0, 0)))
  return g
}

// ---------- 搪瓷杯：敞口直身，深色卷边，扁带子弯的把手，杯身印一排小杉树 ----------

function enamelMug(p: string[]) {
  const [body, rim, print] = p
  const g = new THREE.Group()
  const R0 = (y: number) => 3.75 + (y / 8.3) * 0.65
  g.add(tagMat(cup(4.4, 3.75, 8.4, 0.28, body, {}, 36), 'ceramic'), tagMat(torus(4.3, 0.26, rim, { y: 8.3, rx: PI / 2 }, PI * 2, [8, 36]), 'ceramic'), tagMat(torus(3.72, 0.14, rim, { y: 0.22, rx: PI / 2 }, PI * 2, [6, 36]), 'ceramic'))
  g.add(cyl(4.08, 4.08, 0.2, '#7a4f35', { y: 6.5 }, 32))
  // 把手：扁带子，断面是方的，上下两头贴住杯壁
  const path = smooth([[4.05, 7.1], [5.4, 7.35], [6.9, 6.6], [7.1, 4.9], [6.2, 3.2], [4.7, 2.2], [3.85, 1.9]], 22)
  const strap = path.map(([x, y], i) => { const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x, y, -(b[1] - a[1]) / l, (b[0] - a[0]) / l] })
  const outline = [...strap.map(([x, y, nx, ny]): V2 => [x + nx * 0.22, y + ny * 0.22]), ...[...strap].reverse().map(([x, y, nx, ny]): V2 => [x - nx * 0.22, y - ny * 0.22])]
  g.add(tagMat(outlineSlab(outline, 1.5, body, { bevel: 0.12 }), 'ceramic'))
  // 印花：前后各三棵小杉树 + 一条地平线
  const z = round(R0)
  for (const back of [false, true]) {
    const tree = (x: number, y: number, k: number): V2[] => [[-1, 0], [1, 0], [0.45, 0.9], [0.75, 0.9], [0, 2.4], [-0.75, 0.9], [-0.45, 0.9]].map(([u, v]): V2 => [x + u * k, y + v * k])
    g.add(decal(tree(-1.5, 2.8, 0.95), z, print, { back }), decal(tree(0.1, 2.8, 1.3), z, print, { back }), decal(tree(1.6, 2.8, 0.8), z, print, { back }), decal(cornerRing(5.4, 0.36, 0.16, 0, 2.3), z, print, { back }))
  }
  return g
}

// ---------- 圆肚杯：胖肚子双色釉，木盖搁在杯口，缺口里伸出一把木勺 ----------

function bellyMug(p: string[]) {
  const [glaze, dip, wood] = p
  const g = new THREE.Group()
  const prof = smooth([[2.9, 0.25], [3.9, 1], [4.55, 3], [4.6, 4.6], [4.2, 6.6], [3.85, 7.9], [3.9, 8.7]], 20)
  const radius = (y: number) => { for (let i = 1; i < prof.length; i++) if (prof[i][1] >= y) { const [a, b] = [prof[i - 1], prof[i]]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) } return prof[prof.length - 1][0] }
  g.add(tagMat(lathe([[0.001, 0.25], [2.4, 0.25], [2.5, 0], [2.9, 0], [2.9, 0.25], ...prof, [3.7, 8.86], [3.5, 8.7], [3.45, 7.9], [3.8, 6.6], [4.1, 4.6], [3.9, 2.6], [2.8, 0.9], [0.001, 0.7]], glaze, 36), 'ceramic'))
  // 下半截蘸的另一道釉：边沿微微起伏
  const n = 36
  const pos: number[] = []
  const idx: number[] = []
  const top = (a: number) => 3.7 + Math.sin(a * 3) * 0.22 + Math.sin(a * 5 + 1) * 0.12
  const rows = 7
  for (const k of range(rows + 1)) for (const i of range(n)) {
    const a = (i / n) * PI * 2
    const y = k === rows ? top(a) + 0.02 : 0.3 + ((top(a) - 0.3) * k) / (rows - 1)
    const r = radius(y) + (k === rows ? -0.1 : 0.1)
    pos.push(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  for (const k of range(rows)) for (const i of range(n)) { const j = (i + 1) % n; const [a, b, c, d] = [k * n + i, k * n + j, (k + 1) * n + i, (k + 1) * n + j]; idx.push(a, b, c, b, d, c) }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  g.add(tagMat(mesh(geo, dip), 'ceramic'))
  // 粗圆把手
  g.add(tagMat(cappedTube([[3.9, 6.9, 0], [5.6, 7.3, 0], [7.2, 6.3, 0], [7.4, 4.5, 0], [6.4, 2.9, 0], [4.3, 2.6, 0]], 0.62, glaze, { seg: 26, radial: 10 }), 'ceramic'))
  // 木盖：盖沿有个缺口卡勺子，上面一颗圆钮
  const notch = 0.42
  const lid = range(33).map((i): V2 => { const a = notch + 0.5 + (i / 32) * (PI * 2 - notch * 2); return [Math.cos(a) * 4.2, Math.sin(a) * 4.2] })
  const mid = 0.5
  lid.push([Math.cos(mid - 0.3) * 3, Math.sin(mid - 0.3) * 3], [Math.cos(mid) * 2.7, Math.sin(mid) * 2.7], [Math.cos(mid + 0.3) * 3, Math.sin(mid + 0.3) * 3])
  g.add(tagMat(outlineSlab(lid, 0.8, wood, { axis: 'y', at: 8.78, bevel: 0.15 }), 'wood'), tagMat(cyl(3.3, 3.3, 0.5, shade(wood, -0.06), { y: 8.36 }, 28), 'wood').translateX(-0.12))
  g.add(tagMat(cyl(0.5, 0.6, 0.5, wood, { y: 9.5 }, 12), 'wood'), tagMat(ball(0.85, wood, { y: 10.3 }, [1, 0.8, 1], [16, 10]), 'wood'))
  return { g, mid }
}
function bellyMugWithSpoon(p: string[]) {
  const { g, mid } = bellyMug(p)
  // 勺柄从缺口斜着伸出来（勺头在杯里）；slab 平放的 y 朝 -z，缺口在 (cos, -sin) 方向
  const [cx, cz] = [Math.cos(mid), Math.sin(mid)]
  const wood = shade(p[2], -0.1)
  g.add(tagMat(cappedTube([[cx * 1, 2.4, cz * 1], [cx * 3, 8.6, cz * 3], [cx * 3.9, 11.6, cz * 3.9], [cx * 4.5, 12.7, cz * 4.5]], 0.32, wood, { seg: 14, radial: 8 }), 'wood'))
  return g
}

// ---------- 泡沫洗手液：圆角方瓶，粗颈慕斯泵、扁平长嘴，正面一枚水滴标 ----------

function foamSoap(p: string[]) {
  const [bottle, pumpC, label] = p
  const g = new THREE.Group()
  const e = 5
  const rings: LoftRing[] = [[3.1, 3.1, 0, e], [3.45, 3.45, 0.35, e], [3.5, 3.5, 1.2, e], [3.5, 3.5, 9, e], [3.35, 3.35, 9.9, 4.4], [2.7, 2.7, 10.7, 3], [2.15, 2.15, 11, 2], [2.1, 2.1, 11.6, 2]]
  g.add(softLoft(rings, bottle, { bottom: true, top: true, seg: 40 }))
  const zf = (x: number) => 3.5 * (1 - Math.min(1, Math.abs(x) / 3.5) ** e) ** (1 / e)
  // 标签：正面大牌 + 水滴、背面小字
  g.add(decal(cornerRing(5, 6, 0.8, 0, 5), zf, label))
  const drop: V2[] = [...smooth([[0, 7.5], [0.35, 6.7], [1.05, 5.6], [1.1, 4.7], [0.6, 4], [0, 3.85]], 12), ...smooth([[0, 3.85], [-0.6, 4], [-1.1, 4.7], [-1.05, 5.6], [-0.35, 6.7], [0, 7.5]], 12).slice(1, -1)]
  g.add(decal(drop, zf, bottle, { lift: 0.26 }), decal(cornerRing(2.8, 0.4, 0.15, 0, 2.9), zf, shade(label, -0.28), { lift: 0.26 }))
  g.add(decal(cornerRing(4.4, 5, 0.6, 0, 5), zf, label, { back: true }), ...[6.4, 5.6, 4.8, 4].map((y, i) => decal(cornerRing(3.2 - (i % 2) * 0.8, 0.32, 0.12, 0, y), zf, shade(label, -0.28), { lift: 0.26, back: true })))
  // 泵：带竖纹的粗领、柱、上面一只扁圆按头带长嘴
  g.add(cyl(2.35, 2.35, 1.5, pumpC, { y: 11.3 }, 28), bakeMeshes(range(18).map((i) => { const a = (i / 18) * PI * 2; return box(0.24, 1.1, 0.24, pumpC, { x: Math.sin(a) * 2.34, y: 11.5, z: Math.cos(a) * 2.34, ry: a }) }), shade(pumpC, -0.1)))
  g.add(cyl(1.5, 1.9, 0.6, pumpC, { y: 12.7 }, 24), cyl(0.85, 0.85, 1.6, shade(pumpC, -0.08), { y: 13.2 }, 16))
  const arc = range(17).map((i): V2 => { const a = 0.5 * PI + 0.52 + (i / 16) * (PI * 2 - 1.04); return [Math.cos(a) * 1.9, Math.sin(a) * 1.9] })
  g.add(outlineSlab([...arc, [0.95, 3.6], [0.7, 4.1], [-0.7, 4.1], [-0.95, 3.6]], 1.5, pumpC, { axis: 'y', at: 14.6, bevel: 0.35, seg: 2 }), cyl(0.55, 0.45, 0.7, pumpC, { y: 14.1, z: 3.3 }, 12))
  return g
}

// ---------- 洗衣凝珠盒：透明桶里一粒粒双色凝珠，翻盖带按扣 ----------

function podTub(p: string[]) {
  const [lid, podA, podB] = p
  const g = new THREE.Group()
  const wall = '#b9d3dc'
  const oval = (w: number, d: number, r: number) => cornerRing(w, d, r, 0, 0, 7)
  // 底托（不透明，和盖子同色）+ 透明桶壁
  g.add(outlineSlab(oval(18.6, 11.6, 4.6), 1.6, lid, { axis: 'y', at: 0, bevel: 0.4, seg: 2 }))
  g.add(tagMat(rimGlass(softLoft([[9.2, 5.7, 1.4, 4], [9.2, 5.7, 5, 4], [9.2, 5.7, 9, 4], [9.2, 5.7, 12.8, 4]], wall, { seg: 48 }), wall, 0.26), 'glass'))
  g.add(tube(range(24).map((i): V3 => { const a = (i / 24) * PI * 2; const [c, s] = [Math.cos(a), Math.sin(a)]; return [9.2 * Math.sign(c) * Math.sqrt(Math.abs(c)), 1.7, 5.7 * Math.sign(s) * Math.sqrt(Math.abs(s))] }), 0.12, shade(wall, -0.2), { seg: 48, radial: 4, closed: true }))
  // 凝珠：靠着桶壁码三层半，中间一块同色的芯
  const pods: [number, number, number, number][] = []
  for (const k of range(4)) {
    const n = 12
    const ring = new THREE.CatmullRomCurve3(oval(13.8, 6.8, 2.6).map(([x, z]) => new THREE.Vector3(x, 0, z)), true)
    for (const i of range(n)) { const q = ring.getPointAt(((i + (k % 2) * 0.5) / n) % 1); pods.push([q.x, 2.75 + k * 2.2, q.z, i * 1.3 + k]) }
  }
  const pod = (c: string, dx: number, r: number, sq: number) => pods.map(([x, y, z, a]) => ball(r, c, { x: x + Math.cos(a) * dx, y: y + sq, z: z - Math.sin(a) * dx, ry: a }, [1, 0.72, 0.9], [8, 4]))
  g.add(tagMat(bakeMeshes(pod(podA, -0.5, 1.6, 0), podA), 'plastic'), tagMat(bakeMeshes(pod(podB, 0.62, 1.42, 0.12), podB), 'plastic'), outlineSlab(oval(11.4, 4.6, 1.8), 9.4, shade(podA, -0.06), { axis: 'y', at: 1.5, bevel: 0.6 }))
  // 盖：一圈裙边 + 微拱的顶，前面一只按扣，后面铰链
  g.add(outlineSlab(oval(19.4, 12.4, 5), 2.6, lid, { axis: 'y', at: 12.6, bevel: 0.7, seg: 2 }), outlineSlab(oval(15.6, 8.6, 3.6), 0.8, shade(lid, 0.05), { axis: 'y', at: 14.8, bevel: 0.3 }))
  g.add(rbox(4.6, 2.8, 0.9, shade(lid, -0.1), { y: 11.5, z: 6.2 }, 0.35), ...[-1, 1].map((s) => cylX(0.5, 3, shade(lid, -0.1), s * 3.4, 12.9, -6.3, 12)))
  // 盖顶一枚凝珠浮雕；桶身正面的标签
  g.add(ball(1.5, podA, { x: -0.6, y: 15.5 }, [1, 0.34, 0.95], [16, 8]), ball(1.3, podB, { x: 0.75, y: 15.56 }, [1, 0.36, 0.95], [16, 8]))
  g.add(rbox(9.6, 5, 0.3, C.white, { y: 4.4, z: 5.8 }, 0.1), rbox(9.6, 1.2, 0.2, lid, { y: 4.7, z: 5.96 }, 0.05), ball(1.05, podA, { x: -1.4, y: 7.5, z: 5.96 }, [1, 1, 0.16], [14, 6]), ball(0.9, podB, { x: 0, y: 7.5, z: 5.98 }, [1, 1, 0.18], [14, 6]), box(1.8, 0.4, 0.2, shade(C.white, -0.3), { x: 2.6, y: 7.6, z: 5.92 }), box(1.8, 0.4, 0.2, shade(C.white, -0.3), { x: 2.6, y: 6.8, z: 5.92 }))
  g.add(rbox(8, 4.4, 0.3, C.white, { y: 4.6, z: -5.8 }, 0.1), ...[7.7, 6.9, 6.1, 5.3].map((y, i) => box(6 - (i % 2) * 1.6, 0.34, 0.2, shade(C.white, -0.3), { y, z: -5.92 })))
  return g
}

// ---------- 补充装洗衣液：立得住的软袋，顶上一只旋盖嘴 ----------

function refillPouch(p: string[]) {
  const [bag, art, cap] = p
  const g = new THREE.Group()
  // 底下鼓、往上压扁成一道封边
  const rows: LoftRing[] = [[6.4, 4, 0, 3], [6.9, 4.5, 0.5, 3], [7.1, 4.6, 2.4, 2.9], [7.15, 4.3, 6, 2.7], [7.1, 3.8, 10, 2.5], [7.1, 3, 14, 2.4], [7.1, 2, 18, 2.4], [7.15, 1, 21, 2.6], [7.2, 0.4, 22.6, 4], [7.2, 0.32, 24, 5]]
  const sect = (y: number): LoftRing => { let i = 1; while (i < rows.length - 1 && rows[i][2] < y) i++; const [a, b] = [rows[i - 1], rows[i]]; const t = Math.min(1, Math.max(0, (y - a[2]) / (b[2] - a[2]))); return a.map((v, k) => v + (b[k] - v) * t) as LoftRing }
  g.add(softLoft(rows, bag, { bottom: true, top: true, seg: 44 }))
  const zf = (x: number, y: number) => { const [w, d, , e] = sect(y); return d * (1 - Math.min(1, Math.abs(x) / w) ** e) ** (1 / e) }
  // 封边的压纹、两侧的折边
  g.add(...[22.5, 23.3].map((y) => rbox(14.2, 0.24, 1, shade(bag, -0.1), { y }, 0.1)))
  // 正面：大圆底色 + 一叠毛巾 + 泡泡；背面：文字牌
  g.add(decal(disc(4.4, 0, 9.6, 28), zf, C.white, { lift: 0.12 }), decal(cornerRing(7.6, 2, 0.8, 0, 17), zf, C.white, { lift: 0.12 }), decal(cornerRing(5.4, 0.7, 0.3, 0, 17), zf, art, { lift: 0.24 }))
  for (const i of range(3)) g.add(decal(cornerRing(4.8 - i * 0.3, 1.25, 0.55, (i % 2) * 0.2, 7.4 + i * 1.4), zf, i % 2 ? shade(art, 0.14) : art, { lift: 0.24 }))
  for (const [x, y, r] of [[-2.3, 12.4, 0.75], [-0.6, 12.9, 0.5], [2.1, 12.2, 0.6], [5, 14.4, 0.7], [-5.2, 5, 0.8], [5.3, 4.6, 0.55]]) g.add(decal(disc(r, x, y, 14), zf, Math.abs(x) > 4 ? shade(bag, 0.12) : shade(bag, 0.04), { lift: 0.24 }))
  g.add(decal(cornerRing(9, 9, 1, 0, 9), zf, C.white, { lift: 0.12, back: true }), ...range(6).map((i) => decal(cornerRing(6.6 - (i % 3) * 1.1, 0.5, 0.2, 0, 11.9 - i * 1.15), zf, shade(C.white, -0.3), { lift: 0.24, back: true })))
  // 旋盖嘴：从封边中间出来
  g.add(rbox(4.6, 1.8, 1.5, cap, { y: 23.2 }, 0.5), cyl(1.05, 1.15, 1.6, C.white, { y: 24.6 }, 18), torus(1.15, 0.2, C.white, { y: 25.3, rx: PI / 2 }, PI * 2, [6, 20]), cyl(1.5, 1.6, 2, cap, { y: 25.7 }, 22), bakeMeshes(range(14).map((i) => { const a = (i / 14) * PI * 2; return box(0.2, 1.4, 0.2, cap, { x: Math.sin(a) * 1.54, y: 25.9, z: Math.cos(a) * 1.54, ry: a }) }), shade(cap, -0.1)))
  return g
}

// ---------- 直筒电饭煲：铁皮圆筒锅身、玻璃盖看得见饭，前面一块旋出来的开关座，拨杆 + 两盏灯 ----------

function drumCooker(p: string[]) {
  const [body, trim, dark] = p
  const g = new THREE.Group()
  g.add(cyl(10.4, 10, 1.4, dark, {}, 32))
  g.add(tagMat(lathe([[0.001, 1.2], [10.8, 1.2], [11.6, 1.9], [11.8, 3], [11.8, 14.8], [12.3, 15.4], [12.4, 16.2], [11.9, 16.6], [11.2, 16.4], [11, 15], [0.001, 15]], body, 40), 'metal'))
  g.add(tagMat(torus(11.85, 0.28, trim, { y: 3.4, rx: PI / 2 }, PI * 2, [6, 40]), 'metal'))
  // 饭：微微鼓起的一层，面上一粒粒
  g.add(lathe([[11, 14.8], [10.4, 15.6], [6, 16.2], [0.001, 16.4]], '#e6d8b4', 32))
  g.add(noOutline(bakeMeshes(range(46).map((i) => { const a = i * 2.4; const q = Math.sqrt((i + 0.5) / 46) * 10; return ball(0.42, '#fffdf5', { x: Math.cos(a) * q, y: 16.42 - (q / 10) ** 2 * 0.75, z: Math.sin(a) * q, ry: a * 3 }, [1.5, 0.7, 0.8], [6, 4]) }), '#fffdf5')))
  // 玻璃盖：铁圈边 + 拱顶 + 气孔 + 圆钮
  const gl = '#b4d0d8'
  g.add(tagMat(lathe([[11, 16.5], [11.7, 16.5], [11.8, 16.9], [11.6, 17.4], [11, 17.3], [11, 16.5]], STEEL, 40), 'metal'))
  g.add(tagMat(rimGlass(lathe([[11.1, 17.2], [10, 18.5], [7.4, 19.8], [4, 20.6], [0.001, 20.9]], gl, 40), gl, 0.34), 'glass'))
  g.add(cyl(2, 2.3, 0.5, STEEL, { y: 20.6 }, 22), cyl(0.9, 0.9, 0.9, dark, { y: 21 }, 14), puck(2.1, 1.9, dark, { y: 21.8 }), cyl(0.5, 0.5, 0.4, STEEL, { x: 5.6, y: 20 }, 12))
  // 两只黑胶木提耳
  for (const s of [-1, 1]) g.add(...[-1, 1].map((k) => rbox(2, 1.4, 1.4, STEEL, { x: s * 12.4, y: 11.9, z: k * 3.4 }, 0.3)), cappedTube([[s * 13, 12.6, -3.6], [s * 14.6, 12.7, -3.2], [s * 14.9, 12.7, 0], [s * 14.6, 12.7, 3.2], [s * 13, 12.6, 3.6]], 0.75, dark, { seg: 18, radial: 8, capSeg: [8, 6] }))
  // 开关座
  g.add(rbox(10.4, 8.4, 4.4, trim, { y: 2.6, z: 10.6 }, 1), rbox(8.6, 6.6, 0.5, dark, { y: 3.5, z: 12.8 }, 0.2))
  g.add(rbox(1.4, 3.4, 0.4, shade(dark, 0.14), { x: -2.4, y: 5.1, z: 13.1 }, 0.15), rbox(2.2, 1.2, 1.5, trim, { x: -2.4, y: 5.3, z: 13.5 }, 0.4))
  for (const [y, c] of [[8.1, '#ff8a5c'], [6, '#ffd45c']] as const) g.add(cylZ(0.62, 0.5, STEEL, 1.6, y, 13.1, 14), cylZ(0.42, 0.4, c, 1.6, y, 13.35, 12), box(1.6, 0.3, 0.2, shade(dark, 0.4), { x: 3.1, y: y - 0.15, z: 13.02 }))
  // 背面：铭牌、插座和电线
  g.add(rbox(5.4, 3.4, 0.6, '#d9dcdf', { x: 3.6, y: 8, z: -11.2 }, 0.1), ...[0, 1, 2].map((i) => box(3.8 - i * 0.8, 0.28, 0.2, '#8a8d93', { x: 3.6, y: 10.3 - i * 0.8, z: -11.55 })))
  g.add(rbox(3.4, 2.6, 2, dark, { x: -2.6, y: 3.4, z: -11.6 }, 0.4), cappedTube([[-2.6, 4.6, -12.4], [-3.4, 3.8, -13.2], [-5, 1.2, -13], [-6.4, 0.45, -11.4], [-6, 0.45, -7]], 0.4, dark, { seg: 20, radial: 6 }))
  return g
}

// ---------- 面包砧板：带柄的圆角木板，一条切开的乡村面包、三片面包、一把锯齿刀 ----------

function breadBoard(p: string[]) {
  const [wood, handle, cloth] = p
  const g = new THREE.Group()
  const T = 1.8
  const out: V2[] = [...smooth([[-13, 0], [-12.6, 6], [-9.8, 9], [0, 9.8], [8, 9.2], [11, 6.6], [12.6, 3.4], [15.4, 2.1]], 26), ...smooth([[20.2, 2], [21.8, 1.4], [22.4, 0]], 8)]
  const full: V2[] = [...out, ...out.slice(1, -1).reverse().map(([x, y]): V2 => [x, -y])]
  g.add(tagMat(outlineSlab(full, T, wood, { axis: 'y', at: 0, bevel: 0.35, seg: 2, holes: [disc(0.9, 20, 0, 16)] }), 'wood'))
  // 面包：横着的半条，左头圆、右边切口
  const crust = '#c4843f'
  const crumb = '#f3dcae'
  const loaf = at(-11.8, T + 2.9, -3.4, turn(at(0, 0, 0, lathe([[0.001, 0], [1.6, 0.15], [3, 1.4], [3.7, 3.8], [3.9, 7], [3.85, 10.4], [0.001, 10.4]], crust, 28), cyl(3.4, 3.4, 0.3, crumb, { y: 10.3 }, 28)), 0, 0, -PI / 2))
  loaf.scale.set(1, 0.92, 1.08)
  g.add(loaf)
  for (const i of range(3)) g.add(cappedTube([[-9.4 + i * 2.8, T + 5.4, -5.5], [-8.7 + i * 2.8, T + 6.32, -3.6], [-8 + i * 2.8, T + 5.7, -1.5]], 0.42, '#efd3a2', { seg: 10, radial: 6, capSeg: [6, 4] }))
  // 切下来的三片：一片斜靠着切口，两片平叠着
  const slice = () => at(0, 0, 0, outlineSlab(disc(3.75, 0, 0, 26, 3.4), 1, crust, { bevel: 0.15 }), ...[-1, 1].map((s) => outlineSlab(disc(3.3, 0, 0, 24, 2.95), 0.24, crumb, { at: s * 0.5, bevel: 0.04 })))
  g.add(at(1.1, T + 3.24, -3.3, turn(slice(), 0, PI / 2, 0).rotateX(-0.36)))
  g.add(at(7.2, T + 0.62, -3.2, turn(slice(), PI / 2, 0, 0)), at(8, T + 1.86, -2.4, turn(slice(), PI / 2, 0, 0.5)))
  // 面包屑
  for (const [x, z, k] of [[1.6, 2, 0.32], [4.2, 2.4, 0.25], [-1.6, 1.6, 0.28], [3.2, 1.2, 0.2], [-4.4, 2.2, 0.22]]) g.add(ball(k, crust, { x, y: T + k * 0.6, z }, undefined, [6, 4]))
  // 锯齿刀
  const saw: V2[] = [...range(27).map((i): V2 => [-10.4 + i * 0.5, i % 2 ? 0.26 : 0]), [3, 2.1], [-8.8, 2.1], [-10.2, 1.2]]
  g.add(at(0, 0, 6.4, outlineSlab(saw, 0.36, STEEL, { axis: 'y', at: T, bevel: 0.06 })), at(6.2, T, 5.2, tagMat(outlineSlab(cornerRing(7.6, 2.2, 0.9), 1.4, handle, { axis: 'y', bevel: 0.35 }), 'wood'), ...[-2, 0, 2].map((x) => cyl(0.32, 0.32, 0.2, STEEL, { x, y: 1.32 }, 10))))
  // 柄孔里穿的皮绳
  g.add(tagMat(cappedTube([[20, -0.0 + 2.05, 0.6], [21, 2.25, 1.9], [22.9, 1.1, 3], [23.3, 0.3, 4.6], [21.6, 0.28, 6], [19.4, 0.28, 5.2], [18.8, 0.9, 3], [19.4, 2.1, 1.3], [20, 2.05, 0.6]], 0.24, cloth, { seg: 40, radial: 5, closed: false, capSeg: [6, 4] }), 'leather'))
  return g
}

// ---------- 二合一平板本：平板架在背后的支撑板上，前面磁吸一块布面键盘盖，侧边吸着触控笔 ----------

function tablet2in1(p: string[]) {
  const [shellC, cover, accent] = p
  const g = new THREE.Group()
  const lean = 0.34
  // 键盘盖：布面板 + 键盘凹区 + 键帽 + 触控板
  g.add(tagMat(outlineSlab(cornerRing(28.6, 19.6, 1, 0, 8.8), 0.7, cover, { axis: 'y', bevel: 0.15 }), 'fabric'), rbox(27, 0.3, 10.2, shade(cover, -0.1), { y: 0.55, z: 7.4 }, 0.1))
  const keyC = shade(cover, 0.12)
  const keys: THREE.Mesh[] = []
  const rows: number[][] = [range(13).map(() => 1), [1.5, ...range(12).map(() => 1)], [1.8, ...range(10).map(() => 1), 1.75], [2.3, ...range(9).map(() => 1), 2.3], [1.2, 1.2, 1.2, 5.6, 1.2, 1.2, 1.2]]
  rows.forEach((r, k) => {
    const sum = r.reduce((a, b) => a + b, 0)
    const u = (26.4 - 0.26 * (r.length - 1)) / sum
    let x = -13.2
    for (const v of r) { keys.push(box(v * u, 0.34, 1.62, keyC, { x: x + (v * u) / 2, y: 0.8, z: 3.5 + k * 1.95 })); x += v * u + 0.26 }
  })
  g.add(tagMat(bakeMeshes(keys, keyC), 'plastic'), rbox(9.6, 0.24, 4.4, shade(cover, 0.06), { y: 0.6, z: 15.4 }, 0.1))
  // 平板：下沿卡在键盘盖后部的磁条里，往后仰
  g.add(rbox(27.4, 0.9, 1.5, shade(cover, -0.12), { y: 0.5, z: 0.4 }, 0.3))
  const pad = at(0, 1.1, 0.1)
  pad.rotation.x = -lean
  pad.add(tagMat(outlineSlab(cornerRing(28.6, 19.4, 1.5, 0, 9.7), 0.9, shellC, { bevel: 0.2, seg: 2 }), 'metal'), outlineSlab(cornerRing(27.8, 18.6, 1.2, 0, 9.7), 0.2, '#22242a', { at: 0.44, bevel: 0.03 }))
  pad.add(paintPanel(26, 16.6, `kn-2in1-${accent}`, (c, W, H) => {
    c.fillStyle = shade(accent, 0.22)
    c.fillRect(0, 0, W, H)
    // 桌面壁纸：几道起伏的山 + 太阳；下面一条任务栏，左边一扇便签窗
    c.fillStyle = '#fff3cf'
    c.beginPath()
    c.arc(W * 0.74, H * 0.32, H * 0.13, 0, PI * 2)
    c.fill()
    for (const [y, a, k] of [[0.58, 0.07, 0.1], [0.7, 0.06, 0], [0.82, 0.05, -0.12]]) {
      c.fillStyle = shade(accent, k)
      c.beginPath()
      c.moveTo(0, H)
      for (const i of range(41)) c.lineTo((i / 40) * W, H * (y + Math.sin(i * 0.22 + y * 20) * a))
      c.lineTo(W, H)
      c.fill()
    }
    c.fillStyle = '#ffffff'
    c.beginPath()
    c.roundRect(W * 0.08, H * 0.14, W * 0.34, H * 0.52, 8)
    c.fill()
    c.fillStyle = accent
    c.fillRect(W * 0.11, H * 0.2, W * 0.16, H * 0.045)
    c.fillStyle = '#b9bec6'
    for (const i of range(5)) c.fillRect(W * 0.11, H * (0.3 + i * 0.065), W * (0.27 - (i % 3) * 0.05), H * 0.022)
    c.fillStyle = 'rgba(255,255,255,0.85)'
    c.beginPath()
    c.roundRect(W * 0.3, H * 0.91, W * 0.4, H * 0.07, 6)
    c.fill()
    for (const i of range(6)) { c.fillStyle = i % 2 ? accent : shade(accent, -0.15); c.beginPath(); c.arc(W * (0.35 + i * 0.06), H * 0.945, H * 0.02, 0, PI * 2); c.fill() }
  }, { y: 1.4, z: 0.6 }, 0.55))
  pad.add(cylZ(0.18, 0.1, '#5c6270', 0, 18.6, 0.56, 10))
  // 背面：摄像头、扬声器缝；支撑板收进去的凹印
  pad.add(rbox(5, 1.7, 0.4, shade(shellC, -0.12), { x: 10.4, y: 16.4, z: -0.5 }, 0.18), ...[9.4, 11.2].map((x) => cylZ(0.55, 0.3, '#22242a', x, 17.25, -0.72, 14)), outlineSlab(cornerRing(26.4, 9.8, 0.8, 0, 5.3), 0.12, shade(shellC, -0.16), { at: -0.47, bevel: 0.02 }))
  // 触控笔吸在右侧
  pad.add(cyl(0.42, 0.42, 14.4, C.white, { x: 14.7, y: 2.6 }, 12), cyl(0.42, 0.14, 0.9, '#8a8d93', { x: 14.7, y: 1.7 }, 12), cyl(0.43, 0.43, 0.4, accent, { x: 14.7, y: 15.2 }, 12))
  g.add(pad)
  // 支撑板：从平板背后中腰斜撑到桌面
  const [hy, hz] = [1.1 + 10 * Math.cos(lean) + 0.62 * Math.sin(lean) * -1, 0.1 - 10 * Math.sin(lean) - 0.62 * Math.cos(lean)]
  const L = 10.8
  const fz = hz - Math.sqrt(L * L - (hy - 0.25) ** 2)
  g.add(tagMat(strutBox([0, hy, hz], [0, 0.25, fz], 26, 0.44, shade(shellC, -0.05), 0.15), 'metal'), cylX(0.42, 25, shade(shellC, -0.2), 0, hy, hz, 10))
  return g
}

// ---------- 卫生用品抽取盒：木盖收纳盒，下面开口一片片抽，侧面一条余量窗 ----------

function padDispenser(p: string[]) {
  const [body, wood, pad] = p
  const g = new THREE.Group()
  const [w, h, d] = [16.4, 13, 9.6]
  const slot: Hole[] = [{ kind: 'rect', x: 0, y: 4.4, w: 1.6, h: 6, r: 0.8 }]
  g.add(rbox(w, 0.7, d, body, {}, 0.25), holePanel(w, h - 0.6, 0.6, body, [{ kind: 'rect', x: 0, y: 0.4, w: 13.4, h: 3.4, r: 1.2 }], { y: 0.6, z: d / 2 - 0.3 }, 0.2, { seg: 6 }), rbox(w, h - 0.6, 0.6, body, { y: 0.6, z: -d / 2 + 0.3 }, 0.12))
  for (const s of [-1, 1]) g.add(holePanel(d - 1, h - 0.6, 0.6, body, slot, { x: s * (w / 2 - 0.35), y: 0.6, ry: (s * PI) / 2 }, 0.1, { seg: 6 }))
  // 一摞独立小包：最下面一片从开口探出来
  for (const i of range(5)) {
    const c = i % 2 ? shade(pad, 0.06) : pad
    const z = i === 0 ? 1.5 : 0
    const y = 0.6 + i * 2.2
    g.add(tagMat(rbox(12.4, 2.2, 8.2, c, { y, z }, 0.95), 'plastic'), rbox(3, 2.4, 8.4, C.white, { y: y - 0.1, z }, 1.05))
  }
  // 木盖：四周搭在盒沿上，中间一道凹槽拉手
  g.add(tagMat(outlineSlab(cornerRing(w + 0.6, d + 0.6, 0.8), 1.3, wood, { axis: 'y', at: h - 0.05, bevel: 0.3, seg: 2 }), 'wood'), tagMat(rbox(w - 1.6, 0.9, d - 1.6, shade(wood, -0.1), { y: h - 0.8 }, 0.2), 'wood'), tagMat(rbox(5.4, 1, 1.4, shade(wood, -0.08), { y: h + 1.05 }, 0.45), 'wood'))
  // 正面：一枝小花；背面：分隔线
  const zf = d / 2
  g.add(...range(5).map((i) => { const a = (i / 5) * PI * 2; const m = ball(0.75, pad, { x: Math.sin(a) * 0.95, y: 9 + Math.cos(a) * 0.95, z: zf + 0.02 }, [0.72, 1.05, 0.26], [10, 6]); m.rotation.z = -a; return m }), cylZ(0.45, 0.4, '#f0c95c', 0, 9, zf + 0.12, 12))
  g.add(cappedTube([[-3, 6.4, zf], [-1.6, 6.9, zf], [0, 7.9, zf]], 0.14, '#7fa580', { seg: 8, radial: 5, capSeg: [5, 4] }), ball(0.6, '#7fa580', { x: -2, y: 7.15, z: zf }, [1.1, 0.6, 0.3], [8, 5]))
  g.add(rbox(6, 3.2, 0.3, C.white, { y: 6.4, z: -zf - 0.05 }, 0.1), ...[8.7, 7.9, 7.1].map((y, i) => box(4.4 - (i % 2) * 1.2, 0.3, 0.2, shade(C.white, -0.3), { y, z: -zf - 0.2 })))
  return g
}

// ---------- 竖纹空调：整面竖向凹槽的面板，出风口上沿一道细边条，斜切的出风口里一片导风板 ----------

const AC = { w: 94, d: 22.6, h: 28.4, mount: 205 }
function flutedAircon(p: string[]) {
  const [body, panel, trim] = p
  const g = at(0, AC.mount, 0)
  const zb = -AC.d / 2
  // 机身（下前方斜切成出风口）+ 两头的侧脸
  g.add(sideSlab([[zb, 0.3], [zb, 27.8], [zb + 0.6, 28.2], [5.4, 28.2], [8.2, 27], [8.4, 9], [0.4, 0.3]], 90.4, body, 0, { bevel: 0.2 }))
  for (const s of [-1, 1]) g.add(sideSlab([[zb, 0], [zb, 28], [zb + 0.4, 28.4], [6, 28.4], [9.4, 26.8], [10, 24.4], [10, 9.6], [9.4, 6.6], [6.6, 2.4], [3, 0]], 2, body, s * 46, { bevel: 0.4 }))
  // 竖纹面板：一排半圆棱
  const n = 34
  const W = 90
  const half = W / 2 / n
  const face: V2[] = range(n).flatMap((i) => range(6).map((k): V2 => { const t = (k + 0.3) / 6; return [-W / 2 + (i + t) * half * 2, 9.2 + Math.sin(t * PI) * 0.95] }))
  g.add(outlineSlab([[-W / 2, 8], ...face, [W / 2, 8]].reverse() as V2[], 17.6, panel, { axis: 'y', at: 9.2, bevel: 0 }))
  g.add(rbox(W, 1.5, 2.6, panel, { y: 26.5, z: 8.3 }, 0.5), rbox(W, 1.3, 3.4, trim, { y: 8, z: 8.6 }, 0.4))
  // 出风口：斜面上的深色内腔、竖向风片、导风板
  const f = tiltFrame([0.7, 0.6], [8.4, 8.6])
  g.add(f.g)
  f.g.rotation.x = Math.atan2(8.4 - 0.7, 8.6 - 0.6)
  f.g.add(rbox(88, 9.4, 0.5, '#33363c', { y: 0.7, z: 0.1 }, 0.1), bakeMeshes(range(21).map((i) => box(0.3, 7.6, 1.1, '#54585f', { x: (i - 10) * 4.1, y: 1.6, z: 0.7 })), '#54585f'))
  const blade = at(0, 5.2, 2.2, rbox(87.4, 6, 0.8, body, { y: -3 }, 0.35), rbox(87.4, 0.5, 0.3, shade(body, -0.12), { y: -0.2, z: 0.4 }, 0.1))
  blade.rotation.x = -0.3
  f.g.add(blade, ...[-30, 0, 30].map((x) => rbox(1.2, 1.4, 2.4, shade(body, -0.16), { x, y: 4.4, z: 1.2 }, 0.3)))
  // 边条上的指示灯；顶上的进风格栅
  for (const [i, c] of ['#9fe3cf', '#ffd98a'].entries()) g.add(noOutline(cylZ(0.32, 0.3, c, 40 + i * 1.6, 8.65, 10.32, 10)))
  g.add(rbox(84, 0.3, 11.4, '#4a4e55', { y: 27.95, z: -2.6 }, 0.1), bakeMeshes(range(9).map((i) => box(84, 0.5, 0.55, body, { y: 27.9, z: -7.8 + i * 1.3 })), shade(body, -0.06)))
  return g
}

// ---------- 锻铁托架毛巾杆：两只椭圆墙座伸出弯钩，托着一根木杆，杆头两只圆球 ----------

const RAIL = { w: 59.6, d: 7, mount: 100, y: 3.1, z: 1.7, r: 1 }
function ironRail(p: string[]) {
  const [wood, iron] = p
  const g = at(0, RAIL.mount, 0)
  const zb = -RAIL.d / 2
  for (const s of [-1, 1]) {
    const x = s * 25
    g.add(tagMat(at(x, 4.1, zb + 0.4, outlineSlab(disc(1.9, 0, 0, 24, 4.1), 0.8, iron, { bevel: 0.25, seg: 2 }), ...[-2.7, 2.7].map((y) => cylZ(0.55, 0.5, shade(iron, 0.14), 0, y, 0.45, 12))), 'metal'))
    // 弯钩：从墙座上半截伸出去，绕到杆底托住，末端往上卷一点
    g.add(tagMat(cappedTube([[x, 5, zb + 0.6], [x, 5.1, -1.4], [x, 4, -0.3], [x, 2.4, 0.2], [x, 1.65, 1.5], [x, 2.1, 2.9], [x, 3.4, 3.1]], 0.46, iron, { seg: 26, radial: 8 }), 'metal'))
  }
  g.add(tagMat(cylX(RAIL.r, 55, wood, 0, RAIL.y, RAIL.z, 18), 'wood'))
  for (const s of [-1, 1]) g.add(tagMat(at(s * 27.4, RAIL.y, RAIL.z, turn(lathe([[0.001, 0], [1.25, 0], [1.35, 0.35], [0.8, 0.7], [1.15, 1.1], [1.3, 1.6], [1, 2.1], [0.001, 2.4]], wood, 16), 0, 0, s * -PI / 2)), 'wood'))
  return g
}

// ---------- 热泵干衣机：大圆门能开，筒里架着一层平烘架；上面旋钮 + 水盒抽手，下面热交换器盖板 ----------

const DR = { w: 60, d: 57, h: 85, cy: 45, r: 21.4, zf: 28.5 }
function heatPumpDryer(p: string[]) {
  const [body, ring, accent] = p
  const g = new THREE.Group()
  const { cy, zf } = DR
  const drum = '#c9cdd2'
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(2.2, 2.4, 2.2, INK, { x: sx * 24, z: sz * 22 }, 14))
  // 外壳：两侧、背、顶、底；正面是带圆洞的板
  for (const s of [-1, 1]) g.add(rbox(2, 81, 56.6, body, { x: s * 29, y: 2, z: -0.2 }, 0.8))
  g.add(rbox(57, 80.6, 1.6, shade(body, -0.05), { y: 2.2, z: -27.6 }, 0.3), rbox(57, 2, 54, shade(body, -0.1), { y: 2, z: 0 }, 0.3), rbox(DR.w, 2.8, DR.d, body, { y: DR.h - 2.8 }, 1.1))
  g.add(rearPanel(53, 74, 'dryer', body, -28.4, 5))
  g.add(holePanel(58.4, 56.4, 2, body, [{ kind: 'circle', x: 0, y: cy - 16.2, r: 20.6 }], { y: 16.2, z: zf - 1.2 }, 1, { seg: 24 }))
  // 操作面板
  g.add(rbox(58.4, 9.8, 2, shade(body, 0.03), { y: 72.6, z: zf - 1.2 }, 0.5), rbox(17, 7, 1, shade(body, -0.05), { x: -18.6, y: 74, z: zf - 0.4 }, 0.4), rbox(9, 1.8, 0.6, shade(body, -0.32), { x: -18.6, y: 74.8, z: zf }, 0.25))
  g.add(cylZ(3.2, 0.8, shade(ring, 0.1), 0, 77.5, zf + 0.1, 28), cylZ(2.6, 1.8, ring, 0, 77.5, zf + 0.7, 28), box(0.4, 1.4, 0.2, accent, { y: 78.2, z: zf + 1.6 }))
  g.add(rbox(15, 4.6, 0.6, '#23262b', { x: 16.6, y: 75.2, z: zf - 0.1 }, 0.3), noOutline(bakeMeshes([[-4.6, 1.3], [-3, 1.3], [-0.8, 1.3], [0.8, 1.3]].map(([x, w]) => box(w, 2.2, 0.2, '#9fe3cf', { x: 16.6 + x, y: 76.4, z: zf + 0.2 })), '#9fe3cf')), ...[20.4, 22.4].map((x) => cylZ(0.5, 0.3, accent, x, 77.5, zf + 0.22, 12)))
  // 下面：热交换器盖板 + 进风格栅
  g.add(rbox(58.4, 11.6, 2, body, { y: 4.4, z: zf - 1.2 }, 0.5), rbox(26, 8.6, 0.9, shade(body, -0.05), { x: 14, y: 5.8, z: zf - 0.4 }, 0.3), rbox(7, 1.4, 0.6, shade(body, -0.32), { x: 14, y: 12, z: zf }, 0.25), rbox(24, 7.4, 0.6, shade(body, -0.3), { x: -14.6, y: 6.4, z: zf - 0.3 }, 0.2), bakeMeshes(range(9).map((i) => box(24, 0.42, 0.6, body, { x: -14.6, y: 6.7 + i * 0.82, z: zf - 0.02 })), body))
  // 滚筒：筒壁、后盖、口圈、三条提升筋
  const tub = (pts: V2[], c: string) => at(0, cy, 0, turn(lathe(pts, c, 40), PI / 2, 0, 0))
  g.add(tagMat(tub([[0.001, -21], [22.6, -21], [22.6, 23], [21.4, 23], [21.4, -19.8], [0.001, -19.8]], drum), 'metal'), tub([[20.2, 25.6], [22, 25.6], [22.6, 22.6], [21.2, 22.6], [20.2, 25.6]], INK))
  g.add(...[PI / 2, PI / 2 + (PI * 2) / 3, PI / 2 + (PI * 4) / 3].map((a) => at(Math.cos(a) * 20.4, cy + Math.sin(a) * 20.4, 1, turn(rbox(2.6, 4.4, 38, shade(drum, 0.06), { y: -2.2 }, 1.1), 0, 0, a))))
  g.add(tagMat(bakeMeshes([5, 11, 16].flatMap((r) => range(r + 1).map((i) => { const a = (i / (r + 1)) * PI * 2; return cylZ(0.55, 0.3, INK, Math.cos(a) * r, cy + Math.sin(a) * r, -19.75, 8) })), shade(drum, -0.3)), 'metal'))
  // 平烘架：两根横档搭在筒壁上，中间一排细条
  const ry = 29.3
  for (const z of [-15, 17]) g.add(rbox(29.2, 1, 1.6, C.white, { y: ry, z }, 0.3))
  g.add(...[-1, 1].map((s) => rbox(1.4, 1, 33, C.white, { x: s * 14, y: ry, z: 1 }, 0.3)), bakeMeshes(range(11).map((i) => box(1.3, 0.8, 31, C.white, { x: (i - 5) * 2.3, y: ry + 0.2, z: 1 })), C.white))
  // 圆门：外圈 + 深色玻璃 + 里面的鼓碗 + 侧边把手；铰链在左
  const dz = zf - 0.1
  const lit = (pts: V2[], c: string, seg = 44) => at(0, cy, dz, turn(lathe(pts, c, seg), PI / 2, 0, 0))
  const gl = '#8fa6b4'
  const door: THREE.Object3D[] = [
    tagMat(lit([[17.2, 0], [23.4, 0], [24, 0.6], [24, 1.8], [22.6, 3.2], [18.6, 3.4], [17.2, 2.6], [17.2, 0]], ring), 'plastic'),
    lit([[16.9, 2.2], [18.2, 3.2], [18.4, 3.62], [17.6, 3.62], [16.9, 2.2]], accent),
    tagMat(rimGlass(lit([[0.001, 3.3], [8, 3.2], [14, 2.8], [17.4, 2.2]].reverse() as V2[], gl), gl, 0.34), 'glass'),
    tagMat(rimGlass(lit([[17.4, 0.2], [16.4, -2.6], [13, -4], [0.001, -4.4]].reverse() as V2[], gl), gl, 0.22), 'glass'),
    rbox(2.6, 9, 1.4, shade(ring, -0.16), { x: 21.4, y: cy - 4.5, z: dz + 3 }, 0.6),
  ]
  g.add(...[-6, 6].map((y) => rbox(2.2, 3.4, 1.2, STEEL, { x: -25.2, y: cy + y - 1.7, z: zf - 0.1 }, 0.3)))
  const d = swingDoor(door, -24.4, dz + 0.1, 'left', (95 * PI) / 180)
  g.add(d)
  return g
}

// ---------- 素材表 ----------

const WRAP_PALS: Pal[] = [
  ['nordic', [N.white, N.sage, N.mustard]],
  ['japanese', [J.washi, J.shu, '#8c6a4a']],
  ['cute', [C.white, C.sakura, C.pink]],
  ['modern', [M.light, M.char, M.white]],
  ['retro', [R.cream, R.teal, R.orange]],
]
const ROPE_PALS: Pal[] = [
  ['nordic', [N.linen, '#a9b3b8', C.white]],
  ['cute', ['#f7e6d2', C.pink, C.white]],
  ['japanese', ['#dcc79a', '#6e7f96', J.washi]],
  ['modern', ['#a4a6aa', '#54565c', M.white]],
  ['farmhouse', ['#e3d8c4', '#7c93a8', C.white]],
]
const ENAMEL_PALS: Pal[] = [
  ['nordic', [N.white, '#3f5a78', '#5d7f6a']],
  ['cute', [C.mint, C.white, C.white]],
  ['retro', [R.cream, R.red, R.teal]],
  ['farmhouse', ['#f1ece2', '#34465e', '#9e3b2f']],
  ['modern', [M.char, M.silver, M.white]],
]
const BELLY_PALS: Pal[] = [
  ['nordic', [N.white, N.blue, N.oak]],
  ['cute', [C.sakura, '#f59db2', C.woodL]],
  ['japanese', ['#e6dcc6', '#5d6f7c', J.wood]],
  ['retro', [R.mustard, '#a8683a', '#c99a62']],
  ['modern', [M.light, '#5a5d63', M.walnut]],
]
const FOAM_PALS: Pal[] = [
  ['cute', [C.sky, C.white, C.white]],
  ['nordic', [N.sage, N.white, N.white]],
  ['modern', [M.char, M.black, M.light]],
  ['japanese', ['#9fae8c', J.sumi, J.washi]],
  ['retro', ['#b8743c', R.cream, R.cream]],
]
const POD_PALS: Pal[] = [
  ['modern', ['#3f6fb5', '#6fb1ec', '#ff9d5c']],
  ['cute', [C.pink, '#c7a7ee', '#ff9ab4']],
  ['nordic', ['#7f9f8d', '#9fc4d6', '#f0d889']],
  ['retro', [R.orange, '#4fa8a0', R.mustard]],
]
const POUCH_PALS: Pal[] = [
  ['cute', [C.sky, '#ff9ab4', '#5d9fd6']],
  ['nordic', ['#a9bfa3', '#7a98ad', '#66806b']],
  ['modern', ['#6f86b8', '#4d5f86', M.white]],
  ['retro', [R.mustard, R.teal, R.orange]],
]
const DRUM_PALS: Pal[] = [
  ['retro', [R.cream, R.red, '#3b3634']],
  ['retro', ['#8fc0b6', '#f3ead2', '#3b3634']],
  ['cute', [C.sakura, C.white, '#8a5a68']],
  ['nordic', [N.white, N.sage, '#4b4f52']],
  ['modern', [M.silver, '#6a6d73', M.black]],
]
const BREAD_PALS: Pal[] = [
  ['nordic', [N.oak, '#8a6444', '#8d5f3e']],
  ['farmhouse', ['#a77848', '#5c4030', '#4a3a30']],
  ['japanese', [J.hinoki, J.dark, '#7a4a34']],
  ['modern', [M.walnut, M.black, M.char]],
]
const TAB_PALS: Pal[] = [
  ['modern', ['#a9adb3', '#4a4d55', '#5f8fc4']],
  ['modern', ['#3d3f44', '#2f3136', '#8a7fd0']],
  ['nordic', ['#d9d6cd', '#8f9ea9', '#7fa58f']],
  ['cute', ['#f3d3dc', '#f0a9bb', '#d9708f']],
]
const PADBOX_PALS: Pal[] = [
  ['cute', [C.white, C.woodL, C.pink]],
  ['nordic', [N.white, N.oak, N.sage]],
  ['japanese', ['#e4dcc8', J.wood, '#d99a8c']],
  ['modern', [M.light, M.walnut, '#9aa4c0']],
  ['retro', [R.cream, R.caramel, R.orange]],
]
const FLUTE_PALS: Pal[] = [
  ['modern', [M.white, '#e4e4e1', M.silver]],
  ['nordic', [N.white, N.oakL, N.oak]],
  ['classic', [CL.ivory, CL.cream, CL.gold]],
  ['chinese', [CN.ivory, '#8a5a40', CN.brass]],
  ['japanese', ['#efe8d6', J.hinoki, J.dark]],
]
const IRON_PALS: Pal[] = [
  ['farmhouse', [F.oak, F.iron]],
  ['industrial', [I.walnut, I.iron]],
  ['classic', ['#8a6446', '#b08f55']],
  ['japanese', [J.hinoki, J.sumi]],
  ['nordic', [N.oakL, '#6f757a']],
]
const DRYER_PALS: Pal[] = [
  ['modern', [M.white, '#4a4d55', '#7fc4e0']],
  ['modern', ['#5a5d63', '#2f3136', '#ffb35c']],
  ['nordic', [N.white, '#c9c3b6', '#d9b98c']],
  ['cute', [C.white, C.sakura, C.pink]],
  ['retro', [R.cream, R.teal, R.orange]],
]
const PLA = ['plastic', 'plastic', 'plastic'] as const

export const KITCHEN_GAPS: AssetDef[] = [
  define('kn-tp-wrapped', '纸包卷纸', 'toiletry', [22.4, 11, 20.9], WRAP_PALS, fitBuild(wrappedRolls), { ...PROP, type: 'toilet-paper', tags: ['toilet-shelf-ok', 'wet-supply'], mats: ['paper', 'paper', 'paper'] }),
  define('kn-tp-basket', '棉绳篮卷纸', 'toiletry', [24.9, 14.2, 22], ROPE_PALS, fitBuild(ropeBasketRolls), { ...PROP, type: 'toilet-paper', tags: ['toilet-shelf-ok', 'wet-supply'], mats: ['fabric', 'fabric', 'paper'] }),
  define('kn-mug-enamel', '搪瓷杯', 'kitchenware', [12, 9.2, 8.6], ENAMEL_PALS, fitBuild(enamelMug), { ...PROP, type: 'mug', tags: ['cup', 'kitchen-shelf-ok', 'kitchenware'], mats: ['ceramic', 'ceramic', 'ceramic'] }),
  define('kn-mug-belly', '木盖圆肚杯', 'kitchenware', [12.6, 9.4, 13], BELLY_PALS, fitBuild(bellyMugWithSpoon), { ...PROP, type: 'mug', tags: ['cup', 'kitchen-shelf-ok', 'kitchenware'], mats: ['ceramic', 'ceramic', 'wood'] }),
  define('kn-soap-foam', '方瓶泡沫洗手液', 'toiletry', [7, 7.9, 16.1], FOAM_PALS, fitBuild(foamSoap), { ...PROP, type: 'hand-soap', tags: ['wet-supply'], mats: [...PLA] }),
  define('kn-pods', '洗衣凝珠盒', 'toiletry', [19.4, 13.4, 16.1], POD_PALS, fitBuild(podTub), { ...PROP, type: 'detergent', tags: ['laundry-supply', 'multi-ok', 'wet-supply'], mats: [...PLA] }),
  define('kn-refill', '补充装洗衣液', 'toiletry', [14.4, 9.2, 27.7], POUCH_PALS, fitBuild(refillPouch), { ...PROP, type: 'detergent', tags: ['laundry-supply', 'multi-ok', 'wet-supply'], mats: [...PLA] }),
  define('kn-rice-drum', '直筒玻璃盖电饭煲', 'kitchenware', [31.3, 27.8, 23.7], DRUM_PALS, fitBuild(drumCooker), { ...PROP, type: 'rice-cooker', tags: ['kitchenware'], mats: ['metal', 'metal', 'plastic'] }),
  define('kn-board-bread', '面包砧板', 'kitchenware', [36.6, 19.7, 8.5], BREAD_PALS, fitBuild(breadBoard), { ...PROP, type: 'cutting-board', tags: ['decor', 'kitchenware'], mats: ['wood', 'wood', 'leather'] }),
  define('kn-laptop-2in1', '二合一平板本', 'tabletop', [29.4, 26.5, 19.5], TAB_PALS, fitBuild(tablet2in1), { ...PROP, type: 'laptop', tags: ['open-laptop'], mats: ['metal', 'fabric', 'plastic'] }),
  define('kn-pad-box', '木盖抽取收纳盒', 'toiletry', [17, 11, 15], PADBOX_PALS, fitBuild(padDispenser), { ...PROP, type: 'sanitary', tags: ['personal-care', 'wet-supply'], sizeLabel: '卫生用品', mats: ['plastic', 'wood', 'plastic'] }),
  define('kn-aircon-fluted', '壁挂空调', 'appliance', [AC.w, AC.d, AC.h], FLUTE_PALS, flutedAircon, { type: 'aircon', sizeLabel: '竖纹面板', mount: AC.mount, mats: ['plastic', null, 'metal'] }),
  define('kn-rail-iron', '锻铁毛巾杆', 'storage', [RAIL.w, RAIL.d, 8.2], IRON_PALS, ironRail, { type: 'towel-rail', tags: ['multi-ok', 'towel-bar'], mount: RAIL.mount, mats: ['wood', 'metal'], surfaces: [{ y: RAIL.mount + RAIL.y + RAIL.r + 0.5, kind: 'hook', h: RAIL.mount, shape: [rectPoly(-22, RAIL.z - 1.7, 22, RAIL.z + 1.3)] }] }),
  fronted(4.2, 'kn-dryer', '热泵干衣机', 'appliance', [DR.w, DR.d, DR.h], DRYER_PALS, heatPumpDryer, { type: 'dryer', tags: ['appliance', 'multi-ok'], sizeLabel: '圆门热泵款', limit: { scope: 'house', max: 1, group: 'dryer' }, mats: [...PLA], surface: DR.h, surfaceShape: [rectPoly(-28.5, -27, 28.5, 27)], surfaces: [{ y: 30.3, h: 26, inside: true, shape: [rectPoly(-13.4, -14.6, 13.4, 16.6)] }], openable: true }),
]
