// 各地风格的主力家具（wh- 前缀）：昭和木框沙发、镀铬边餐桌椅、皮带铁架沙发、铁管床、格子电视柜、圆角柜、卷盖书桌……
// 复古、工业、和风这几种风格以前多是通用款换色，这里补各自的专属造型；新中式、欧式、乡村补第二款。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cup, cyl, rbox, shade, torus } from '../toon'
import { C, carcass, drawerBox, drawerLevel, hangingPipe, hingedDoor, pipeHook, rectPoly, slab, type AssetDef, type Poly, type SurfaceDef } from '../kit'
import { duvet, pillowMesh } from '../bedding'
import { slideDoor, swingDoor } from '../cabinetKit'
import { PI, bakeMeshes, bentPipe, cappedTube, cylX, cylZ, fitBuild, mesh, noOutline, rod3, sideSlab, strutBox, type V2, type V3 } from '../geo'
import { CL, CN, F, I, J, M, N, R, define, fronted, type Pal } from '../packkit'

const CHROME = '#ccd1d6'
const BRASS = '#c9a25a'
const INK = '#2e3036'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 挪到位的小组合 */
function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  g.position.set(x, y, z)
  return g
}

// ---------- 放样 ----------

/** 一圈圈截面放样成封闭的实体：每圈点数相同、首尾相接，两头各封一个平面 */
function loft(rings: V3[][], color: string) {
  const m = rings[0].length
  const pos = rings.flat(2)
  const idx: number[] = []
  for (let i = 0; i + 1 < rings.length; i++)
    for (let j = 0; j < m; j++) {
      const a = i * m + j
      const b = i * m + ((j + 1) % m)
      idx.push(a, b, b + m, a, b + m, a + m)
    }
  // 封口的点另存一份：法线不和侧面平均，端面是平的
  for (const [ring, flip] of [
    [rings[0], true],
    [rings[rings.length - 1], false],
  ] as const) {
    const base = pos.length / 3
    pos.push(...ring.flat())
    // 端面凹进去的轮廓（驼峰靠背）不能从中心扇形展开：投到跨度最小的轴以外的两轴上做三角剖分
    const span = [0, 1, 2].map((k) => Math.max(...ring.map((q) => q[k])) - Math.min(...ring.map((q) => q[k])))
    const drop = span.indexOf(Math.min(...span))
    const [ka, kb] = [0, 1, 2].filter((k) => k !== drop)
    const flat = ring.map((q) => new THREE.Vector2(q[ka], q[kb]))
    const ccw = !THREE.ShapeUtils.isClockWise(flat)
    // 剖分出来的三角形都是逆时针；侧面按 (a, b) 沿圈走，圈是顺时针的话要反过来
    for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
      const [a, b, c] = t.map((v) => base + v)
      idx.push(...(flip === ccw ? [b, a, c] : [a, b, c]))
    }
  }
  // 截面的绕向随调用方：体积为负就整个翻面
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

/** 多边形逐点往里收 k（负数往外放）：平滑的曲线轮廓用 */
function insetPoly(poly: Poly, k: number): Poly {
  const n = poly.length
  const area = poly.reduce((s, q, i) => s + q[0] * poly[(i + 1) % n][1] - poly[(i + 1) % n][0] * q[1], 0)
  const sg = area > 0 ? 1 : -1
  return poly.map((q, i): [number, number] => {
    const a = poly[(i + n - 1) % n]
    const b = poly[(i + 1) % n]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const l = Math.hypot(dx, dy) || 1
    return [q[0] - (dy / l) * k * sg, q[1] + (dx / l) * k * sg]
  })
}

/** 圆角矩形轮廓 */
function roundRect(w: number, d: number, r: number, n = 6): Poly {
  return ([[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const).flatMap(([sx, sz, q]) =>
    range(n + 1).map((i): [number, number] => {
      const a = (q + i / n) * (PI / 2)
      return [sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r]
    }),
  )
}

/** 软垫：轮廓任意，厚 h，上下边倒圆 r，面上微微鼓 crown。axis 'y' 平放（底面在 y0），'z' 竖放（轮廓的第二维朝上，从 y0 往前鼓） */
function pad(poly: Poly, y0: number, h: number, r: number, color: string, crown = 1, axis: 'y' | 'z' = 'y') {
  const ring = (inset: number, t: number): V3[] => insetPoly(poly, inset).map(([a, b]): V3 => (axis === 'y' ? [a, t, b] : [a, b, t]))
  const rings: V3[][] = []
  for (const i of range(4)) rings.push(ring(r * (1 - Math.sin((i / 3) * (PI / 2))), y0 + r * (1 - Math.cos((i / 3) * (PI / 2)))))
  for (const i of range(4)) rings.push(ring(r * (1 - Math.cos((i / 3) * (PI / 2))), y0 + h - r + r * Math.sin((i / 3) * (PI / 2))))
  if (crown > 0) for (const [k, c] of [[2, 0.55], [3.4, 1]]) rings.push(ring(r * k, y0 + h + crown * c))
  return loft(rings, color)
}

/** 横向弯着的靠背板：宽 w、高 h、厚 t，中间比两头往后 bow；底边在 y = 0 */
function bowPad(w: number, h: number, t: number, bow: number, color: string, r = Math.min(t / 2 - 0.1, 2)) {
  const n = 12
  const sec = (k: number): [number, number][] => roundRect(h - k * 2, t - k * 2, Math.max(0.1, r - k * 0.6), 3).map(([a, b]) => [a + h / 2, b])
  const rings: V3[][] = []
  const put = (x: number, k: number) => rings.push(sec(k).map(([y, z]): V3 => [x, y, z + bow * (x / (w / 2)) ** 2]))
  put(-w / 2, r * 0.8)
  put(-w / 2 + r * 0.3, r * 0.3)
  for (const i of range(n + 1)) put(-w / 2 + r + ((w - r * 2) * i) / n, 0)
  put(w / 2 - r * 0.3, r * 0.3)
  put(w / 2, r * 0.8)
  return loft(rings, color)
}

/** 弯腿：一串 [往外偏多少, 高度, 半径]，沿 (dx, dz) 方向往外弯 */
function sweptLeg(pts: V3[], dx: number, dz: number, color: string, seg = 12) {
  const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)))
  return loft(
    c.getPoints(pts.length * 2).map((q) => range(seg).map((i): V3 => [dx * q.x + Math.cos((i / seg) * PI * 2) * q.z, q.y, dz * q.x + Math.sin((i / seg) * PI * 2) * q.z])),
    color,
  )
}

// ---------- 昭和木框沙发：外撇的木腿、桨形扁扶手、一排圆棂的靠背；分体坐垫钉扣，靠背顶上搭白色钩花巾 ----------

/** 钩花巾的侧面轮廓：沿靠垫顶（圆角 4.6）的外皮走一圈，厚 0.5 */
const LACE: V2[] = (() => {
  const arc = (r: number): V2[] => [
    ...range(7).map((i): V2 => [8.9 + Math.cos((i / 6) * (PI / 2)) * r, 50.8 + Math.sin((i / 6) * (PI / 2)) * r]),
    ...range(7).map((i): V2 => [6.1 - Math.sin((i / 6) * (PI / 2)) * r, 50.8 + Math.cos((i / 6) * (PI / 2)) * r]),
  ]
  const [out, inn] = [arc(5.2), arc(4.5)]
  return [[14.1, 38.6], ...out, [0.9, 48.4], [1.3, 48.4], ...inn.reverse(), [13.4, 38.6]]
})()
function showaSofa(p: string[]) {
  const [cushion, wood, lace] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.06)
  for (const s of [-1, 1]) {
    const x = s * 83
    g.add(strutBox([x, 0, 34], [x, 55.4, 27], 4, 5, wood, 1.4), strutBox([x, 0, -37], [x, 55.4, -28], 4, 5, wood, 1.4))
    g.add(strutBox([x, 27.6, 29.6], [x, 24.4, -31.6], 3, 5.6, dk, 0.8))
    g.add(sideSlab([[-36, 54.4], [-10, 55], [18, 55.6], [36, 56], [38, 57.4], [36, 58.8], [18, 58.4], [-10, 57.8], [-35, 57.2], [-37, 55.8]], 8.6, wood, s * 83, { bevel: 0.8, bevelSeg: 2 }))
  }
  // 坐框：前后横档 + 中间一根承重的档和中腿
  g.add(rbox(163.4, 6, 3, wood, { y: 24.6, z: 28 }, 0.8), rbox(163.4, 6, 3, dk, { y: 21.6, z: -28 }, 0.8))
  g.add(strutBox([0, 25.4, 27], [0, 23, -27], 5, 4, dk, 0.8), cyl(2, 1.5, 24.4, wood, { z: 24 }, 14), cyl(2, 1.5, 22.6, wood, { z: -24 }, 14))
  const seat = at(0, 29.4, 0)
  seat.rotation.x = -0.055
  seat.add(rbox(162, 1.6, 57, dk, { y: -1.2 }, 0.4))
  for (const i of [-1, 0, 1]) {
    seat.add(rbox(53.4, 13, 60, cushion, { x: i * 53.8, y: 0.3, z: 4.4 }, 4))
    for (const [bx, bz] of [[-12, 8], [12, 8], [-12, 22], [12, 22]]) seat.add(ball(1.3, shade(cushion, -0.12), { x: i * 53.8 + bx, y: 13.3, z: bz }, [1, 0.45, 1], [12, 8]))
  }
  g.add(seat)
  // 靠背：上下档之间一排圆棂，三只软垫靠在前面
  const back = at(0, 27, -26.4)
  back.rotation.x = -0.24
  back.add(rbox(167, 6.4, 3.2, wood, { y: 47 }, 1.4), rbox(163, 5, 3, dk, { y: 2 }, 0.8))
  back.add(...range(20).map((i) => cyl(0.95, 0.95, 41, wood, { x: -76 + i * 8, y: 6.4 }, 10)))
  for (const i of [-1, 0, 1]) {
    const x = i * 53.8
    back.add(rbox(53.4, 40, 12, cushion, { x, y: 15.4, z: 7.5 }, 4.6))
    for (const bx of [-12, 12]) back.add(ball(1.3, shade(cushion, -0.12), { x: x + bx, y: 29, z: 13.5 }, [1, 1, 0.45], [12, 8]))
    // 钩花巾：一整片贴着垫子顶搭过去，前沿一排小圆弧
    back.add(sideSlab(LACE, 34, lace, x, { bevel: 0.1 }))
    back.add(noOutline(bakeMeshes(range(8).map((k) => cylZ(2.1, 0.45, lace, x - 14.9 + k * 4.26, 38.9, 13.75, 14)), lace)))
  }
  g.add(back)
  return g
}

// ---------- 镀铬边餐桌：层压面板嵌在三道棱的镀铬边里，面上散着回旋镖花纹；两头各一对并排的弯管腿 ----------

function dinerTable(p: string[]) {
  const [top, apron, fleck] = p
  const g = new THREE.Group()
  const [w, d] = [120, 76]
  const o = roundRect(w, d, 10)
  for (const y of [70.6, 72, 73.4]) g.add(slab(o, 1.2, CHROME, y))
  g.add(slab(insetPoly(o, 0.5), 3.4, shade(CHROME, -0.16), 71), slab(insetPoly(o, 0.9), 1.4, top, 73.6))
  // 回旋镖：两种颜色，散落的方向各不相同
  const boom = (x: number, z: number, a: number, k: number) => {
    const q = ([[-3, -1.2], [0, 1.3], [3, -1.2], [2.5, -1.8], [0, 0.1], [-2.5, -1.8]] as Poly).map(([u, v]): [number, number] => [x + (u * Math.cos(a) - v * Math.sin(a)) * k, z + (u * Math.sin(a) + v * Math.cos(a)) * k])
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(q.map(([u, v]) => new THREE.Vector2(u, -v))), { depth: 0.12, bevelEnabled: false })
    return mesh(geo.rotateX(-PI / 2).translate(0, 74.95, 0), fleck)
  }
  const spots = range(28).map((i) => [((i % 7) - 3) * 15.6 + Math.sin(i * 5.1) * 4, (Math.floor(i / 7) - 1.5) * 16.4 + Math.cos(i * 3.7) * 4, i * 2.1, 1.15 + (i % 3) * 0.3])
  for (const [j, c] of [fleck, apron].entries()) g.add(bakeMeshes(spots.filter((_, i) => i % 2 === j).map(([x, z, a, k]) => boom(x, z, a, k)), c))
  // 裙边：漆色钢板，角上收圆
  g.add(slab(roundRect(w - 13, d - 13, 7), 5.8, apron, 65))
  for (const s of [-1, 1]) {
    for (const x of [44, 49.4]) g.add(bentPipe([[s * (x + 2.6), 1.2, -31], [s * x, 63.6, -25], [s * x, 63.6, 25], [s * (x + 2.6), 1.2, 31]], 1.4, CHROME, 8, false, 12))
    for (const z of [-1, 1]) {
      g.add(rbox(9.6, 1.4, 3.8, INK, { x: s * 49.3, z: z * 31 }, 0.6))
      for (const y of [16, 40]) g.add(cylX(0.8, 5.2, CHROME, s * (46.7 + 2.6 * (1 - y / 63.6)), y, z * (31 - (6 * y) / 63.6), 10))
    }
    g.add(rbox(8, 2, 44, shade(CHROME, -0.12), { x: s * 46.7, y: 63.6 }, 0.6))
  }
  return g
}

// ---------- 镀铬管餐椅：一根弯管从前腿、坐面一路折上靠背；坐垫镶铬边，靠背中间一道拼色、顶上带提手 ----------

function dinerChair(p: string[]) {
  const [seat, stripe] = p
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    const x = s * 18.4
    g.add(bentPipe([[x, 1, 20], [x, 38.4, 17.6], [x, 38.4, -16.4], [s * 17.6, 81, -26.4]], 1.25, CHROME, 7, true, 12))
    g.add(bentPipe([[x, 1, -25], [x, 37, -12.6]], 1.25, CHROME, 0, false, 12))
    for (const z of [20, -25]) g.add(cyl(1.5, 1.7, 2.4, INK, { x, z }, 12))
  }
  g.add(cylX(0.9, 36.8, CHROME, 0, 15.6, -20.2, 10), cylX(0.9, 36.8, CHROME, 0, 15.6, 19.1, 10), cylX(0.9, 36.8, CHROME, 0, 37.6, -8, 10), cylX(0.9, 36.8, CHROME, 0, 37.6, 12, 10))
  const o = roundRect(43, 41, 8)
  g.add(slab(o, 2.6, CHROME, 39.4).translateZ(1), pad(insetPoly(o, 0.4), 41.8, 5, 2.2, seat, 0.8).translateZ(1))
  // 靠背：夹在两根管子前面，微微往后弯
  const back = at(0, 53, -18.4)
  back.rotation.x = -0.231
  const bow = bowPad(41, 25, 5.2, 2.4, seat, 2.2)
  back.add(bow.translateZ(0.6), bowPad(13, 25.3, 5.5, 0.24, stripe, 2.2).translateZ(0.6))
  g.add(back)
  // 顶上的提手
  g.add(bentPipe([[-17.6, 81, -26.4], [-9, 84, -27.4], [9, 84, -27.4], [17.6, 81, -26.4]], 1.1, CHROME, 4, false, 12))
  return g
}

// ---------- 皮带铁架沙发：方管焊的长方框，靠背和两侧用宽皮带绷着，皮垫搁在上面，两头各一只皮圆枕 ----------

function strapSofa(p: string[]) {
  const [leather, iron, strap] = p
  const g = new THREE.Group()
  const [W, D] = [188, 82]
  const x = W / 2 - 2
  const zf = D / 2 - 2
  const buckle = (bx: number, y: number, z: number, ry = 0) => at(bx, y, z, rbox(6.6, 4.8, 0.5, BRASS, { y: -2.4 }, 0.2), rbox(4.6, 2.8, 0.7, strap, { y: -1.4 }, 0.2)).rotateY(ry)
  for (const s of [-1, 1]) {
    for (const [z, h] of [[zf, 58], [-zf, 70]]) g.add(rbox(4, h, 4, iron, { x: s * x, z }, 0.5), rbox(5.6, 1, 5.6, shade(iron, -0.05), { x: s * x, z }, 0.4))
    g.add(rbox(4, 4, D - 7.8, iron, { x: s * x, y: 54 }, 0.5), rbox(4, 4, D - 7.8, iron, { x: s * x, y: 22 }, 0.5))
    // 扶手：两条竖皮带兜着上下横管
    for (const z of [-17, 17]) {
      g.add(rbox(4.9, 0.5, 9, strap, { x: s * x, y: 57.9, z }, 0.2), rbox(4.9, 0.5, 9, strap, { x: s * x, y: 21.6, z }, 0.2))
      for (const k of [-1, 1]) g.add(rbox(0.5, 36.4, 9, strap, { x: s * x + k * 2.25, y: 21.8, z }, 0.2))
      g.add(buckle(s * (x + 2.6), 40, z, PI / 2))
    }
  }
  for (const z of [-zf, zf]) g.add(rbox(W - 7.8, 4, 4, iron, { y: 22, z }, 0.5))
  g.add(rbox(W - 7.8, 4, 4, iron, { y: 66, z: -zf }, 0.5), rbox(4, 4, D - 7.8, iron, { y: 22 }, 0.5), rbox(4, 40.2, 4, iron, { y: 25.9, z: -zf }, 0.5))
  for (const z of [-zf, zf]) g.add(rbox(4, 22.2, 4, iron, { z }, 0.5), rbox(5.6, 1, 5.6, shade(iron, -0.05), { z }, 0.4))
  // 靠背：六条宽皮带绕过上下横管
  for (const i of range(6)) {
    const bx = [-76, -46, -16, 16, 46, 76][i]
    g.add(rbox(11, 48.6, 0.5, strap, { x: bx, y: 21.7, z: -zf - 2.25 }, 0.2), box(11, 48.6, 0.5, strap, { x: bx, y: 21.7, z: -zf + 2.25 }))
    g.add(rbox(11, 0.5, 4.9, strap, { x: bx, y: 69.9, z: -zf }, 0.2), rbox(11, 0.5, 4.9, strap, { x: bx, y: 21.6, z: -zf }, 0.2), buckle(bx, 58, -zf - 2.6))
  }
  // 坐面：铁框上一层板条，两块皮坐垫、两块靠垫（中间一道缝线、钉扣）
  g.add(...range(7).map((i) => rbox(W - 8.6, 1.4, 7, shade(strap, -0.05), { y: 25.8, z: -30 + i * 10 }, 0.4)))
  const seam = shade(leather, -0.14)
  for (const s of [-1, 1]) {
    const cx = s * 45.4
    g.add(rbox(90.4, 15, 71, leather, { x: cx, y: 27, z: 3 }, 4.4), rbox(90.7, 0.6, 71.3, seam, { x: cx, y: 34.2, z: 3 }, 0.25))
    const b = at(cx, 41, -25.4, rbox(90, 38, 15, leather, {}, 5.4), rbox(90.3, 37.4, 0.6, seam, { y: 0.4 }, 0.25))
    b.rotation.x = -0.2
    for (const bx of [-24, 0, 24]) b.add(ball(1.5, seam, { x: bx, y: 21, z: 7.4 }, [1, 1, 0.5], [12, 8]))
    g.add(b)
    // 圆枕：靠着扶手，两道皮带箍
    g.add(cylZ(8.6, 40, leather, s * 81, 50.2, 10, 24), ...[-18.6, 18.6].map((z) => cylZ(8.9, 1.2, seam, s * 81, 50.2, 10 + z, 24)), ...[-9, 9].map((z) => cylZ(8.9, 2.6, strap, s * 81, 50.2, 10 + z, 24)))
  }
  return g
}

// ---------- 路易式双人长椅：驼峰形的雕花木框靠背，前后都包软面；弯腿、开放式扶手带肘垫，坐框正中一朵贝壳 ----------

/** 靠背轮廓（右半边），从底边中点往上 */
const LOUIS: Poly = (() => {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(58, 0)
  s.bezierCurveTo(63, 8, 70, 20, 68, 34)
  s.bezierCurveTo(66, 45, 54, 47, 44, 44)
  s.bezierCurveTo(30, 40, 20, 54, 0, 55)
  const r = s.getPoints(9).map((q): [number, number] => [q.x, q.y])
  return [...r.slice(1), ...r.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])]
})()
function louisSettee(p: string[]) {
  const [fabric, wood, gold] = p
  const g = new THREE.Group()
  // 弯腿：前三后两
  const leg: V3[] = [[0, 31, 4.2], [2, 26, 4.1], [2.6, 20, 3.2], [0.8, 11, 1.9], [0, 5, 1.6], [1, 2, 2.2], [1.6, 0, 2.2]]
  for (const [x, z, dx, dz] of [[-62, 24, -0.7, 0.7], [62, 24, 0.7, 0.7], [0, 29, 0, 1], [-58, -26, -0.5, -0.8], [58, -26, 0.5, -0.8]]) {
    const l = sweptLeg(leg, dx, dz, wood)
    l.position.set(x, 0, z)
    g.add(l)
  }
  // 坐框：前沿外鼓、两头收圆
  const seat: Poly = [...range(17).map((i): [number, number] => { const t = -1 + i / 8; return [t * 66, 27 + 6 * Math.cos((t * PI) / 2) ** 0.8 - 5 * t ** 8] }), [68.6, 14], [67, -10], [62, -30], [-62, -30], [-67, -10], [-68.6, 14]]
  g.add(slab(seat, 7.4, wood, 30), slab(insetPoly(seat, -0.7), 1.2, gold, 35.8), pad(insetPoly(seat, 1.4), 37.2, 9, 3.4, fabric, 1.6))
  // 贝壳雕花：前沿正中
  const shell = at(0, 31.2, 32.6, ...range(5).map((i) => { const m = ball(1.3, gold, { y: 2.2 }, [0.8, 2.4, 0.8], [10, 8]); return at(0, 0, 0, m).rotateZ((i - 2) * -0.5) }), ball(1.3, gold, { z: 0.4 }, [1.2, 1, 1], [10, 8]))
  g.add(shell)
  // 靠背
  const back = at(0, 39, -26)
  back.rotation.x = -0.13
  const ring = (k: number, z: number) => insetPoly(LOUIS, k).map(([x, y]): V3 => [x, y, z])
  back.add(loft([ring(1.2, -2.4), ring(0, -1.4), ring(0, 1.4), ring(1.2, 2.4)], wood))
  back.add(pad(insetPoly(LOUIS, 5), 2.1, 4.4, 2, fabric, 1.4, 'z'), loft([ring(5, -2.2), ring(5, -3), ring(6, -3.4)], fabric))
  // 软面四周一圈金钉、顶上一朵小雕花
  const line = insetPoly(LOUIS, 3.4)
  back.add(cappedTube(line.map(([x, y]): V3 => [x, y, 2.4]), 0.45, gold, { seg: line.length * 2, radial: 6, closed: true }))
  back.add(...[-1, 0, 1].map((i) => at(0, 51.6, 2.6, ball(1.5, gold, { y: 2.6 }, [0.9, 2, 0.8], [10, 8])).rotateZ(-i * 0.75)), ball(1.6, gold, { y: 52, z: 3 }, undefined, [12, 8]))
  g.add(back)
  // 扶手：从靠背两肩弯出来，前端卷着落到坐框上，中间一只肘垫
  for (const s of [-1, 1]) {
    g.add(cappedTube([[s * 66.6, 66, -28.6], [s * 68.6, 65, -18], [s * 69.4, 62.4, -4], [s * 70, 62.6, 8], [s * 70, 60, 13], [s * 69, 55.6, 11.4], [s * 67.4, 48, 7], [s * 66, 36, 11]], 2, wood, { seg: 36, radial: 10 }))
    g.add(rbox(5.6, 3.6, 19, fabric, { x: s * 69.2, y: 63.2, z: -6, rx: 0.05 }, 1.7), ball(2.5, gold, { x: s * 70, y: 61, z: 12.6 }, undefined, [14, 10]))
  }
  return g
}

// ---------- 铺床 ----------

/** 床垫、枕头、被子：床垫宽 mw、长 ml、厚 mh，底面 y，床头端 z0。被子顶面高 = y + mh + 4 */
function linen(g: THREE.Group, o: { mw: number; ml: number; mh: number; y: number; z0: number; duvet: string; sheet: string; drop: number; seed: number }) {
  const top = o.y + o.mh
  const over = 3.4
  g.add(rbox(o.mw, o.mh, o.ml, o.sheet, { y: o.y, z: o.z0 + o.ml / 2 }, 5))
  const pw = (o.mw - 14) / 2 - 4
  for (const s of [-1, 1]) g.add(pillowMesh(pw, 14, 40, C.white, { x: (s * (pw + 6)) / 2, y: top - 1, z: o.z0 + 25, rx: -0.3 }))
  const zs = o.z0 + 55
  const z1 = o.z0 + o.ml + over
  g.add(duvet({ w: o.mw + over * 2, len: z1 - zs, top: top + 4, z1, drop: o.drop, sway: 0.5, color: o.duvet, seed: o.seed }))
  g.add(pillowMesh(o.mw + over * 2 + 0.4, 5, 18, shade(o.duvet, 0.08), { y: top + 2.5, z: zs + 9 }, 0.5))
}

// ---------- 铁管床：法兰底座、三通接头拼的水管架，床头床尾用螺栓固定旧木板；床面是搁在侧管上的板条 ----------

const PI_BED = { w: 154.8, d: 214, h: 107, x: 73, z: 102.6, mw: 138, ml: 188, mh: 20, y: 31, z0: -96.6 }
function pipeBed(p: string[]) {
  const [cover, sheet, iron, wood] = p
  const g = new THREE.Group()
  const { x, z } = PI_BED
  const r = 2.1
  const tee = shade(iron, 0.05)
  const flange = (fx: number, fz: number) => g.add(cyl(4.4, 4.4, 0.9, tee, { x: fx, z: fz }, 20), cyl(2.9, 2.9, 2.6, tee, { x: fx, y: 0.8, z: fz }, 16), ...[0, 1, 2, 3].map((k) => cyl(0.6, 0.6, 0.4, shade(iron, 0.12), { x: fx + Math.cos(k * 1.57 + 0.78) * 3.5, y: 0.85, z: fz + Math.sin(k * 1.57 + 0.78) * 3.5 }, 8)))
  for (const [zz, top, mid] of [[-z, 104, 46], [z, 58, 34]]) {
    for (const s of [-1, 1]) {
      flange(s * x, zz)
      g.add(cyl(r, r, top, iron, { x: s * x, z: zz }, 16), ball(2.95, tee, { x: s * x, y: top, z: zz }, undefined, [16, 12]))
      // 三通：竖管上一圈粗接头，朝横管那边伸出一截
      for (const y of [27, mid]) g.add(cyl(2.9, 2.9, 5.4, tee, { x: s * x, y: y - 2.7, z: zz }, 16))
      for (const y of [mid, top]) g.add(cylX(2.9, 3.4, tee, s * (x - 3.6), y, zz, 16))
      g.add(cylZ(2.9, 3.4, tee, s * x, 27, zz - Math.sign(zz) * 3.6, 16))
    }
    for (const y of [mid, top]) g.add(cylX(r, x * 2, iron, 0, y, zz, 16))
    g.add(cyl(r, r, top - mid, iron, { y: mid, z: zz }, 16), ...[mid, top].map((y) => cylX(2.9, 6, tee, 0, y, zz, 16)))
    // 旧木板：床头四块、床尾两块，颜色深浅不一，朝里钉在管子上
    const n = zz < 0 ? 4 : 2
    const zp = zz - Math.sign(zz) * 3.3
    for (const i of range(n)) {
      const bh = (top - mid - 4) / n
      const y = mid + 2 + i * bh
      g.add(rbox(136 - (i % 2) * 1.6, bh - 0.5, 2.6, shade(wood, [0, -0.05, 0.04, -0.02][i]), { y, z: zp }, 0.5))
      for (const bx of [-0.9, 0.9]) g.add(cylZ(1, 0.6, shade(iron, 0.12), bx * 3, y + bh / 2, zp - Math.sign(zz) * 1.5, 10))
    }
  }
  // 侧管、板条、中间一根撑脚
  for (const s of [-1, 1]) g.add(cylZ(r, z * 2, iron, s * x, 27, 0, 16))
  for (const i of range(13)) g.add(rbox(150, 2, 8, shade(wood, -0.06), { y: 29, z: -90 + i * 15 }, 0.5))
  g.add(cylX(r, x * 2, iron, 0, 27, 0, 16), ...[-1, 1].map((s) => cylZ(2.9, 6, tee, s * x, 27, 0, 16)), cyl(r, r, 27, iron, {}, 16), cylX(2.9, 6, tee, 0, 27, 0, 16))
  flange(0, 0)
  linen(g, { mw: PI_BED.mw, ml: PI_BED.ml, mh: PI_BED.mh, y: PI_BED.y, z0: PI_BED.z0, duvet: cover, sheet, drop: 11, seed: 5 })
  return g
}

// ---------- 昭和床头柜床：床头是一只带搁格的矮柜，正中嵌着收音机和钟，上面绗缝皮革靠板、两只锥形小壁灯；床尾圆角矮板 ----------

const SW = { w: 150, d: 216, h: 98, hd: 25, shelf: 72, mw: 138, ml: 184, mh: 20, y: 30 }
const SW_Z = -SW.d / 2
function showaBed(p: string[]) {
  const [cover, sheet, wood, vinyl] = p
  const g = new THREE.Group()
  const zc = SW_Z + SW.hd / 2
  const dk = shade(wood, -0.08)
  // 床头柜：两侧板、背板、顶板；下半截封板，上面三格
  for (const s of [-1, 1]) g.add(rbox(2.4, SW.shelf - 1.8, SW.hd, wood, { x: s * (SW.w / 2 - 1.2), z: zc }, 0.6))
  g.add(rbox(SW.w - 4.6, SW.shelf - 2, 1.6, dk, { z: SW_Z + 0.9 }, 0.3), rbox(SW.w, 2, SW.hd + 0.8, wood, { y: SW.shelf - 2, z: zc + 0.4 }, 0.7))
  g.add(rbox(SW.w - 4.6, 2, SW.hd - 1.6, wood, { y: 53, z: zc + 0.6 }, 0.4), rbox(SW.w - 4.6, 53.2, 1.8, wood, { z: SW_Z + SW.hd - 1.4 }, 0.3))
  for (const s of [-1, 1]) g.add(rbox(1.8, 15.2, SW.hd - 2.4, wood, { x: s * 22, y: 54.9, z: zc + 0.8 }, 0.3))
  // 收音机：布网喇叭、刻度窗、两只旋钮，右边一只圆钟
  const zf = SW_Z + SW.hd - 2.6
  g.add(rbox(42.4, 15, 14, dk, { y: 54.9, z: zf - 7 }, 0.5), rbox(16, 10.6, 0.6, C.cream, { x: -11, y: 57.2, z: zf + 0.1 }, 0.25))
  g.add(bakeMeshes(range(7).map((i) => box(15, 0.35, 0.2, dk, { x: -11, y: 58.4 + i * 1.3, z: zf + 0.45 })), dk))
  g.add(rbox(9, 3.4, 0.6, C.cream, { x: 3.8, y: 63.4, z: zf + 0.1 }, 0.2), box(0.35, 2.6, 0.2, '#c8473a', { x: 5, y: 63.8, z: zf + 0.45 }), ...[1.2, 6.4].map((x) => cylZ(1.4, 1.6, BRASS, x, 59.4, zf + 0.6, 16)))
  g.add(cylZ(5.2, 1.2, BRASS, 15, 62.4, zf + 0.3, 28), cylZ(4.5, 0.4, C.white, 15, 62.4, zf + 0.9, 28), box(0.45, 3.2, 0.15, INK, { x: 15, y: 62.3, z: zf + 1.15 }), box(2.6, 0.45, 0.15, INK, { x: 16.1, y: 62.2, z: zf + 1.16 }))
  // 靠板：木框里两排绗缝的皮面，钉扣压在交点上
  g.add(rbox(SW.w - 8, 26, 2.4, wood, { y: SW.shelf - 0.2, z: SW_Z + 1.8 }, 1.2))
  for (const i of range(6)) for (const j of [0, 1]) g.add(rbox(21.6, 10.6, 3, vinyl, { x: (i - 2.5) * 21.8, y: SW.shelf + 2.2 + j * 10.8, z: SW_Z + 3.7 }, 1.4))
  for (const i of range(5)) g.add(ball(1, BRASS, { x: (i - 2) * 21.8, y: SW.shelf + 12.9, z: SW_Z + 4.6 }, [1, 1, 0.6], [10, 8]))
  // 小壁灯：黄铜座、短臂、锥形罩朝下
  for (const s of [-1, 1]) {
    const x = s * 54.5
    g.add(cylZ(2, 1.2, BRASS, x, SW.shelf + 18, SW_Z + 5.6, 16), rod3([x, SW.shelf + 18, SW_Z + 5.8], [x, SW.shelf + 19.6, SW_Z + 13], 0.6, BRASS, 8))
    const sh = at(x, SW.shelf + 19.4, SW_Z + 13.2, cup(1.6, 4.6, 7.6, 0.4, sheet, { y: -7.4 }, 20), cyl(1.7, 1.7, 1, BRASS, { y: -0.4 }, 16), ball(1.6, C.cream, { y: -4.6 }, undefined, [12, 8]), cyl(0.7, 0.7, 3, BRASS, { y: -3.2 }, 8))
    sh.rotation.x = -0.35
    g.add(sh)
  }
  // 床架：侧板、床尾矮板、床板；床尾两只锥脚、中间一条承重
  const z0 = SW_Z + SW.hd + 0.4
  const z1 = SW.d / 2
  const len = z1 - z0
  for (const s of [-1, 1]) g.add(rbox(3, 15, len - 2, wood, { x: s * (SW.w / 2 - 2.6), y: 18, z: z0 + len / 2 - 1 }, 0.8), cyl(2.6, 1.6, 18.4, dk, { x: s * 64, z: z1 - 6 }, 16), cyl(1.7, 1.6, 2.4, BRASS, { x: s * 64, z: z1 - 6 }, 16))
  g.add(rbox(SW.w, 28, 3.4, wood, { y: 18, z: z1 - 1.7 }, 1.6), rbox(SW.w - 16, 1, 0.8, BRASS, { y: 40, z: z1 - 0.3 }, 0.3))
  g.add(rbox(SW.w - 7.6, 2, len - 2.6, dk, { y: 28.2, z: z0 + len / 2 - 1.2 }, 0.4), rbox(5, 10.4, len - 6, dk, { y: 18, z: z0 + len / 2 - 1 }, 0.5), cyl(2.2, 2.2, 18.2, dk, { z: 20 }, 14))
  linen(g, { mw: SW.mw, ml: SW.ml, mh: SW.mh, y: SW.y, z0: z0 + 0.4, duvet: cover, sheet, drop: 10, seed: 9 })
  return g
}

// ---------- 铁网门电视柜：铸铁脚轮托着铁皮柜身，厚木板台面；两头铁网门，中间开放格，侧面交叉扁铁加铆钉 ----------

const MT = { w: 150, d: 40, h: 54, base: 13, body: 37.4, part: 27, shelf: 31.4 }
function meshTv(p: string[]) {
  const [wood, iron, acc] = p
  const g = new THREE.Group()
  const zb = -MT.d / 2
  const bd = MT.d - 1.6
  const zc = zb + bd / 2
  const y0 = MT.base
  for (const s of [-1, 1]) {
    g.add(rbox(1.4, MT.body, bd, iron, { x: s * (MT.w / 2 - 1.1), y: y0, z: zc }, 0.3), rbox(1.4, MT.body - 2.6, bd - 1.4, iron, { x: s * MT.part, y: y0 + 1.3, z: zc + 0.6 }, 0.3))
    // 侧面的交叉扁铁
    const x = s * (MT.w / 2 - 0.3)
    for (const k of [-1, 1]) g.add(strutBox([x, y0 + 2.4, zc - k * 15], [x, y0 + MT.body - 2.4, zc + k * 15], 0.5 + (k > 0 ? 0.24 : 0), 2.6, shade(iron, 0.08), 0.2))
    for (const [ky, kz] of [[2.6, -15], [2.6, 15], [MT.body - 2.6, -15], [MT.body - 2.6, 15], [MT.body / 2, 0]]) g.add(ball(0.75, acc, { x: s * (MT.w / 2 + 0.05), y: y0 + ky, z: zc + kz }, undefined, [8, 6]))
  }
  g.add(rbox(MT.w - 3.4, 1.4, bd - 0.4, iron, { y: y0, z: zc - 0.1 }, 0.3), rbox(MT.w - 3.4, 1.4, bd - 0.4, iron, { y: y0 + MT.body - 1.4, z: zc - 0.1 }, 0.3), rbox(MT.w - 3.4, MT.body - 2.4, 1.2, shade(iron, -0.04), { y: y0 + 1.2, z: zb + 0.8 }, 0.3))
  for (const [x, w] of [[0, MT.part * 2 - 1.2], [-50.4, 45.8], [50.4, 45.8]]) g.add(rbox(w, 1.4, bd - 1.8, wood, { x, y: MT.shelf - 1.4, z: zc + 0.4 }, 0.3))
  // 台面：两块厚木板拼的，木头两端箍铁皮
  for (const k of [-1, 1]) g.add(rbox(MT.w, 3.4, MT.d / 2 - 0.1, k > 0 ? wood : shade(wood, -0.03), { y: MT.h - 3.4, z: (k * MT.d) / 4 }, 0.7))
  for (const s of [-1, 1]) g.add(rbox(3, 3.7, MT.d + 0.3, iron, { x: s * (MT.w / 2 - 1.4), y: MT.h - 3.6, z: 0.15 }, 0.4))
  // 脚轮
  for (const sx of [-1, 1]) for (const z of [zc - 12.6, zc + 12.6]) {
    const x = sx * 63
    g.add(rbox(8, 1, 7, iron, { x, y: y0 - 0.9, z }, 0.3), cyl(1.6, 1.6, 2, acc, { x, y: y0 - 2.6, z }, 12), rbox(1, 8, 4, iron, { x: x - 2.4, y: 4, z }, 0.3), rbox(1, 8, 4, iron, { x: x + 2.4, y: 4, z }, 0.3), rbox(5.8, 1, 4, iron, { x, y: y0 - 2.8, z }, 0.3))
    g.add(cylX(5, 2.6, shade(iron, 0.1), x, 5, z, 24), cylX(3, 3, acc, x, 5, z, 18), cylX(0.7, 6.4, acc, x, 5, z, 10))
  }
  // 铁网门：扁铁框 + 方格网，门边一只小扳手
  const net = (w: number, h: number) => {
    const b = 2.6
    const nx = Math.round((w - b * 2) / 3)
    const ny = Math.round((h - b * 2) / 3)
    const bars = [...range(nx - 1).map((i) => box(0.35, h - b * 2 + 0.6, 0.3, iron, { x: -w / 2 + b + ((i + 1) * (w - b * 2)) / nx, y: b - 0.3 })), ...range(ny - 1).map((i) => box(w - b * 2 + 0.6, 0.35, 0.3, iron, { y: b + ((i + 1) * (h - b * 2)) / ny - 0.17, z: 0.28 }))]
    return [...[-1, 1].map((s) => rbox(b, h, 1.4, iron, { x: s * (w / 2 - b / 2) }, 0.3)), rbox(w - b * 2 + 0.2, b, 1.4, iron, {}, 0.3), rbox(w - b * 2 + 0.2, b, 1.4, iron, { y: h - b }, 0.3), bakeMeshes(bars, shade(iron, 0.12))]
  }
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-MT.w / 2 + 0.4, -MT.part - 0.7] : [MT.part + 0.7, MT.w / 2 - 0.4]
    g.add(hingedDoor({ x0, x1, y0, y1: y0 + MT.body, z: MT.d / 2, hinge: s < 0 ? 'left' : 'right', color: iron, panel: net, knob: acc, th: 1.4 }))
  }
  return g
}
const MT_SURFS: SurfaceDef[] = [MT.base + 1.4, MT.shelf].flatMap((y, i): SurfaceDef[] => {
  const h = i ? 17 : 14.8
  return [
    { y, h, shape: [rectPoly(-25.8, -17.8, 25.8, 16.4)] },
    { y, h, inside: true, glass: true, shape: [rectPoly(-72.4, -17.8, -28.4, 16.4), rectPoly(28.4, -17.8, 72.4, 16.4)] },
  ]
})

// ---------- 贯木餐桌：两头各两根方柱，横贯木穿过柱子、长贯木穿过两头，出头的地方打楔子；台面三块厚板拼，接缝嵌蝶形榫 ----------

function nukiTable(p: string[]) {
  const [wood, key] = p
  const g = new THREE.Group()
  const [w, d, h] = [150, 82, 72]
  const dk = shade(wood, -0.05)
  for (const i of [-1, 0, 1]) g.add(rbox(w, 4, d / 3 - 0.12, [dk, wood, shade(wood, 0.03)][i + 1], { y: h - 4, z: (i * d) / 3 }, 0.8))
  // 蝶形榫：两头宽、中间窄，横跨接缝
  const fly = (x: number, z: number) => slab([[-2, -3.6], [2, -3.6], [0.8, 0], [2, 3.6], [-2, 3.6], [-0.8, 0]].map(([a, b]): [number, number] => [x + a, z + b]), 1.2, key, h - 1.06)
  for (const [x, k] of [[-46, 1], [12, 1], [52, 1], [-18, -1], [38, -1], [-60, -1]]) g.add(fly(x, (k * d) / 6))
  for (const s of [-1, 1]) {
    const x = s * 53
    for (const z of [-27, 27]) g.add(rbox(8, 64, 8, wood, { x, z }, 1.4))
    g.add(rbox(8.4, 5, 72, dk, { x, y: 63.4 }, 1.2))
    // 横贯木 + 柱子外侧的楔子
    g.add(rbox(3, 10, 74, dk, { x, y: 40 }, 0.7))
    for (const k of [-1, 1]) g.add(rbox(5.4, 2.2, 1.6, key, { x, y: 49.6, z: k * 32 }, 0.4), rbox(1.8, 13, 1.8, key, { x, y: 38.4, z: k * 32.2 }, 0.4))
  }
  // 长贯木：骑在横贯木上，两头出头、竖楔子插穿
  g.add(rbox(122, 10, 3.4, wood, { y: 45 }, 0.8))
  for (const s of [-1, 1]) g.add(rbox(1.8, 15, 5.6, key, { x: s * 56, y: 42.4 }, 0.5))
  return g
}

// ---------- 纸绳编座餐椅：回字形编的坐面、宽弧形的笠木搭在四条圆腿上，靠背一排细棂 ----------

function rushChair(p: string[]) {
  const [wood, cord] = p
  const g = new THREE.Group()
  const top = 68
  // 笠木：沿椭圆弧放样，中间宽、两头收窄变薄
  const arc = (t: number): [number, number] => [26 * Math.sin(t), 4 - 25 * Math.cos(t)]
  const rings: V3[][] = range(33).map((i) => {
    const t = -1.75 + (i / 32) * 3.5
    const e = Math.min(1, Math.min(i, 32 - i) / 3)
    const k = (0.62 + 0.38 * Math.cos(t * 0.8)) * (0.55 + 0.45 * Math.sqrt(e))
    const [cx, cz] = arc(t)
    const l = Math.hypot(Math.sin(t) / 26, Math.cos(t) / 25)
    const [nx, nz] = [Math.sin(t) / 26 / l, -Math.cos(t) / 25 / l]
    return range(12).map((j): V3 => {
      const a = (j / 12) * PI * 2
      const o = Math.cos(a) * 3.6 * k
      return [cx + nx * o, top + 1.4 + Math.sin(a) * 1.7 * k + 3.4 * (Math.cos(t / 1.75) ** 2) * 0.8, cz + nz * o]
    })
  })
  g.add(loft(rings, wood))
  const railY = (t: number) => top + 1.4 + 2.72 * Math.cos(t / 1.75) ** 2
  // 腿：前腿到坐框，后腿一直撑到笠木
  for (const s of [-1, 1]) {
    g.add(cappedTube([[s * 22.6, 0.9, 20], [s * 21.4, 43, 18.4]], 1.7, wood, { seg: 4, radial: 12 }), cyl(1.7, 1.5, 1.4, wood, { x: s * 22.6, z: 20 }, 12))
    const [tx, tz] = arc(s * 0.98)
    g.add(cappedTube([[s * 20.6, 0.9, -22], [s * 20, 42, -17.6], [tx, railY(0.98), tz]], 1.7, wood, { seg: 16, radial: 12 }), cyl(1.7, 1.5, 1.4, wood, { x: s * 20.6, z: -22 }, 12))
    for (const y of [16, 40.6]) g.add(rod3([s * (22.2 - y * 0.02), y, 19.4], [s * 20.2, y, -20.3 + y * 0.05], y > 30 ? 1.3 : 0.95, wood, 10))
    // 前端的短立柱：把扶手一样的笠木头撑住
    const [ex, ez] = arc(s * 1.6)
    g.add(rod3([s * 21.4, 41, ez + 1], [ex, railY(1.6), ez], 1.2, wood, 10))
  }
  g.add(cylX(1.3, 42, wood, 0, 40.6, 18.4, 10), cylX(1.3, 40, wood, 0, 40.6, -17.6, 10), cylX(0.95, 42, wood, 0, 22, 19.2, 10))
  for (const i of [-2, -1, 0, 1, 2]) {
    const [bx, bz] = arc(i * 0.27)
    g.add(rod3([i * 6, 41, -17.6], [bx, railY(i * 0.27), bz], 0.75, wood, 8))
  }
  // 坐面：一圈圈纸绳往中间收，四条对角线拼出回字
  const cords: THREE.Mesh[] = []
  const n = 11
  for (const i of range(n)) {
    const hx = 20.6 * (1 - i / n)
    const hz = 18 * (1 - i / n)
    for (const s of [-1, 1]) cords.push(cylX(0.98, hx * 2 + 0.6, cord, 0, 42.4, 0.4 + s * hz, 8), cylZ(0.98, hz * 2 + 0.6, cord, s * hx, 42.4, 0.4, 8))
  }
  g.add(bakeMeshes(cords, cord), rbox(40.6, 1.1, 35.6, shade(cord, -0.1), { y: 41.85, z: 0.4 }, 0.3))
  return g
}

// ---------- 格子电视柜：桐木箱体，左边一对细格子推拉门（后面糊纸），右边两只抽屉吊圆环；底座往里缩一圈 ----------

const KT = { w: 158, d: 40, h: 44, base: 5, part: 31, t: 2, zf: 19.4, shelf: 25 }
const KT_IN = { y0: KT.base + KT.t, y1: KT.h - KT.t }
const KT_DR = [0, 1].map((i) => ({ x0: KT.part + 1, x1: KT.w / 2 - KT.t, y0: KT_IN.y0 + i * 17.5, y1: KT_IN.y0 + (i + 1) * 17.5, z: KT.zf, depth: 35 }))
function koshiTv(p: string[]) {
  const [wood, slat, paper] = p
  const g = new THREE.Group()
  g.add(carcass(KT.w, KT.h, KT.d, wood, { t: KT.t, base: KT.base, plinth: shade(slat, -0.04) }))
  g.add(rbox(2, KT_IN.y1 - KT_IN.y0 + 0.4, KT.d - 3, wood, { x: KT.part, y: KT_IN.y0 - 0.2, z: 0.6 }, 0.3))
  // 左边柜里一层搁板
  g.add(rbox(KT.part + KT.w / 2 - KT.t - 0.6, 1.6, 32, shade(wood, 0.04), { x: (KT.part - KT.w / 2 + KT.t - 1) / 2, y: KT.shelf - 1.6, z: -1.9 }, 0.3))
  // 顶板两头的燕尾榫头
  for (const s of [-1, 1]) g.add(...[-13, 0, 13].map((z) => rbox(0.5, 1.4, 6, slat, { x: s * (KT.w / 2 - 0.05), y: KT.h - 1.7, z }, 0.15)))
  const lattice = (w: number, h: number) => {
    const b = 2.4
    const n = Math.round((w - b * 2) / 2.7)
    const bars = [...range(n - 1).map((i) => box(1, h - b * 2 + 0.4, 0.9, slat, { x: -w / 2 + b + ((i + 1) * (w - b * 2)) / n, y: b - 0.2, z: 0.12 })), ...[0.3, 0.7].map((k) => box(w - b * 2 + 0.4, 0.9, 0.6, slat, { y: h * k, z: -0.1 }))]
    return [...[-1, 1].map((s) => rbox(b, h, 1.4, slat, { x: s * (w / 2 - b / 2) }, 0.3)), rbox(w - b * 2 + 0.2, b, 1.4, slat, {}, 0.3), rbox(w - b * 2 + 0.2, b, 1.4, slat, { y: h - b }, 0.3), bakeMeshes(bars, slat), rbox(w - b * 2 + 0.4, h - b * 2 + 0.4, 0.3, paper, { y: b - 0.2, z: -0.5 }, 0.1)]
  }
  // 前轨的门推到后轨那扇的正前方，正好停在隔板边上
  const x0 = -KT.w / 2 + KT.t
  const x1 = KT.part - 1
  const dw = (x1 - x0) / 2 + 1.2
  const dh = KT_IN.y1 - KT_IN.y0
  g.add(slideDoor([at(x0 + dw / 2 + 0.1, KT_IN.y0 + 0.3, KT.zf - 0.7, ...lattice(dw, dh - 0.6))], x1 - x0 - dw - 0.2), at(x1 - dw / 2, KT_IN.y0 - 0.2, KT.zf - 2.5, ...lattice(dw, dh + 0.4)))
  for (const d of KT_DR)
    g.add(
      drawerBox({
        ...d,
        color: wood,
        knob: false,
        front: (w, h) => [rbox(w, h, 1.6, shade(wood, 0.03), { z: -0.8 }, 0.4), cylZ(1.7, 0.5, INK, 0, h / 2 + 1.6, 0.1, 16), torus(2, 0.32, INK, { y: h / 2 - 0.5, z: 0.62 }, PI * 2, [6, 20])],
      }),
    )
  return g
}
const KT_SURFS: SurfaceDef[] = [
  ...[KT_IN.y0, KT.shelf].map((y, i): SurfaceDef => ({ y, h: i ? 16.4 : 15.6, inside: true, shape: [rectPoly(-76, -17.4, 29.4, 13.6)] })),
  ...KT_DR.map((d) => drawerLevel(d)),
]

// ---------- 竖板：xy 平面里的多边形挤出 ----------

/** 竖着的板：轮廓 [x, y]，厚 t，z 为厚度中心；hole 在中间开一个洞（柜门的边框） */
function platePoly(poly: Poly, t: number, z: number, color: string, hole?: Poly) {
  const v = (q: Poly) => q.map(([x, y]) => new THREE.Vector2(x, y))
  const s = new THREE.Shape(v(poly))
  if (hole) s.holes.push(new THREE.Path(v(hole)))
  const bevel = Math.min(0.3, t * 0.2)
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1 })
  return mesh(geo.translate(0, 0, z - t / 2 + bevel), color)
}

// ---------- 架几书桌：一块厚长面板架在两只独立的几上；每只几上层一只抽屉，下层带圈口的搁板，马蹄足 ----------

const JJ = { w: 150, d: 60, h: 78, x: 52, hw: 18, hd: 26, shelf: 20 }
const JJ_DR = [-1, 1].map((s) => ({ x0: s * JJ.x - 14, x1: s * JJ.x + 14, y0: 57, y1: 69.6, z: 25.4, depth: 46 }))
function jiajiDesk(p: string[]) {
  const [wood, panel, brass] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.05)
  // 面板：攒边框 + 心板，两头抹头出一道细线
  g.add(rbox(JJ.w, 5, JJ.d, wood, { y: JJ.h - 5 }, 1.2), rbox(JJ.w - 14, 0.4, JJ.d - 14, panel, { y: JJ.h - 0.3 }, 0.1))
  JJ_DR.forEach((d, i) => {
    const cx = (i ? 1 : -1) * JJ.x
    const f = at(cx, 0, 0)
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        // 方腿，脚往里勾出马蹄
        f.add(rbox(4, 71, 4, wood, { x: sx * 16, y: 0, z: sz * 24 }, 0.8), rbox(5, 3.6, 5, wood, { x: sx * 15.5, z: sz * 23.5 }, 1.2))
      }
    f.add(rbox(36, 2.6, 52, wood, { y: 70.5 }, 0.6), rbox(33.4, 1.8, 49.4, wood, { y: JJ.shelf - 1.8 }, 0.3), rbox(30, 1.6, 46.8, dk, { y: 55.2 }, 0.3))
    // 抽屉箱：两侧、后面封板
    for (const sx of [-1, 1]) f.add(rbox(1.2, 14.6, 45, dk, { x: sx * 15.4, y: 56.2 }, 0.3))
    f.add(rbox(29, 14.6, 1.2, dk, { y: 56.2, z: -24.6 }, 0.3))
    // 搁板下的牙子、三面圈口：贴着腿内侧的一圈细框，上角带云头
    for (const sz of [-1, 1]) f.add(platePoly([[-14.4, 18.6], [14.4, 18.6], [14.4, 11], [12.4, 14.4], [7, 15.4], [0, 14.4], [-7, 15.4], [-12.4, 14.4], [-14.4, 11]], 1.4, sz * 24, dk))
    const ring: Poly = [[-14.3, JJ.shelf - 0.2], [14.3, JJ.shelf - 0.2], [14.3, 55.6], [-14.3, 55.6]]
    const inner: Poly = [[-12.4, JJ.shelf + 1.8], [12.4, JJ.shelf + 1.8], [12.4, 47], [10.6, 50.6], [6.4, 51.2], [3.2, 53.4], [-3.2, 53.4], [-6.4, 51.2], [-10.6, 50.6], [-12.4, 47]]
    f.add(platePoly(ring, 1.4, 24, dk, inner), platePoly(ring, 1.4, -24, dk, inner))
    for (const sx of [-1, 1]) {
      // 侧面：上下两根横枨夹一只椭圆卡子花
      f.add(rbox(1.6, 2.4, 45, wood, { x: sx * 16, y: 45.6 }, 0.5), rbox(1.6, 2.4, 45, wood, { x: sx * 16, y: 26 }, 0.5))
      for (const z of [-11, 0, 11]) f.add(torus(3, 0.75, dk, { x: sx * 16, y: 51.5, z, ry: PI / 2 }, PI * 2, [8, 24]))
    }
    g.add(f)
    g.add(
      drawerBox({
        ...d,
        color: panel,
        inner: shade(wood, 0.08),
        knob: false,
        front: (w, h) => [rbox(w, h, 1.6, wood, { z: -0.8 }, 0.4), rbox(w - 4, h - 4, 0.4, panel, { y: 2, z: 0.1 }, 0.15), cylZ(2.2, 0.4, brass, 0, h / 2 + 0.8, 0.4, 20), torus(1.7, 0.28, brass, { y: h / 2 - 0.7, z: 0.9 }, PI * 2, [6, 18])],
      }),
    )
  })
  return g
}
const JJ_SURFS: SurfaceDef[] = [...JJ_DR.map((d) => drawerLevel(d)), { y: JJ.shelf, h: 27, shape: [-1, 1].map((s) => rectPoly(s * JJ.x - 13.6, -22.6, s * JJ.x + 13.6, 22.6)) }]

// ---------- 圆角柜：上窄下宽的收分柜身，圆立柱往里倾，门是梯形的；正中一根闩杆，黄铜长面叶；里面挂杆加一层搁板 ----------

const YJ = { w: 100, d: 50, h: 174, x0: 45.6, x1: 41.6, top: 166, z: 21, floor: 27, shelf: 142, pipe: 134 }
/** 立柱中心在高度 y 处离中线多远 */
const yjX = (y: number) => YJ.x0 - ((YJ.x0 - YJ.x1) * y) / YJ.top
function roundCabinet(p: string[]) {
  const [panel, wood, brass] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.06)
  const trap = (y0: number, y1: number, k: number): Poly => [[-yjX(y0) + k, y0], [yjX(y0) - k, y0], [yjX(y1) - k, y1], [-yjX(y1) + k, y1]]
  for (const s of [-1, 1]) {
    for (const z of [-YJ.z, YJ.z]) g.add(rod3([s * yjX(0), 0, z], [s * yjX(YJ.top), YJ.top, z], 2.4, wood, 16))
    // 侧板夹在前后立柱之间，跟着往里倾
    g.add(strutBox([s * yjX(14), 14, 0], [s * yjX(YJ.top - 1), YJ.top - 1, 0], 1.4, YJ.z * 2 - 3, panel, 0.3))
    for (const y of [15, 88, 162]) g.add(rbox(2.6, 3.4, YJ.z * 2 - 3.4, wood, { x: s * yjX(y + 1.7), y }, 0.7))
    // 侧面底下的牙条
    g.add(rbox(1.6, 5, YJ.z * 2 - 4, dk, { x: s * yjX(12), y: 10.4 }, 0.5))
  }
  g.add(platePoly(trap(12, YJ.top - 0.6, 1.6), 1.4, -YJ.z, panel), rbox(yjX(28) * 2 - 2, 1.8, YJ.z * 2 - 1, wood, { y: YJ.floor - 1.8, z: -0.2 }, 0.3))
  // 闷仓：门下面一段封住的面板 + 带云头的牙子
  g.add(platePoly(trap(15, 25.4, 1.8), 1.4, YJ.z, panel), rbox(yjX(26) * 2 - 3, 2.6, 2.6, wood, { y: YJ.floor - 2.7, z: YJ.z }, 0.7), rbox(yjX(14) * 2 - 3, 2.4, 2.6, wood, { y: 13.4, z: YJ.z }, 0.7))
  const a = yjX(10) - 1.6
  g.add(platePoly([[-a, 13.8], [a, 13.8], [a, 5], [a - 3.4, 8.6], [a - 9, 10.2], [a - 13, 8.8], [a - 17, 10.6], [-a + 17, 10.6], [-a + 13, 8.8], [-a + 9, 10.2], [-a + 3.4, 8.6], [-a, 5]], 1.4, YJ.z, dk))
  // 柜帽：喷面，边上收圆，底下一道细线
  g.add(slab(roundRect(YJ.w - 7, YJ.d - 4, 4), 2, wood, YJ.top - 1), slab(roundRect(YJ.w, YJ.d, 5), 7, wood, YJ.top + 1))
  g.add(rbox(yjX(163) * 2 - 3, 2.6, 2.6, wood, { y: 162.4, z: YJ.z }, 0.7))
  // 里面：搁板 + 挂杆
  g.add(rbox(yjX(YJ.shelf) * 2 - 1.2, 1.6, YJ.z * 2 - 4.4, shade(wood, 0.05), { y: YJ.shelf - 1.6, z: -1 }, 0.3), hangingPipe(-yjX(YJ.pipe) + 0.7, yjX(YJ.pipe) - 0.7, YJ.pipe, -1, brass))
  // 闩杆 + 两扇梯形门：攒边框里嵌整块心板，靠中缝一条长面叶、吊牌拉手
  const [y0, y1] = [27.4, 162]
  g.add(rbox(2.4, y1 - y0 + 0.8, 2.2, wood, { y: y0 - 0.2, z: YJ.z }, 0.6), rbox(2, 13, 0.4, brass, { y: 90, z: YJ.z + 1.2 }, 0.15))
  for (const s of [-1, 1]) {
    const o = (y: number) => s * (yjX(y) - 2.75)
    const m = s * 1.5
    const quad = (k: number): Poly => {
      const q: Poly = [[m + s * k, y0 + k], [o(y0 + k) - s * k, y0 + k], [o(y1 - k) - s * k, y1 - k], [m + s * k, y1 - k]]
      return s > 0 ? q : q.reverse()
    }
    const cx = m + s * 2.4
    const parts = [
      platePoly(quad(0), 2, YJ.z, wood, quad(4.6).reverse()),
      platePoly(quad(4.3), 0.9, YJ.z - 0.1, panel),
      rbox(3, 13, 0.4, brass, { x: cx, y: 90, z: YJ.z + 1.1 }, 0.15),
      cylZ(0.7, 0.9, brass, cx, 98.6, YJ.z + 1.5, 10),
      rbox(1.7, 5.4, 0.5, brass, { x: cx, y: 93, z: YJ.z + 1.7 }, 0.2),
      // 合页：上下各一片
      ...[40, 148].map((y) => rbox(2.6, 6, 0.4, brass, { x: o(y) - s * 1.6, y, z: YJ.z + 1.1 }, 0.15)),
    ]
    g.add(swingDoor(parts, o(y0), YJ.z + 1, s > 0 ? 'right' : 'left', (96 * PI) / 180))
  }
  return g
}
const YJ_SURFS: SurfaceDef[] = [
  { y: YJ.floor, h: YJ.pipe - 2 - YJ.floor, inside: true, shape: [rectPoly(-40.6, -18.6, 40.6, 17.6)] },
  { y: YJ.shelf, h: 19, inside: true, shape: [rectPoly(-39, -18.6, 39, 17)] },
  pipeHook(-yjX(YJ.pipe) + 1.4, yjX(YJ.pipe) - 1.4, YJ.pipe, -1, YJ.pipe - YJ.floor - 6),
]

// ---------- 卷盖书桌：两座抽屉柜托着台面，上面圆弧侧板夹着木条卷帘（推到一半），里面一排信格；背面也是镶板 ----------

const RT = { w: 126, d: 72, y: 76, h: 110.4, cz: -15, r: 30, px: 24, zf: 32 }
const RT_DR = [-1, 1].flatMap((s) => [
  { y0: 7, y1: 31.6 },
  { y0: 31.6, y1: 51 },
  { y0: 51, y1: 70.4 },
].map((q) => ({ x0: s > 0 ? RT.px + 1.8 : -58.8, x1: s > 0 ? 58.8 : -RT.px - 1.8, ...q, z: RT.zf, depth: 58 })))
const RT_MID = { x0: -RT.px + 0.4, x1: RT.px - 0.4, y0: 61.4, y1: 70.4, z: RT.zf, depth: 50 }
function rolltopDesk(p: string[]) {
  const [wood, inner, brass] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const zb = -RT.d / 2 + 3
  const raised = (w: number, h: number, x: number, y: number, z: number, ry = 0) => at(x, y, z, rbox(w, h, 0.7, dk, {}, 0.3), rbox(w - 4, h - 4, 0.8, wood, { y: 2, z: 0.3 }, 0.3)).rotateY(ry)
  // 两座抽屉柜：踢脚、侧板、底、顶
  for (const s of [-1, 1]) {
    const cx = s * (RT.px + 60.6) * 0.5
    g.add(rbox(37.6, 5.4, 63, dk, { x: cx, z: -1.4 }, 0.6))
    for (const x of [RT.px + 0.9, 59.7]) g.add(rbox(1.8, 66.4, 65.6, wood, { x: s * x, y: 5, z: -0.2 }, 0.4))
    g.add(rbox(34.6, 1.8, 63, wood, { x: cx, y: 5, z: 0 }, 0.3))
    for (const z of [-15.6, 15.2]) g.add(raised(28, 54, s * 60.7, 11, z, (s * PI) / 2))
  }
  // 背板：三块镶板
  g.add(rbox(121, 66.4, 1.8, wood, { y: 5, z: zb + 0.9 }, 0.4), ...[-40, 0, 40].map((x) => raised(35, 54, x, 11, zb - 0.1, PI)))
  // 台面、中间的薄抽屉
  g.add(rbox(RT.w, 5, RT.d, wood, { y: RT.y - 5 }, 1.2), rbox(RT.px * 2, 1.4, 58, dk, { y: 59.6, z: 1.6 }, 0.3))
  const face = (w: number, h: number) => [rbox(w, h, 1.6, wood, { z: -0.8 }, 0.5), rbox(w - 5, h - 4, 0.5, dk, { y: 2, z: 0.05 }, 0.2), cylZ(1.1, 0.4, brass, -4, h / 2 + 0.8, 0.5, 12), cylZ(1.1, 0.4, brass, 4, h / 2 + 0.8, 0.5, 12), bentPipe([[-4, h / 2 + 0.8, 0.9], [-3.4, h / 2 - 1.4, 1.3], [3.4, h / 2 - 1.4, 1.3], [4, h / 2 + 0.8, 0.9]], 0.4, brass, 1, false, 6)]
  for (const d of [...RT_DR, RT_MID]) g.add(drawerBox({ ...d, color: wood, inner, knob: false, front: face }))
  // 圆弧侧板、顶板、背板
  const arc: V2[] = range(13).map((i): V2 => {
    const a = (i / 12) * (PI / 2)
    return [RT.cz + Math.cos(a) * (RT.r + 2.4) + 0.001, RT.y - 0.2 + Math.sin(a) * (RT.r + 2.4)]
  })
  for (const s of [-1, 1]) g.add(sideSlab([[zb, RT.y - 0.2], ...arc, [zb, RT.y - 0.2 + RT.r + 2.4]], 2.2, wood, s * 59.4, { bevel: 0.4 }), cylX(1.6, 1, brass, s * 60.4, RT.y + 9, 4, 16))
  g.add(rbox(RT.w - 2, 2.2, 25, wood, { y: RT.h - 2.2, z: -21.4 }, 0.7), rbox(117, 32, 1.4, wood, { y: RT.y - 0.1, z: zb + 0.9 }, 0.3), ...[-29, 29].map((x) => raised(52, 24, x, RT.y + 4, zb + 0.1, PI)))
  // 卷帘：一根根木条贴着圆弧排开，最下面一根粗档带两只提手
  const [a0, a1] = [1.13, 2.2]
  const slats = 16
  for (const i of range(slats)) {
    const a = a0 + ((a1 - a0) * (i + 0.5)) / slats
    const m = at(0, RT.y + Math.sin(a) * RT.r, RT.cz + Math.cos(a) * RT.r, rbox(116.4, 1.95, 1.2, i % 2 ? wood : shade(wood, -0.03), { y: -0.97 }, 0.4))
    m.rotation.x = -a
    g.add(m)
  }
  const bar = at(0, RT.y + Math.sin(a0 - 0.05) * RT.r, RT.cz + Math.cos(a0 - 0.05) * RT.r, rbox(116.8, 2.8, 2, dk, { y: -1.4 }, 0.6), ...[-26, 26].map((x) => rbox(8, 1.4, 1.6, brass, { x, y: -0.7, z: 1.5 }, 0.5)))
  bar.rotation.x = -(a0 - 0.05)
  g.add(bar)
  // 信格：顶板 + 隔板，两只小抽屉贴在底下
  const [ph, zp] = [19.4, -7.6]
  g.add(rbox(116.6, 1.2, 23, inner, { y: RT.y + ph - 1.2, z: zp - 11.5 }, 0.3), rbox(116.6, ph, 1, shade(inner, -0.06), { y: RT.y - 0.1, z: zp - 22.6 }, 0.2))
  for (const x of [-57.7, -40, -22, 22, 40, 57.7]) g.add(rbox(1, ph - 0.9, 22.6, inner, { x, y: RT.y - 0.1, z: zp - 11.5 }, 0.3))
  for (const s of [-1, 1]) {
    for (const x of [48.8, 31]) g.add(rbox(17, 0.9, 22, inner, { x: s * x, y: RT.y + 8.6, z: zp - 11.6 }, 0.25))
    g.add(rbox(16.6, 8.4, 20, dk, { x: s * 31, y: RT.y - 0.1, z: zp - 10.4 }, 0.4), ball(0.9, brass, { x: s * 31, y: RT.y + 4.2, z: zp - 0.1 }, undefined, [10, 8]))
  }
  return g
}
const RT_SURFS: SurfaceDef[] = [
  ...RT_DR.map((d) => drawerLevel(d)),
  drawerLevel(RT_MID),
  // 信格：正中一大格、两边上下小格
  { y: RT.y, h: 17.6, shape: [rectPoly(-21, -28, 21, -8.4)] },
  { y: RT.y + 9.5, h: 8, shape: [-1, 1].flatMap((s) => [31, 48.8].map((x) => rectPoly(s * x - 7.6, -28, s * x + 7.6, -8.6))) },
]

// ---------- 百叶窗屏风：三扇旧百叶窗用铁合页连着，上段百叶、下段镶板，顶上微微拱起 ----------

const SS = { w: 45.2, h: 168, t: 3 }
function shutterPanel(wood: string, trim: string, iron: string, pull: boolean) {
  const g = new THREE.Group()
  const b = 5.4
  const { w, h, t } = SS
  for (const s of [-1, 1]) g.add(rbox(b, h - 6, t, wood, { x: s * (w / 2 - b / 2) }, 0.5))
  // 顶档：上沿拱起
  const x = w / 2
  g.add(platePoly([[-x, h - 11], [x, h - 11], ...range(9).map((i): [number, number] => { const u = 1 - i / 4; return [x * u, h - 6 + 6 * (1 - u * u)] })], t, 0, wood))
  for (const [y, k] of [[6, 7], [62, 6]]) g.add(rbox(w - b * 2 + 0.4, k, t - 0.4, wood, { y }, 0.4))
  // 下段：凸起的镶板
  g.add(rbox(w - b * 2 + 0.6, 50, 1, trim, { y: 12.6 }, 0.2), rbox(w - b * 2 - 6, 41, 2, trim, { y: 17 }, 0.7))
  const n = 21
  const y0 = 68.4
  const step = (h - 11.4 - y0) / n
  for (const i of range(n)) g.add(rbox(w - b * 2 + 0.5, step * 1.18, 0.7, i % 5 === 2 ? shade(trim, -0.04) : trim, { y: y0 + step * (i - 0.02), rx: -0.62 }, 0.2))
  // 百叶拉杆、铁件
  g.add(rbox(1.2, 74, 0.9, wood, { y: 74, z: 1.9 }, 0.3))
  if (pull) g.add(rbox(2.6, 9, 0.5, iron, { x: w / 2 - 2.7, y: 84, z: t / 2 + 0.2 }, 0.2), torus(1.7, 0.35, iron, { x: w / 2 - 2.7, y: 86, z: t / 2 + 0.7 }, PI * 2, [6, 18]))
  return g
}
function shutterScreen(p: string[]) {
  const [wood, trim, iron] = p
  const g = new THREE.Group()
  const a = 0.4
  const run = Math.cos(a) * (SS.w + 1)
  const rise = Math.sin(a) * (SS.w + 1)
  for (const i of [-1, 0, 1]) {
    const f = shutterPanel(wood, trim, iron, i === 1)
    f.position.x = i * run
    f.rotation.y = i === 0 ? -a : a
    g.add(f)
  }
  // 合页：扣在相邻两扇的折角外侧
  for (const s of [-1, 1]) for (const y of [24, 84, 142]) g.add(cyl(0.9, 0.9, 6, iron, { x: (s * run) / 2, y, z: (s * rise) / 2 }, 12), ...[-1, 1].map((k) => at((s * run) / 2, y, (s * rise) / 2, rbox(4, 5, 3.5, iron, { x: k * 2.4, y: 0.5 }, 0.2)).rotateY(k * s * a)))
  return g
}

// ---------- 素材表 ----------

const SHOWA_PALS: Pal[] = [
  ['retro', [R.olive, R.caramel, R.cream]],
  ['retro', [R.mustard, '#8a5430', R.cream]],
  ['retro', [R.red, R.caramel, '#fbf5e6']],
  ['nordic', [N.blue, N.oak, N.white]],
  ['japanese', [J.ai, J.wood, J.washi]],
]
const DINER_PALS: Pal[] = [
  ['retro', [R.cream, R.red, R.teal]],
  ['retro', ['#bfe0d6', R.teal, R.cream]],
  ['retro', [R.mustard, '#fbf5e6', R.caramel]],
  ['modern', [M.white, M.char, M.gray]],
]
const DINER_CH_PALS: Pal[] = [
  ['retro', [R.red, '#fbf5e6']],
  ['retro', [R.teal, R.cream]],
  ['retro', [R.mustard, '#fbf5e6']],
  ['modern', [M.char, M.white]],
]
const STRAP_PALS: Pal[] = [
  ['industrial', [I.leather, I.iron, I.walnut]],
  ['industrial', ['#5b4a42', I.iron, I.leather]],
  ['industrial', ['#6f7a6a', I.iron, '#8a5836']],
  ['modern', [M.char, M.black, M.walnut]],
  ['farmhouse', ['#b08a62', F.iron, F.oak]],
]
const LOUIS_PALS: Pal[] = [
  ['classic', [CL.wine, CL.walnut, CL.gold]],
  ['classic', [CL.blue, CL.ivory, CL.gold]],
  ['classic', [CL.sage, CL.ivory, CL.gold]],
  ['classic', [CL.navy, '#6a4632', CL.gold]],
]
const PIPE_PALS: Pal[] = [
  ['industrial', ['#7c8790', '#e6e3dc', I.iron, I.walnut]],
  ['industrial', [I.rust, '#e9e2d6', I.iron, '#8a6a4c']],
  ['industrial', ['#4c4f55', I.concrete, I.iron, '#a57c52']],
  ['farmhouse', [F.sage, F.linen, F.iron, F.oak]],
]
const SHOWA_BED_PALS: Pal[] = [
  ['retro', [R.orange, R.cream, R.caramel, '#7a4526']],
  ['retro', [R.olive, R.cream, '#8a5430', R.mustard]],
  ['retro', [R.teal, '#fbf5e6', R.caramel, R.cream]],
  ['modern', [M.gray, M.white, M.walnut, M.char]],
]
const MESH_PALS: Pal[] = [
  ['industrial', [I.walnut, I.iron, I.steel]],
  ['industrial', ['#a57c52', '#56616a', '#b98a4e']],
  ['industrial', [I.walnut, '#8c4a34', I.steel]],
  ['modern', [M.walnut, M.black, M.silver]],
]
const NUKI_PALS: Pal[] = [
  ['japanese', [J.hinoki, J.dark]],
  ['japanese', [J.wood, J.sumi]],
  ['japanese', [J.dark, J.wood]],
  ['nordic', [N.oak, N.white]],
]
const RUSH_PALS: Pal[] = [
  ['japanese', [J.hinoki, '#d8c08c']],
  ['japanese', [J.wood, J.washi]],
  ['japanese', [J.dark, '#d8c08c']],
  ['japanese', [J.sumi, '#cdb27c']],
  ['nordic', [N.oak, N.linen]],
]
const KOSHI_PALS: Pal[] = [
  ['japanese', [J.hinoki, J.wood, J.washi]],
  ['japanese', [J.wood, J.dark, J.washi]],
  ['japanese', [J.dark, J.sumi, '#e9d9b4']],
  ['chinese', ['#6b3a2a', '#4a2a20', '#f2eadb']],
  ['nordic', [N.oakL, N.oak, N.white]],
]
const JIAJI_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#8a4f36', CN.brass]],
  ['chinese', [CN.walnut, '#75503a', CN.brass]],
  ['chinese', ['#b07a4a', '#c99a66', CN.brass]],
  ['chinese', [CN.ink, '#4a3a34', CN.brass]],
]
const ROUND_PALS: Pal[] = [
  ['chinese', ['#a5653f', CN.rosewood, CN.brass]],
  ['chinese', ['#c99a66', '#a06a3e', CN.brass]],
  ['chinese', [CN.lacquer, '#7a2620', CN.brass]],
  ['chinese', ['#3f342f', CN.ink, CN.brass]],
]
const ROLL_PALS: Pal[] = [
  ['classic', [CL.walnut, '#c4a27e', CL.gold]],
  ['classic', ['#6e4230', '#a5764f', CL.gold]],
  ['farmhouse', [F.oak, F.linen, F.iron]],
  ['farmhouse', [F.sage, F.oak, F.iron]],
  ['retro', [R.caramel, R.cream, BRASS]],
]
const SHUTTER_PALS: Pal[] = [
  ['farmhouse', [F.white, '#e6dfd0', F.iron]],
  ['farmhouse', [F.sage, '#a9bb9e', F.iron]],
  ['farmhouse', [F.navy, '#41566f', '#8a8d93']],
  ['farmhouse', [F.oak, '#c59d6e', F.iron]],
  ['nordic', [N.blue, N.white, N.gray]],
]

export const WORLD_HOMES: AssetDef[] = [
  define('wh-showa-sofa', '昭和木框沙发', 'living', [174.6, 78.4, 83.8], SHOWA_PALS, fitBuild(showaSofa), { type: 'sofa', mats: ['fabric', 'wood', 'fabric'] }),
  define('wh-diner-table', '镀铬边餐桌', 'dining', [120, 76, 75], DINER_PALS, dinerTable, { type: 'dining-table', tags: ['table'], mats: ['plastic', 'metal', 'plastic'], surface: 75, surfaceShape: [roundRect(117, 73, 9)] }),
  define('wh-diner-chair', '镀铬管餐椅', 'dining', [43, 49.2, 85.4], DINER_CH_PALS, fitBuild(dinerChair), { type: 'dining-chair', tags: ['chair', 'dining-seat', 'seat', 'multi-ok'], mats: ['leather', 'leather'] }),
  define('wh-strap-sofa', '皮带铁架沙发', 'living', [190, 83.8, 78.8], STRAP_PALS, fitBuild(strapSofa), { type: 'sofa', mats: ['leather', 'metal', 'leather'] }),
  define('wh-louis-settee', '路易式双人长椅', 'living', [145, 71, 96], LOUIS_PALS, fitBuild(louisSettee), { type: 'sofa', mats: ['fabric', 'wood', 'metal'] }),
  define('wh-pipe-bed', '铁管床', 'bedroom', [PI_BED.w, PI_BED.d, PI_BED.h], PIPE_PALS, pipeBed, {
    type: 'bed',
    sizeLabel: 'Double',
    mats: ['fabric', 'fabric', 'metal', 'wood'],
    surface: PI_BED.y + PI_BED.mh + 4,
    surfaceShape: [rectPoly(-PI_BED.mw / 2 + 4, PI_BED.z0 + 74, PI_BED.mw / 2 - 4, PI_BED.z0 + PI_BED.ml - 2)],
  }),
  define('wh-showa-bed', '昭和床头柜床', 'bedroom', [SW.w, SW.d, SW.h], SHOWA_BED_PALS, showaBed, {
    type: 'bed',
    sizeLabel: 'Double',
    mats: ['fabric', 'fabric', 'wood', 'leather'],
    surface: SW.y + SW.mh + 4,
    surfaceShape: [rectPoly(-SW.mw / 2 + 4, SW_Z + 100, SW.mw / 2 - 4, SW_Z + 207)],
    surfaces: [
      { y: 55, h: 14.4, shape: [-1, 1].map((s) => rectPoly(Math.min(s * 24, s * 71), SW_Z + 2.4, Math.max(s * 24, s * 71), SW_Z + 23)) },
      { y: SW.shelf, h: 30, shape: [rectPoly(-46, SW_Z + 6.2, 46, SW_Z + 24.6)] },
    ],
  }),
  fronted(1.4, 'wh-mesh-tv', '铁网门电视柜', 'living', [MT.w + 1.8, MT.d, MT.h], MESH_PALS, meshTv, {
    type: 'tv-stand',
    tags: ['cabinet'],
    mats: ['wood', 'metal', 'metal'],
    surface: MT.h,
    surfaceShape: [rectPoly(-71.6, -19, 71.6, 19)],
    surfaces: MT_SURFS,
    openable: true,
  }),
  define('wh-nuki-table', '贯木餐桌', 'dining', [150, 82, 72], NUKI_PALS, nukiTable, { type: 'dining-table', tags: ['table'], mats: ['wood', 'wood'], surface: 72, surfaceShape: [rectPoly(-74, -40, 74, 40)] }),
  define('wh-rush-chair', '纸绳编座餐椅', 'dining', [57, 46.4, 74.6], RUSH_PALS, fitBuild(rushChair), { type: 'dining-chair', tags: ['chair', 'dining-seat', 'seat', 'multi-ok'], mats: ['wood', 'fabric'] }),
  fronted(0.4, 'wh-koshi-tv', '格子电视柜', 'japanese', [KT.w + 0.4, KT.d, KT.h], KOSHI_PALS, koshiTv, {
    type: 'tv-stand',
    tags: ['cabinet'],
    mats: ['wood', 'wood', 'paper'],
    surface: KT.h,
    surfaceShape: [rectPoly(-77, -19, 77, 19)],
    surfaces: KT_SURFS,
    openable: true,
  }),
  define('wh-jiaji-desk', '架几书桌', 'study', [JJ.w, JJ.d, JJ.h], JIAJI_PALS, jiajiDesk, {
    type: 'desk',
    tags: ['table'],
    mats: ['wood', 'wood', 'metal'],
    surface: JJ.h,
    surfaceShape: [rectPoly(-74, -29, 74, 29)],
    surfaces: JJ_SURFS,
    openable: true,
  }),
  define('wh-round-cabinet', '圆角柜', 'bedroom', [YJ.w, YJ.d, YJ.h], ROUND_PALS, roundCabinet, {
    type: 'wardrobe',
    tags: ['cabinet', 'multi-ok'],
    mats: ['wood', 'wood', 'metal'],
    surfaces: YJ_SURFS,
    openable: true,
  }),
  define('wh-rolltop-desk', '卷盖书桌', 'study', [RT.w, RT.d, RT.h], ROLL_PALS, rolltopDesk, {
    type: 'desk',
    tags: ['table'],
    mats: ['wood', 'wood', 'metal'],
    surface: RT.y,
    surfaceShape: [rectPoly(-57, 2.4, 57, 35)],
    surfaces: RT_SURFS,
    openable: true,
  }),
  define('wh-shutter-screen', '百叶窗屏风', 'living', [127.8, 20.8, SS.h], SHUTTER_PALS, fitBuild(shutterScreen), { type: 'partition', mats: ['wood', 'wood', 'metal'] }),
]
