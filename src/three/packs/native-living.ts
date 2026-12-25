// 复古茶几、和风书架、可爱餐桌、乡村衣帽架，工业台灯、复古壁灯，新中式、乡村、古典、工业的墙面挂件（nl- 前缀）：
// 一键布置里用得多、这几种风格却没有自己款式的客餐厅件。画面都是自己画的。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, rbox, shade, torus } from '../toon'
import { paintMat, paintOn, paintPanel, paintRound, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { PI, at, bakeMeshes, cappedTube, clearMat, cornerRing, cylX, cylZ, faceSlab, fitBuild, fitWall, lathe, litOutlined, mesh, noOutline, outlineSlab, range, rod3, smooth, strutBox, taperRod3, tube, turn, type V2, type V3 } from '../geo'
import { bough, goldfish, inCm, leaf, peony, plum, through, type Bloom, type Ctx } from '../brush'
import { slideDoor } from '../cabinetKit'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, define, hookRing, type Build, type Pal } from '../packkit'

const metal = <T extends THREE.Object3D>(o: T) => tagMat(o, 'metal')
const cloth = <T extends THREE.Object3D>(o: T) => tagMat(o, 'fabric')
/** 蝴蝶结的一只环：扁长的带圈，带子有宽度 */
const loop = (r: number, a: number, color: string) => { const m = torus(r, r * 0.17, color, {}, PI * 2, [6, 20]); m.scale.set(1.25, 0.74, 2.6); m.rotation.z = a; return m }
/** 壁挂件：背面贴墙，最低点落在 mount */
const hung = (build: (p: string[]) => THREE.Object3D, mount: number, d: number): Build => (p) => fitWall(build(p), mount, d)
const disc = (c: Ctx, x: number, y: number, r: number) => (c.beginPath(), c.arc(x, y, r, 0, PI * 2))

// ---------- 花砖茶几（复古）：柚木框里嵌 36 块釉面砖，每四块拼出一朵大花，底下一层木条搁架 ----------

const TT = { s: 82, h: 39.4, n: 6, in: 68.4, shelf: 13 }
function tileTable(p: string[]) {
  const [wood, glaze, petal, core] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const { s, h, n, shelf } = TT
  const e = s / 2
  // 台面框：四边 6.4 宽的料，内侧让出砖的位置
  g.add(outlineSlab(cornerRing(s, s, 4), 4.6, wood, { axis: 'y', at: h - 4.6, bevel: 1, seg: 2, holes: [cornerRing(TT.in + 0.6, TT.in + 0.6, 0.6)] }))
  g.add(rbox(TT.in + 2, 2, TT.in + 2, '#d8cdb8', { y: h - 3.6 }, 0.1))
  const pitch = TT.in / n
  const t = pitch - 0.7
  const cells = range(n * n).map((k): V2 => [((k % n) + 0.5) * pitch - TT.in / 2, (Math.floor(k / n) + 0.5) * pitch - TT.in / 2])
  g.add(tagMat(bakeMeshes(cells.map(([x, z]) => box(t, 1.2, t, glaze, { x, y: h - 1.7, z })), shade(glaze, -0.04)), 'ceramic'))
  // 每块砖的釉面：同一张画按砖切开贴，砖缝是真的缝
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (const [x, z] of cells) {
    const b = pos.length / 3
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [u, v] = [x + (a * (t - 0.3)) / 2, z + (c * (t - 0.3)) / 2]
      pos.push(u, h - 0.46, v)
      uv.push(u / TT.in + 0.5, 0.5 - v / TT.in)
    }
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  g.add(tagMat(paintOn(geo, paintMat(`nl-tile-${p.join('')}`, 1024, 1024, inCm(TT.in, (c, w) => {
    c.fillStyle = glaze
    c.fillRect(0, 0, w, w)
    const m = w / 3
    for (const i of range(3)) for (const j of range(3)) {
      const [cx, cy] = [(i + 0.5) * m, (j + 0.5) * m]
      c.save()
      c.translate(cx, cy)
      // 八片花瓣：四片正对砖角、四片压着砖缝；外圈一道圆环和邻居的相接
      c.strokeStyle = petal
      c.lineWidth = 1.1
      disc(c, 0, 0, m / 2 - 0.9)
      c.stroke()
      for (const k of range(8)) {
        c.save()
        c.rotate((k * PI) / 4)
        c.beginPath()
        c.moveTo(0, -2)
        c.bezierCurveTo(4.4, -4.4, 3.8, -8.6, 0, -9.4)
        c.bezierCurveTo(-3.8, -8.6, -4.4, -4.4, 0, -2)
        c.fillStyle = k % 2 ? petal : shade(petal, 0.12)
        c.fill()
        c.strokeStyle = shade(petal, -0.12)
        c.lineWidth = 0.28
        c.stroke()
        c.beginPath()
        c.moveTo(0, -3.4)
        c.lineTo(0, -7.4)
        c.stroke()
        c.restore()
      }
      c.fillStyle = core
      disc(c, 0, 0, 2.7)
      c.fill()
      c.fillStyle = shade(core, -0.16)
      disc(c, 0, 0, 1.1)
      c.fill()
      c.restore()
    }
    // 四朵花之间的角花
    for (const i of range(4)) for (const j of range(4)) {
      c.fillStyle = core
      c.beginPath()
      const [x, y] = [i * m, j * m]
      for (const k of range(4)) { const a = (k * PI) / 2; c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6); c.quadraticCurveTo(x, y, x + Math.cos(a + PI / 2) * 2.6, y + Math.sin(a + PI / 2) * 2.6) }
      c.fill()
    }
    // 釉的窑变：每块砖深浅不一
    for (const k of range(n * n)) {
      c.globalAlpha = 0.05 + ((k * 7) % 5) * 0.022
      c.fillStyle = k % 3 ? '#5a3a20' : '#ffffff'
      c.fillRect((k % n) * (w / n), Math.floor(k / n) * (w / n), w / n, w / n)
    }
    c.globalAlpha = 1
  }))), 'ceramic'))
  // 圆锥腿和望板、搁架
  const [L, l] = [e - 6.2, e - 7.4]
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(taperRod3([a * L, 0.1, b * L], [a * l, h - 4, b * l], 1.5, 2.6, wood, 16))
  for (const a of [-1, 1]) g.add(rbox(l * 2, 4.4, 1.9, dk, { y: h - 8.6, z: a * l }, 0.4), rbox(1.9, 4.4, l * 2, dk, { x: a * l, y: h - 8.6 }, 0.4))
  const k = L - (shelf / h) * 1.2
  for (const a of [-1, 1]) g.add(cylX(1.1, k * 2, wood, 0, shelf, a * k, 12))
  g.add(...range(11).map((i) => rbox(3.4, 1.2, k * 2 + 1.6, wood, { x: (i - 5) * 5.6, y: shelf + 0.8 }, 0.4)))
  return g
}

// ---------- 违棚书架（和风）：高低错开的搁板用短柱相连，顶板两头翘起，底下两扇竖棂推拉门 ----------

const CD = { w: 82, d: 33, h: 176, cab: 48, zf: 14.6 }
const CD_A = [82, 96] as const
const CD_B = [148, 134] as const
function chigaiShelf(p: string[]) {
  const [wood, paper, iron] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  const { w, d, h, cab, zf } = CD
  const [iw, zb] = [w / 2 - 4.4, -d / 2]
  const D = d - 1.8
  const zc = -0.2
  for (const s of [-1, 1]) {
    g.add(rbox(2.4, h - 4, D, wood, { x: s * (iw + 1.2), z: zc }, 0.4))
    // 侧板底下挖出两只脚的样子：贴一条深色的地栿
    g.add(rbox(3.2, 4, D + 1, dk, { x: s * (iw + 1.2), z: zc }, 0.6))
  }
  g.add(rbox(iw * 2 + 0.4, h - 9, 0.9, shade(wood, 0.05), { y: 5, z: zb + 0.95 }, 0.1))
  g.add(rbox(iw * 2 + 0.4, 2.2, D, wood, { y: 6, z: zc }, 0.3), rbox(iw * 2 + 0.4, 4.4, 1.6, dk, { y: 2, z: zf - 1.6 }, 0.3), rbox(iw * 2 + 0.4, 2.4, D, wood, { y: cab, z: zc }, 0.4), rbox(iw * 2 + 0.4, 2, D - 1, wood, { y: 118, z: zc }, 0.4))
  // 顶板：两头往上翘（笔返）
  const top: V2[] = [[-w / 2 + 2.6, h - 4.4], [w / 2 - 2.6, h - 4.4], ...smooth([[w / 2 - 0.6, h - 3.4], [w / 2, h - 1.6], [w / 2 - 0.3, h], [w / 2 - 1.3, h - 1], [w / 2 - 3, h - 2]], 9), ...smooth([[-w / 2 + 3, h - 2], [-w / 2 + 1.3, h - 1], [-w / 2 + 0.3, h], [-w / 2, h - 1.6], [-w / 2 + 0.6, h - 3.4]], 9)]
  g.add(outlineSlab(top, D + 1.4, wood, { at: zc, bevel: 0.25 }))
  // 错开的两组搁板 + 相连的短柱（海老束）
  for (const [[yl, yr], q] of [[CD_A, 9], [CD_B, 9]] as const) {
    const depth = D - 3
    g.add(rbox(iw + q, 1.9, depth, wood, { x: (-iw + q) / 2, y: yl, z: zc - 1 }, 0.4), rbox(iw + q, 1.9, depth, wood, { x: (iw - q) / 2, y: yr, z: zc - 1 }, 0.4))
    const [lo, hi] = [Math.min(yl, yr) + 1.8, Math.max(yl, yr) + 0.1]
    for (const [x, z] of [[-q + 2, zc + depth / 2 - 3], [q - 2, zc + depth / 2 - 3]]) g.add(rbox(1.8, hi - lo, 1.8, dk, { x, y: lo, z }, 0.4))
  }
  // 推拉门：前后两道槽；框、和纸、一排竖棂、圆形铁拉手
  const dw = iw + 1.6
  for (const s of [-1, 1]) {
    const z = s > 0 ? zf - 0.9 : zf - 2.9
    const cx = s * (iw - dw / 2)
    const [y0, H] = [8.4, cab - 8.6]
    const hy = y0 + H / 2
    const parts: THREE.Object3D[] = [
      ...[-1, 1].map((e) => rbox(2.6, H, 1.6, wood, { x: cx + e * (dw / 2 - 1.3), y: y0, z }, 0.3)),
      rbox(dw - 5, 2.8, 1.6, wood, { x: cx, y: y0, z }, 0.3), rbox(dw - 5, 2.6, 1.6, wood, { x: cx, y: y0 + H - 2.6, z }, 0.3),
      tagMat(box(dw - 4.8, H - 5, 0.4, paper, { x: cx, y: y0 + 2.6, z: z - 0.35 }), 'paper'),
      bakeMeshes([...range(8).map((i) => box(0.9, H - 5, 0.8, wood, { x: cx + (i - 3.5) * ((dw - 5) / 8), y: y0 + 2.6, z: z + 0.2 })), box(dw - 5, 0.9, 0.6, wood, { x: cx, y: hy + 9, z: z + 0.15 }), box(dw - 5, 0.9, 0.6, wood, { x: cx, y: hy - 9.8, z: z + 0.15 })], dk),
      metal(at(cx + s * (dw / 2 - 1.3), hy, z + 0.85, cylZ(1, 0.3, iron, 0, 0, 0, 18), cylZ(0.62, 0.34, shade(iron, -0.12), 0, 0, 0.03, 14))),
    ]
    // 前面那扇往左推，后面那扇不动
    g.add(s > 0 ? slideDoor(parts, 4 - dw) : at(0, 0, 0, ...parts))
  }
  return g
}
const CD_IN = 36.4
const CD_SURFS: SurfaceDef[] = [
  { y: 8.2, h: 38, inside: true, shape: [rectPoly(-CD_IN + 0.4, -14, CD_IN - 0.4, 10)] },
  { y: 50.4, h: 30, shape: [rectPoly(-CD_IN + 0.4, -14, CD_IN - 0.4, 13)] },
  { y: 83.9, h: 32, shape: [rectPoly(-CD_IN + 0.4, -14, -9.4, 11)] },
  { y: 97.9, h: 18.4, shape: [rectPoly(9.4, -14, CD_IN - 0.4, 11)] },
  { y: 120, h: 12.6, shape: [rectPoly(-CD_IN + 0.4, -14, CD_IN - 0.4, 12)] },
  { y: 149.9, h: 20, shape: [rectPoly(-CD_IN + 0.4, -14, -9.4, 11)] },
  { y: 135.9, h: 34, shape: [rectPoly(9.4, -14, CD_IN - 0.4, 11)] },
]

// ---------- 花边餐桌（可爱）：圆角桌面，四边荷叶边望板，珠子串起来的腿 ----------

const LT = { w: 120, d: 80, h: 72.6 }
function laceTable(p: string[]) {
  const [top, body, line, gold] = p
  const g = new THREE.Group()
  const { w, d, h } = LT
  g.add(outlineSlab(cornerRing(w, d, 13, 0, 0, 9), 2.8, top, { axis: 'y', at: h - 2.8, bevel: 1.2, seg: 2 }), outlineSlab(cornerRing(w - 3.4, d - 3.4, 11.6, 0, 0, 9), 1.4, body, { axis: 'y', at: h - 4, bevel: 0.3 }))
  // 桌面上画一圈花边：压在离桌沿 7cm 的地方，像铺了块镂空的桌布
  const [pw, pd] = [w - 9, d - 9]
  const lace = paintPanel(pw, pd, `nl-lace-${p.join('')}`, inCm(pw, (c, a, b) => {
    c.fillStyle = top
    c.fillRect(0, 0, a, b)
    c.strokeStyle = line
    const edge = (m: number) => { c.beginPath(); c.roundRect(m, m, a - m * 2, b - m * 2, 9) }
    for (const [m, t] of [[5.6, 0.5], [6.8, 0.22]]) (c.lineWidth = t, edge(m), c.stroke())
    // 一圈扇贝边，每只扇贝里一个小孔
    c.fillStyle = line
    const run = (n: number, x0: number, y0: number, x1: number, y1: number, rot: number) => {
      for (const i of range(n)) {
        const [x, y] = [x0 + ((x1 - x0) * (i + 0.5)) / n, y0 + ((y1 - y0) * (i + 0.5)) / n]
        c.save()
        c.translate(x, y)
        c.rotate(rot)
        c.lineWidth = 0.42
        c.beginPath()
        c.arc(0, 0, Math.hypot(x1 - x0, y1 - y0) / n / 2, PI, PI * 2)
        c.stroke()
        disc(c, 0, -1.1, 0.5)
        c.fill()
        c.restore()
      }
    }
    run(15, 14.6, 5.4, a - 14.6, 5.4, 0)
    run(15, 14.6, b - 5.4, a - 14.6, b - 5.4, PI)
    run(7, 5.4, 14.6, 5.4, b - 14.6, -PI / 2)
    run(7, a - 5.4, 14.6, a - 5.4, b - 14.6, PI / 2)
    // 四角各一朵小花
    for (const [x, y] of [[13.6, 13.6], [a - 13.6, 13.6], [13.6, b - 13.6], [a - 13.6, b - 13.6]]) {
      c.fillStyle = line
      for (const k of range(5)) { const t = (k / 5) * PI * 2 - PI / 2; disc(c, x + Math.cos(t) * 1.7, y + Math.sin(t) * 1.7, 1.25); c.fill() }
      c.fillStyle = gold
      disc(c, x, y, 1)
      c.fill()
    }
  }), { rx: -PI / 2, hd: 1024 })
  lace.position.set(0, h + 0.05, pd / 2)
  g.add(tagMat(lace, 'paint'))
  // 望板：下沿一排半圆
  const [X, Z] = [w / 2 - 11, d / 2 - 11]
  const apron = (len: number, n: number) => {
    const q = len / n
    const y = h - 3.8
    return outlineSlab([[-len / 2, y], [-len / 2, y - 6], ...range(n).flatMap((i) => range(7).map((j): V2 => { const a = PI + (j / 6) * PI; return [-len / 2 + q * (i + 0.5) + Math.cos(a) * q * 0.4999, y - 6 + Math.sin(a) * q * 0.42] })), [len / 2, y - 6], [len / 2, y]], 1.8, body, { bevel: 0.4 })
  }
  for (const s of [-1, 1]) g.add(at(0, 0, s * (Z + 0.6), apron(X * 2 - 5, 11)), turn(at(s * (X + 0.6), 0, 0, apron(Z * 2 - 5, 6)), 0, PI / 2))
  // 腿：上段方墩，下面一串珠子由大到小，金色圆脚
  const beads: V2[] = [[0.001, 2.4]]
  const ys = [2.4, 10.4, 18.8, 27.6, 36.8, 46.4, 56.4]
  for (const i of range(6)) {
    const [a, b] = [ys[i], ys[i + 1]]
    const r = 2.9 + i * 0.28
    for (const j of range(8)) { const t = (j + 0.5) / 8; beads.push([1.5 + (r - 1.5) * Math.sin(t * PI) ** 0.62, a + (b - a) * t]) }
  }
  beads.push([1.6, 56.4], [0.001, 56.6])
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    g.add(lathe(beads, body, 16).translateX(s * X).translateZ(k * Z), rbox(7.4, h - 3.6 - 56, 7.4, body, { x: s * X, y: 56, z: k * Z }, 1.2))
    g.add(metal(ball(2.1, gold, { x: s * X, y: 2, z: k * Z }, [1, 0.95, 1], [16, 10])), metal(torus(2.6, 0.4, gold, { x: s * X, y: 55.9, z: k * Z, rx: PI / 2 }, PI * 2, [6, 22])))
  }
  return g
}

// ---------- 谷仓立柱衣帽架（乡村）：方木立柱、十字脚加斜撑，上下两圈铸铁双头钩 ----------

const CR = { w: 50, h: 178, y1: 158, y2: 126 }
function barnRack(p: string[]) {
  const [wood, iron, cap] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  // 立柱：中段四棱削角，上下留方
  g.add(rbox(7.4, 26, 7.4, wood, { y: 5 }, 0.6), rbox(7.4, 62, 7.4, wood, { y: 108 }, 0.6))
  const oct = (k: number): V2[] => [[-3.6, -3.6 + k], [-3.6 + k, -3.6], [3.6 - k, -3.6], [3.6, -3.6 + k], [3.6, 3.6 - k], [3.6 - k, 3.6], [-3.6 + k, 3.6], [-3.6, 3.6 - k]]
  g.add(outlineSlab(oct(1.7), 78, wood, { axis: 'y', at: 30.6, bevel: 0.1 }))
  // 柱帽：方檐 + 车出来的木球
  g.add(rbox(10, 1.8, 10, cap, { y: 169.4 }, 0.6), lathe([[0.001, 0], [2.4, 0], [1.7, 0.9], [2.6, 2], [3.2, 3.6], [2.6, 5.4], [1.3, 6.5], [0.001, 6.8]], cap, 20).translateY(171.2))
  // 十字脚：两根厚料上下咬合，四角圆垫，四面斜撑
  const foot = (y: number): V2[] => [[-CR.w / 2, y - 1.6], [-CR.w / 2 + 1.2, y - 3.4], [CR.w / 2 - 1.2, y - 3.4], [CR.w / 2, y - 1.6], [CR.w / 2, y - 0.2], [CR.w / 2 - 4, y + 2.6], [7, y + 4.2], [-7, y + 4.2], [-CR.w / 2 + 4, y + 2.6], [-CR.w / 2, y - 0.2]]
  g.add(outlineSlab(foot(5.2), 6.4, dk, { bevel: 0.4 }), turn(at(0, 0, 0, outlineSlab(foot(5.24), 6.2, dk, { bevel: 0.4 })), 0, PI / 2))
  for (const k of range(4)) {
    const q = new THREE.Group()
    q.add(cyl(2.6, 2.4, 2.4, shade(wood, -0.14), { x: 21, y: 0 }, 16))
    q.add(strutBox([18.6, 6.6, 0], [2.6, 30, 0], 3.6, 3.2, wood, 0.5))
    // 铁角码：把斜撑和立柱拧在一起
    q.add(metal(at(3.95, 17.5, 0, rbox(0.5, 9, 3.4, iron, {}, 0.15), ...[2.2, 6.8].map((y) => turn(at(0.35, y, 0, cyl(0.7, 0.7, 0.5, shade(iron, 0.12), { y: -0.25 }, 8)), 0, 0, PI / 2)))))
    // 双头钩：底板、上面长钩、下面短钩，钩头一颗球
    for (const [y, on] of [[CR.y1, true], [CR.y2, k % 2 === 0]] as const) if (on) {
      q.add(metal(at(3.7, y, 0,
        turn(at(0.2, -0.6, 0, faceSlab(cornerRing(3, 11.6, 1.4), 0.5, iron, 0, [], 0.15)), 0, PI / 2),
        cappedTube([[0.2, 1.6, 0], [3.4, 0.4, 0], [6.6, 0.8, 0], [8.8, 3.4, 0], [9.6, 6.4, 0]], 0.62, iron, { seg: 18, radial: 8 }),
        cappedTube([[0.2, -2.4, 0], [2.4, -4.4, 0], [4.8, -4.2, 0], [6, -1.8, 0]], 0.55, iron, { seg: 14, radial: 8 }),
        ball(1.15, iron, { x: 9.7, y: 6.8 }, undefined, [12, 8]), ball(0.95, iron, { x: 6.1, y: -1.4 }, undefined, [10, 8]),
        ball(0.5, shade(iron, 0.12), { x: 0.6, y: 4 }, [0.5, 1, 1], [8, 6]), ball(0.5, shade(iron, 0.12), { x: 0.6, y: -5 }, [0.5, 1, 1], [8, 6]))))
    }
    q.rotation.y = (k * PI) / 2
    g.add(q)
  }
  return g
}

// ---------- 电杆绝缘子台灯（工业）：胡桃木座上立一根小电杆，横担两头各扣一只水绿玻璃绝缘子，灯丝泡在里面亮；座上一把闸刀开关 ----------

const BULB = '#ffd28a'
/** 旧式玻璃绝缘子：圆顶、细颈、两层伞裙；底在 y = 0，高 11.6 */
const INSUL: V2[] = [[3.5, 0], [4.7, 0.2], [4.9, 1.2], [4.1, 3], [3.5, 3.9], [4.2, 4.5], [4.4, 5.3], [3.6, 6.6], [2.7, 7.3], [2.7, 8], [3.3, 8.7], [3.4, 9.6], [2.6, 11], [1.2, 11.6], [0.001, 11.7]]
function insulatorLamp(p: string[]) {
  const [wood, glass, iron, brass] = p
  const g = new THREE.Group()
  g.add(rbox(23, 3.6, 15, wood, { y: 0.8 }, 0.9), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => cyl(1.1, 1.2, 1, '#2f2a28', { x: a * 9, z: b * 5 }, 12))))
  g.add(metal(rbox(6.4, 1, 6.4, iron, { y: 4.2, z: -2.6 }, 0.3)), rbox(3, 32.4, 3, wood, { y: 4.8, z: -2.6 }, 0.5), metal(lathe([[0.001, 0], [2.7, 0], [2.7, 0.8], [0.001, 2.6]], iron, 4).translateY(36.9).translateZ(-2.6).rotateY(PI / 4)))
  // 横担 + 斜撑
  g.add(rbox(25, 2.8, 2.6, wood, { y: 24.4, z: 0 }, 0.5))
  g.add(metal(at(0, 25.8, 1.5, cylZ(0.9, 0.6, brass, 0, 0, 0, 6))))
  for (const s of [-1, 1]) {
    g.add(metal(strutBox([s * 1.4, 15.6, -1], [s * 7.6, 24.8, -1], 0.5, 1.3, iron)))
    const x = s * 8.8
    g.add(metal(lathe([[0.001, 0], [2.4, 0], [2.4, 0.7], [3.9, 0.9], [3.9, 1.6], [1.5, 1.8], [1.5, 2.6], [0.001, 2.6]], brass, 18).translateX(x).translateY(27.1)))
    // 灯泡 + 玻璃罩（有厚度，看得见里面的灯丝泡）
    g.add(litOutlined(lathe([[0.001, 0], [0.9, 0.1], [1.2, 1], [2, 3.4], [2, 4.8], [1.2, 6.4], [0.001, 6.9]], BULB, 18).translateX(x).translateY(29.4), BULB, 0.95))
    const m = clearMat(lathe([...INSUL, [0.001, 11.2], [1, 11.1], [2.2, 10.6], [2.9, 9.5], [2.8, 8.8], [2.25, 8.1], [2.25, 7.1], [3.1, 6.3], [3.6, 5], [3, 4], [3.6, 2.9], [4.2, 1], [3.5, 0]], glass, 28).translateX(x).translateY(28.4), glass, 0.4)
    m.castShadow = false
    g.add(tagMat(m, 'glass'))
    // 布包电线：从横担底下绕回立柱
    g.add(cloth(cappedTube([[x, 24.6, 0.4], [x - s * 0.4, 21.8, 0.2], [s * 5, 20.4, -0.9], [s * 1.7, 14, -3], [s * 1.2, 5, -4.3]], 0.36, '#3a322c', { seg: 26, radial: 6 })))
  }
  // 闸刀开关：陶瓷底板、两只铜夹、抬着的闸刀和木柄
  g.add(tagMat(rbox(10, 1, 4.6, '#efe9dc', { y: 4.3, z: 3.6 }, 0.35), 'ceramic'))
  const z = 3.6
  g.add(metal(bakeMeshes([...[-3.2, 3.2].flatMap((x) => [box(1.8, 0.4, 2.4, brass, { x, y: 5.2, z }), ...[-0.6, 0.6].map((e) => box(1.2, 1.7, 0.3, brass, { x, y: 5.4, z: z + e }))])], brass)))
  g.add(metal(strutBox([-3.2, 6.4, z], [3.6, 8.6, z], 1.1, 0.5, brass)), taperRod3([3.4, 8.55, z], [6.8, 9.65, z], 0.6, 0.85, '#2f2a28', 12))
  g.add(metal(cylZ(0.4, 1.9, shade(brass, -0.1), -3.2, 6.4, z, 10)))
  return g
}

// ---------- 牛眼玻璃壁灯（复古）：柚木背板、弯铜臂，挂一只六面琥珀玻璃提灯，每面压着两只同心圆的牛眼 ----------

function amberWall(p: string[]) {
  const [wood, amber, brass] = p
  const g = new THREE.Group()
  g.add(outlineSlab(cornerRing(11, 27, 5.4, 0, 15, 8), 1.8, wood, { bevel: 0.6, seg: 2 }), metal(outlineSlab(cornerRing(5.4, 14, 2.6, 0, 17.6, 7), 0.8, brass, { at: 1.2, bevel: 0.25 })))
  const z = 10.8
  g.add(metal(cappedTube(smooth([[1.4, 21], [4, 22.4], [6.4, 27], [9.4, 29.8], [z, 28], [z, 25]], 14).map(([a, y]): V3 => [0, y, a]), 0.7, brass, { seg: 28, radial: 10 })), metal(ball(1.3, brass, { y: 21, z: 1.9 }, [1, 1, 0.7], [14, 10])))
  const R = 6.6
  const hex = (r: number): V2[] => range(6).map((i): V2 => { const a = (i / 6) * PI * 2 + PI / 6; return [Math.cos(a) * r, z + Math.sin(a) * r] })
  // 顶：六角坡顶 + 吊环座；底：六角铜框，中间敞着
  const slab = (r: number, t: number, y: number, hole?: number) => metal(outlineSlab(hex(r), t, brass, { axis: 'y', at: y, bevel: 0.2, holes: hole ? [hex(hole)] : [] }))
  g.add(slab(R + 0.9, 1.1, 20), metal(turn(at(0, 21, z, lathe([[0.001, 0], [R + 0.3, 0], [2.2, 3], [1.5, 3.4], [1.5, 4.6], [0.001, 4.6]], brass, 6)), 0, PI / 6)), slab(R + 0.7, 1.2, 4, R - 1.4))
  const pane = R * Math.cos(PI / 6)
  for (const [i, [x, zz]] of hex(R).entries()) {
    g.add(metal(cyl(0.55, 0.55, 15.2, brass, { x, y: 5, z: zz }, 8)))
    const q = at(0, 0, z)
    q.rotation.y = (i * PI) / 3 + PI / 6
    // 厚 1cm：再薄就被 screens.ts 当成屏幕背景，连同牛眼一起压成一张只有正面的贴图
    q.add(litOutlined(rbox(R - 0.6, 15, 1, amber, { y: 5.1, z: pane - 0.5 }, 0.1), amber, 0.5))
    for (const y of [8.9, 16.2]) {
      for (const [r, n] of [[2.6, 18], [1.55, 12]]) q.add(litOutlined(torus(r, 0.3, amber, { y, z: pane }, PI * 2, [4, n]), shade(amber, -0.08), 0.35))
      q.add(litOutlined(ball(0.75, amber, { y, z: pane }, [1, 1, 0.6], [10, 6]), shade(amber, 0.1), 0.6))
    }
    tagMat(q, 'glass')
    g.add(q)
  }
  g.add(litOutlined(lathe([[0.001, 0], [1.6, 0.6], [2.3, 2.6], [1.6, 5], [1.1, 7], [0.001, 7]], BULB, 16).translateY(9.4).translateZ(z), BULB, 0.95), metal(cyl(1.5, 1.5, 5, brass, { y: 16, z }, 14)))
  return g
}

// ---------- 团扇双挂（新中式）：两把绢面团扇一高一低，一幅月下红梅、一幅荷叶金鱼 ----------

function fanPair(p: string[]) {
  const [silk, rim, red, leafC] = p
  const g = new THREE.Group()
  const R = 17
  const fan = (x: number, y: number, tilt: number, key: string, draw: (c: Ctx, w: number) => void) => {
    const f = new THREE.Group()
    f.add(cloth(cylZ(R - 0.3, 0.5, silk, 0, 0, 0, 48)), torus(R, 0.62, rim, {}, PI * 2, [8, 56]))
    f.add(cloth(paintRound(R - 0.6, `nl-fan-${key}-${p.join('')}`, inCm((R - 0.6) * 2, (c, w) => (c.fillStyle = silk, c.fillRect(0, 0, w, w), draw(c, w))), { z: 0.34, hd: 768 }, 48)))
    // 扇柄：从扇面里穿出来，柄头一只如意头，柄尾系流苏
    f.add(rbox(1.5, 20, 0.9, rim, { y: -R - 15.4, z: 0.1 }, 0.4), at(0, -R + 1.6, 0.35, faceSlab(smooth([[0, 4.4], [1.5, 3], [2.6, 2.6], [2.4, 0.8], [1, 0], [0, -1.6], [-1, 0], [-2.4, 0.8], [-2.6, 2.6], [-1.5, 3], [0, 4.4]], 26).slice(0, -1), 0.7, rim, 0, [], 0.15)))
    f.add(cloth(at(0, -R - 15.2, 0.2, ball(0.95, red, { y: -1.4 }, undefined, [10, 8]), rod3([0, -1.4, 0], [0, 0.6, 0], 0.22, red, 6), lathe([[0.001, 0], [1.15, 0], [0.95, 5], [0.55, 7], [0.001, 7.4]], red, 12).translateY(-9.2))))
    f.position.set(x, y, 0.8)
    f.rotation.z = tilt
    g.add(f)
    g.add(metal(at(x - Math.sin(tilt) * R, y + Math.cos(tilt) * R, 0.2, cylZ(0.8, 0.8, '#c9a25a', 0, 0.8, 0.2, 14), ball(0.6, '#c9a25a', { y: 0.8, z: 1.2 }, undefined, [10, 8]))))
  }
  fan(-18.4, 58, 0.1, 'plum', (c, w) => {
    const o = w / 2
    // 圆月
    c.fillStyle = shade(silk, 0.1)
    disc(c, o + 4.4, o - 4.4, 7.4)
    c.fill()
    c.strokeStyle = shade(silk, -0.14)
    c.lineWidth = 0.14
    c.stroke()
    bough(c, [[w + 1, w - 6.4], [w - 7, w - 10], [o + 3, o + 5], [o - 3.6, o - 0.6], [o - 7, o - 7.4]], 1.7, 0.4, '#5b4336')
    bough(c, [[o + 3, o + 5], [o - 3, o + 6.4], [o - 10, o + 4]], 0.8, 0.24, '#5b4336')
    bough(c, [[w - 7, w - 10], [w - 6, o + 0.6], [w - 8.4, o - 4.6]], 0.8, 0.24, '#5b4336')
    const b: Bloom = { petal: red, deep: shade(red, -0.12), line: shade(red, -0.2), core: '#f2d27a' }
    for (const [x, y, r, a] of [[-6.4, -6.2, 2.4, 0.3], [-3.4, -1, 2.7, 1.1], [-8.6, 4.4, 2.3, 0.6], [2.2, 4.2, 2.5, 2], [7.6, -2.6, 2.3, 0.2], [9, 4, 2, 1.5], [-1.8, 7, 1.8, 0.8]]) plum(c, o + x, o + y, r, b, a)
    c.fillStyle = red
    for (const [x, y, r] of [[-7.6, -9.6, 0.9], [-11.8, 3, 0.8], [6.2, -6.4, 0.8], [-5.6, 5.4, 0.7]]) (disc(c, o + x, o + y, r), c.fill())
  })
  fan(18.4, 50.6, -0.1, 'fish', (c, w) => {
    const o = w / 2
    // 荷叶：两片大的压着边，叶脉放射
    for (const [x, y, r] of [[-9.6, 8.6, 9], [10.4, -10, 7]]) {
      c.fillStyle = leafC
      disc(c, o + x, o + y, r)
      c.fill()
      c.strokeStyle = shade(leafC, 0.16)
      c.lineWidth = 0.22
      for (const k of range(11)) { const a = (k / 11) * PI * 2 + 0.2; c.beginPath(); c.moveTo(o + x, o + y); c.lineTo(o + x + Math.cos(a) * r * 0.9, o + y + Math.sin(a) * r * 0.9); c.stroke() }
    }
    // 水纹
    c.strokeStyle = shade(silk, -0.16)
    c.lineWidth = 0.18
    for (const [x, y, l] of [[6, 9, 7], [3, 11.4, 6], [-6, -9.6, 7], [-9, -7.4, 5]]) (through(c, [[o + x - l / 2, o + y], [o + x - l / 6, o + y - 0.5], [o + x + l / 6, o + y + 0.4], [o + x + l / 2, o + y]]), c.stroke())
    goldfish(c, o - 1.6, o - 3.6, 12, -0.5, red, shade(red, 0.16), shade(red, -0.18))
    goldfish(c, o + 5.4, o + 5, 9, 2.7, '#f0e2c8', '#f7efe0', '#b98a5a')
  })
  return g
}

// ---------- 剪纸镜框（新中式）：红纸对折剪出的团花——荷花、双鱼、一圈月牙纹，裱在宣纸上配细木框 ----------

function papercutFrame(p: string[]) {
  const [wood, red, paper, gold] = p
  const g = new THREE.Group()
  const S = 64
  g.add(outlineSlab(cornerRing(S, S, 1.4, 0, S / 2, 3), 3, wood, { bevel: 0.6, seg: 2, holes: [cornerRing(S - 7, S - 7, 0.3, 0, S / 2, 2)] }), rbox(S - 5, S - 5, 1, shade(wood, -0.05), { y: 2.5, z: -0.9 }, 0.1))
  g.add(metal(outlineSlab(cornerRing(S - 6.6, S - 6.6, 0.3, 0, S / 2, 2), 0.8, gold, { at: 0.5, bevel: 0.1, holes: [cornerRing(S - 7.8, S - 7.8, 0.3, 0, S / 2, 2)] })))
  const w0 = S - 7.4
  g.add(tagMat(paintPanel(w0, w0, `nl-papercut-${p.join('')}`, inCm(w0, (c, w) => {
    const o = w / 2
    c.fillStyle = paper
    c.fillRect(0, 0, w, w)
    // 团花外沿：一圈小圆齿
    const R = 22.4
    c.fillStyle = red
    disc(c, o, o, R)
    c.fill()
    for (const k of range(36)) { const a = (k / 36) * PI * 2; disc(c, o + Math.cos(a) * R, o + Math.sin(a) * R, 1.5); c.fill() }
    const cut = (f: () => void) => { c.fillStyle = paper; f(); c.fill() }
    /** 月牙：剪纸最常用的一剪 */
    const moon = (x: number, y: number, a: number, l: number, t: number) => cut(() => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-l / 2, 0); c.quadraticCurveTo(0, -t * 1.6, l / 2, 0); c.quadraticCurveTo(0, -t * 0.3, -l / 2, 0); c.closePath(); c.restore() })
    for (const k of range(36)) { const a = ((k + 0.5) / 36) * PI * 2; moon(o + Math.cos(a) * (R - 1.6), o + Math.sin(a) * (R - 1.6), a + PI / 2, 2.8, 0.9) }
    // 环和芯之间镂空一圈
    c.fillStyle = paper
    disc(c, o, o, R - 3.6)
    c.fill()
    for (const s of [-1, 1]) {
      c.save()
      c.translate(o, o)
      c.scale(s, 1)
      // 鱼：头朝上，身子贴着圆环弯，尾巴在下面分叉
      c.fillStyle = red
      c.beginPath()
      c.moveTo(5.4, -13.6)
      c.bezierCurveTo(12.4, -15.4, 18, -7, 15.6, 1.6)
      c.bezierCurveTo(14.6, 5.4, 12.6, 7.6, 11, 8.8)
      c.bezierCurveTo(14, 9.6, 15.4, 12, 14.8, 14.4)
      c.bezierCurveTo(12, 14.2, 10.4, 12.6, 9.4, 11.2)
      c.bezierCurveTo(9, 13.6, 7.4, 15.6, 5, 16.4)
      c.bezierCurveTo(4, 13.6, 5.6, 10.6, 8, 8.4)
      c.bezierCurveTo(9.6, 4, 9.4, -0.6, 7.4, -5)
      c.bezierCurveTo(6.2, -8, 4.6, -10.6, 5.4, -13.6)
      c.fill()
      // 背鳍连到外环，腹鳍连到荷花：剪出来是一整张
      c.beginPath()
      c.moveTo(14.4, -8.6)
      c.quadraticCurveTo(18.6, -8.6, 19.4, -4)
      c.quadraticCurveTo(18.4, 1, 15.2, 2.4)
      c.fill()
      c.beginPath()
      c.moveTo(8, -3.4)
      c.quadraticCurveTo(4, -4, 2, -7.4)
      c.quadraticCurveTo(3.4, -1.4, 8.8, 1.2)
      c.fill()
      c.fillRect(13.6, 13, 3, 1.2)
      // 眼、鳃、鳞、鳍纹
      cut(() => disc(c, 8.3, -10.6, 1.15))
      c.fillStyle = red
      disc(c, 8.3, -10.6, 0.5)
      c.fill()
      moon(9.8, -7.2, 0.5, 5.4, 1.1)
      for (const [x, y] of [[10, -3.8], [13.2, -4.8], [11.4, -1], [14, -1.8], [11.4, 2], [13.6, 1.4], [10.8, 5]]) moon(x, y, 0.2, 2.5, 0.95)
      for (const [x, y, a] of [[16.6, -5.4, 0.3], [17, -2.6, 0.6], [12.4, 11.4, 0.9], [7.2, 12.4, -0.9], [5, -3.6, 0.9]]) moon(x, y, a, 2.4, 0.6)
      // 荷叶和茎：下面托着，连到环
      c.fillStyle = red
      c.beginPath()
      c.moveTo(0, 12.4)
      c.bezierCurveTo(2.4, 9.6, 6.4, 10, 5.4, 13.6)
      c.bezierCurveTo(4.6, 16.4, 2, 17.2, 0, 19.4)
      c.fill()
      moon(2.9, 13.2, -0.6, 3.6, 0.9)
      // 荷花：一层层花瓣（半边）
      for (const [a, l, wd] of [[1.32, 7.4, 2], [0.86, 8.4, 2.4], [0.4, 9.2, 2.5]]) {
        c.save()
        c.translate(0, 6.6)
        c.rotate(a)
        c.fillStyle = red
        c.strokeStyle = paper
        c.lineWidth = 0.42
        c.beginPath()
        c.moveTo(0, 0)
        c.bezierCurveTo(-wd * 1.3, -l * 0.4, -wd * 0.7, -l * 0.8, 0, -l)
        c.bezierCurveTo(wd * 0.7, -l * 0.8, wd * 1.3, -l * 0.4, 0, 0)
        c.fill()
        c.stroke()
        c.restore()
        moon(Math.sin(a) * l * 0.62, 6.6 - Math.cos(a) * l * 0.62, a, 1.6, 0.8)
      }
      // 上面的祥云钩
      c.strokeStyle = red
      c.lineWidth = 1.05
      through(c, [[0, -19.4], [0.6, -16.4], [3.4, -15.4], [4.8, -17.2], [3.2, -18.2], [2.6, -17]])
      c.stroke()
      c.restore()
    }
    // 中间一瓣、花茎
    c.fillStyle = red
    c.strokeStyle = paper
    c.lineWidth = 0.42
    c.beginPath()
    c.moveTo(o, o + 6.8)
    c.bezierCurveTo(o - 3.4, o + 3, o - 2, o - 1.6, o, o - 3.8)
    c.bezierCurveTo(o + 2, o - 1.6, o + 3.4, o + 3, o, o + 6.8)
    c.fill()
    c.stroke()
    c.fillRect(o - 0.65, o + 6.2, 1.3, 13.4)
    moon(o, o + 2, 0, 2.2, 1.1)
    // 四角的角花
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      c.save()
      c.translate(o + a * (o - 2.6), o + b * (o - 2.6))
      c.scale(-a, -b)
      c.fillStyle = red
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(11, 0)
      c.quadraticCurveTo(9.4, 2.6, 6.8, 2.2)
      c.quadraticCurveTo(6.6, 6.6, 2.2, 6.8)
      c.quadraticCurveTo(2.6, 9.4, 0, 11)
      c.fill()
      cut(() => disc(c, 3.2, 3.2, 1.1))
      moon(6.6, 0.9, 0, 3, -0.7)
      moon(0.9, 6.6, PI / 2, 3, 0.7)
      c.restore()
    }
  }), { y: 3.7, z: -0.3, hd: 1024 }), 'paper'))
  return g
}

// ---------- 旧窗框桉叶环（乡村）：拆下来的六格木窗当背景，挂一只尤加利叶环，系亚麻蝴蝶结 ----------

function windowWreath(p: string[]) {
  const [paint, leafC, ribbon, berry] = p
  const g = new THREE.Group()
  const [w, h] = [62, 78]
  const dk = shade(paint, -0.06)
  for (const s of [-1, 1]) g.add(rbox(5, h, 3, paint, { x: s * (w / 2 - 2.5) }, 0.4))
  g.add(rbox(w - 9.6, 5, 2.8, paint, { y: h - 5 }, 0.4), rbox(w - 9.6, 7, 2.8, paint, {}, 0.4))
  g.add(rbox(2, h - 11.6, 2, dk, { y: 6.8 }, 0.3), ...[1, 2].map((i) => rbox(w - 9.6, 2, 2, dk, { y: 6.6 + (i * (h - 11.6)) / 3 - 1 }, 0.3)))
  // 磨掉漆露出木头的地方、四角榫钉、顶上的铁挂环
  g.add(bakeMeshes(([[-29, 12, 0.5, 9], [-30.4, 52, 0.4, 7], [28.6, 30, 0.5, 11], [30, 64, 0.4, 6]] as const).map(([x, y, a, b]) => box(a, b, 0.24, '#a98a66', { x, y, z: 1.56 })), '#a98a66'))
  for (const s of [-1, 1]) for (const y of [3.5, h - 2.5]) g.add(metal(cylZ(0.5, 0.3, '#6a5f55', s * (w / 2 - 2.5), y, 1.55, 10)))
  // 叶环：细藤圈，两侧交错的圆叶，绕一整圈，下面留给蝴蝶结
  const [cy, R, z] = [40, 16.4, 2.6]
  g.add(cloth(tube(range(28).map((i): V3 => { const a = (i / 28) * PI * 2; return [Math.sin(a) * R, cy + Math.cos(a) * R, z - 0.4 + Math.sin(a * 5) * 0.2] }), 0.55, '#7a5c40', { closed: true, seg: 56, radial: 6 })))
  const leaves: Record<string, THREE.Mesh[]> = {}
  const tones = [leafC, shade(leafC, -0.07), shade(leafC, 0.08)]
  for (const i of range(66)) {
    const a = (i / 66) * PI * 2
    const side = [-1, 1, 0][i % 3]
    const dir = a + PI / 2 + side * 0.85
    const l = 2.9 + ((i * 5) % 7) * 0.14
    const [x, y] = [Math.sin(a) * (R + side * 0.7), cy + Math.cos(a) * (R + side * 0.7)]
    const c = tones[(i * 7) % 3]
    const m = ball(1, c, { x: x + Math.sin(dir) * l * 0.82, y: y + Math.cos(dir) * l * 0.82, z: z + 0.35 + (side ? 0 : 0.9) }, [l * 0.58, l * 0.92, 0.34], [9, 6])
    m.rotation.set(side ? 0.12 : -0.2, side * 0.32, -dir, 'ZYX')
    ;(leaves[c] ??= []).push(m)
  }
  for (const [c, ms] of Object.entries(leaves)) g.add(tagMat(bakeMeshes(ms, c), 'plant'))
  g.add(bakeMeshes(range(14).map((i) => { const a = 0.35 + (i / 14) * PI * 2; const r = R + (i % 2 ? 2 : -1.8); return ball(0.72, berry, { x: Math.sin(a) * r, y: cy + Math.cos(a) * r, z: z + 1.5 }, undefined, [8, 6]) }), berry))
  // 挂绳：绕过上横枨
  const y0 = cy + R
  for (const s of [-1, 1]) g.add(cloth(cappedTube([[s * 0.9, y0 - 0.6, z], [s * 1, 66, 2.3], [s * 1, h - 4, 2], [s * 1, h - 1, 1.95]], 0.32, ribbon, { seg: 16, radial: 6 })))
  // 蝴蝶结：两只环、两条飘带、中间的结
  const by = cy - R + 0.6
  const bz = z + 1.7
  const strip = (pts: V3[], wd: number) => {
    const q: number[] = []
    const id: number[] = []
    pts.forEach(([x, y, zz], i) => {
      const [m, n] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]]
      const l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1
      const [ux, uy] = [(-(n[1] - m[1]) / l) * wd, ((n[0] - m[0]) / l) * wd]
      for (const f of [0.14, -0.14]) q.push(x + ux, y + uy, zz + f, x - ux, y - uy, zz + f)
      if (i) { const b = i * 4; const a = b - 4; for (const [e, f] of [[0, 1], [1, 3], [3, 2], [2, 0]]) id.push(a + e, a + f, b + f, a + e, b + f, b + e) }
    })
    id.push(0, 2, 1, 1, 2, 3)
    const e = (pts.length - 1) * 4
    id.push(e, e + 1, e + 2, e + 1, e + 3, e + 2)
    let bg = new THREE.BufferGeometry()
    bg.setAttribute('position', new THREE.Float32BufferAttribute(q, 3))
    bg.setIndex(id)
    bg = bg.toNonIndexed()
    bg.computeVertexNormals()
    const m = mesh(bg, ribbon)
    ;(m.material as THREE.Material).side = THREE.DoubleSide
    return m
  }
  for (const s of [-1, 1]) {
    g.add(cloth(at(s * 4.3, by + 1.1, bz, loop(2.7, s * 0.32, ribbon))))
    g.add(cloth(strip([[s * 0.4, by, bz], [s * 1.8, by - 4.4, bz + 0.5], [s * 2.6, by - 9, bz + 0.1], [s * 4.4, by - 14.6, bz + 0.5]], 1.15)))
  }
  g.add(cloth(ball(1.5, ribbon, { y: by + 0.4, z: bz + 0.5 }, [1, 1.05, 0.8], [12, 8])))
  return g
}

// ---------- 植物图谱双联（古典）：两只描金画框，各一幅手绘植物，框顶丝带打结挂着 ----------

function botanicPair(p: string[]) {
  const [gold, paper, ribbon, bloomC] = p
  const g = new THREE.Group()
  const [w, h] = [36, 47]
  const ink = '#6b5a45'
  const stem = '#6f8a58'
  const plate = (x: number, key: string, draw: (c: Ctx, w: number, h: number) => void) => {
    const f = new THREE.Group()
    f.add(outlineSlab(cornerRing(w, h, 0.6, 0, h / 2, 2), 2, gold, { at: 0, bevel: 0.7, seg: 2, holes: [cornerRing(w - 5, h - 5, 0.2, 0, h / 2, 2)] }), outlineSlab(cornerRing(w - 1.6, h - 1.6, 0.4, 0, h / 2, 2), 1, gold, { at: 1.2, bevel: 0.35, holes: [cornerRing(w - 3.4, h - 3.4, 0.2, 0, h / 2, 2)] }))
    f.add(rbox(w - 3, h - 3, 0.7, '#8a7455', { y: 1.5, z: -0.6 }, 0.1))
    // 四角的卷叶
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.add(at(a * (w / 2 - 1.8), h / 2 + b * (h / 2 - 1.8), 1.7, ...[0, 1, 2].map((k) => { const m = ball(1, gold, {}, [0.85, 1.9, 0.55], [8, 6]); const t = [0, PI / 2, PI / 4][k]; m.position.set(-a * Math.sin(t) * 1.7, -b * Math.cos(t) * 1.7, k === 2 ? 0.25 : 0); m.rotation.z = a * b * -t; return m }), ball(0.85, gold, { z: 0.4 }, undefined, [8, 6])))
    const [pw, ph] = [w - 4.6, h - 4.6]
    f.add(tagMat(paintPanel(pw, ph, `nl-bot-${key}-${p.join('')}`, inCm(pw, (c, a, b) => {
      c.fillStyle = paper
      c.fillRect(0, 0, a, b)
      c.strokeStyle = '#b9a47e'
      for (const [m, t] of [[2.2, 0.28], [2.9, 0.12]]) (c.lineWidth = t, c.strokeRect(m, m, a - m * 2, b - m * 2))
      draw(c, a, b)
    }), { y: 2.3, z: 0.15, hd: 1024 }), 'paper'))
    f.position.x = x
    g.add(f)
    // 丝带：从框顶两点拢到上面的结
    const top = h + 11
    for (const s of [-1, 1]) {
      g.add(cloth(cappedTube([[x + s * 11, h - 0.8, 0], [x + s * 5.6, h + 5.4, 0], [x + s * 0.5, top, 0.2]], 0.42, ribbon, { seg: 14, radial: 6 })))
      g.add(cloth(at(x + s * 3, top + 0.7, 0.4, loop(1.95, s * 0.42, ribbon))), cloth(cappedTube([[x + s * 0.4, top, 0.7], [x + s * 1.6, top - 3, 1], [x + s * 2, top - 6.6, 0.9]], 0.55, ribbon, { seg: 10, radial: 6 })))
    }
    g.add(cloth(ball(1.15, ribbon, { x, y: top + 0.4, z: 0.7 }, [1, 1, 0.8], [12, 8])))
  }
  const caption = (c: Ctx, a: number, b: number) => { c.strokeStyle = ink; c.lineWidth = 0.16; for (const [y, l] of [[b - 5.4, 9], [b - 4.4, 5.6]]) (c.beginPath(), c.moveTo(a / 2 - l / 2, y), c.lineTo(a / 2 + l / 2, y), c.stroke()) }
  plate(-20, 'peony', (c, a, b) => {
    const o = a / 2
    const bl: Bloom = { petal: bloomC, deep: shade(bloomC, -0.12), line: shade(bloomC, -0.24), core: '#e3b95a' }
    bough(c, [[o + 1, b - 7.4], [o - 0.4, b - 16], [o + 0.6, 14]], 0.7, 0.5, stem)
    bough(c, [[o - 0.2, b - 18], [o + 4.6, b - 23], [o + 7.6, b - 27.6]], 0.5, 0.36, stem)
    for (const [x, y, t, l] of [[0, b - 13, -0.5, 8], [0, b - 14.6, PI + 0.5, 8.6], [-0.2, b - 21, PI + 0.3, 7.6], [2.6, b - 21, -0.1, 7.4], [0.2, b - 26, PI + 0.8, 6]]) for (const q of [-0.45, 0, 0.45]) leaf(c, o + x, y, t + q, l * (q ? 0.8 : 1), stem, shade(stem, -0.12), 0.24)
    peony(c, o + 0.4, 12.4, 6.8, bl, 0.2)
    // 花苞
    c.fillStyle = bloomC
    c.beginPath()
    c.ellipse(o + 8, b - 29.4, 1.9, 2.5, 0.4, 0, PI * 2)
    c.fill()
    leaf(c, o + 7.4, b - 27.2, -1.9, 3.4, stem, shade(stem, -0.12), 0.34)
    leaf(c, o + 7.6, b - 27.2, -0.7, 3.2, stem, shade(stem, -0.12), 0.34)
    caption(c, a, b)
  })
  plate(20, 'tulip', (c, a, b) => {
    const o = a / 2
    // 郁金香：带球根的整株；两朵花、长叶
    const tulip = (x: number, y: number, r: number, t: number, col: string) => {
      c.save()
      c.translate(x, y)
      c.rotate(t)
      c.lineWidth = 0.2
      c.strokeStyle = shade(col, -0.22)
      for (const [dx, wd, tone] of [[-0.52, 0.62, -0.08], [0.52, 0.62, -0.08], [0, 0.72, 0.04]]) {
        c.fillStyle = shade(col, tone)
        c.beginPath()
        c.moveTo(0, r)
        c.bezierCurveTo((dx - wd) * r * 1.3, r * 0.7, (dx - wd) * r * 1.1, -r * 0.5, dx * r * 1.1, -r * 1.25)
        c.bezierCurveTo((dx + wd) * r * 1.1, -r * 0.5, (dx + wd) * r * 1.3, r * 0.7, 0, r)
        c.fill()
        c.stroke()
        c.beginPath()
        c.moveTo(dx * r * 0.3, r * 0.6)
        c.quadraticCurveTo(dx * r, -r * 0.2, dx * r * 1.05, -r * 0.9)
        c.stroke()
      }
      c.restore()
    }
    bough(c, [[o, b - 11], [o - 0.6, b - 22], [o - 3.4, 15]], 0.7, 0.55, stem)
    bough(c, [[o + 0.2, b - 13], [o + 3.6, b - 21], [o + 6.2, 22]], 0.6, 0.5, stem)
    for (const [t, l] of [[-2.1, 19], [-1.05, 17], [-2.6, 13], [-0.55, 12]]) leaf(c, o, b - 11.4, t, l, stem, shade(stem, -0.12), 0.15)
    tulip(o - 3.6, 11.4, 4.3, -0.12, bloomC)
    tulip(o + 6.5, 19, 3.6, 0.2, '#e0b24e')
    c.fillStyle = '#c69a62'
    c.strokeStyle = ink
    c.lineWidth = 0.2
    c.beginPath()
    c.moveTo(o, b - 13.4)
    c.bezierCurveTo(o - 4, b - 11, o - 3.4, b - 7.6, o, b - 7.4)
    c.bezierCurveTo(o + 3.4, b - 7.6, o + 4, b - 11, o, b - 13.4)
    c.fill()
    c.stroke()
    caption(c, a, b)
  })
  return g
}

// ---------- 齿轮蓝图挂板（工业）：晒图纸用四只钢夹条压在胡桃木板上，画着一套齿轮的正视和剖面 ----------

function gearPrint(p: string[]) {
  const [wood, blue, line, steel] = p
  const g = new THREE.Group()
  const [w, h] = [84, 56]
  for (const i of range(4)) g.add(rbox(w, h / 4 - 0.3, 2, i % 2 ? shade(wood, -0.03) : wood, { y: (i * h) / 4 }, 0.35))
  g.add(...[-1, 1].map((s) => rbox(5, h - 5, 1.2, shade(wood, -0.08), { x: s * 28, y: 2.5, z: -1.5 }, 0.2)))
  const [pw, ph] = [74, 46]
  g.add(tagMat(rbox(pw + 0.4, ph + 0.4, 0.3, shade(blue, -0.05), { y: 4.8, z: 1.1 }, 0.05), 'paper'))
  g.add(tagMat(paintPanel(pw, ph, `nl-gear-${p.join('')}`, inCm(pw, (c, a, b) => {
    c.fillStyle = blue
    c.fillRect(0, 0, a, b)
    c.strokeStyle = line
    c.globalAlpha = 0.13
    c.lineWidth = 0.1
    for (let x = 2; x < a - 1; x += 2) (c.beginPath(), c.moveTo(x, 1.4), c.lineTo(x, b - 1.4), c.stroke())
    for (let y = 2; y < b - 1; y += 2) (c.beginPath(), c.moveTo(1.4, y), c.lineTo(a - 1.4, y), c.stroke())
    c.globalAlpha = 1
    c.lineWidth = 0.26
    c.strokeRect(1.4, 1.4, a - 2.8, b - 2.8)
    const seg = (x0: number, y0: number, x1: number, y1: number, dash: number[] = []) => (c.setLineDash(dash), c.beginPath(), c.moveTo(x0, y0), c.lineTo(x1, y1), c.stroke(), c.setLineDash([]))
    /** 一只齿轮：n 齿、分度圆 r、齿高 q、转角 off；辐条 k 根 */
    const gear = (x: number, y: number, r: number, n: number, off: number, k: number) => {
      const q = 1.05
      c.lineWidth = 0.3
      c.beginPath()
      for (const i of range(n)) for (const [t, rr] of [[-0.27, r - q], [-0.15, r + q], [0.15, r + q], [0.27, r - q]]) { const e = off + ((i + t) / n) * PI * 2; c[i || t > -0.27 ? 'lineTo' : 'moveTo'](x + Math.cos(e) * rr, y + Math.sin(e) * rr) }
      c.closePath()
      c.stroke()
      for (const rr of [r * 0.78, r * 0.3, r * 0.15]) (disc(c, x, y, rr), c.stroke())
      for (const i of range(k)) for (const e of [-0.13, 0.13]) { const t = off + (i / k) * PI * 2; seg(x + Math.cos(t + e * 2) * r * 0.3, y + Math.sin(t + e * 2) * r * 0.3, x + Math.cos(t + e) * r * 0.78, y + Math.sin(t + e) * r * 0.78) }
      // 分度圆和中心线：点划线
      c.lineWidth = 0.13
      c.setLineDash([1.6, 0.5, 0.3, 0.5])
      disc(c, x, y, r)
      c.stroke()
      seg(x - r - 2.6, y, x + r + 2.6, y, [1.6, 0.5, 0.3, 0.5])
      seg(x, y - r - 2.6, x, y + r + 2.6, [1.6, 0.5, 0.3, 0.5])
    }
    // 两轮啮合：齿数比等于半径比，中心距等于半径之和
    const [r1, r2] = [12, 7]
    const [x1, y1] = [17.4, 24.6]
    const t = -0.42
    const [x2, y2] = [x1 + Math.cos(t) * (r1 + r2), y1 + Math.sin(t) * (r1 + r2)]
    gear(x1, y1, r1, 24, t, 6)
    gear(x2, y2, r2, 14, t + PI + PI / 14, 4)
    // 右边的剖面：轮毂、轮辐、轮缘，剖面线斜 45°
    const [sx, sy] = [56, 19]
    const half = (s: number) => {
      const y = (v: number) => sy + s * v
      const shape: V2[] = [[-3.4, 1.9], [3.4, 1.9], [3.4, 4], [1.2, 4.6], [1.2, 9], [3, 9.6], [3, 13], [-3, 13], [-3, 9.6], [-1.2, 9], [-1.2, 4.6], [-3.4, 4]]
      c.lineWidth = 0.3
      c.beginPath()
      shape.forEach(([u, v], i) => c[i ? 'lineTo' : 'moveTo'](sx + u, y(v)))
      c.closePath()
      c.stroke()
      c.save()
      c.clip()
      c.lineWidth = 0.13
      for (const i of range(34)) seg(sx - 12 + i * 0.8, sy - 14 + (s < 0 ? 0 : 14), sx + 2 + i * 0.8 - 6, sy + (s < 0 ? 0 : 14))
      c.restore()
    }
    half(1)
    half(-1)
    c.lineWidth = 0.13
    seg(sx - 7, sy, sx + 7, sy, [1.6, 0.5, 0.3, 0.5])
    // 尺寸线：两头箭头
    const dim = (xa: number, ya: number, xb: number, yb: number) => {
      c.lineWidth = 0.16
      seg(xa, ya, xb, yb)
      const e = Math.atan2(yb - ya, xb - xa)
      c.fillStyle = line
      for (const [x, y, d] of [[xa, ya, e], [xb, yb, e + PI]]) (c.beginPath(), c.moveTo(x, y), c.lineTo(x + Math.cos(d + 0.22) * 1.3, y + Math.sin(d + 0.22) * 1.3), c.lineTo(x + Math.cos(d - 0.22) * 1.3, y + Math.sin(d - 0.22) * 1.3), c.fill())
    }
    dim(sx + 7, sy - 13, sx + 7, sy + 13)
    for (const e of [-13, 13]) seg(sx + 3.6, sy + e, sx + 8, sy + e)
    dim(sx - 3, sy + 16, sx + 3, sy + 16)
    for (const e of [-3, 3]) seg(sx + e, sy + 13.6, sx + e, sy + 17)
    dim(x1 - r1 - 1, y1 + 16.6, x1 + r1 + 1, y1 + 16.6)
    for (const e of [-1, 1]) seg(x1 + e * (r1 + 1), y1 + 2, x1 + e * (r1 + 1), y1 + 17.6)
    // 标题栏：空格子
    c.lineWidth = 0.24
    c.strokeRect(a - 23.4, b - 7.4, 22, 6)
    seg(a - 23.4, b - 4.4, a - 1.4, b - 4.4)
    seg(a - 14, b - 7.4, a - 14, b - 1.4)
  }), { y: 5, z: 1.32, hd: 1024 }), 'paper'))
  // 上下两根钢压条，各四颗螺丝
  for (const y of [3.2, 50]) {
    g.add(metal(rbox(77, 2.8, 0.8, steel, { y, z: 1.7 }, 0.2)))
    for (const x of [-36, -12, 12, 36]) g.add(metal(at(x, y + 1.4, 2.2, cylZ(0.75, 0.4, shade(steel, 0.1), 0, 0, 0, 14), box(1, 0.18, 0.1, shade(steel, -0.3), { y: -0.09, z: 0.22 }))))
  }
  // 四角的黑铁包角
  for (const a of [-1, 1]) for (const b of [0, 1]) g.add(metal(noOutline(at(a * (w / 2 - 3), b ? h - 3.2 : 3, 1.15, faceSlab([[a * 3.2, b ? 3.2 : -3.2], [-a * 3, b ? 3.2 : -3.2], [a * 3.2, b ? -3 : 3]] as V2[], 0.5, '#35363a', 0, [], 0.05), cylZ(0.45, 0.3, steel, a * 1.4, b ? 1.4 : -1.4, 0.35, 10)))))
  return g
}

// ---------- 配色 ----------

const TILE_PALS: Pal[] = [
  ['retro', ['#a5673c', '#f3e6c8', '#d9772f', '#f0b83c']],
  ['retro', ['#7a4a30', '#efe6cf', '#4c8f84', '#e2a63a']],
  ['retro', ['#8f5a34', '#f1e2c0', '#8f4a2e', '#7f9a4c']],
]
const CHIGAI_PALS: Pal[] = [
  ['japanese', [J.wood, '#fbf5e6', '#4a4642']],
  ['japanese', [J.hinoki, '#fbf5e6', '#4a4642']],
  ['japanese', [J.dark, '#f3e6c8', '#2f2c2a']],
]
const LACE_PALS: Pal[] = [
  ['cute', ['#fff6ee', '#ffc9d6', '#ff9fb8', '#e8c27a']],
  ['cute', ['#fbfaf4', '#bfdcf3', '#86b9e4', '#e8c27a']],
  ['cute', ['#fffaf0', '#d6c8f0', '#ab94dc', '#e8c27a']],
]
const BARN_PALS: Pal[] = [
  ['farmhouse', ['#b98a5c', '#3d3a38', '#b98a5c']],
  ['farmhouse', [F.white, '#3d3a38', '#a87c50']],
  ['farmhouse', ['#7f9384', '#3d3a38', '#a87c50']],
]
const INSUL_PALS: Pal[] = [
  ['industrial', [I.walnut, '#8fd0c8', I.iron, '#b8935a']],
  ['industrial', ['#8a6a4a', '#a9c8dc', I.iron, '#a9adb2']],
  ['industrial', ['#4a3a30', '#c7dca0', I.iron, '#b8734a']],
]
const AMBER_PALS: Pal[] = [
  ['retro', ['#8f5a34', '#f0a23c', '#c9a25a']],
  ['retro', ['#7a4a30', '#8fbf6a', '#c9a25a']],
  ['retro', ['#a5673c', '#e8785a', '#c9a25a']],
]
const FAN_PALS: Pal[] = [
  ['chinese', ['#f2e8d2', '#6b4230', '#b83a30', '#6f8f74']],
  ['chinese', ['#dfe6da', '#3f332c', '#c25548', '#5f8a78']],
  ['chinese', ['#efd9b8', '#8a4a34', '#a83a35', '#7f8f5a']],
]
const CUT_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#c2332b', '#f8f1e2', '#c9a25a']],
  ['chinese', ['#3f332c', '#c2332b', '#f8f1e2', '#c9a25a']],
  ['chinese', ['#b08a5c', '#2f5580', '#f8f1e2', '#c9a25a']],
]
const WREATH_PALS: Pal[] = [
  ['farmhouse', ['#f3ede0', '#8fa88c', '#d8c4a0', '#b0483c']],
  ['farmhouse', ['#8fa3a0', '#7f9f78', '#f0e6d2', '#d8b04a']],
  ['farmhouse', ['#b08a62', '#9db39a', '#f0e6d2', '#f3ede0']],
]
const BOTANIC_PALS: Pal[] = [
  ['classic', [CL.gold, '#f6eed9', '#7a2f3a', '#d9808c']],
  ['classic', ['#b8934e', '#f6eed9', '#3f5a4c', '#e6a27a']],
  ['classic', [CL.gold, '#f3ead2', '#3f4f70', '#b88fc0']],
]
const GEAR_PALS: Pal[] = [
  ['industrial', [I.walnut, '#2f5a86', '#e6eef2', '#a9adb2']],
  ['industrial', ['#8a6a4a', '#33565a', '#e6efe6', '#a9adb2']],
  ['industrial', ['#4a3a30', '#e8dcc0', '#5a4636', '#b8935a']],
]

const ART: Partial<AssetDef> = { type: 'wall-art', tags: ['decor'] }

export const NATIVE_LIVING: AssetDef[] = [
  define('nl-ct-tile', '花砖茶几', 'living', [TT.s, TT.s, TT.h], TILE_PALS, tileTable, { type: 'coffee-table', tags: ['curio-ok'], mats: ['wood', 'ceramic', 'ceramic', 'ceramic'], surface: TT.h, surfaceShape: [rectPoly(-38, -38, 38, 38)], surfaces: [{ y: TT.shelf + 2, h: 14, shape: [rectPoly(-28, -28, 28, 28)] }] }),
  define('nl-bs-chigai', '违棚书架', 'storage', [CD.w, CD.d, CD.h], CHIGAI_PALS, chigaiShelf, { type: 'bookshelf', tags: ['book', 'bookshelf', 'cabinet', 'high-ok', 'hobby:reading', 'multi-ok', 'shelving'], openable: true, mats: ['wood', 'paper', 'metal'], surface: CD.h - 2, surfaceShape: [rectPoly(-37, -15, 37, 14)], surfaces: CD_SURFS }),
  define('nl-dt-lace', '花边餐桌', 'dining', [LT.w, LT.d, LT.h], LACE_PALS, laceTable, { type: 'dining-table', tags: ['table'], mats: ['paint', 'paint', 'paint', 'metal'], surface: LT.h, surfaceShape: [cornerRing(LT.w - 3, LT.d - 3, 11, 0, 0, 5)] }),
  define('nl-rack-barn', '方木立柱衣帽架', 'entrance', [CR.w, CR.w, CR.h], BARN_PALS, barnRack, { type: 'coat-rack', tags: ['multi-ok'], mats: ['wood', 'metal', 'wood'], surfaces: [{ y: CR.y1 + 1.6, kind: 'hook', h: 28, shape: hookRing(range(4).map((k) => (k * PI) / 2), 10.6) }, { y: CR.y2 + 1.6, kind: 'hook', h: 90, shape: hookRing([0, PI], 10.6) }] }),
  define('nl-lamp-insulator', '绝缘子台灯', 'lighting', [27.4, 15, 40.1], INSUL_PALS, fitBuild(insulatorLamp), { type: 'table-lamp', prop: true, tags: ['lamp', 'light'], mats: ['wood', 'glass', 'metal', 'metal'] }),
  define('nl-wall-amber', '牛眼玻璃壁灯', 'lighting', [13.8, 19.2, 28.9], AMBER_PALS, hung(amberWall, 150, 19.2), { type: 'wall-lamp', tags: ['lamp', 'light'], mats: ['wood', 'glass', 'metal'], mount: 150 }),
  define('nl-art-fans', '团扇双挂', 'deco', [72, 2.6, 67.2], FAN_PALS, hung(fanPair, 110, 2.6), { ...ART, mats: ['fabric', 'wood', 'fabric', 'fabric'], mount: 110 }),
  define('nl-art-papercut', '剪纸镜框', 'deco', [64, 3.2, 64], CUT_PALS, hung(papercutFrame, 112, 3.2), { ...ART, mats: ['wood', 'paper', 'paper', 'metal'], mount: 112 }),
  define('nl-art-wreath', '旧窗框叶环', 'deco', [62, 7.5, 78], WREATH_PALS, hung(windowWreath, 104, 7.5), { ...ART, mats: ['paint', 'plant', 'fabric', 'plastic'], mount: 104 }),
  define('nl-art-botanic', '植物图谱双联', 'deco', [76, 4, 60.6], BOTANIC_PALS, hung(botanicPair, 112, 4), { ...ART, mats: ['wood', 'paper', 'fabric', 'paper'], mount: 112 }),
  define('nl-art-gears', '齿轮蓝图挂板', 'deco', [84.4, 4.6, 56.2], GEAR_PALS, hung(gearPrint, 116, 4.6), { ...ART, mats: ['wood', 'paper', 'paper', 'metal'], mount: 116 }),
]
