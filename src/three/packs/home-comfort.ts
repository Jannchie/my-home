// 舒适大件与实用家具（hc- 前缀；cameras-home.ts 的摄像头也用 hc-，那边是 hc-pet- / hc-sec- / hc-baby- 这些，别撞名）：
// 木框单椅配脚凳、弧形高背双人沙发、转角窗边卡座、榻榻米边的收纳踏台、双面错格书架、转角衣柜……约定见 kit.ts 开头。
//   - 弧形软包用 loft（一圈圈截面放样）做，圆角沿着弧线走；平面形状不规则的坐垫用 padPoly。
//   - 不是朝正面开的门、翻盖放在转了角度的 Group 里做，局部仍按「正面朝 +z」写。

import * as THREE from 'three'
import { ball, cup, cyl, markMirror, rbox, shade, torus } from '../toon'
import { C, carcass, drawerBox, drawerLevel, hingedDoor, holePanel, movable, pipeHook, rectPoly, slab, type AssetDef, type Poly, type SurfaceDef } from '../kit'
import { PI, bentPipe, cappedTube, cylX, cylZ, fitBuild, mesh, noOutline, sideSlab, strutBox, type V3 } from '../geo'
import { cabinetModel, cabinetSurfaces, doorPanel, type CabSpec } from '../cabinetKit'
import { pillowMesh } from '../bedding'
import { CL, CN, F, I, J, M, N, R, define, shiftDeclared, type Build, type Dims, type Pal } from '../packkit'

const BRASS = '#c9a25a'
const STEEL = '#c3c7cc'

// ---------- 软包放样 ----------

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
    pos.push(...[0, 1, 2].map((k) => ring.reduce((s, q) => s + q[k], 0) / m))
    for (let j = 0; j < m; j++) {
      const a = base + j
      const b = base + ((j + 1) % m)
      idx.push(...(flip ? [b, a, base + m] : [a, b, base + m]))
    }
  }
  // 截面的绕向随调用方：体积为负就整个翻面
  let vol = 0
  const at = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
  for (let i = 0; i < idx.length; i += 3) vol += at(idx[i]).dot(at(idx[i + 1]).cross(at(idx[i + 2])))
  if (vol < 0) idx.reverse()
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, color)
}

/** 多边形的角倒圆：只动拐弯超过约 25° 的角，弧线上的点不动 */
function roundPoly(poly: Poly, r: number, n = 4): Poly {
  return poly.flatMap((p, i): Poly => {
    const a = poly[(i + poly.length - 1) % poly.length]
    const b = poly[(i + 1) % poly.length]
    const la = Math.hypot(a[0] - p[0], a[1] - p[1])
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1])
    const turn = ((p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1])) / (la * lb)
    if (turn > 0.9) return [p]
    const ka = Math.min(r, la * 0.45) / la
    const kb = Math.min(r, lb * 0.45) / lb
    const s: [number, number] = [p[0] + (a[0] - p[0]) * ka, p[1] + (a[1] - p[1]) * ka]
    const e: [number, number] = [p[0] + (b[0] - p[0]) * kb, p[1] + (b[1] - p[1]) * kb]
    return Array.from({ length: n + 1 }, (_, k): [number, number] => {
      const t = k / n
      const u = 1 - t
      return [u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]
    })
  })
}

/** 平面是任意（凸的）多边形的软垫：底面在 y，厚 h，上下边倒圆 r，顶面中间微微鼓起 crown */
function padPoly(poly: Poly, y: number, h: number, r: number, color: string, crown = 1) {
  const cx = poly.reduce((s, q) => s + q[0], 0) / poly.length
  const cz = poly.reduce((s, q) => s + q[1], 0) / poly.length
  const ring = (inset: number, yy: number): V3[] =>
    poly.map(([x, z]) => {
      const l = Math.hypot(x - cx, z - cz)
      const k = Math.max(0, 1 - inset / l)
      return [cx + (x - cx) * k, yy, cz + (z - cz) * k]
    })
  const rings: V3[][] = []
  for (let i = 0; i <= 3; i++) rings.push(ring(r * (1 - Math.sin((i / 3) * (PI / 2))), y + r * (1 - Math.cos((i / 3) * (PI / 2)))))
  for (let i = 0; i <= 3; i++) rings.push(ring(r * (1 - Math.cos((i / 3) * (PI / 2))), y + h - r + r * Math.sin((i / 3) * (PI / 2))))
  if (crown > 0) for (const [k, c] of [[2.2, 0.55], [4.5, 1]]) rings.push(ring(r * k, y + h + crown * c))
  return loft(rings, color)
}

// ---------- 木框单椅 + 脚凳：两侧木框（前后腿 + 扁扶手），后仰的横档靠背，软垫；椅背顶上搭一只头枕，前面一只同款脚凳 ----------

function easyChairSet(p: string[]) {
  const [cushion, wood, roll] = p
  const g = new THREE.Group()
  const woodD = shade(wood, -0.05)
  for (const s of [-1, 1]) {
    const x = s * 32
    g.add(strutBox([x, 0, 30], [x, 55, 27], 3.6, 4.4, wood, 1))
    g.add(strutBox([x, 0, -34], [x, 53.4, -27], 3.6, 4.4, wood, 1))
    g.add(strutBox([x, 34, 28], [x, 27, -28], 2.6, 5, woodD, 0.8))
    // 扁扶手：前宽后窄的一条，前端微微上翘
    g.add(sideSlab([[-43, 52], [-10, 52.6], [20, 53.6], [34, 54.6], [35.5, 56], [33.5, 57.2], [18, 56.2], [-10, 55], [-42, 54.6], [-44, 53.4]], 7, wood, s * 32.4, { bevel: 0.6, bevelSeg: 2 }))
  }
  g.add(rbox(62, 5, 2.6, woodD, { y: 31.4, z: 28 }, 0.8))
  g.add(rbox(62, 5, 2.6, woodD, { y: 24.4, z: -28 }, 0.8))
  g.add(cylX(1.5, 63, wood, 0, 51.4, -40.4, 12))
  // 坐面：前高后低
  const seat = new THREE.Group()
  seat.position.set(0, 29.5, -26)
  seat.rotation.x = -0.124
  seat.add(rbox(62, 1.6, 54, woodD, { z: 27 }, 0.5))
  seat.add(rbox(57, 12, 57, cushion, { y: 1.4, z: 27.5 }, 4.5))
  g.add(seat)
  // 靠背：两根立档 + 横档，软垫靠在前面
  const back = new THREE.Group()
  back.position.set(0, 29, -27)
  back.rotation.x = -0.36
  for (const s of [-1, 1]) back.add(rbox(3.4, 58, 2.6, wood, { x: s * 27, y: -2.6, z: -1.6 }, 0.8))
  for (let i = 0; i < 5; i++) back.add(rbox(52, 4.4, 1.4, woodD, { y: 8 + i * 9, z: -1.6 }, 0.5))
  back.add(rbox(61, 6, 3, wood, { y: 54, z: -1.6 }, 1.4))
  back.add(rbox(55, 46, 11, cushion, { y: 12, z: 5 }, 4.5))
  // 头枕：两条皮带从后面翻过顶档吊着
  back.add(rbox(44, 15, 8, roll, { y: 44.6, z: 12.6 }, 3.8))
  for (const s of [-1, 1]) {
    back.add(rbox(2.2, 0.7, 16.4, woodD, { x: s * 13, y: 59.8, z: 4.9 }, 0.3))
    back.add(rbox(2.2, 2.6, 0.7, woodD, { x: s * 13, y: 57.9, z: 12.7 }, 0.3))
    back.add(rbox(2.2, 11, 0.7, woodD, { x: s * 13, y: 49.5, z: -3.2 }, 0.3))
  }
  g.add(back)
  // 脚凳
  const oz = 62
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(strutBox([sx * 27, 0, oz + sz * 18], [sx * 26, 31, oz + sz * 16.4], 3.6, 3.6, wood, 1))
  for (const s of [-1, 1]) {
    g.add(rbox(50, 5, 2.4, woodD, { y: 25.6, z: oz + s * 16.6 }, 0.8))
    g.add(rbox(2.4, 5, 32, woodD, { x: s * 26.1, y: 25.6, z: oz }, 0.8))
  }
  g.add(rbox(53, 1.6, 34, woodD, { y: 30.2, z: oz }, 0.5))
  g.add(rbox(56, 10.5, 40, cushion, { y: 31.6, z: oz }, 4.5))
  return g
}

// ---------- 弧形高背双人沙发：椭圆弧的围背，中间高、两头降到扶手；内侧竖向绗缝；两块坐垫，前沿外鼓 ----------

const LS = { a: 79, b: 60, z0: 16, tm: 1.9, th: 13, y0: 14 }
/** 围背外沿往里 off 处的平面位置（t = 0 是正后方，±tm 是两头扶手的前端） */
function lsAt(t: number, off: number): [number, number] {
  const nx = Math.sin(t) / LS.a
  const nz = -Math.cos(t) / LS.b
  const l = Math.hypot(nx, nz)
  return [LS.a * Math.sin(t) - (nx / l) * off, LS.z0 - LS.b * Math.cos(t) - (nz / l) * off]
}
/** 按靠背内侧弧长均分的参数：u = 0..1 从左扶手前端走到右扶手前端（竖槽等宽靠它） */
const lsParam = (() => {
  const n = 400
  const ts = Array.from({ length: n + 1 }, (_, i) => -LS.tm + (2 * LS.tm * i) / n)
  const len = [0]
  for (let i = 1; i <= n; i++) {
    const [a, b] = [lsAt(ts[i - 1], LS.th), lsAt(ts[i], LS.th)]
    len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  return (u: number) => {
    const s = u * len[n]
    const i = Math.max(1, len.findIndex((v) => v >= s))
    return ts[i - 1] + ((ts[i] - ts[i - 1]) * (s - len[i - 1])) / (len[i] - len[i - 1])
  }
})()
const lsTop = (t: number) => {
  const u = Math.min(1, Math.max(0, (1 - Math.abs(t) / LS.tm - 0.12) / 0.72))
  return 60 + 52 * u * u * (3 - 2 * u)
}
/** 靠枕：在坐垫面以上、靠背竖槽以前，三角面实测不陷进去 */
const PW = { x: 34.4, y: 65.7, z: -9.4, ry: 0.42, lean: 0.22 }
function curveLoveseat(p: string[]) {
  const [main, legC, pillow] = p
  const g = new THREE.Group()
  // 围背：沿弧线放样，截面顶上倒圆；内侧按竖条鼓起（绗缝）
  const per = 6
  const flutes = 19
  const n = per * flutes
  const rings: V3[][] = []
  for (let i = 0; i <= n; i++) {
    const t = i === 0 ? -LS.tm : i === n ? LS.tm : lsParam(i / n)
    const top = lsTop(t)
    const puff = 2.4 * Math.sqrt(Math.abs(Math.sin((i / per) * PI)))
    const r = LS.th / 2 - 0.6
    const loop: [number, number][] = [[1, LS.y0], [0, LS.y0 + 1.2], [0, top - r]]
    for (let k = 1; k < 6; k++) {
      const a = (k / 6) * PI
      loop.push([LS.th / 2 - (Math.cos(a) * LS.th) / 2 + (k > 3 ? puff * 0.5 : 0), top - r + Math.sin(a) * r])
    }
    loop.push([LS.th + puff, top - r], [LS.th + puff, 44], [LS.th, LS.y0 + 1.2], [LS.th - 1, LS.y0])
    rings.push(
      loop.map(([off, y]): V3 => {
        const [x, z] = lsAt(t, off)
        return [x, y, z]
      }),
    )
  }
  g.add(loft(rings, main))
  // 底座：两头藏在围背里，前沿鼓出
  const arc = (off: number, t0: number, t1: number, k: number): Poly => Array.from({ length: k + 1 }, (_, i) => lsAt(t0 + ((t1 - t0) * i) / k, off))
  const front = (x0: number, x1: number, z: number, bulge: number, k: number): Poly =>
    Array.from({ length: k + 1 }, (_, i): [number, number] => {
      const x = x0 + ((x1 - x0) * i) / k
      return [x, z + bulge * (1 - (x / 66) ** 2)]
    })
  g.add(slab([...arc(6, -1.8, 1.8, 28), ...front(64, -64, 32, 9, 14)], 20, shade(main, -0.06), LS.y0))
  // 坐垫：左右各一块，中缝对着
  const half: Poly = [...arc(LS.th - 1, -1.72, -0.012, 14), ...front(-0.4, -61, 34, 9.6, 8)]
  const right = half.map(([x, z]): [number, number] => [-x, z]).reverse()
  for (const q of [half, right]) g.add(padPoly(roundPoly(q, 5), 33.4, 12.6, 4, main, 1.2))
  // 细锥腿
  for (const s of [-1, 1]) {
    g.add(cyl(2.4, 1.5, LS.y0 + 0.6, legC, { x: s * 50, z: 26 }, 14))
    g.add(cyl(2.4, 1.5, LS.y0 + 0.6, legC, { x: s * 42, z: -22 }, 14))
  }
  // 靠枕：斜靠在围背两侧
  for (const s of [-1, 1]) {
    const pw = new THREE.Group()
    pw.add(pillowMesh(40, 13, 38, pillow, { y: -6.5, rx: PI / 2 - PW.lean }))
    pw.position.set(s * PW.x, PW.y, PW.z)
    pw.rotation.y = -s * PW.ry
    g.add(pw)
  }
  return g
}

// ---------- 转角窗边卡座：L 形，长边两只大抽屉 + 一格敞开的书格，短边坐板掀盖；靠墙两面软靠背，顶上一圈窗台似的木搁板 ----------

const WN = { w: 180, d: 150, arm: 52, box: 34, seat: 44, h: 80.5, base: 6 }
const WN_X0 = -WN.w / 2
const WN_Z0 = -WN.d / 2
const WN_IN = WN_X0 + WN.arm
const WN_ZF = WN_Z0 + WN.arm
const WN_DR = [
  [WN_IN + 1.8, 12.4],
  [12.4, 61],
] as const
const wnDrawer = (x0: number, x1: number) => ({ x0, x1, y0: 7.8, y1: 32.2, z: WN_ZF, depth: 44 })
function windowNook(p: string[]) {
  const [seatC, body, pillow] = p
  const g = new THREE.Group()
  const x1 = WN.w / 2
  const z1 = WN.d / 2
  const inner = shade(body, -0.05)
  // 长边箱体（转角右边那一段）
  const lw = x1 - WN_IN
  const box = carcass(lw, WN.box, WN.arm, body, { base: WN.base })
  box.position.set(WN_IN + lw / 2, 0, WN_Z0 + WN.arm / 2)
  g.add(box)
  g.add(rbox(1.8, 24.6, 49, body, { x: 61.9, y: 7.7, z: WN_ZF - 25.4 }, 0.3))
  for (const [a, b] of WN_DR)
    g.add(
      drawerBox({
        ...wnDrawer(a, b),
        color: body,
        knob: false,
        front: (w, h) => [rbox(w, h, 1.6, body, { z: -0.8 }, 0.5), rbox(w - 9, h - 9, 0.6, inner, { y: 4.5, z: 0.1 }, 0.2), rbox(12, 1.4, 1.6, BRASS, { y: h / 2 + 2, z: 0.9 }, 0.5)],
      }),
    )
  // 转角：封死的方箱
  g.add(rbox(WN.arm, WN.box - WN.base, WN.arm, body, { x: WN_X0 + WN.arm / 2, y: WN.base, z: WN_Z0 + WN.arm / 2 }, 0.4))
  g.add(rbox(WN.arm - 3, WN.base + 0.4, WN.arm - 3, shade(body, -0.12), { x: WN_X0 + WN.arm / 2 - 1, z: WN_Z0 + WN.arm / 2 }, 0.3))
  // 短边箱体：空心，坐板掀开
  const zl = z1 - WN_ZF
  const zc = WN_ZF + zl / 2
  const xc = WN_X0 + WN.arm / 2
  const bh = WN.box - WN.base
  g.add(rbox(WN.arm, 1.8, zl, body, { x: xc, y: WN.base, z: zc }, 0.3))
  g.add(rbox(1.8, bh, zl, body, { x: WN_IN - 0.9, y: WN.base, z: zc }, 0.3))
  g.add(rbox(1.8, bh, zl, body, { x: WN_X0 + 0.9, y: WN.base, z: zc }, 0.3))
  g.add(rbox(WN.arm - 3.4, bh, 1.8, body, { x: xc, y: WN.base, z: z1 - 0.9 }, 0.3))
  g.add(rbox(11.4, 1.6, zl - 1.6, body, { x: WN_X0 + 7.3, y: WN.box - 1.6, z: zc - 0.8 }, 0.3))
  g.add(rbox(WN.arm - 6, WN.base + 0.4, zl - 1, shade(body, -0.12), { x: xc - 1, z: zc - 1 }, 0.3))
  for (const s of [-1, 1]) g.add(rbox(0.6, bh - 9, zl / 2 - 7, inner, { x: WN_IN + 0.1, y: WN.base + 4.5, z: zc + s * (zl / 4 - 0.5) }, 0.2))
  g.add(rbox(WN.arm - 9, bh - 9, 0.6, inner, { x: xc, y: WN.base + 4.5, z: z1 + 0.1 }, 0.2))
  // 靠墙的背板 + 软靠背 + 顶上的搁板
  const by = WN.box - 0.2
  const bt = WN.h - 2.5
  g.add(rbox(WN.w, bt - by, 3, body, { y: by, z: WN_Z0 + 1.5 }, 0.4))
  g.add(rbox(3, bt - by, WN.d - 2.8, body, { x: WN_X0 + 1.5, y: by, z: 1.4 }, 0.4))
  g.add(rbox(WN.w, 2.5, 12.8, body, { y: bt, z: WN_Z0 + 6.4 }, 0.6))
  g.add(rbox(12.8, 2.5, WN.d - 12.6, body, { x: WN_X0 + 6.4, y: bt, z: 6.3 }, 0.6))
  g.add(rbox(1.8, bt - by, 12.2, body, { x: x1 - 0.9, y: by, z: WN_Z0 + 6.1 }, 0.4))
  g.add(rbox(12.2, bt - by, 1.8, body, { x: WN_X0 + 6.1, y: by, z: z1 - 0.9 }, 0.4))
  const bw = (WN.w - 4.8) / 3
  for (let i = 0; i < 3; i++) g.add(rbox(bw - 0.2, bt - WN.box - 0.4, 9.2, seatC, { x: WN_X0 + 3 + bw * (i + 0.5), y: WN.box, z: WN_Z0 + 7.5 }, 3))
  const bl = (WN.d - 12.2 - 1.8) / 2
  for (let i = 0; i < 2; i++) g.add(rbox(9.2, bt - WN.box - 0.4, bl - 0.2, seatC, { x: WN_X0 + 7.5, y: WN.box, z: WN_Z0 + 12.2 + bl * (i + 0.5) }, 3))
  // 长边坐垫（两块 + 转角一块）
  const cd = WN.arm - 12 + 0.8
  const cz = WN_Z0 + 12 + cd / 2
  for (let i = 0; i < 2; i++) g.add(rbox(lw / 2 - 0.3, WN.seat - WN.box, cd, seatC, { x: WN_IN + (lw / 2) * (i + 0.5), y: WN.box, z: cz }, 3.2))
  g.add(rbox(WN.arm - 12.4, WN.seat - WN.box, WN.arm - 12.4, seatC, { x: WN_X0 + 12 + (WN.arm - 12.4) / 2, y: WN.box, z: WN_Z0 + 12 + (WN.arm - 12.4) / 2 }, 3.2))
  // 掀盖：局部 +z = 世界 +x、局部 x = 世界 -z；铰链在坐垫后沿顶上，掀开时坐垫不顶到靠背
  const side = new THREE.Group()
  side.rotation.y = PI / 2
  const lid = new THREE.Group()
  lid.add(rbox(zl - 0.6, 1.6, 39.6, body, { y: WN.box - WN.seat, z: 19.8 }, 0.4))
  lid.add(rbox(zl - 0.4, WN.seat - WN.box - 1.5, cd, seatC, { y: WN.box - WN.seat + 1.5, z: cd / 2 }, 3.2))
  lid.add(rbox(8, 0.5, 5, pillow, { y: WN.box - WN.seat + 0.6, z: 40.6 }, 0.2))
  lid.position.set(-zc, WN.seat, WN_X0 + 12)
  side.add(movable(lid, { kind: 'flap', angle: -(68 * PI) / 180 }))
  g.add(side)
  // 两只抱枕
  for (const [x, z, ry, c] of [
    [-54.4, -51.4, 0.3, pillow],
    [66.1, -52.8, -0.12, shade(pillow, 0.08)],
  ] as const) {
    const pw = new THREE.Group()
    pw.add(pillowMesh(38, 12, 36, c, { y: -6, rx: PI / 2 - 0.28 }))
    pw.position.set(x, WN.seat + 17.2, z)
    pw.rotation.y = ry
    g.add(pw)
  }
  return g
}
const WN_SURFS: SurfaceDef[] = [
  // 右端的敞开书格
  { y: 7.8, h: 23.8, shape: [rectPoly(63.2, WN_Z0 + 2.4, 87.8, WN_ZF - 0.6)] },
  ...WN_DR.map(([a, b]) => drawerLevel(wnDrawer(a, b))),
  { y: 7.8, h: 24, inside: true, shape: [rectPoly(WN_X0 + 13.4, WN_ZF + 0.6, WN_IN - 2.4, WN.d / 2 - 2.4)] },
]

// ---------- 收纳踏台：两级，踏面嵌榻榻米（带黑边），两级的立面各是一只抽屉，圆环拉手 ----------

const TS = { w: 80, d: 50, lo: 15, hi: 30 }
const TS_DR = [
  { x0: -TS.w / 2 + 2, x1: TS.w / 2 - 2, y0: 1.8, y1: TS.lo - 1.6, z: TS.d / 2 - 0.6, depth: 45 },
  { x0: -TS.w / 2 + 2, x1: TS.w / 2 - 2, y0: TS.lo + 0.9, y1: TS.hi - 1.6, z: -0.6, depth: 22 },
]
function tatamiStep(p: string[]) {
  const [mat, wood, heri] = p
  const g = new THREE.Group()
  const zb = -TS.d / 2
  for (const s of [-1, 1]) g.add(sideSlab([[zb, 0], [TS.d / 2, 0], [TS.d / 2, TS.lo - 1], [0, TS.lo - 1], [0, TS.hi - 1], [zb, TS.hi - 1]], 2, wood, s * (TS.w / 2 - 1.1), { bevel: 0.3 }))
  g.add(rbox(TS.w - 3, TS.hi - 1, 1.6, shade(wood, -0.05), { z: zb + 0.9 }, 0.3))
  g.add(rbox(TS.w - 3, 1.2, TS.d - 2, shade(wood, -0.05), { y: 0.6 }, 0.3))
  g.add(rbox(TS.w, 1.6, TS.d, wood, { y: TS.lo - 1.6 }, 0.5))
  g.add(rbox(TS.w, 1.6, TS.d / 2 + 0.6, wood, { y: TS.hi - 1.6, z: zb + TS.d / 4 + 0.3 }, 0.5))
  // 踏面的榻榻米：比木框高出一点，两头压边
  for (const [y, z, d] of [
    [TS.lo, TS.d / 4 + 0.2, 19],
    [TS.hi, zb + TS.d / 4 + 0.3, 20],
  ]) {
    g.add(rbox(TS.w - 10, 0.9, d, mat, { y: y - 0.4, z }, 0.2))
    for (const s of [-1, 1]) g.add(rbox(3.6, 1.1, d + 0.2, heri, { x: s * (TS.w / 2 - 6.6), y: y - 0.4, z }, 0.2))
  }
  for (const d of TS_DR)
    g.add(
      drawerBox({
        ...d,
        color: wood,
        knob: false,
        front: (w, h) => [
          rbox(w, h, 1.6, shade(wood, 0.05), { z: -0.8 }, 0.4),
          ...[-1, 1].flatMap((s) => [cylZ(1.7, 0.5, I.iron, s * w * 0.27, h / 2 + 1.4, 0.1, 16), torus(1.9, 0.3, I.iron, { x: s * w * 0.27, y: h / 2 - 0.4, z: 0.6 }, PI * 2, [6, 18])]),
        ],
      }),
    )
  return g
}

// ---------- 双面错格书架：三列四层，当隔断用；底下一层居中隔开（两面各浅格），上面的格子有的朝前、有的朝后、有的透空 ----------

const DS = { w: 122, d: 36, h: 162, t: 2, cw: 38, ch: 36, base: 8 }
/** 每格：F 朝前（背板在后沿）、B 朝后、C 居中隔开（两面都能放）、O 透空；从下往上、从左往右 */
const DS_CELLS = ['CCC', 'FOB', 'BFO', 'OBF']
const dsCell = (c: number, r: number) => ({ x: (c - 1) * (DS.cw + DS.t), y: DS.base + DS.t + r * (DS.ch + DS.t) })
function dividerCase(p: string[]) {
  const [frame, panelA, panelB] = p
  const g = new THREE.Group()
  g.add(rbox(DS.w - 6, DS.base + 0.2, DS.d - 6, shade(frame, -0.14), {}, 0.5))
  // 顶板通长盖在竖板上；其余层板一格一段，夹在竖板之间
  g.add(rbox(DS.w, DS.t, DS.d, frame, { y: DS.h - DS.t }, 0.4))
  for (let c = 0; c <= 3; c++) g.add(rbox(DS.t, DS.h - DS.t + 0.3 - DS.base, DS.d - 0.4, frame, { x: -DS.w / 2 + DS.t / 2 + c * (DS.cw + DS.t), y: DS.base }, 0.4))
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 3; c++) g.add(rbox(DS.cw + 0.2, DS.t, DS.d - 1, frame, { x: dsCell(c, 0).x, y: DS.base + r * (DS.ch + DS.t) }, 0.4))
  DS_CELLS.forEach((row, r) =>
    [...row].forEach((k, c) => {
      if (k === 'O') return
      const { x, y } = dsCell(c, r)
      const z = k === 'F' ? -DS.d / 2 + 1.6 : k === 'B' ? DS.d / 2 - 1.6 : 0
      g.add(rbox(DS.cw + 0.3, DS.ch + 0.3, 1.2, (r + c) % 2 ? panelB : panelA, { x, y: y - 0.15, z }, 0.2))
    }),
  )
  return g
}
const DS_SURFS: SurfaceDef[] = DS_CELLS.map((row, r) => {
  const hx = DS.cw / 2 - 0.5
  const hz = DS.d / 2 - 0.6
  return {
    y: dsCell(0, r).y,
    h: DS.ch - 0.5,
    shape: [...row].flatMap((k, c): Poly[] => {
      const x = dsCell(c, r).x
      const strip = (z0: number, z1: number) => rectPoly(x - hx, z0, x + hx, z1)
      if (k === 'C') return [strip(1.1, hz), strip(-hz, -1.1)]
      return [strip(k === 'F' ? -hz + 2.1 : -hz, k === 'B' ? hz - 2.1 : hz)]
    }),
  }
})

// ---------- 转角衣柜：占一个 1 米见方的墙角，斜面一扇门；里面沿两面墙的 L 形挂杆，顶板下一根能拉出来的伸缩挂杆 ----------

const CW = { s: 100, side: 56, h: 205, base: 8, pipe: 166, pz: -22, shelf: 176, low: 28 }
/** 平面轮廓往里收 k：左后是直角，右前切成 45° 斜面 */
const cwPoly = (k: number): Poly => {
  const a = CW.s / 2 - k
  const b = CW.side - CW.s / 2 - k * (Math.SQRT2 - 1)
  return [[-a, -a], [a, -a], [a, b], [b, a], [-a, a]]
}
function cornerWardrobe(p: string[]) {
  const [door, body, acc] = p
  const g = new THREE.Group()
  const a = CW.s / 2
  const inC = shade(body, 0.04)
  const wallH = CW.h - 2.4 - CW.base
  g.add(slab(cwPoly(3), CW.base + 0.2, shade(body, -0.14)))
  g.add(slab(cwPoly(0.4), 1.8, body, CW.base))
  g.add(slab(cwPoly(0), 2.4, body, CW.h - 2.4))
  g.add(rbox(CW.s, wallH, 1.6, shade(body, -0.04), { y: CW.base, z: -a + 0.8 }, 0.3))
  g.add(rbox(1.6, wallH, CW.s - 1.5, shade(body, -0.04), { x: -a + 0.8, y: CW.base, z: 0.75 }, 0.3))
  g.add(rbox(1.8, wallH, CW.side - 1.6, body, { x: a - 0.9, y: CW.base, z: -a + CW.side / 2 + 0.6 }, 0.3))
  g.add(rbox(CW.side - 1.6, wallH, 1.8, body, { x: -a + CW.side / 2 + 0.6, y: CW.base, z: a - 0.9 }, 0.3))
  for (const y of [CW.low, CW.shelf]) g.add(slab(cwPoly(1.6), 1.6, inC, y - 1.6))
  // L 形挂杆
  g.add(bentPipe([[a - 1.4, CW.pipe, CW.pz], [CW.pz, CW.pipe, CW.pz], [CW.pz, CW.pipe, a - 1.4]], 1.3, STEEL, 5, false, 12))
  g.add(cylX(2.2, 1, STEEL, a - 2.2, CW.pipe, CW.pz, 14), cylZ(2.2, 1, STEEL, CW.pz, CW.pipe, a - 2.2, 14))
  // 斜面：局部 +z 朝外
  const face = new THREE.Group()
  face.rotation.y = PI / 4
  const m = (CW.side - a + a) / 2
  face.position.set(m, 0, m)
  const hw = (CW.s - CW.side) / Math.SQRT2
  for (const s of [-1, 1]) face.add(rbox(2.4, wallH, 2.4, body, { x: s * (hw - 1.3), y: CW.base, z: -1.4 }, 0.4))
  // 伸缩挂杆：外管吊在搁板下，内杆开门后往外拉
  const ty = CW.shelf - 4.4
  face.add(cylZ(1.2, 34, STEEL, 0, ty, -21, 14))
  for (const z of [-34, -8]) face.add(rbox(3.4, 2.4, 1.4, STEEL, { y: ty + 0.5, z }, 0.3))
  const rod = new THREE.Group()
  rod.add(cylZ(0.8, 31, shade(STEEL, -0.12), 0, ty, -18, 12), cylZ(1.7, 1, acc, 0, ty, -2.2, 14))
  face.add(movable(rod, { kind: 'drawer', dz: 24 }))
  face.add(hingedDoor({ x0: -hw + 1.6, x1: hw - 1.6, y0: CW.base + 0.4, y1: CW.h - 2.4, z: 1.7, hinge: 'left', color: door, knob: acc, panel: doorPanel('frame', door, acc) }))
  g.add(face)
  return g
}
const CW_SURFS: SurfaceDef[] = [
  { y: CW.base + 1.8, h: CW.low - 1.6 - CW.base - 2.3, inside: true, shape: [cwPoly(3.6)] },
  { y: CW.low, h: CW.pipe - 1.3 - CW.low - 1, inside: true, shape: [cwPoly(3.6)] },
  { y: CW.shelf, h: CW.h - 2.4 - CW.shelf - 0.5, inside: true, shape: [cwPoly(3.6)] },
  pipeHook(-8, CW.s / 2 - 3, CW.pipe, CW.pz, CW.pipe - CW.low - 6, 1.3),
]

// ---------- 配色 ----------

const EC_PALS: Pal[] = [
  ['nordic', [N.sage, N.oak, N.linen]],
  ['modern', [M.light, M.walnut, M.char]],
  ['japanese', [J.washi, J.wood, J.ai]],
  ['retro', [R.mustard, R.caramel, R.cream]],
  ['industrial', [I.leather, I.iron, '#6b4a33']],
]
const LS_PALS: Pal[] = [
  ['nordic', [N.linen, N.oak, N.sage]],
  ['modern', [M.gray, M.black, M.light]],
  ['retro', [R.teal, R.caramel, R.mustard]],
  ['classic', [CL.wine, CL.gold, CL.cream]],
  ['cute', [C.sakura, C.woodL, C.white]],
]
const WN_PALS: Pal[] = [
  ['nordic', [N.linen, N.white, N.blue]],
  ['farmhouse', [F.navy, F.white, F.butter]],
  ['japanese', [J.washi, J.hinoki, J.ai]],
  ['modern', [M.gray, M.walnut, M.light]],
  ['cute', [C.sky, C.white, C.lemon]],
]
const TS_PALS: Pal[] = [
  ['japanese', [J.tatami, J.hinoki, J.sumi]],
  ['japanese', ['#b9b77c', J.dark, J.ai]],
  ['nordic', [N.linen, N.oak, N.gray]],
  ['chinese', ['#cfc49a', CN.rosewood, CN.ink]],
]
const DS_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, N.sage]],
  ['modern', [M.black, M.walnut, M.light]],
  ['japanese', [J.hinoki, J.washi, J.wood]],
  ['retro', [R.caramel, R.mustard, R.teal]],
  ['cute', [C.white, C.pink, C.mint]],
]
const CW_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, BRASS]],
  ['modern', [M.light, M.char, M.silver]],
  ['classic', [CL.ivory, CL.ivory, CL.gold]],
  ['farmhouse', [F.sage, F.white, F.iron]],
  ['cute', [C.sakura, C.white, C.woodD]],
]

// ---------- 烫衣板高柜：上半扇门里竖着一块烫衣板，开门后往前放平；板后面两层放熨斗、喷壶；下半是带层板的柜子 ----------

const IR = { w: 48, d: 34, h: 192, base: 6, mid: 80, zf: 15.4, hy: 90, hz: 11, len: 95 }
function ironingCabinet(p: string[]) {
  const [door, body, cover] = p
  const g = new THREE.Group()
  const box = carcass(IR.w, IR.h, IR.d - 1.6, body, { base: IR.base })
  box.position.z = -0.8
  g.add(box)
  const iw = IR.w - 3.2
  g.add(rbox(iw, 1.8, 30.6, body, { y: IR.mid, z: 0 }, 0.3))
  g.add(rbox(iw, 1.6, 29, body, { y: 42, z: -0.8 }, 0.3))
  for (const y of [118, 154]) g.add(rbox(iw, 1.6, 20, body, { y, z: -5.4 }, 0.3))
  // 转轴 + 两只支座
  g.add(cylX(0.9, iw, STEEL, 0, IR.hy, IR.hz, 12))
  for (const s of [-1, 1]) g.add(rbox(2.4, IR.hy + 1.2 - IR.mid - 1.6, 3.4, shade(STEEL, -0.1), { x: s * 17, y: IR.mid + 1.6, z: IR.hz }, 0.4))
  // 烫衣板按放平的姿势做（+z 朝外，布面朝上），再整个竖起来收进柜里
  const outline = (k: number): Poly => {
    const w = 15 - k
    const nose: Poly = Array.from({ length: 11 }, (_, i): [number, number] => {
      const a = (i / 10) * PI
      return [Math.cos(a) * (7 - k), IR.len - 7 + Math.sin(a) * (7 - k)]
    })
    return [[-w, 1 + k], [w, 1 + k], [w, IR.len - 42], [12.6 - k, IR.len - 22], ...nose, [k - 12.6, IR.len - 22], [-w, IR.len - 42]]
  }
  const flat = new THREE.Group()
  flat.rotation.x = -PI / 2
  flat.add(slab(outline(0.6), 1.4, shade(STEEL, 0.04), 0.5))
  flat.add(padPoly(outline(0), 1.7, 1.7, 0.7, cover, 0))
  for (const s of [-1, 1]) flat.add(rbox(1.8, 1.8, 52, shade(STEEL, -0.1), { x: s * 9, y: -1, z: 26 }, 0.3))
  const board = new THREE.Group()
  board.add(flat)
  board.position.set(0, IR.hy, IR.hz)
  g.add(movable(board, { kind: 'flap', angle: PI / 2 }))
  const x = IR.w / 2
  g.add(hingedDoor({ x0: -x, x1: x, y0: IR.base, y1: IR.mid + 0.9, z: IR.d / 2, hinge: 'left', color: door, knob: BRASS, knobY: 62 - IR.base, panel: doorPanel('frame', door, BRASS) }))
  g.add(hingedDoor({ x0: -x, x1: x, y0: IR.mid + 0.9, y1: IR.h, z: IR.d / 2, hinge: 'left', color: door, knob: BRASS, knobY: 18, panel: doorPanel('frame', door, BRASS) }))
  return g
}
const IR_SURFS: SurfaceDef[] = [
  { y: 7.8, h: 33.7, inside: true, shape: [rectPoly(-21.4, -14.6, 21.4, 12.8)] },
  { y: 43.6, h: 35.9, inside: true, shape: [rectPoly(-21.4, -14.6, 21.4, 12.8)] },
  { y: 81.8, h: 35.7, inside: true, shape: [rectPoly(-21.4, -14.6, 21.4, 4)] },
  { y: 119.6, h: 33.9, inside: true, shape: [rectPoly(-21.4, -14.6, 21.4, 4)] },
  { y: 155.6, h: 34, inside: true, shape: [rectPoly(-21.4, -14.6, 21.4, 4)] },
]

// ---------- 壁挂翻板写字柜：翻板放下来就是桌面（内侧贴一块写字皮），两侧拉出托条撑着；里面是信格和一只小抽屉 ----------

const WB = { w: 82, d: 24, h: 60, mount: 70, floor: 77 }
const WB_DR = { x0: -14, x1: 14, y0: 91, y1: 98.4, z: 8, depth: 17 }
function wallBureau(p: string[]) {
  const [front, body, pad] = p
  const g = new THREE.Group()
  const m = WB.mount
  const box = carcass(WB.w, WB.h, WB.d, body)
  box.position.y = m
  g.add(box)
  const iw = WB.w - 3.2
  const zb = -WB.d / 2
  // 托条夹在两层底板之间，靠着侧板
  g.add(rbox(iw - 5, 1.8, 19.6, body, { y: WB.floor - 1.8, z: zb + 11.4 }, 0.3))
  g.add(rbox(iw - 5, WB.floor - m - 1.5, 1.6, body, { y: m + 1.6, z: WB.d / 2 - 2 }, 0.3))
  for (const s of [-1, 1]) {
    const bar = new THREE.Group()
    bar.add(rbox(2, 5.2, 20, shade(front, -0.06), { x: s * 38, y: m + 1.8, z: WB.d / 2 - 11 }, 0.3))
    bar.add(cylZ(0.8, 1.2, BRASS, s * 38, m + 4.4, WB.d / 2 - 0.5, 12))
    g.add(movable(bar, { kind: 'drawer', dz: 15 }))
  }
  // 信格
  const zc = zb + 10.6
  g.add(rbox(iw, 1.6, 18, body, { y: 98.4, z: zc }, 0.3))
  for (const s of [-1, 1]) g.add(rbox(1.4, 98.6 - WB.floor + 0.2, 18, body, { x: s * 14.7, y: WB.floor - 0.2, z: zc }, 0.3))
  g.add(rbox(28.4, 1.6, 18, body, { y: 89.4, z: zc }, 0.3))
  g.add(rbox(1.4, 28.6, 18, body, { x: -8, y: 99.8, z: zc }, 0.3))
  for (const s of [-1, 1]) g.add(rbox(25, 1.2, 17.6, body, { x: s * 27.2, y: 87.4, z: zc }, 0.3))
  g.add(drawerBox({ ...WB_DR, color: front, knob: false, front: (w, h) => [rbox(w, h, 1.6, front, { z: -0.8 }, 0.4), cylZ(0.8, 1.2, BRASS, 0, h / 2, 0.4, 12)] }))
  // 翻板：嵌在框里，底边铰链
  const lid = new THREE.Group()
  const lw = WB.w - 4.4
  const lh = m + WB.h - 1.8 - 78.2 - 0.3
  lid.add(rbox(lw, lh, 1.6, front, {}, 0.4))
  lid.add(rbox(lw - 16, lh - 14, 0.4, pad, { y: 8, z: -0.85 }, 0.15))
  lid.add(rbox(lw - 9, lh - 9, 0.4, shade(front, -0.04), { y: 4.5, z: 0.85 }, 0.15))
  lid.add(rbox(14, 1.3, 1.6, BRASS, { y: lh - 8, z: 1.7 }, 0.5))
  lid.position.set(0, 78.1, WB.d / 2 - 1.2)
  g.add(movable(lid, { kind: 'flap', angle: PI / 2 }))
  return g
}
const WB_SURFS: SurfaceDef[] = (() => {
  const z0 = -WB.d / 2 + 2.4
  const box = (x0: number, x1: number) => rectPoly(x0, z0, x1, 7)
  return [
    { y: 77, h: 10, inside: true, shape: [box(-36.6, -15.8), box(15.8, 36.6)] },
    { y: 77, h: 12, inside: true, shape: [box(-13.6, 13.6)] },
    { y: 88.6, h: 9.4, inside: true, shape: [box(-38.6, -15.8), box(15.8, 38.6)] },
    { y: 100, h: 27.5, inside: true, shape: [box(-38.6, -9.1), box(-6.9, 38.6)] },
    drawerLevel(WB_DR),
  ]
})()

// ---------- 夹缝抽拉高柜：整架连门板往前拉出来，左右两面都能取；五层，两侧一圈细栏杆 ----------

const PR = { w: 22, d: 60, h: 182, base: 6, pull: 46, ys: [10, 47, 80, 111, 142] }
function pulloutRack(p: string[]) {
  const [front, body, acc] = p
  const g = new THREE.Group()
  const box = carcass(PR.w, PR.h, PR.d - 1.6, body, { base: PR.base, t: 1.6 })
  box.position.z = -0.8
  g.add(box)
  g.add(rbox(3.6, 1, 54, STEEL, { y: PR.base + 1.5, z: 0.4 }, 0.2))
  const rack = new THREE.Group()
  const zf = PR.d / 2
  rack.add(rbox(PR.w - 0.4, PR.h - PR.base - 0.4, 1.6, front, { y: PR.base + 0.2, z: zf - 0.8 }, 0.4))
  for (const [y, h] of [[PR.base + 4, 70], [PR.base + 78, PR.h - PR.base - 82]]) rack.add(rbox(PR.w - 7, h, 0.5, shade(front, -0.05), { y, z: zf }, 0.2))
  rack.add(rbox(1.6, 34, 1.4, acc, { x: 6, y: 88, z: zf + 1.6 }, 0.6))
  for (const y of [91, 118]) rack.add(rbox(1.2, 1.6, 1.8, acc, { x: 6, y, z: zf + 0.7 }, 0.2))
  rack.add(rbox(17.4, 170, 1.4, shade(front, -0.05), { y: PR.ys[0] - 1.6, z: -25.4 }, 0.3))
  for (const y of PR.ys) {
    rack.add(rbox(17.4, 1.6, 53.6, body, { y: y - 1.6, z: 1.9 }, 0.3))
    for (const s of [-1, 1]) for (const k of [3, 7]) rack.add(cylZ(0.35, 54, acc, s * 8.2, y + k, 1.8, 8))
  }
  g.add(movable(rack, { kind: 'drawer', dz: PR.pull }))
  return g
}
const PR_SURFS: SurfaceDef[] = PR.ys.map((y, i) => ({ y, h: i < 4 ? PR.ys[i + 1] - y - 2.1 : 35, inside: true, slide: PR.pull, shape: [rectPoly(-7.6, -24.4, 7.6, 28)] }))

// ---------- 咖啡柜：下面抽屉 + 对开门，台面放机器，搁板底下挂一排马克杯，搁板上三只豆罐，最上面玻璃门吊柜 ----------

const CF = { w: 100, d: 44, h: 200, top: 91, shelf: 140, cab: 164, ud: 28 }
const CF_LOW = { w: CF.w, d: CF.d, h: 88, base: 8, t: 1.2, sections: [{ y1: 65, front: 'doors', door: 'frame', n: 2, shelves: [38] }, { y1: 86.8, front: 'drawers', n: 2 }] } satisfies CabSpec
const CF_UP = { w: CF.w, d: CF.ud, h: CF.h - CF.cab, sections: [{ y1: CF.h - CF.cab - 1.8, front: 'doors', door: 'glass', n: 2 }] } satisfies CabSpec
function coffeeStation(p: string[]) {
  const [front, top, mugC] = p
  const g = new THREE.Group()
  const uz = -CF.d / 2 + CF.ud / 2
  g.add(cabinetModel(CF_LOW, [front, front, BRASS]))
  g.add(rbox(CF.w + 2, 3, CF.d + 0.6, top, { y: 88, z: 0.3 }, 0.8))
  // 上架：背板、两侧板、搁板、吊柜
  g.add(rbox(CF.w - 3, CF.cab - CF.top + 0.4, 1.6, shade(front, 0.04), { y: CF.top - 0.2, z: -CF.d / 2 + 0.9 }, 0.3))
  for (const s of [-1, 1]) g.add(rbox(1.8, CF.cab - CF.top + 0.4, CF.ud - 2, front, { x: s * (CF.w / 2 - 0.9), y: CF.top - 0.2, z: uz - 1 }, 0.4))
  g.add(rbox(CF.w - 3, 2.2, CF.ud - 3.4, top, { y: CF.shelf - 2.2, z: uz - 1 }, 0.5))
  const up = cabinetModel(CF_UP, [front, front, BRASS])
  up.position.set(0, CF.cab, uz)
  g.add(up)
  // 马克杯：把手穿在钩子上，杯口朝外
  const zm = uz + 3
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 17
    g.add(torus(1.1, 0.25, BRASS, { x, y: CF.shelf - 4.2, z: zm }, PI * 2, [6, 14]))
    g.add(cyl(0.3, 0.3, 1.2, BRASS, { x, y: CF.shelf - 3.2, z: zm }, 8))
    const mug = new THREE.Group()
    mug.add(cup(4.1, 3.5, 9, 0.4, i % 2 ? mugC : shade(mugC, 0.12), { y: -4.5 }))
    const ear = torus(2.3, 0.5, i % 2 ? mugC : shade(mugC, 0.12), { z: -4.6 }, PI * 2, [8, 18])
    ear.rotation.y = PI / 2
    mug.add(ear)
    mug.position.set(x, CF.shelf - 12, zm)
    mug.rotation.x = PI / 2 + 0.12
    g.add(mug)
  }
  // 豆罐
  for (const [i, x] of [-38, -26.5, -15].entries()) {
    g.add(cyl(4.8, 4.8, 12.6, i === 1 ? shade(mugC, 0.12) : C.white, { x, y: CF.shelf - 0.1, z: uz - 1 }, 24))
    g.add(cyl(5, 5, 1.8, top, { x, y: CF.shelf + 12.4, z: uz - 1 }, 24))
    g.add(ball(0.9, BRASS, { x, y: CF.shelf + 14.8, z: uz - 1 }))
  }
  return g
}
const CF_SURFS: SurfaceDef[] = [
  { y: CF.top, h: 32.6, shape: [rectPoly(-48.6, -20, 48.6, 21.8)] },
  { y: CF.shelf, h: 23.4, shape: [rectPoly(-8, -20, 47.6, 2)] },
  ...cabinetSurfaces(CF_LOW),
  ...cabinetSurfaces(CF_UP).map((s) => ({ ...s, y: s.y + CF.cab, shape: s.shape?.map((q): Poly => q.map(([x, z]) => [x, z - CF.d / 2 + CF.ud / 2])) })),
]

// ---------- 宠物窝边柜：左边拱门里是铺了软垫的窝（侧板开三只圆气窗），右边一只抽屉 + 一扇门放牵绳、口粮 ----------

const DB = { w: 112, d: 52, h: 66, base: 5, xm: 14, top: 63.5 }
const DB_DR = { x0: DB.xm, x1: DB.w / 2, y0: 46, y1: DB.top, z: DB.d / 2 - 1, depth: 46 }
function petSideboard(p: string[]) {
  const [front, top, cushion] = p
  const g = new THREE.Group()
  const x0 = -DB.w / 2
  const zf = DB.d / 2 - 1
  const zb = -DB.d / 2 + 0.8
  const dp = zf - 1.6 - zb
  const zc = (zf - 1.6 + zb) / 2
  const h = DB.top - DB.base
  const inner = shade(front, -0.04)
  g.add(rbox(DB.w - 4, DB.base + 0.3, dp - 4, shade(top, -0.12), { z: zc }, 0.3))
  g.add(rbox(DB.w - 0.4, 1.8, dp, inner, { y: DB.base, z: zc }, 0.3))
  g.add(rbox(DB.w - 0.4, h, 1.6, inner, { y: DB.base, z: zb + 0.8 }, 0.3))
  g.add(rbox(1.2, h, dp - 1.4, front, { x: DB.w / 2 - 0.6, y: DB.base, z: zc + 0.7 }, 0.3))
  g.add(rbox(1.8, h, dp - 1.4, inner, { x: DB.xm, y: DB.base, z: zc + 0.7 }, 0.3))
  // 左侧板：三只圆气窗，外面镶一圈边（板角不能小于倒角 0.36，否则轮廓往里收时自交，板面会缺一大块）
  g.add(holePanel(dp - 1.4, h, 1.8, front, [-13, 0, 13].map((x) => ({ kind: 'circle' as const, x, y: 38, r: 4.4 })), { x: x0 + 0.9, y: DB.base, z: zc + 0.7, ry: PI / 2 }, 0.4, { seg: 10 }))
  for (const z of [-13, 0, 13]) {
    const ring = torus(4.7, 0.6, top, { x: x0 + 0.3, y: DB.base + 38, z: zc + 0.7 + z }, PI * 2, [8, 24])
    ring.rotation.y = PI / 2
    g.add(ring)
  }
  // 窝门：拱形开口，外面一圈凸边
  const nw = DB.xm - x0 - 0.2
  const nx = x0 + nw / 2
  g.add(holePanel(nw, h, 1.6, front, [{ kind: 'arch', x: 0, y: 5, w: 42, h: 46 }], { x: nx, y: DB.base, z: zf - 0.8 }, 0.4))
  const rim: V3[] = [[nx - 21.6, DB.base + 5, zf], ...Array.from({ length: 17 }, (_, i): V3 => [nx - Math.cos((i / 16) * PI) * 21.6, DB.base + 30 + Math.sin((i / 16) * PI) * 21.6, zf]), [nx + 21.6, DB.base + 5, zf]]
  g.add(cappedTube(rim, 0.9, top, { seg: 48, radial: 8 }))
  g.add(rbox(45, 1.8, 1.8, top, { x: nx, y: DB.base + 3.6, z: zf }, 0.6))
  // 窝垫：一圈围边 + 中间凹下去的垫子
  const cw = DB.xm - x0 - 5
  const cy = DB.base + 1.6
  g.add(rbox(cw - 6, 6, dp - 9, shade(cushion, 0.07), { x: nx - 0.4, y: cy, z: zc + 0.8 }, 2.6))
  for (const s of [-1, 1]) g.add(rbox(10, 11, dp - 4, cushion, { x: nx - 0.4 + s * (cw / 2 - 5), y: cy, z: zc + 0.8 }, 4.5))
  g.add(rbox(cw - 8, 11, 10, cushion, { x: nx - 0.4, y: cy, z: zb + 7.2 }, 4.5))
  // 右边：隔板、抽屉、门
  const rx = (DB.xm + DB.w / 2) / 2
  g.add(rbox(DB.w / 2 - DB.xm - 1.6, 1.6, dp - 1.4, inner, { x: rx, y: 45.2, z: zc + 0.7 }, 0.3))
  g.add(drawerBox({ ...DB_DR, color: front, knob: false, front: (w, hh) => [rbox(w, hh, 1.6, front, { z: -0.8 }, 0.5), rbox(12, 1.4, 1.6, BRASS, { y: hh / 2 - 0.7, z: 0.8 }, 0.5)] }))
  g.add(hingedDoor({ x0: DB.xm, x1: DB.w / 2, y0: DB.base, y1: 46, z: zf, hinge: 'right', color: front, knob: BRASS, panel: doorPanel('frame', front, BRASS) }))
  g.add(rbox(DB.w, 2.5, DB.d, top, { y: DB.top }, 0.7))
  return g
}
const DB_SURFS: SurfaceDef[] = [
  drawerLevel(DB_DR),
  { y: DB.base + 1.8, h: 37.8, inside: true, shape: [rectPoly(DB.xm + 1.6, -22.8, DB.w / 2 - 2.4, 21.6)] },
]

// ---------- 翻盖镜梳妆书桌：中间一块桌面掀起来，背面是镜子，底下分格放化妆品；合上就是书桌，两侧各一只抽屉 ----------

const FV = { w: 100, d: 46, h: 76, y0: 60, mx: 26 }
const FV_DR = [-1, 1].map((s) => ({ x0: s < 0 ? -FV.w / 2 + 1.4 : FV.mx + 0.9, x1: s < 0 ? -FV.mx - 0.9 : FV.w / 2 - 1.4, y0: FV.y0 + 1.4, y1: FV.h - 2, z: FV.d / 2 - 0.6, depth: 40 }))
function flipVanity(p: string[]) {
  const [top, body, acc] = p
  const g = new THREE.Group()
  const bh = FV.h - 2 - FV.y0
  const inner = shade(body, -0.04)
  const zf = FV.d / 2 - 0.6
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(strutBox([sx * 46, 0, sz * 19], [sx * 45.4, FV.y0 + 0.6, sz * 18.6], 3.4, 3.4, top, 0.9))
  }
  // 桌箱
  g.add(rbox(FV.w - 2.6, 1.4, 43, inner, { y: FV.y0, z: 0 }, 0.3))
  g.add(rbox(FV.w - 0.8, bh, 1.6, body, { y: FV.y0, z: -FV.d / 2 + 1.2 }, 0.3))
  for (const s of [-1, 1]) {
    g.add(rbox(1.4, bh, 43.4, body, { x: s * (FV.w / 2 - 1.1), y: FV.y0, z: 0.5 }, 0.3))
    g.add(rbox(1.6, bh, 43, inner, { x: s * FV.mx, y: FV.y0, z: 0.3 }, 0.3))
    g.add(rbox(FV.w / 2 - FV.mx, 2, FV.d, top, { x: s * (FV.w / 2 + FV.mx) / 2, y: FV.h - 2 }, 0.6))
  }
  g.add(rbox(FV.mx * 2, bh - 0.4, 1.6, body, { y: FV.y0, z: zf - 0.8 }, 0.3))
  for (const d of FV_DR) g.add(drawerBox({ ...d, color: body, knob: false, front: (w, h) => [rbox(w, h, 1.6, body, { z: -0.8 }, 0.4), cylZ(1.1, 1.4, acc, 0, h / 2, 0.5, 16)] }))
  // 中间的分格：一条横隔 + 后排两道竖隔
  g.add(rbox(FV.mx * 2 - 1.4, 6, 0.8, inner, { y: FV.y0 + 1.2, z: 1 }, 0.2))
  for (const x of [-9, 9]) g.add(rbox(0.8, 6, 21.4, inner, { x, y: FV.y0 + 1.2, z: -9.8 }, 0.2))
  // 掀盖：背面的镜子一打开就朝前
  const lid = new THREE.Group()
  const ld = FV.d - 3
  lid.add(rbox(FV.mx * 2 - 0.5, 2, ld, top, { y: -2, z: ld / 2 }, 0.5))
  lid.add(rbox(44, 0.5, 34, acc, { y: -2.4, z: ld / 2 + 0.5 }, 0.2))
  lid.add(markMirror(noOutline(rbox(42.4, 0.4, 32.4, C.glass, { y: -2.7, z: ld / 2 + 0.5 }, 0.15))))
  lid.add(rbox(9, 1, 1.6, acc, { y: -1.6, z: ld + 0.4 }, 0.4))
  lid.position.set(0, FV.h, -FV.d / 2 + 3)
  g.add(rbox(FV.mx * 2 - 0.5, 2, 2.7, top, { y: FV.h - 2, z: -FV.d / 2 + 1.35 }, 0.5))
  g.add(movable(lid, { kind: 'flap', angle: -(98 * PI) / 180 }))
  return g
}
const FV_SURFS: SurfaceDef[] = [
  { y: FV.y0 + 1.4, h: 10.5, inside: true, shape: [rectPoly(-24.8, 1.8, 24.8, 20), rectPoly(-24.8, -20, -9.8, 0.2), rectPoly(-8.2, -20, 8.2, 0.2), rectPoly(9.8, -20, 24.8, 0.2)] },
  ...FV_DR.map((d) => drawerLevel(d)),
]

const IR_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, N.blue]],
  ['modern', [M.light, M.char, M.gray]],
  ['farmhouse', [F.sage, F.white, F.butter]],
  ['cute', [C.sakura, C.white, C.mint]],
]
const WB_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, N.sage]],
  ['modern', [M.walnut, M.char, M.gray]],
  ['classic', [CL.walnut, CL.ivory, CL.navy]],
  ['japanese', [J.hinoki, J.wood, J.ai]],
  ['retro', [R.mustard, R.caramel, R.cream]],
]
const PR_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, BRASS]],
  ['modern', [M.char, M.light, M.silver]],
  ['japanese', [J.hinoki, J.washi, J.sumi]],
  ['farmhouse', [F.navy, F.white, F.iron]],
]
const CF_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, N.sage]],
  ['industrial', [I.iron, '#8a5a3a', I.leather]],
  ['retro', [R.teal, R.caramel, R.cream]],
  ['farmhouse', [F.sage, F.white, F.butter]],
  ['modern', [M.char, M.light, M.gray]],
]
const DB_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, N.sage]],
  ['modern', [M.gray, M.walnut, M.light]],
  ['farmhouse', [F.navy, F.white, F.butter]],
  ['cute', [C.mint, C.white, C.sakura]],
]
const FV_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, BRASS]],
  ['modern', [M.walnut, M.light, M.char]],
  ['classic', [CL.ivory, CL.ivory, CL.gold]],
  ['cute', [C.white, C.sakura, BRASS]],
]

// ---------- 定义 ----------

/**
 * 带把手的柜子：按「柜体居中」搭，把手伸到前面去。这里把模型连同层板声明一起往后挪半个把手，
 * d 写上把手的总深：背面正好落在 -d/2，贴墙不留缝。knob 为把手伸出柜体正面的量
 */
function fronted(knob: number, id: string, name: string, cat: AssetDef['category'], [w, d, h]: Dims, pals: Pal[], build: Build, extra: Partial<AssetDef>) {
  const shifted: Build = (p) => {
    const g = new THREE.Group()
    const m = build(p)
    m.position.z = -knob / 2
    g.add(m)
    return g
  }
  return define(id, name, cat, [w, Math.round((d + knob) * 10) / 10, h], pals, shifted, shiftDeclared(extra, [0, 0, -knob / 2]))
}

export const HOME_COMFORT: AssetDef[] = [
  define('hc-easy-chair-set', '木框单椅（带脚凳）', 'living', [72, 133.6, 90.4], EC_PALS, fitBuild(easyChairSet), {
    type: 'armchair',
    tags: ['chair', 'seat'],
    mats: ['fabric', 'wood', 'fabric'],
  }),
  define('hc-curve-loveseat', '弧形高背双人沙发', 'living', [158, 88, 112], LS_PALS, curveLoveseat, {
    type: 'sofa',
    mats: ['fabric', 'wood', 'fabric'],
  }),
  define('hc-window-nook', '转角窗边卡座', 'living', [WN.w, WN.d, WN.h], WN_PALS, windowNook, {
    type: 'seat',
    mats: ['fabric', 'wood', 'fabric'],
    surface: WN.h,
    surfaceShape: [rectPoly(WN_X0 + 0.5, WN_Z0 + 0.5, WN.w / 2 - 0.5, WN_Z0 + 12.3), rectPoly(WN_X0 + 0.5, WN_Z0 + 12.6, WN_X0 + 12.3, WN.d / 2 - 0.5)],
    surfaces: WN_SURFS,
    openable: true,
  }),
  // 踏台要挨着地台用：一键布置不单独摆它
  define('hc-tatami-step', '榻榻米收纳踏台', 'japanese', [TS.w, TS.d, TS.hi + 0.7], TS_PALS, tatamiStep, {
    type: 'storage-cabinet',
    tags: ['set-piece'],
    mats: ['fabric', 'wood', 'fabric'],
    surface: TS.hi + 0.5,
    surfaceShape: [rectPoly(-TS.w / 2 + 9, -TS.d / 2 + 3, TS.w / 2 - 9, -1.5)],
    surfaces: [{ y: TS.lo + 0.5, h: 40, shape: [rectPoly(-TS.w / 2 + 9, 3.6, TS.w / 2 - 9, TS.d / 2 - 3)] }, ...TS_DR.map((d) => drawerLevel(d))],
    openable: true,
  }),
  define('hc-divider-shelf', '双面错格书架', 'storage', [DS.w, DS.d, DS.h], DS_PALS, dividerCase, {
    type: 'partition',
    tags: ['shelving', 'cabinet', 'open-shelf'],
    mats: ['wood', 'wood', 'wood'],
    surface: DS.h,
    surfaces: DS_SURFS,
  }),
  // 只能放在左后是墙角的位置：一键布置沿墙摆会摆到墙中间，不参与
  define('hc-corner-wardrobe', '转角衣柜（伸缩挂杆）', 'bedroom', [CW.s, CW.s, CW.h], CW_PALS, cornerWardrobe, {
    type: 'wardrobe',
    tags: ['cabinet', 'set-piece'],
    mats: ['wood', 'wood', 'metal'],
    surface: CW.h,
    surfaceShape: [cwPoly(1)],
    surfaces: CW_SURFS,
    openable: true,
  }),
  fronted(1.4, 'hc-ironing-cabinet', '烫衣板高柜', 'storage', [IR.w, IR.d, IR.h], IR_PALS, ironingCabinet, {
    type: 'storage-cabinet',
    tags: ['cabinet', 'laundry-supply'],
    mats: ['wood', 'wood', 'fabric'],
    surface: IR.h,
    surfaces: IR_SURFS,
    openable: true,
  }),
  fronted(1.3, 'hc-wall-bureau', '壁挂翻板写字柜', 'study', [WB.w, WB.d, WB.h], WB_PALS, wallBureau, {
    type: 'storage-cabinet',
    tags: ['cabinet'],
    mats: ['wood', 'wood', 'leather'],
    mount: WB.mount,
    surface: WB.mount + WB.h,
    surfaces: WB_SURFS,
    openable: true,
  }),
  fronted(2.3, 'hc-pullout-rack', '夹缝抽拉高柜', 'storage', [PR.w, PR.d, PR.h], PR_PALS, pulloutRack, {
    type: 'storage-cabinet',
    tags: ['cabinet', 'shelving'],
    mats: ['wood', 'wood', 'metal'],
    surface: PR.h,
    surfaces: PR_SURFS,
    openable: true,
  }),
  fronted(1.4, 'hc-coffee-station', '咖啡柜', 'dining', [CF.w + 2, CF.d, CF.h], CF_PALS, coffeeStation, {
    type: 'storage-cabinet',
    tags: ['cabinet', 'shelving'],
    mats: ['wood', 'wood', 'ceramic'],
    surface: CF.h,
    surfaceShape: [rectPoly(-49.5, -21.5, 49.5, 5.5)],
    surfaces: CF_SURFS,
    openable: true,
  }),
  fronted(0.6, 'hc-dogbed-sideboard', '宠物窝边柜', 'pets', [DB.w, DB.d, DB.h], DB_PALS, petSideboard, {
    type: 'pet-supply',
    tags: ['dog', 'cat', 'cabinet'],
    mats: ['wood', 'wood', 'fabric'],
    surface: DB.h,
    surfaces: DB_SURFS,
    openable: true,
  }),
  fronted(1.2, 'hc-flip-vanity', '翻盖镜梳妆书桌', 'bedroom', [FV.w, FV.d, FV.h], FV_PALS, flipVanity, {
    type: 'vanity',
    tags: ['table'],
    mats: ['wood', 'wood', 'metal'],
    surface: FV.h,
    surfaceShape: [rectPoly(-FV.w / 2 + 1, -FV.d / 2 + 1, -FV.mx - 1, FV.d / 2 - 1), rectPoly(FV.mx + 1, -FV.d / 2 + 1, FV.w / 2 - 1, FV.d / 2 - 1)],
    surfaces: FV_SURFS,
    openable: true,
  }),
]
