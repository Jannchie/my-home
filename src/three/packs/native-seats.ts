// 复古、和风、工业、北欧、可爱的餐椅，和新中式、欧式古典、美式乡村的软墩（ns- 前缀）：
// 餐椅以前五种风格都没有自己的款，软墩那三种风格只能借懒人沙发。占地和 dining-chair、beanbag 接近，一键布置换得进来。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, rbox, shade, torus } from '../toon'
import { paintMat, paintOn, type AssetDef } from '../kit'
import { PI, at, bakeMeshes, cappedTube, cornerRing, cylX, cylZ, fitBuild, lathe, mesh, noOutline, outlineSlab, range, sideSlab, smooth, strutBox, taperRod3, tube, turn, type V2, type V3 } from '../geo'
import { inCm, leaf, peony, through, type Bloom, type Ctx } from '../brush'
import { tagMat } from '../mats'
import { CL, I, J, N, define, type Pal } from '../packkit'

const metal = <T extends THREE.Object3D>(o: T) => tagMat(o, 'metal')
const cloth = <T extends THREE.Object3D>(o: T) => tagMat(o, 'fabric')

/** 一圈圈截面蒙成实体，两头封口；绕向按体积的正负自动纠正。flat：棱角分明的薄带子，按面算法线 */
function hull(rings: V3[][], color: string, flat = false) {
  const m = rings[0].length
  const n = rings.length
  const pos = rings.flat(2)
  let idx: number[] = []
  for (const i of range(n - 1)) for (const j of range(m)) {
    const [a, b] = [i * m + j, i * m + ((j + 1) % m)]
    idx.push(a, b, b + m, a, b + m, a + m)
  }
  for (const [k, up] of [[0, false], [n - 1, true]] as const) {
    const base = pos.length / 3
    const r = rings[k]
    pos.push(...r.flat(), ...[0, 1, 2].map((q) => r.reduce((s, v) => s + v[q], 0) / m))
    for (const j of range(m)) idx.push(...(up ? [base + m, base + j, base + ((j + 1) % m)] : [base + m, base + ((j + 1) % m), base + j]))
  }
  let vol = 0
  const v = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [v(idx[i]), v(idx[i + 1]), v(idx[i + 2])]
    vol += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])
  }
  if (vol < 0) idx = idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]])
  let geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  if (flat) geo = geo.toNonIndexed()
  geo.computeVertexNormals()
  return mesh(geo, color)
}
/** 圆方截面：半宽 a、半高 b，e 越大越方 */
const squircle = (a: number, b: number, e: number, n = 20): V2[] => range(n).map((i): V2 => { const t = (i / n) * PI * 2; const [c, s] = [Math.cos(t), Math.sin(t)]; return [a * Math.sign(c) * Math.abs(c) ** (2 / e), b * Math.sign(s) * Math.abs(s) ** (2 / e)] })
/** 坐面轮廓：前宽后窄的圆方形；k 往里收多少 cm */
const seatRing = (hw: number, zb: number, zf: number, k: number, n = 40): V2[] => squircle(hw - k, (zf - zb) / 2 - k, 3.4, n).map(([x, z]): V2 => [x * (1 + (z / (zf - zb)) * 0.14), z + (zf + zb) / 2])
/** 软坐垫：从下往上每圈 [往里收, 高] */
const pad = (hw: number, zb: number, zf: number, prof: V2[], color: string, n = 40) => cloth(hull(prof.map(([k, y]) => seatRing(hw, zb, zf, k, n).map(([x, z]): V3 => [x, y, z])), color))
/** 沿坐面轮廓走一圈的滚边 */
const piping = (hw: number, zb: number, zf: number, k: number, y: number, r: number, color: string) => cloth(tube(seatRing(hw, zb, zf, k, 28).map(([x, z]): V3 => [x, y, z]), r, color, { closed: true, seg: 56, radial: 6 }))

/**
 * 绕竖轴弯着的板 / 靠垫：圆心 (0, zc)，角 0 正对后面、往右为正，从 -a 扫到 a。
 * sect(t) 给 t（-1..1）处的截面 [半径, 高]
 */
const bend = (a: number, zc: number, n: number, sect: (t: number) => V2[], color: string) =>
  hull(range(n + 1).map((i) => { const t = (i / n) * 2 - 1; const q = t * a; return sect(t).map(([r, y]): V3 => [Math.sin(q) * r, y, zc - Math.cos(q) * r]) }), color)

// ---------- 喫茶椅（复古）：细锥腿、丝绒圆坐垫，一道弯靠垫压着竖棱，背后一块曲木壳 ----------

function kissaChair(p: string[]) {
  const [velvet, wood, brass] = p
  const g = new THREE.Group()
  const dk = shade(velvet, -0.09)
  // 腿：四只外撇的锥脚，铜脚套
  for (const s of [-1, 1]) for (const [z0, z1] of [[18.6, 13.6], [-20.4, -13.6]]) {
    const [a, b]: V3[] = [[s * 18.4, 0, z0], [s * 14.8, 39, z1]]
    const k = 0.13
    const mid: V3 = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
    g.add(taperRod3(a, b, 1.05, 1.95, wood, 14), metal(taperRod3(a, mid, 1.2, 1.36, brass, 14)))
  }
  g.add(outlineSlab(seatRing(20.6, -19, 19.6, 0.8), 3.6, wood, { axis: 'y', at: 37.6, bevel: 0.8, seg: 2 }))
  g.add(pad(20.6, -19, 19.6, [[1.4, 41], [0.1, 41.6], [-0.5, 43], [-0.3, 44.8], [1, 46.2], [3.6, 47.1], [8, 47.7], [14, 47.9]], velvet), piping(20.6, -19, 19.6, -0.1, 41.5, 0.42, dk), piping(20.6, -19, 19.6, 0.7, 46, 0.36, dk))
  // 靠垫：九道竖棱，两头收圆
  const [zc, r0, A] = [2.2, 20.4, 1.12]
  g.add(cloth(bend(A, zc, 90, (t) => {
    const e = Math.max(0.04, (1 - Math.abs(t) ** 7) ** 0.5)
    const rib = Math.abs(Math.cos(t * PI * 4.5)) ** 0.45
    return squircle((1.75 + 1.45 * rib) * e, (8.7 + 0.7 * rib) * e * (1 - 0.16 * t * t), 2.7, 16).map(([a, b]): V2 => [r0 + a, 67 + b])
  }, velvet)))
  // 曲木壳：贴着靠垫背面
  g.add(bend(A * 0.94, zc, 32, (t) => { const h = 7.6 * Math.max(0.12, (1 - Math.abs(t) ** 6) ** 0.5); return ([[21.4, -h], [23.6, -h + 0.5], [23.9, 0], [23.6, h - 0.5], [21.4, h]] as V2[]).map(([r, y]): V2 => [r, 67 + y]) }, wood))
  // 两根背柱：从坐框后面往上，托住曲木壳
  for (const s of [-1, 1]) {
    g.add(strutBox([s * 9, 37.4, -16.4], [s * 9.6, 70.4, -20.6], 3, 1.9, wood, 0.7))
    for (const y of [62.6, 68]) g.add(metal(cylZ(0.62, 0.5, brass, s * (9 + (y - 37) * 0.018), y, -20.75 + (68 - y) * 0.12, 12)))
  }
  return g
}

// ---------- 连子格子椅（和风）：方料细框，靠背一排竖棂，坐垫是刺子绣的七宝纹 ----------

/** 刺子绣：圆圈叠圆圈的七宝纹，一针一针的白线 */
function shippo(c: Ctx, w: number, h: number, ground: string, thread: string) {
  c.fillStyle = ground
  c.fillRect(0, 0, w, h)
  c.strokeStyle = thread
  c.lineWidth = 0.27
  const nx = 5
  const R = w / nx / Math.SQRT2
  const s = w / nx
  // 每个圆四分之一一段弧，每段弧七针
  for (let i = -1; i <= nx + 1; i++) for (let j = -1; j <= Math.ceil(h / s) + 1; j++) for (const k of range(4)) for (const q of range(7)) {
    const a0 = PI / 4 + (k * PI) / 2 + ((q + 0.18) / 7) * (PI / 2)
    c.beginPath()
    c.arc((i + 0.5) * s, (j + 0.5) * s + (h - Math.round(h / s) * s) / 2, R, a0, a0 + (0.62 / 7) * (PI / 2))
    c.stroke()
  }
}
function latticeChair(p: string[]) {
  const [wood, indigo, thread] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const X = 18.8
  for (const s of [-1, 1]) {
    g.add(rbox(3.2, 42, 3.2, wood, { x: s * X, z: 19 }, 0.7))
    // 后腿一根料：坐面以上往后仰
    g.add(sideSlab([[-21, 0], [-17.8, 0], [-16.6, 42], [-19.6, 80], [-22, 80], [-19.8, 42]], 3.2, wood, s * X, { bevel: 0.5 }))
    g.add(rbox(2, 4.6, 34.6, wood, { x: s * X, y: 36.6, z: 1 }, 0.4), rbox(1.7, 2.4, 36.4, dk, { x: s * X, y: 13, z: 0 }, 0.4))
  }
  g.add(rbox(35, 4.6, 2, wood, { y: 36.6, z: 19 }, 0.4), rbox(35, 4.6, 2, wood, { y: 36.6, z: -18 }, 0.4), rbox(36.6, 2.2, 1.7, dk, { y: 13.1, z: 4 }, 0.4))
  // 座板和坐垫
  g.add(rbox(40.6, 1.6, 36.4, wood, { y: 41, z: 1.6 }, 0.5))
  const [cw, cd] = [38.4, 34.6]
  g.add(cloth(rbox(cw, 3.4, cd, indigo, { y: 42.4, z: 1.8 }, 1.6)))
  const skin = paintOn(new THREE.PlaneGeometry(cw - 2.4, cd - 2.4), paintMat(`ns-shippo-${indigo}${thread}`, 720, Math.round((720 * (cd - 2.4)) / (cw - 2.4)), inCm(cw - 2.4, (c, w, h) => shippo(c, w, h, indigo, thread))))
  skin.rotation.x = -PI / 2
  skin.position.set(0, 45.84, 1.8)
  g.add(cloth(skin))
  // 四角的缝扣
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(cloth(ball(0.62, thread, { x: a * 11, y: 45.86, z: 1.8 + b * 10 }, [1, 0.5, 1], [10, 6])))
  // 靠背：跟着后腿的斜度，下横枨、九根竖棂穿过一根细贯、微弯的顶枨
  const back = at(0, 42, -18.2)
  back.rotation.x = -Math.atan2(2.6, 38)
  back.add(rbox(35, 3, 1.8, wood, { y: 9 }, 0.4), rbox(35, 1.2, 0.8, dk, { y: 28.4 }, 0.2))
  back.add(...range(9).map((i) => rbox(1.15, 24.4, 1.5, wood, { x: (i - 4) * 3.8, y: 11 }, 0.25)))
  g.add(back)
  const arc = (dz: number): V2[] => smooth([[-22, 1.2], [-11, 0.25], [0, 0], [11, 0.25], [22, 1.2]], 18).map(([x, z]): V2 => [x, z + dz])
  g.add(at(0, 0, -21.9, outlineSlab([...arc(0), ...arc(2.5).reverse()], 5, wood, { axis: 'y', at: 77.4, bevel: 0.6, seg: 2 })))
  return g
}

// ---------- 铆接铁架椅（工业）：方铁管架、四角三角铁，坐面三块厚木板、靠背两块，全用六角螺栓拧着 ----------

/** 六角螺栓头：朝 +z */
const bolt = (x: number, y: number, z: number, r: number, color: string) => metal(at(x, y, z, cylZ(r * 1.35, 0.24, shade(color, -0.06), 0, 0, 0.12, 14), cylZ(r, 0.6, color, 0, 0, 0.45, 6)))
function foundryChair(p: string[]) {
  const [iron, wood, steel] = p
  const g = new THREE.Group()
  const m = new THREE.Group()
  const sq = (a: V3, b: V3, w = 2.2) => m.add(strutBox(a, b, w, w, iron, 0.3))
  for (const s of [-1, 1]) {
    sq([s * 19.4, 0.8, 19.8], [s * 17.6, 43.4, 16])
    sq([s * 19.4, 0.8, -20.4], [s * 17.6, 43.4, -15.8])
    sq([s * 17.6, 42.2, -15.8], [s * 17.6, 83.4, -21])
    sq([s * 17.6, 42.3, -16.4], [s * 17.6, 42.3, 16.6])
    sq([s * 18.9, 12, -19.1], [s * 18.9, 12, 18.8], 1.8)
    m.add(...[19.8, -20.4].map((z) => tagMat(rbox(3, 1.6, 3, '#2a2a2c', { x: s * 19.4, z }, 0.4), 'plastic')))
    // 三角加强铁：腿和座梁的内角
    for (const z of [-1, 1]) {
      const zi = z > 0 ? 16.4 : -16.2
      m.add(sideSlab([[zi, 42], [zi - z * 7.4, 42], [zi + z * 0.4, 34]], 0.6, iron, s * 16.4, { bevel: 0.1 }))
      for (const [dz, y] of [[1.4, 40.2], [4.4, 40.6], [1.2, 37]]) m.add(ball(0.42, steel, { x: s * 16.05, y, z: zi - z * dz }, [0.6, 1, 1], [8, 6]))
    }
  }
  for (const z of [-15.8, 16]) sq([-17.6, 42.3, z], [17.6, 42.3, z])
  // 背后的拉杆：两根斜圆钢交在一只钢圈上
  const cross: V3 = [0, 26.5, -18.4]
  for (const s of [-1, 1]) for (const [y, z] of [[39.4, -16.6], [13.6, -19.3]]) {
    const e: V3 = [s * (y > 30 ? 17.4 : 18.4), y, z]
    const u = 3.2 / Math.hypot(e[0], e[1] - cross[1])
    m.add(taperRod3([e[0] * u, cross[1] + (e[1] - cross[1]) * u, cross[2] + (e[2] - cross[2]) * u], e, 0.42, 0.42, steel, 8))
  }
  m.add(torus(3.1, 0.5, steel, { x: 0, y: cross[1], z: cross[2] }, PI * 2, [8, 28]))
  g.add(metal(m))
  // 坐面：三块板，板边倒圆；每块四颗埋头螺栓
  for (const i of range(3)) {
    const z = 0.1 + (i - 1) * 13.3
    g.add(rbox(41, 2.6, 12.8, i === 1 ? shade(wood, -0.03) : wood, { y: 43.4, z }, 0.7))
    for (const s of [-1, 1]) g.add(metal(turn(at(s * 17.6, 45.9, z, cylZ(0.95, 0.3, steel, 0, 0, 0.1, 14), box(1.2, 0.22, 0.1, shade(steel, -0.3), { y: -0.11, z: 0.24 })), -PI / 2, 0, i * 0.7)))
  }
  // 靠背：两块板拧在后立柱前面
  const back = at(0, 42.2, -15.8)
  back.rotation.x = -Math.atan2(5.2, 41.2)
  for (const [y, h] of [[15.4, 9.4], [27, 12.4]]) {
    back.add(rbox(41, h, 2, y > 20 ? wood : shade(wood, -0.03), { y, z: 2.1 }, 0.6))
    for (const s of [-1, 1]) for (const k of [0.25, 0.75]) back.add(bolt(s * 17.6, y + h * k, 3.05, 0.8, steel))
  }
  g.add(back)
  return g
}

// ---------- 织带椅（北欧）：圆棒木框，坐面和靠背用宽棉带一上一下编出来，带子从框上绕到背面 ----------

/**
 * 编织面：两根竖框在 x = ±U、两根横框在 y = ±V（框半径 r），正面朝 +z。横竖各 nu / nv 条宽 b 的带子一上一下，两头绕过框折到背面
 */
function woven(U: number, V: number, r: number, nu: number, nv: number, b: number, warp: string, weft: string) {
  const [R, t] = [r + 0.16, 0.13]
  /** 一条带子：L 是半跨，cross 是和它交叉的各条带子的位置，ph 决定先上还是先下 */
  const strip = (L: number, cross: number[], ph: number) => {
    const pts: V2[] = range(7).map((i): V2 => { const a = PI * 1.12 - (i / 6) * (PI * 0.62); return [-L - Math.sin(a) * R, Math.cos(a) * R] })
    const mid: V2[] = []
    for (const [i, c] of cross.entries()) mid.push([c - b * 0.42, R + ((i + ph) % 2 ? 0.24 : -0.24)], [c + b * 0.42, R + ((i + ph) % 2 ? 0.24 : -0.24)])
    return [...pts, ...mid, ...pts.map(([x, z]): V2 => [-x, z]).reverse()]
  }
  const pos = (n: number, half: number) => range(n).map((i) => ((i + 0.5) / n) * 2 * half - half)
  const [xs, ys] = [pos(nv, U - r - 0.3), pos(nu, V - r - 0.3)]
  const band = (path: V2[], c: number, along: 'x' | 'y', color: string) =>
    hull(path.map(([s, z], i) => {
      const [p, q] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]]
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      const [ns, nz] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]
      return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([e, f]): V3 => { const [u, w] = [s + ns * f * t, z + nz * f * t]; return along === 'x' ? [u, c + (e * b) / 2, w] : [c + (e * b) / 2, u, w] })
    }), color, true)
  const g = new THREE.Group()
  g.add(bakeMeshes(ys.map((y, i) => band(strip(U, xs, i % 2), y, 'x', weft)), weft), bakeMeshes(xs.map((x, i) => band(strip(V, ys, (i + 1) % 2), x, 'y', warp)), warp))
  return cloth(g)
}
function webbingChair(p: string[]) {
  const [wood, warp, weft] = p
  const g = new THREE.Group()
  const [X, r] = [19.6, 1.5]
  // 前腿、后腿（往后仰的一根弯料）
  for (const s of [-1, 1]) {
    g.add(taperRod3([s * (X + 1), 0, 19.8], [s * X, 45.8, 18], 1.25, 1.85, wood, 16), ball(1.85, wood, { x: s * X, y: 45.7, z: 18 }, [1, 0.5, 1], [16, 8]))
    g.add(taperRod3([s * (X + 1), 0, -21], [s * X, 44, -16.6], 1.25, 1.9, wood, 16), taperRod3([s * X, 43.6, -16.5], [s * X, 79, -21.6], 1.9, 1.4, wood, 16), ball(1.4, wood, { x: s * X, y: 79, z: -21.6 }, [1, 0.7, 1], [16, 8]), ball(1.92, wood, { x: s * X, y: 43.8, z: -16.6 }, undefined, [16, 10]))
    g.add(cylZ(r, 34, wood, s * X, 42.4, 0.7, 16), taperRod3([s * (X + 0.6), 19, -19.2], [s * (X + 0.6), 19, 19], 0.95, 0.95, wood, 12))
  }
  for (const z of [18, -16.4]) g.add(cylX(r, 39, wood, 0, 42.4, z, 16))
  g.add(cylX(0.95, 39.6, wood, 0, 25, 18.8, 12), cylX(0.95, 39.6, wood, 0, 15, -19.4, 12))
  const seat = at(0, 42.4, 0.8, woven(X, 17.2, r, 7, 7, 4.3, warp, weft))
  seat.rotation.x = -PI / 2
  g.add(seat)
  // 靠背：上下两根横棒 + 编织面
  const lean = Math.atan2(5.1, 35.4)
  const back = at(0, 66, -19.75)
  back.rotation.x = -lean
  for (const y of [-9.4, 9.4]) back.add(cylX(1.3, 39, wood, 0, y, 0, 16))
  // 后立柱在这一段半径约 1.6：带子绕它的外圈
  back.add(woven(X, 9.4, 1.6, 4, 7, 4, warp, weft))
  g.add(back)
  return g
}

// ---------- 花瓣贝壳椅（可爱）：五瓣软包拼成扇贝形靠背，圆鼓鼓的坐垫，白漆锥腿、金色圆脚 ----------

function petalChair(p: string[]) {
  const [velvet, wood, gold] = p
  const g = new THREE.Group()
  for (const s of [-1, 1]) for (const [z0, z1] of [[17.8, 13.4], [-17.2, -12.4]]) {
    const [a, b]: V3[] = [[s * 17.6, 1.1, z0], [s * 14.2, 38.4, z1]]
    g.add(taperRod3(a, b, 0.95, 1.9, wood, 14), metal(ball(1.35, gold, { x: a[0], y: 1.35, z: a[2] }, undefined, [14, 10])), metal(turn(at(s * 17.3, 4, z0 * 0.976, torus(1.22, 0.24, gold, {}, PI * 2, [6, 20])), PI / 2)))
  }
  g.add(outlineSlab(seatRing(20, -17, 19.4, 0.6), 3, wood, { axis: 'y', at: 37, bevel: 0.8, seg: 2 }))
  g.add(pad(20, -17, 19.4, [[1.6, 39.8], [0, 40.6], [-0.7, 42.6], [-0.4, 44.8], [1, 46.4], [4, 47.6], [9, 48.3], [14, 48.5]], velvet), metal(piping(20, -17, 19.4, -0.2, 40.6, 0.4, gold)))
  // 靠背：花瓣绕着扇心散开，两边的往前包；背后垫一块同样轮廓的木壳
  const [cy, zb] = [43, -16.4]
  const back = at(0, cy, zb)
  back.rotation.x = -0.17
  const petals: [number, number, number, number][] = [[-0.98, 25.4, 6.6, 0.34], [0.98, 25.4, 6.6, -0.34], [-0.5, 32, 7.2, 0.16], [0.5, 32, 7.2, -0.16], [0, 36, 7.8, 0]]
  for (const [a, L, w, wrap] of petals) {
    const front = at(0, 0, 0, ball(1, velvet, { y: L * 0.52 }, [w, L * 0.48, 2.9], [22, 16]))
    const shell = at(0, 0, -1.6, ball(1, wood, { y: L * 0.52 }, [w + 0.5, L * 0.48 + 0.5, 1.9], [22, 14]))
    const q = at(0, 0, 0, cloth(front), shell)
    q.rotation.set(0, wrap, -a, 'ZYX')
    back.add(q)
  }
  // 扇心：一颗包扣，压住五瓣的根
  back.add(cloth(ball(4.6, velvet, { y: 5, z: 0.6 }, [1.5, 1, 0.7], [20, 12])), metal(ball(1.3, gold, { y: 6, z: 4 }, [1, 1, 0.5], [14, 8])))
  g.add(back)
  // 靠背的两根撑脚：从坐框后沿插进木壳
  for (const s of [-1, 1]) g.add(strutBox([s * 6, 37.6, -14.6], [s * 6, 56, -20.6], 3, 1.6, wood, 0.6))
  return g
}

// ---------- 织锦鼓墩（新中式）：鼓形软墩，上下两圈鼓钉滚绳，侧面缠枝牡丹织锦，顶上团花，两边垂穗 ----------

const DUN: V2[] = [[31, 2.6], [32.6, 5], [34, 11], [34.6, 18.4], [34, 26], [32.6, 32], [31, 34.4]]
function brocadePouf(p: string[]) {
  const [ground, bloomC, gold, leafC] = p
  const base = new THREE.Group()
  const g = at(0, 3, 0)
  // 五只矮脚托着木底盘
  base.add(g, ...range(5).map((i) => { const a = (i / 5) * PI * 2 + PI / 2; return cyl(2.4, 1.9, 3.6, '#5a4032', { x: Math.cos(a) * 21, z: Math.sin(a) * 21 }, 14) }))
  g.add(lathe([[0.001, 0.4], [27, 0.4], [28, 1], [28, 2.8], [0.001, 2.8]], '#5a4032', 40))
  const prof = smooth(DUN, 14)
  g.add(cloth(lathe([[0.001, 2.4], ...prof.map(([r, y]): V2 => [r - 0.15, y]), [28, 36.6], [20, 38.2], [10, 39], [0.001, 39.2]], ground, 56)))
  const W = PI * 2 * 34.4
  const petals: Bloom = { petal: bloomC, deep: shade(bloomC, -0.14), line: gold, core: gold }
  const small: Bloom = { petal: '#f3e6cf', deep: '#dcc39c', line: gold, core: gold }
  const lf = shade(leafC, 0.14)
  const side = paintMat(`ns-dun-side-${p.join('')}`, 2048, Math.round((2048 * 31.8) / W), inCm(W, (c, w, h) => {
    c.fillStyle = ground
    c.fillRect(0, 0, w, h)
    // 缠枝：一根藤上下起伏绕一整圈，弯里各托一朵花
    const n = 8
    c.strokeStyle = gold
    c.lineWidth = 0.55
    const vine = (x: number) => h / 2 + Math.sin((x / w) * PI * n) * 7
    through(c, range(n * 12 + 1).map((i): V2 => { const x = (i / (n * 12)) * w; return [x, vine(x)] }))
    c.stroke()
    for (const i of range(n)) {
      const x = ((i + 0.5) / n) * w
      const up = i % 2 ? -1 : 1
      const y = h / 2 - up * 3
      c.lineWidth = 0.4
      for (const s of [-1, 1]) {
        through(c, [[x + s * 4, y + up * 9], [x + s * 9, y + up * 3], [x + s * 10.4, y - up * 4], [x + s * 7.4, y - up * 7.4], [x + s * 5.6, y - up * 5]])
        c.stroke()
        for (const [dx, dy, a, l] of [[8.4, 5, 0.7, 6], [10.6, -1, -0.3, 5.4], [5.4, 7.6, 1.5, 5]]) leaf(c, x + s * dx, y + up * dy, s > 0 ? up * a : PI - up * a, l, leafC, lf, 0.36)
      }
      peony(c, x, y, i % 2 ? 6 : 7, i % 2 ? small : petals, i)
    }
    c.fillStyle = gold
    for (const y of [0.9, h - 1.3]) c.fillRect(0, y, w, 0.4)
  }), { loop: true })
  const skin = paintOn(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r + 0.08, y)), 56), side)
  // 贴图竖向按高度铺
  const [ps, uv] = [skin.geometry.getAttribute('position'), skin.geometry.getAttribute('uv')]
  for (let i = 0; i < ps.count; i++) uv.setY(i, (ps.getY(i) - 2.6) / 31.8)
  g.add(cloth(skin))
  // 顶面团花
  const R = 27.6
  const topGeo = new THREE.LatheGeometry([[R, 36.78], [20, 38.32], [10, 39.12], [0.001, 39.32]].map(([r, y]) => new THREE.Vector2(r, y)), 56)
  const [tp, tu] = [topGeo.getAttribute('position'), topGeo.getAttribute('uv')]
  for (let i = 0; i < tp.count; i++) tu.setXY(i, 0.5 + tp.getX(i) / (2 * R), 0.5 - tp.getZ(i) / (2 * R))
  g.add(cloth(paintOn(topGeo, paintMat(`ns-dun-top-${p.join('')}`, 768, 768, inCm(R * 2, (c, w) => {
    const o = w / 2
    c.fillStyle = ground
    c.fillRect(0, 0, w, w)
    c.strokeStyle = gold
    for (const [r, t] of [[25.4, 0.7], [23.8, 0.3], [10.6, 0.3]]) (c.lineWidth = t, c.beginPath(), c.arc(o, o, r, 0, PI * 2), c.stroke())
    for (const i of range(6)) {
      const a = (i / 6) * PI * 2
      const q = (da: number, r: number): V2 => [o + Math.cos(a + da) * r, o + Math.sin(a + da) * r]
      c.lineWidth = 0.45
      through(c, [q(0.52, 11), q(0.3, 15), q(0.42, 20.6), q(0.62, 20.6), q(0.6, 17.4)])
      c.stroke()
      for (const s of [-1, 1]) leaf(c, ...q(s * 0.3, 14.4), a + s * 0.9, 5.4, leafC, lf, 0.36)
      peony(c, ...q(0, 17.6), 4.7, i % 2 ? small : petals, a)
    }
    peony(c, o, o, 8.6, petals, 0.3)
  })))))
  // 滚绳：两股拧着的金绳，压在侧面和顶、底的接缝上
  for (const y of [2.9, 35.2]) for (const o of [0, PI]) g.add(cloth(tube(range(72).map((i): V3 => { const a = (i / 72) * PI * 2; const k = a * 18 + o; const r = 30.9 + Math.cos(k) * 0.5; return [Math.cos(a) * r, y + Math.sin(k) * 0.5, Math.sin(a) * r] }), 0.62, gold, { closed: true, seg: 144, radial: 4 })))
  // 提绳和垂穗
  for (const s of [-1, 1]) {
    const x = (r: number) => s * r
    g.add(cloth(cappedTube([[x(31), 34.8, -5.4], [x(35), 33, -4.6], [x(35.6), 28, 0], [x(35), 33, 4.6], [x(31), 34.8, 5.4]], 0.55, gold, { seg: 24, radial: 6 })))
    g.add(cloth(at(x(35.4), 0, 0, ball(1.25, gold, { y: 27.2 }, undefined, [12, 8]), lathe([[0.001, 17], [1.5, 17], [1.25, 22.6], [0.7, 25.4], [0.95, 26], [0.001, 26.4]], bloomC, 16), bakeMeshes(range(9).map((i) => { const a = (i / 9) * PI * 2; return box(0.3, 6, 0.3, bloomC, { x: Math.cos(a) * 1.4, y: 16.8, z: Math.sin(a) * 1.4 }) }), shade(bloomC, -0.1)))))
  }
  return base
}

// ---------- 拉扣天鹅绒墩（欧式古典）：菱格拉扣的鼓顶，打褶的墩身，金穗带，下摆一圈排须 ----------

function tuftedPouf(p: string[]) {
  const [velvet, gold, trim] = p
  const g = new THREE.Group()
  const R = 33
  // 顶面：菱格拉扣，扣眼下陷，扣与扣之间有折痕
  const [sx, sz] = [13.4, 11.6]
  const dents: V2[] = []
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const [x, z] = [(i + (j % 2 ? 0.5 : 0)) * sx, j * sz]; if (Math.hypot(x, z) < 26) dents.push([x, z]) }
  const crease = (x: number, z: number) => {
    // 菱格的两组斜线：离线越近越低
    const u = x / sx + z / (sz * 2)
    const v = x / sx - z / (sz * 2)
    const d = Math.min(Math.abs(u - Math.round(u)), Math.abs(v - Math.round(v)))
    return Math.exp(-((d / 0.1) ** 2))
  }
  const top = (x: number, z: number) => {
    const q = Math.hypot(x, z) / R
    const dome = 34.4 + 7.4 * Math.sqrt(Math.max(0, 1 - q ** 3.4))
    const fade = q > 0.86 ? Math.max(0, 1 - (q - 0.86) / 0.12) : 1
    return dome - fade * (1.5 * crease(x, z) + 2.4 * Math.max(0, ...dents.map(([a, b]) => Math.exp(-(((x - a) ** 2 + (z - b) ** 2) / 5)))))
  }
  const [nr, na] = [24, 64]
  const pos: number[] = [0, top(0, 0), 0]
  const idx: number[] = []
  for (const i of range(nr)) for (const j of range(na)) {
    const r = R * Math.sin(((i + 1) / nr) * (PI / 2)) ** 0.9
    const a = (j / na) * PI * 2
    pos.push(Math.cos(a) * r, top(Math.cos(a) * r, Math.sin(a) * r), Math.sin(a) * r)
    const k = 1 + i * na + j
    const n = 1 + i * na + ((j + 1) % na)
    if (!i) idx.push(0, n, k)
    else idx.push(k - na, n - na, n, k - na, n, k)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  g.add(cloth(mesh(geo, velvet)), cloth(bakeMeshes(dents.map(([x, z]) => ball(1.05, velvet, { x, y: top(x, z) + 0.35, z }, [1, 0.55, 1], [8, 5])), shade(velvet, 0.05))))
  // 折痕：扣和扣之间一道深色的褶，最外圈的扣往墩沿收出去
  const folds = dents.flatMap(([x, z]) => ([[sx / 2, sz], [-sx / 2, sz], [sx / 2, -sz], [-sx / 2, -sz]] as V2[]).flatMap(([dx, dz], k) => {
    const q = Math.hypot(x + dx, z + dz)
    const inside = dents.some(([a, b]) => Math.hypot(a - x - dx, b - z - dz) < 0.1)
    if (inside && k > 1) return []
    const end = inside ? 1 : Math.min(1, Math.max(0.2, 1 - (q - 30.4) / 13.4))
    return [tube(range(6).map((i): V3 => { const [u, v] = [x + (dx * end * i) / 5, z + (dz * end * i) / 5]; return [u, top(u, v) + 0.1, v] }), 0.32, velvet, { seg: 6, radial: 4 })]
  }))
  g.add(noOutline(cloth(bakeMeshes(folds, shade(velvet, -0.1)))))
  // 墩身：一圈竖褶，中间微鼓
  const n = 44
  const body: V3[][] = [[31.4, 8], [32.6, 13], [33, 21], [32.8, 29], [32, 33], [32.6, 34.6]].map(([r, y]) => range(n * 3).map((i): V3 => { const a = (i / (n * 3)) * PI * 2; const q = r + Math.cos(a * n) * 0.7; return [Math.cos(a) * q, y, Math.sin(a) * q] }))
  g.add(cloth(hull(body, velvet)))
  g.add(lathe([[0.001, 3.8], [29, 3.8], [29.4, 9], [0.001, 9]], shade(trim, -0.12), 40), ...range(4).map((i) => { const a = PI / 4 + (i * PI) / 2; return cyl(2.6, 2, 4.2, '#4a3428', { x: Math.cos(a) * 21, z: Math.sin(a) * 21 }, 14) }))
  // 金穗带：顶沿一道、下摆一道；排须一根根垂到离地一指
  g.add(cloth(torus(32.9, 0.75, gold, { y: 34.7, rx: PI / 2 }, PI * 2, [8, 64])), cloth(torus(32.4, 0.95, gold, { y: 9.4, rx: PI / 2 }, PI * 2, [8, 64])))
  const strands = range(100).map((i) => { const a = (i / 100) * PI * 2; const m = cyl(0.75, 0.95, 5.8 - (i % 2) * 0.3, trim, {}, 5); m.position.set(Math.cos(a) * 32.3, 6.3 + (i % 2) * 0.15, Math.sin(a) * 32.3); return m })
  g.add(cloth(noOutline(bakeMeshes(strands, trim))))
  return g
}

// ---------- 条纹床垫布方墩（美式乡村）：老式手工床垫的做法，上下沿捏成一圈圆棱，面上羊毛球拉点，两侧麻绳提手 ----------

function tickingPouf(p: string[]) {
  const [linen, stripe, tuft] = p
  const g = new THREE.Group()
  const [S, r, y0, y1] = [32, 7, 4.8, 32.2]
  const rough = (c: Ctx, w: number, h: number) => {
    c.fillStyle = linen
    c.fillRect(0, 0, w, h)
    // 床垫布的条纹：一道粗的两边各两道细的
    c.fillStyle = stripe
    const n = Math.round(w / 8)
    for (const i of range(n)) for (const [dx, t] of [[0, 1.5], [-1.7, 0.32], [1.7, 0.32], [-2.6, 0.18], [2.6, 0.18]]) c.fillRect(((i + 0.5) * w) / n + dx - t / 2, 0, t, h)
    // 布纹
    c.globalAlpha = 0.07
    c.fillStyle = '#5c4a36'
    for (let y = 0; y < h; y += 0.7) c.fillRect(0, y, w, 0.22)
    c.globalAlpha = 1
  }
  const stripes = (w: number, h: number, key: string) => { const k = 768 / Math.max(w, h); return paintMat(`ns-tick-${key}-${linen}${stripe}`, Math.round(w * k), Math.round(h * k), inCm(w, rough)) }
  /** 一片面：n × m 的网格，f 给位置，out 是朝外的方向 */
  const patch = (n: number, m: number, f: (u: number, v: number) => V3, out: V3, mat: THREE.MeshToonMaterial) => {
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (const j of range(m + 1)) for (const i of range(n + 1)) (pos.push(...f(i / n, j / m)), uv.push(i / n, j / m))
    for (const j of range(m)) for (const i of range(n)) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1) }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const nor = geo.getAttribute('normal')
    const c = Math.floor(nor.count / 2)
    if (nor.getX(c) * out[0] + nor.getY(c) * out[1] + nor.getZ(c) * out[2] < 0) (geo.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]])), geo.computeVertexNormals())
    const skin = paintOn(geo, mat)
    skin.castShadow = true
    return cloth(skin)
  }
  const spots = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j): V2 => [i * 16.4, j * 16.4]))
  const lid = (x: number, z: number) => y1 + 3.2 * (1 - (x / S) ** 4) * (1 - (z / S) ** 4) - 2.4 * Math.max(...spots.map(([a, b]) => Math.exp(-((x - a) ** 2 + (z - b) ** 2) / 9)))
  // 顶面：圆角方形，边上压在圆棱底下
  const sq = (t: number) => 2 * t - 1
  g.add(patch(30, 30, (u, v) => { const [a, b] = [sq(u) * S, -sq(v) * S]; const k = Math.min(1, (S - r + r * Math.SQRT1_2 + 0.4) / Math.max(1, (Math.abs(a) + Math.abs(b)) / 2 + 0.001)); const c = Math.abs(a) > S - r && Math.abs(b) > S - r ? k : 1; const [x, z] = [a * c, b * c]; return [x, lid(x, z), z] }, [0, 1, 0], stripes(S * 2, S * 2, 'top')))
  // 四面：每片带两头半个圆角，中间往外鼓
  const arc = (r * PI) / 4
  const half = S - r + arc
  for (const k of range(4)) {
    const q = new THREE.Group()
    q.add(patch(28, 8, (u, v) => {
      const s = sq(u) * half
      const o = Math.max(0, Math.abs(s) - (S - r)) / r
      const bulge = 1.5 * Math.sin(v * PI) * (1 - 0.4 * Math.abs(sq(u)) ** 3)
      const [nx, nz] = [Math.sign(s) * Math.sin(o), Math.cos(o)]
      return [Math.sign(s) * Math.min(Math.abs(s), S - r) + nx * (o ? r + bulge : 0), y0 + (y1 - y0) * v, S - r + nz * (r + bulge)]
    }, [0, 0, 1], stripes(half * 2, y1 - y0, 'side')))
    // 侧面两道纳缝的针脚
    const stitch = noOutline(cloth(bakeMeshes([11.8, 24.6].flatMap((y) => range(12).map((i) => box(2.6, 0.32, 0.32, stripe, { x: (i - 5.5) * 4.1, y, z: S + 1.5 * Math.sin(((y - y0) / (y1 - y0)) * PI) * (1 - 0.4 * (Math.abs(i - 5.5) / 7) ** 3) - 0.02 }))), shade(stripe, -0.06))))
    stitch.castShadow = false
    q.add(stitch)
    q.rotation.y = (k * PI) / 2
    g.add(q)
  }
  // 圆棱：上下各一圈，手缝的捏边
  const roll = cornerRing(S * 2 + 1, S * 2 + 1, r + 0.5, 0, 0, 7)
  for (const y of [y0 + 0.2, y1 + 0.1]) g.add(cloth(tube(roll.map(([x, z]): V3 => [x, y, z]), 1.5, linen, { closed: true, seg: 84, radial: 7 })))
  g.add(cloth(outlineSlab(cornerRing(S * 2, S * 2, r), 2.4, linen, { axis: 'y', at: 3.5 })), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => cyl(2.4, 2, 4, '#8c6a4a', { x: a * 22, z: b * 22 }, 14))))
  // 拉点：一撮羊毛
  g.add(cloth(bakeMeshes(spots.flatMap(([x, z]) => range(5).map((i) => { const a = (i / 5) * PI * 2; return ball(0.8, tuft, { x: x + Math.cos(a) * 0.75, y: lid(x, z) + 0.5, z: z + Math.sin(a) * 0.75 }, [1, 0.8, 1], [7, 5]) })), tuft)))
  // 麻绳提手：穿过皮垫片打结
  for (const s of [-1, 1]) {
    g.add(cloth(cappedTube([[s * 32.6, 21.6, -8], [s * 34.4, 21, -8], [s * 35.2, 17.4, -5], [s * 35.3, 16.4, 0], [s * 35.2, 17.4, 5], [s * 34.4, 21, 8], [s * 32.6, 21.6, 8]], 0.72, '#c8a878', { seg: 32, radial: 7 })))
    for (const z of [-8, 8]) g.add(tagMat(cylX(1.9, 0.6, '#8a5a3c', s * 33.7, 21.5, z, 18), 'leather'))
  }
  return g
}

// ---------- 配色 ----------

const KISSA_PALS: Pal[] = [
  ['retro', ['#a83a35', '#6b432c', '#c9a25a']],
  ['retro', ['#2f7f78', '#7a4e32', '#c9a25a']],
  ['retro', ['#d29a2c', '#5e3a28', '#c9a25a']],
]
const KOSHI_PALS: Pal[] = [
  ['japanese', [J.hinoki, '#33507c', '#eef0ea']],
  ['japanese', [J.wood, '#7f8f6a', '#f3eedd']],
  ['japanese', [J.dark, '#a24a38', '#f3e8d8']],
]
const FOUNDRY_PALS: Pal[] = [
  ['industrial', [I.iron, I.walnut, '#a9adb2']],
  ['industrial', ['#5d6166', '#a47148', '#c3b18a']],
  ['industrial', ['#7d3f2c', '#5b4030', '#a9adb2']],
]
const WEB_PALS: Pal[] = [
  ['nordic', [N.oak, '#ede6d8', '#d3c8b4']],
  ['nordic', [N.oakL, '#8fa3b2', '#e9e4d8']],
  ['nordic', ['#c39a6a', '#a3b39a', '#efe9dc']],
]
const PETAL_PALS: Pal[] = [
  ['cute', ['#ffc3d0', '#fff6ec', '#e8c27a']],
  ['cute', ['#c5dff5', '#fff6ec', '#e8c27a']],
  ['cute', ['#d8c8f2', '#fbf3ea', '#e8c27a']],
]
const DUN_PALS: Pal[] = [
  ['chinese', ['#9c3a32', '#e6a79a', '#d2a75c', '#6f8f74']],
  ['chinese', ['#2f4660', '#d98f86', '#cda75f', '#7f9f8a']],
  ['chinese', ['#d9c9a4', '#b2493f', '#a8803e', '#6f8a66']],
]
const TUFT_PALS: Pal[] = [
  ['classic', [CL.wine, CL.gold, '#c9a566']],
  ['classic', ['#5d7268', CL.gold, '#cdb27a']],
  ['classic', ['#d9c8a8', '#b8934e', '#c4a468']],
]
const TICK_PALS: Pal[] = [
  ['farmhouse', ['#f0e8d8', '#46597a', '#f8f3e6']],
  ['farmhouse', ['#efe5d0', '#a24a3c', '#f8f1e0']],
  ['farmhouse', ['#ece4d2', '#6f7f62', '#f6f0df']],
]

const DINING_CHAIR: Partial<AssetDef> = { type: 'dining-chair', tags: ['chair', 'dining-seat', 'multi-ok', 'seat'] }
const POUF: Partial<AssetDef> = { type: 'floor-cushion', tags: ['multi-ok'] }

export const NATIVE_SEATS: AssetDef[] = [
  define('ns-chair-kissa', '丝绒喫茶椅', 'dining', [42.9, 41.8, 76.6], KISSA_PALS, fitBuild(kissaChair), { ...DINING_CHAIR, mats: ['fabric', 'wood', 'metal'] }),
  define('ns-chair-koshi', '竖棂靠背餐椅', 'dining', [44, 42.6, 82.4], KOSHI_PALS, fitBuild(latticeChair), { ...DINING_CHAIR, mats: ['wood', 'fabric', 'fabric'] }),
  define('ns-chair-foundry', '螺栓铁架木板椅', 'dining', [41.8, 43.4, 83.5], FOUNDRY_PALS, fitBuild(foundryChair), { ...DINING_CHAIR, mats: ['metal', 'wood', 'metal'] }),
  define('ns-chair-webbing', '棉织带餐椅', 'dining', [43.8, 44.1, 80.1], WEB_PALS, fitBuild(webbingChair), { ...DINING_CHAIR, mats: ['wood', 'fabric', 'fabric'] }),
  define('ns-chair-petal', '花瓣贝壳椅', 'dining', [44.8, 44.8, 78.8], PETAL_PALS, fitBuild(petalChair), { ...DINING_CHAIR, mats: ['fabric', 'paint', 'metal'] }),
  define('ns-pouf-brocade', '织锦鼓墩', 'living', [73.8, 69.4, 42.3], DUN_PALS, fitBuild(brocadePouf), { ...POUF, mats: ['fabric', 'fabric', 'fabric', 'fabric'] }),
  define('ns-pouf-tufted', '拉扣天鹅绒墩', 'living', [67.4, 67.4, 41.8], TUFT_PALS, fitBuild(tuftedPouf), { ...POUF, mats: ['fabric', 'fabric', 'fabric'] }),
  define('ns-pouf-ticking', '床垫布方墩', 'living', [72, 68.5, 35.4], TICK_PALS, fitBuild(tickingPouf), { ...POUF, mats: ['fabric', 'fabric', 'fabric'] }),
]
