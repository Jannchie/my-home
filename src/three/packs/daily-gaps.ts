// 日用补缺（dv- 前缀）：一键布置里总出现、整个类型却只有一两款的东西，各补一两款造型不同的。
// 尺寸和标签照原款，挑款时换得进来。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cup, cyl, puck, rbox, shade, torus } from '../toon'
import { C, type AssetDef } from '../kit'
import { PI, bakeMeshes, cappedTube, clearMat, cylX, cylZ, fitBuild, lathe, litOutlined, mesh, rod3, strutBox, tube, type V2, type V3 } from '../geo'
import { tagMat } from '../mats'
import { I, J, M, N, PROP, R, define, type Pal } from '../packkit'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const INK = '#3a3c42'
const CHROME = '#c3c7cc'

function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  g.position.set(x, y, z)
  return g
}
/** 过控制点的平滑曲线 */
function smooth(pts: V2[], n = 24): V2[] {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  return c.getPoints(n).map((q): V2 => [q.x, q.y])
}
const turned = (pts: V2[], color: string, seg = 28, n = pts.length * 3) => lathe(smooth(pts, n).map(([r, y]): V2 => [Math.max(0.001, r), y]), color, seg)
/** 圆角矩形轮廓，n 为每个角的点数 */
const roundRect = (w: number, h: number, r: number, cx = 0, cy = 0, n = 6): V2[] =>
  ([[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const).flatMap(([sx, sy, q]) => range(n).map((i): V2 => { const a = (q + i / (n - 1)) * (PI / 2); return [cx + sx * (w / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r] }))
/** 轮廓挤出成板：厚 t，可带洞，边缘圆角 bevel；axis z 立着（中心在 at），axis y 平放（底面在 at） */
function slab(pts: V2[], t: number, color: string, o: { at?: number; holes?: V2[][]; bevel?: number; seg?: number; axis?: 'y' | 'z' } = {}) {
  const bevel = o.bevel ?? Math.min(0.4, t * 0.2)
  const sgn = o.axis === 'y' ? -1 : 1
  const v = (q: V2[]) => q.map(([x, y]) => new THREE.Vector2(x, y * sgn))
  const s = new THREE.Shape(v(pts))
  for (const h of o.holes ?? []) s.holes.push(new THREE.Path(v(h)))
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: o.seg ?? 1 })
  if (o.axis === 'y') geo.rotateX(-PI / 2).translate(0, (o.at ?? 0) + bevel, 0)
  else geo.translate(0, 0, (o.at ?? 0) - t / 2 + bevel)
  return mesh(geo, color)
}
/** 按外框的长宽往中心缩 k */
function shrink(poly: V2[], k: number): V2[] {
  const [xs, ys] = [poly.map((q) => q[0]), poly.map((q) => q[1])]
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [cx, cy, kx, ky] = [(x0 + x1) / 2, (y0 + y1) / 2, 1 - (2 * k) / (x1 - x0), 1 - (2 * k) / (y1 - y0)]
  return poly.map(([x, y]): V2 => [cx + (x - cx) * kx, cy + (y - cy) * ky])
}
const mirrorHalf = (r: V2[]): V2[] => [...r, ...[...r].reverse().map(([x, y]): V2 => [-x, y])]

// ---------- 洗发水：竹节纹圆瓶，木领口，弯嘴按压头 ----------

/** 按压头：领口、杆、弯出去的嘴；底在 y */
function pump(y: number, color: string, collar: string) {
  const g = at(0, y, 0)
  g.add(cyl(1.75, 1.75, 1.8, collar, {}, 20), cyl(1.1, 1.3, 0.8, color, { y: 1.7 }, 16), cyl(0.42, 0.42, 1.9, color, { y: 2.3 }, 10))
  g.add(lathe([[0.001, 0], [1.2, 0], [1.4, 0.4], [1.3, 1.1], [0.8, 1.5], [0.001, 1.5]], color, 18).translateY(3.8), cappedTube([[0, 4.7, 0.4], [0, 4.8, 2.6], [0, 4.5, 3.8], [0, 3.8, 4.2]], 0.42, color, { seg: 12, radial: 8 }))
  return g
}
function shampooBottle(p: string[]) {
  const [bottle, wood, label] = p
  const g = new THREE.Group()
  const ribs = range(9).flatMap((i): V2[] => [[3.75, 1.2 + i * 0.62], [3.52, 1.51 + i * 0.62]])
  g.add(lathe([[0.001, 0], [3.3, 0], [3.7, 0.5], ...ribs, [3.75, 6.9], [3.75, 13], [3.4, 14.4], [2.2, 15.6], [1.5, 15.9], [1.5, 16.8], [0.001, 16.8]], bottle, 32))
  // 环瓶一圈的标签 + 字条
  g.add(lathe([[3.7, 0], [3.84, 0], [3.84, 4.6], [3.7, 4.6], [3.7, 0]], label, 32, [-0.95, 1.9]).translateY(7.7))
  for (const [y, a] of [[11, 0.34], [10, 0.5], [9, 0.26]]) g.add(lathe([[3.78, 0], [3.96, 0], [3.96, 0.42], [3.78, 0.42], [3.78, 0]], shade(label, -0.24), 32, [-a, a * 2]).translateY(y))
  g.add(pump(16.5, bottle, wood))
  return g
}

// ---------- 沐浴露：扁鹅卵石瓶，大圆头慕斯泵 ----------

function bodyWash(p: string[]) {
  const [bottle, head, label] = p
  const g = new THREE.Group()
  const b = turned([[0.001, 0], [2.6, 0], [3.6, 1], [3.9, 4], [3.8, 8], [3, 11.4], [2.1, 12.8], [2, 13.6], [0.001, 13.6]], bottle, 32, 26)
  b.scale.z = 0.86
  g.add(b)
  // 标签：一枚椭圆小牌，中间三道水波
  g.add(at(0, 6, 3.05, slab(range(28).map((i): V2 => { const a = (i / 28) * PI * 2; return [Math.cos(a) * 2.1, Math.sin(a) * 2.9] }), 0.7, label, { bevel: 0.1 }), ...[-0.9, 0, 0.9].map((y) => tube(range(7).map((i): V3 => [-1.2 + i * 0.4, y + Math.sin(i * 1.05 * 2) * 0.16, 0.36]), 0.1, shade(label, -0.24), { seg: 14, radial: 5 }))))
  // 泵：粗领、圆头、前面一个短嘴
  g.add(cyl(2.3, 2.3, 1.7, head, { y: 13.2 }, 24), ...range(12).map((i) => { const a = (i / 12) * PI * 2; return box(0.3, 1.3, 0.3, shade(head, -0.08), { x: Math.sin(a) * 2.25, y: 13.4, z: Math.cos(a) * 2.25, ry: a }) }))
  g.add(cyl(0.9, 0.9, 1.6, shade(head, -0.08), { y: 14.6 }, 14), turned([[0.001, 0], [2, 0], [2.3, 0.7], [2, 1.9], [1, 2.6], [0.001, 2.8]], head, 24).translateY(15.9), cylZ(0.65, 2.6, head, 0, 16.9, 2.7, 14), cylZ(0.4, 0.3, INK, 0, 16.9, 4, 10))
  return g
}

// ---------- 护肤组：白瓷托盘上一支滴管精华、一只面霜罐、一瓶喷雾 ----------

function skincareSet(p: string[]) {
  const [glass, lid, dish] = p
  const g = new THREE.Group()
  const o = roundRect(13, 8.6, 4.2, 0, 0, 8)
  g.add(tagMat(slab(o, 0.6, dish, { axis: 'y', bevel: 0.15 }), 'ceramic'), tagMat(slab(o, 0.8, dish, { axis: 'y', at: 0.4, bevel: 0.15, holes: [shrink(o, 0.6)] }), 'ceramic'))
  // 滴管瓶
  g.add(at(-3.4, 0.6, -0.8, tagMat(lathe([[0.001, 0], [1.8, 0], [2, 0.3], [2, 5.6], [1.7, 6.3], [0.9, 6.8], [0.9, 7.4], [0.001, 7.4]], glass, 26), 'glass'), cyl(1.15, 1.15, 1.5, lid, { y: 7.2 }, 20), turned([[0.001, 0], [0.75, 0], [0.7, 1], [0.62, 2.6], [0.3, 3.3], [0.001, 3.4]], INK, 14).translateY(8.6), lathe([[1.95, 0], [2.08, 0], [2.08, 3], [1.95, 3], [1.95, 0]], dish, 26, [-0.8, 1.6]).translateY(1.5)))
  // 面霜罐
  g.add(at(2.6, 0.6, 1, tagMat(lathe([[0.001, 0], [2.2, 0], [2.6, 0.4], [2.6, 2.1], [2.4, 2.4], [0.001, 2.4]], glass, 28), 'glass'), puck(2.7, 1.5, lid, { y: 2.2 }), torus(2.6, 0.14, shade(lid, -0.12), { y: 2.45, rx: PI / 2 }, PI * 2, [6, 28])))
  // 喷雾：细高瓶、磨砂盖
  g.add(at(0.6, 0.6, -2.3, tagMat(lathe([[0.001, 0], [1.3, 0], [1.4, 0.2], [1.4, 7.6], [1.1, 8.2], [0.001, 8.2]], shade(glass, 0.06), 22), 'glass'), cyl(1.15, 1.2, 3.4, lid, { y: 8 }, 20), torus(1.2, 0.13, shade(lid, -0.12), { y: 8.3, rx: PI / 2 }, PI * 2, [6, 20])))
  return g
}

// ---------- 柔软剂：提把和瓶身连成一体的扁瓶，斜口上扣着量杯盖，正面一朵花 ----------

function softenerJug(p: string[]) {
  const [main, label, cap] = p
  const g = new THREE.Group()
  const out = [...smooth([[-5.4, 0], [5.4, 0]], 2), ...smooth([[5.9, 0.6], [6, 6], [5.8, 13], [5.6, 18.4], [4, 20.6], [1.6, 21], [-1, 20.8], [-1.6, 21.8]], 20), ...smooth([[-4.8, 21.8], [-5.4, 18], [-5.9, 11], [-6, 5], [-5.9, 0.6]], 12)] as V2[]
  const hole = smooth([[1.6, 11], [2.8, 11.7], [3.2, 14], [3, 16.6], [2, 17.9], [0.5, 17.6], [0, 15.6], [0.5, 12.6], [1.6, 11]], 20).slice(0, -1)
  g.add(slab(out, 8, main, { bevel: 1, seg: 3, holes: [hole] }))
  // 瓶口 + 量杯盖（一圈防滑竖纹）
  g.add(cyl(1.7, 1.7, 1.8, main, { x: -3.2, y: 21.4 }, 20), cyl(2.12, 2.12, 0.7, cap, { x: -3.2, y: 22.9 }, 20), cup(2.2, 2.4, 3.6, 0.3, cap, { x: -3.2, y: 26 }, 24).rotateX(PI), bakeMeshes(range(16).map((i) => { const a = (i / 16) * PI * 2; return box(0.24, 2.2, 0.24, cap, { x: -3.2 + Math.sin(a) * 2.32, y: 22.7, z: Math.cos(a) * 2.32, ry: a }) }), shade(cap, -0.08)))
  // 标签：正面圆角牌 + 五瓣花；背面小字牌
  g.add(slab(roundRect(7.6, 7.6, 1.8, -0.6, 5.4), 0.5, label, { at: 4, bevel: 0.1 }), slab(roundRect(6.4, 6, 1, 0, 5.4), 0.4, label, { at: -4, bevel: 0.08 }))
  g.add(bakeMeshes(range(5).map((i) => { const a = (i / 5) * PI * 2; const m = ball(1, cap, { x: -0.6 + Math.sin(a) * 1.35, y: 6 + Math.cos(a) * 1.35, z: 4.25 }, [0.72, 1.05, 0.22], [10, 6]); m.rotation.z = -a; return m }), cap), cylZ(0.6, 0.4, '#f3cf6a', -0.6, 6, 4.4, 14), box(4.4, 0.45, 0.3, shade(label, -0.2), { x: -0.6, y: 2.6, z: 4.2 }))
  g.add(...[6.9, 5.7, 4.5, 3.3].map((y, i) => box(4.6 - (i % 2) * 1.2, 0.35, 0.3, shade(label, -0.2), { y, z: -4.15 })))
  return g
}

// ---------- 马桶搋子：风琴褶吸盘，收在一只敞口的瓷筒里，杆顶一只圆环 ----------

function plungerPot(p: string[]) {
  const [rubber, handle, pot] = p
  const g = new THREE.Group()
  g.add(tagMat(cup(7.1, 6.5, 10.4, 0.7, pot, {}, 36), 'ceramic'), torus(6.75, 0.24, shade(pot, -0.12), { y: 2.2, rx: PI / 2 }, PI * 2, [6, 36]), torus(6.95, 0.24, shade(pot, -0.12), { y: 8, rx: PI / 2 }, PI * 2, [6, 36]))
  // 三道褶的吸盘，从筒口露出上半截
  g.add(lathe([[0.001, 0], [4.4, 0], [5, 0.6], [5, 2], [3.8, 3.2], [4.9, 4.6], [4.9, 5.4], [3.6, 6.6], [4.5, 7.9], [4.4, 8.7], [2.9, 9.9], [3.3, 11], [3, 11.9], [1.6, 13], [1.5, 16.4], [0.001, 16.4]], rubber, 30).translateY(0.65))
  g.add(cyl(1, 1, 28, handle, { y: 16.6 }, 16), cyl(1.35, 1.35, 1.4, shade(handle, -0.08), { y: 43.4 }, 16), torus(2.1, 0.55, handle, { y: 47.1 }, PI * 2, [10, 28]))
  return g
}

// ---------- 复古微波炉：圆角机身、横拉的镀铬把手、两只大旋钮，底下四只锥脚 ----------

/** 背面：散热孔 + 铭牌 + 一截电源线 */
function backVent(g: THREE.Group, z: number, y: number, body: string) {
  g.add(bakeMeshes(range(6).flatMap((i) => [-1, 1].map((s) => box(9, 0.6, 0.3, body, { x: s * 11, y: y + i * 1.7, z }))), shade(body, -0.3)), rbox(8, 5, 0.3, '#d9dcdf', { x: 0, y: y - 6.4, z }, 0.1), cylZ(0.9, 1.4, INK, -15, y - 4, z - 0.4, 12))
}
function retroMicrowave(p: string[]) {
  const [body, panel, knob] = p
  const g = new THREE.Group()
  g.add(rbox(46, 25, 33.4, body, { y: 3, z: -0.8 }, 4.4), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => cyl(1.3, 0.8, 3.6, INK, { x: sx * 17, z: sz * 11 - 0.8 }, 14))))
  // 正面：一圈铬框，左边门、右边旋钮板
  const z = 15.9
  g.add(slab(roundRect(42, 21, 3.4, 0, 15.5), 1, CHROME, { at: z, bevel: 0.3 }), slab(roundRect(30, 19.4, 2.8, -5.2, 15.5), 1.4, body, { at: z + 0.6, bevel: 0.4 }), slab(roundRect(10, 19.4, 2.4, 15.2, 15.5), 1.2, panel, { at: z + 0.5, bevel: 0.3 }))
  g.add(slab(roundRect(24.4, 10.8, 2.6, -5.2, 14), 0.5, '#39424d', { at: z + 1.35, bevel: 0.1 }), slab(roundRect(25.8, 12.2, 3.2, -5.2, 14), 0.9, CHROME, { at: z + 1.3, bevel: 0.2, holes: [roundRect(23.8, 10.2, 2.4, -5.2, 14)] }))
  g.add(bakeMeshes(range(3).map((i) => { const m = box(0.7, 5.6 - i * 1.2, 0.2, '#8d9aa8', { x: -11 + i * 1.9, y: 11.6, z: z + 1.66 }); m.rotation.z = -0.5; return m }), '#8d9aa8'))
  // 横把手
  g.add(cylX(0.75, 20, CHROME, -5.2, 22.4, z + 2.8, 14), ...[-1, 1].flatMap((s) => [ball(0.75, CHROME, { x: -5.2 + s * 10, y: 22.4, z: z + 2.8 }), cylZ(0.6, 2, CHROME, -5.2 + s * 8, 22.4, z + 1.9, 10)]))
  // 旋钮：刻度一圈
  for (const [y, a] of [[19.6, -0.7], [11.4, 0.9]]) {
    g.add(cylZ(2.5, 1.9, knob, 15.2, y, z + 1.9, 28), at(15.2, y, z + 2.95, box(0.6, 2.1, 0.4, C.white, { y: 0.1 })).rotateZ(a))
    g.add(bakeMeshes(range(9).map((i) => { const t = -2.2 + (i / 8) * 4.4; return cylZ(0.22, 0.3, knob, 15.2 + Math.sin(t) * 3.3, y + Math.cos(t) * 3.3, z + 1.15, 8) }), shade(panel, -0.35)))
  }
  backVent(g, -17.5, 15, body)
  return g
}

// ---------- 平板微波炉：整面黑玻璃的下翻门，顶边一根通长把手，下沿一条操作带 ----------

function flatMicrowave(p: string[]) {
  const [body, glass, metal] = p
  const g = new THREE.Group()
  g.add(rbox(47, 25.6, 32, body, { y: 1.4, z: -1.6 }, 1), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => cyl(1.4, 1.4, 1.6, INK, { x: sx * 19, z: sz * 11 - 1.6 }, 14))))
  const z = 14.8
  g.add(rbox(46.4, 19.4, 1.8, glass, { y: 7.2, z }, 0.5), slab(roundRect(37, 12, 1.4, 0, 15.6), 0.5, shade(glass, 0.12), { at: z + 0.85, bevel: 0.08 }))
  g.add(rbox(46.4, 5.2, 1.8, metal, { y: 1.7, z }, 0.5), cylX(0.8, 40, metal, 0, 24.4, z + 2.7, 14), ...[-1, 1].flatMap((s) => [ball(0.8, metal, { x: s * 20, y: 24.4, z: z + 2.7 }), cylZ(0.65, 2, metal, s * 17, 24.4, z + 1.8, 10)]))
  // 窗里透出来的转盘和炉灯，画成浅色反光
  g.add(bakeMeshes(range(2).map((i) => { const m = box(1.1, 8.4 - i * 2, 0.2, body, { x: -13 + i * 3, y: 11.4, z: z + 1.15 }); m.rotation.z = -0.42; return m }), shade(glass, 0.28)))
  // 操作带：中间旋钮、左边时间、右边三只触点
  g.add(cylZ(1.75, 1.4, glass, 0, 4.3, z + 1.4, 26), box(0.3, 1.1, 0.3, C.white, { y: 4.7, z: z + 2.05 }), rbox(9, 2.6, 0.5, '#23262b', { x: -13, y: 3, z: z + 0.9 }, 0.2))
  g.add(litOutlined(bakeMeshes([[-15.8, 0], [-14.2, 0], [-11.8, 0], [-10.2, 0]].map(([x]) => box(0.9, 1.4, 0.2, C.mint, { x, y: 3.6, z: z + 1.2 })), '#9fe3cf'), '#9fe3cf', 0.6), ...[9, 13, 17].map((x) => cylZ(0.75, 0.4, shade(metal, -0.14), x, 4.3, z + 1, 16)))
  backVent(g, -17.6, 14, body)
  return g
}

// ---------- 网背电竞椅：外露骨架撑着一整片针织背，悬浮腰托、独立头枕，五星脚带轮 ----------

function meshGaming(p: string[]) {
  const [knit, accent, frame] = p
  const g = new THREE.Group()
  // 五星脚 + 双轮
  for (const i of range(5)) {
    const a = (i / 5) * PI * 2 + PI / 10
    const [s, c] = [Math.sin(a), Math.cos(a)]
    g.add(strutBox([s * 3, 10.4, c * 3], [s * 30.6, 7.6, c * 30.6], 5.4, 3, frame, 1), cyl(0.7, 0.7, 2, INK, { x: s * 29.6, y: 5.4, z: c * 29.6 }, 10))
    const w = at(s * 29.6, 3, c * 29.6, ...[-1, 1].map((k) => cylX(3, 1.7, INK, k * 1.35, 0, 0, 20)), cylX(1.1, 5, accent, 0, 0, 0, 12), rbox(4.6, 2, 3, INK, { y: 1.6 }, 0.7))
    w.rotation.y = a + 0.5 + i
    g.add(w)
  }
  g.add(cyl(4.4, 5, 4.4, frame, { y: 8 }, 24), cyl(2.7, 2.7, 16, INK, { y: 12 }, 20), cyl(1.7, 1.7, 14, CHROME, { y: 27 }, 16))
  // 底盘 + 调节杆 + 坐垫
  g.add(rbox(24, 4, 26, INK, { y: 38.6, z: -2 }, 1.2), cylX(0.6, 15, INK, 17, 40.4, 2, 10), rbox(4, 1.2, 2.6, accent, { x: 25, y: 39.8, z: 2 }, 0.5))
  g.add(slab(roundRect(50, 46, 9, 0, 2, 8), 3, frame, { axis: 'y', at: 42, bevel: 0.8 }), tagMat(slab(roundRect(52, 49, 10, 0, 2.6, 8), 7.4, knit, { axis: 'y', at: 44.4, bevel: 2.8, seg: 3 }), 'fabric'))
  g.add(tagMat(tube(shrink(roundRect(52, 49, 10, 0, 2.6, 8), 2.4).map(([x, z]): V3 => [x, 51.1, z]), 0.4, accent, { seg: 56, radial: 5, closed: true }), 'fabric'))
  // 靠背
  const back = at(0, 53, -20)
  back.rotation.x = -0.15
  const out = mirrorHalf([[0, 0], ...smooth([[13, 0], [18, 3], [19.4, 12], [23, 26], [27, 42], [25.6, 53], [17, 59.4], [8, 61]], 26), [0, 61]])
  back.add(tube(out.filter((_, i) => i !== 0 && i !== out.length - 1).map(([x, y]): V3 => [x, y, -(Math.abs(x) / 27) * -3]), 1.5, frame, { seg: 84, radial: 8, closed: true }))
  // 针织面：跟着骨架往两边包过来的一片，横向一道道织纹
  const knitAt = (k: number, y: number, x: number) => 3 * Math.min(1, Math.abs(x) / 27) + k
  const width = (y: number) => { let w = 0; for (let i = 0; i + 1 < out.length; i++) { const [a, b] = [out[i], out[i + 1]]; if (a[1] > y !== b[1] > y) w = Math.max(w, Math.abs(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]))) } return w }
  const rows = range(30).map((i) => 1 + (i / 29) * 58.8)
  const sheet = (k: number, flip: boolean) => {
    const pos = rows.flatMap((y) => range(13).flatMap((j) => { const x = (j / 6 - 1) * width(y); return [x, y, knitAt(k, y, x)] }))
    const idx = rows.slice(1).flatMap((_, i) => range(12).flatMap((j) => { const [a, b, c, d] = [i * 13 + j, i * 13 + j + 1, i * 13 + j + 13, i * 13 + j + 14]; return flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c] }))
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return tagMat(mesh(geo, knit), 'fabric')
  }
  back.add(sheet(0.45, false), sheet(-0.45, true))
  for (const y of rows.filter((_, i) => i % 3 === 1)) back.add(tagMat(tube(range(9).map((j): V3 => { const x = (j / 4 - 1) * width(y); return [x, y, knitAt(0.45, y, x)] }), 0.3, shade(knit, -0.1), { seg: 16, radial: 5 }), 'fabric'))
  // 肩部两道撞色织带
  for (const s of [-1, 1]) back.add(tagMat(tube([[s * 9, 59, 0], [s * 12, 48, 0], [s * 11, 36, 0], [s * 8, 26, 0]].map(([x, y]): V3 => [x, y, knitAt(0.8, y, x)]), 0.75, accent, { seg: 24, radial: 6 }), 'fabric'))
  // 背后的脊骨：从底盘上来，叉开撑住骨架，中段伸出腰托
  back.add(strutBox([0, -7, -5.4], [0, 34, -5.4], 7, 3, frame, 1), ...[-1, 1].flatMap((s) => [strutBox([0, 32, -5.2], [s * 24.6, 46, 2], 4, 2.4, frame, 0.8), strutBox([0, 8, -5.2], [s * 18.6, 8, 1.6], 3.6, 2.4, frame, 0.8)]), rbox(3.4, 6, 0.6, accent, { y: 20, z: -7 }, 0.2))
  back.add(tagMat(rbox(27, 11, 4.4, accent, { y: 9, z: 3.4 }, 2), 'fabric'))
  // 头枕
  back.add(...[-1, 1].map((s) => rod3([s * 5, 57, -0.6], [s * 5, 66, 0.4], 0.8, CHROME, 12)), rbox(14, 3, 2.4, frame, { y: 63.4, z: 0.4 }, 0.8), tagMat(rbox(29, 12.6, 6.4, knit, { y: 63.6, z: 3.6 }, 2.8), 'fabric'), tagMat(rbox(12, 0.9, 0.6, accent, { y: 69.4, z: 6.7 }, 0.2), 'fabric'))
  g.add(back)
  g.add(strutBox([0, 40.6, -12], [0, 40.6, -23.4], 8, 3.6, frame, 1), strutBox([0, 39.4, -21.6], [0, 50, -24], 7, 3.4, frame, 1))
  // 扶手
  for (const s of [-1, 1]) g.add(strutBox([s * 10, 41, -3], [s * 31, 41, -3], 5, 2.6, frame, 0.8), strutBox([s * 30.4, 40, -3], [s * 30.4, 57, -3], 3, 6, frame, 0.8), strutBox([s * 30.4, 55, -3], [s * 30.4, 66, -3], 2.2, 4.4, INK, 0.6), rbox(9, 2.8, 26, INK, { x: s * 30.2, y: 65.4, z: -1 }, 1.2), rbox(0.5, 5, 2, accent, { x: s * 32.1, y: 48, z: -3 }, 0.15))
  return g
}

// ---------- 香珠罐：玻璃罐里一罐凝胶珠，木盖上开一圈透气孔 ----------

function beadJar(p: string[]) {
  const [bead, wood, label] = p
  const g = new THREE.Group()
  const glass = '#a9c9d2'
  // 珠子：一层一层码在罐底到罐身六成高
  const beads = range(5).flatMap((k) => [[2.5, 9], [1.25, 4]].flatMap(([r, n], q) => range(n).map((i) => { const a = ((i + (k % 2) * 0.5) / n) * PI * 2 + q; return ball(0.86, bead, { x: Math.sin(a) * r, y: 1.42 + k * 1.02 + q * 0.2, z: Math.cos(a) * r }, undefined, [8, 6]) })))
  const half = Math.ceil(beads.length / 2)
  g.add(tagMat(bakeMeshes(beads.filter((_, i) => i % 3), bead), 'glass'), tagMat(bakeMeshes(beads.filter((_, i) => i % 3 === 0).slice(0, half), bead), 'glass'))
  const jar = clearMat(lathe([[0.001, 0], [3.4, 0], [3.8, 0.5], [3.8, 6.4], [3.3, 7.2], [3.3, 7.8], [3, 7.8], [3, 7.1], [3.45, 6.3], [3.45, 0.7], [0.001, 0.6]], glass, 32), glass, 0.42)
  jar.castShadow = false
  g.add(tagMat(jar, 'glass'), torus(3.6, 0.18, shade(glass, -0.06), { y: 0.35, rx: PI / 2 }, PI * 2, [6, 32]))
  // 木盖：孔是压下去的深色圆点
  g.add(puck(3.75, 2, wood, { y: 7.6 }), bakeMeshes([[0, 0], ...range(6).map((i) => [Math.sin((i / 6) * PI * 2) * 1.9, Math.cos((i / 6) * PI * 2) * 1.9])].map(([x, z]) => cyl(0.42, 0.42, 0.2, wood, { x, y: 9.46, z }, 12)), shade(wood, -0.34)))
  // 麻绳 + 吊牌
  g.add(torus(3.45, 0.24, '#b99a6a', { y: 7.3, rx: PI / 2 }, PI * 2, [6, 30]), at(0, 3.9, 3.8, rbox(2.6, 3.2, 0.3, label, {}, 0.1), box(1.6, 0.3, 0.2, shade(label, -0.25), { y: 1.7, z: 0.14 }), box(1.1, 0.3, 0.2, shade(label, -0.25), { y: 1, z: 0.14 })))
  return g
}

// ---------- 长槽烤面包机：一道通长的窄槽，两片吐司冒出头，端头一根压杆 ----------

function longToaster(p: string[]) {
  const [body, trim, lever] = p
  const g = new THREE.Group()
  const o = roundRect(31, 14.4, 5.4, 0, 0, 8)
  g.add(slab(o, 15.4, body, { axis: 'y', at: 2.4, bevel: 2, seg: 4, holes: [roundRect(25.4, 3.2, 1.2, 0, 0)] }), slab(shrink(o, 0.5), 2, trim, { axis: 'y', at: 1, bevel: 0.4 }), ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => cyl(1, 1, 1.2, INK, { x: sx * 10.6, z: sz * 4.2 }, 12))))
  // 槽口一圈铬边 + 槽底
  g.add(slab(roundRect(29, 7.6, 2.6, 0, 0), 0.7, trim, { axis: 'y', at: 17.3, bevel: 0.2, holes: [roundRect(26.4, 4.4, 1.4, 0, 0)] }), box(27, 0.6, 5, '#3b3634', { y: 6 }))
  // 吐司：蘑菇边
  const toast = (x: number) => at(x, 6.4, 0, slab([[-5, 0], [5, 0], [5, 8.4], ...smooth([[5.7, 9.4], [5.8, 11.4], [4.6, 13], [0, 13.6], [-4.6, 13], [-5.8, 11.4], [-5.7, 9.4]], 16), [-5, 8.4]], 1.5, '#c98b4a', { bevel: 0.3 }), ...[-1, 1].map((s) => slab([[-4.3, 0.6], [4.3, 0.6], [4.3, 8.6], ...smooth([[4.9, 9.6], [4.9, 11.2], [4, 12.3], [0, 12.8], [-4, 12.3], [-4.9, 11.2], [-4.9, 9.6]], 14), [-4.3, 8.6]], 0.3, '#f0d3a0', { at: s * 0.72, bevel: 0.05 })))
  g.add(toast(-6.3), toast(6.3))
  // 右端：导槽 + 压杆；正面：火力旋钮和三只小灯
  g.add(rbox(0.5, 9, 1.4, INK, { x: 15.4, y: 5.4 }, 0.2), rbox(2.4, 1.4, 4.6, lever, { x: 16.6, y: 11.6 }, 0.5))
  g.add(cylZ(1.8, 1.4, lever, 8.4, 7.4, 7.7, 24), box(0.4, 1.4, 0.3, C.white, { x: 8.4, y: 7.5, z: 8.4 }), ...[-9, -6.4, -3.8].map((x) => cylZ(0.65, 0.6, trim, x, 7.4, 7.3, 14)))
  g.add(rbox(18, 0.7, 0.4, trim, { x: -1, y: 11.8, z: 7.2 }, 0.15), cappedTube([[-10, 4, -6.6], [-10, 3.4, -8.2], [-9.4, 0.5, -8.7], [-4, 0.45, -8.7]], 0.4, INK, { seg: 16, radial: 6 }))
  return g
}

// ---------- 铁皮机器人手办：圆罐身子、玻璃罩脑袋，胸口一排灯，背上发条钥匙 ----------

function tinRobot(p: string[]) {
  const [body, accent, base] = p
  const g = new THREE.Group()
  const dk = shade(body, -0.12)
  g.add(cyl(4.4, 4.5, 0.9, base, {}, 6), cyl(3.9, 4.2, 0.4, shade(base, 0.08), { y: 0.8 }, 6))
  for (const s of [-1, 1]) {
    g.add(rbox(2.3, 1.3, 3.4, accent, { x: s * 1.6, y: 1.1, z: 0.4 }, 0.5), cyl(0.75, 0.75, 2.8, dk, { x: s * 1.6, y: 2.2 }, 14), ...[2.9, 3.8].map((y) => torus(0.78, 0.18, body, { x: s * 1.6, y, rx: PI / 2 }, PI * 2, [6, 16])))
    // 胳膊：一只叉腰、一只举起来，末端是夹爪
    const elbow: V3 = s > 0 ? [4.6, 9, 0.6] : [-4.7, 7.4, 0]
    const wrist: V3 = s > 0 ? [4.4, 11.8, 1.8] : [-3.9, 5.2, 1.6]
    g.add(ball(1.05, accent, { x: s * 3.1, y: 9.6 }, undefined, [14, 10]), rod3([s * 3.1, 9.6, 0], elbow, 0.55, dk, 10), ball(0.75, body, { x: elbow[0], y: elbow[1], z: elbow[2] }, undefined, [12, 8]), rod3(elbow, wrist, 0.5, dk, 10))
    const claw = at(...wrist, ball(0.7, accent, {}, undefined, [12, 8]), ...[-1, 1].map((k) => cappedTube([[k * 0.35, 0.3, 0], [k * 0.85, 0.9, 0], [k * 0.7, 1.7, 0], [k * 0.25, 2, 0]], 0.24, accent, { seg: 10, radial: 6, capSeg: [6, 4] })))
    if (s < 0) claw.rotation.x = 2.2
    g.add(claw)
  }
  // 身子：圆罐 + 上下铆钉圈，胸板
  g.add(lathe([[0.001, 0], [2.6, 0], [3.1, 0.6], [3.1, 5.4], [2.6, 6.4], [1.6, 6.8], [0.001, 6.8]], body, 28).translateY(4.7), bakeMeshes([5.7, 9.9].flatMap((y) => range(14).map((i) => { const a = (i / 14) * PI * 2; return ball(0.2, dk, { x: Math.sin(a) * 3.1, y, z: Math.cos(a) * 3.1 }, undefined, [6, 4]) })), dk))
  g.add(rbox(3.6, 2.8, 0.8, accent, { y: 6.4, z: 2.8 }, 0.3), rbox(2.8, 0.8, 0.3, INK, { y: 8, z: 3.2 }, 0.1), ...[['#ff7a6b', -0.95], ['#ffd45c', 0], ['#8fe0b4', 0.95]].map(([c, x]) => cylZ(0.32, 0.4, c as string, x as number, 7.2, 3.25, 12)))
  // 发条钥匙
  g.add(cylZ(0.28, 1.8, CHROME, 0, 7.8, -3.6, 10), ...[-1, 1].map((k) => at(k * 0.85, 7.8, -4.4, torus(0.65, 0.22, CHROME, {}, PI * 2, [6, 16]))))
  // 脑袋：透明罩里一只小脸，顶上天线
  const gl = '#a9cfdc'
  g.add(cyl(2, 2.2, 0.7, dk, { y: 11.3 }, 24), cyl(1.05, 1.2, 1.7, body, { y: 11.9 }, 20), ball(1.05, body, { y: 13.6 }, undefined, [18, 12]), ...[-1, 1].map((s) => cylZ(0.36, 0.5, '#ffe08a', s * 0.45, 13.4, 0.9, 12)), box(0.9, 0.18, 0.3, INK, { y: 12.4, z: 1.02 }))
  const dome = clearMat(lathe([[1.95, 0], [2.05, 1.6], [1.75, 2.9], [1, 3.8], [0.001, 4.1]], gl, 26).translateY(11.95), gl, 0.4)
  dome.castShadow = false
  g.add(tagMat(dome, 'glass'), torus(2, 0.18, accent, { y: 12, rx: PI / 2 }, PI * 2, [6, 26]), rod3([0, 15.9, 0], [0, 17.3, 0], 0.16, CHROME, 8), ball(0.42, accent, { y: 17.5 }, undefined, [10, 8]))
  return g
}

// ---------- 素材表 ----------

const SHAMPOO_PALS: Pal[] = [
  ['cute', [C.sky, C.woodL, C.white]],
  ['nordic', [N.blue, N.oak, N.white]],
  ['modern', [M.char, M.silver, M.light]],
  ['japanese', [J.washi, J.wood, '#c9d3dc']],
  ['retro', [R.teal, R.caramel, R.cream]],
]
const BODY_PALS: Pal[] = [
  ['cute', [C.mint, C.white, C.white]],
  ['nordic', [N.sage, N.white, N.linen]],
  ['modern', [M.white, M.black, M.light]],
  ['japanese', ['#d8d9a8', J.washi, J.washi]],
  ['retro', [R.mustard, R.cream, R.cream]],
]
const SKIN_PALS: Pal[] = [
  ['cute', ['#f3b9c6', '#f4e3c4', C.white]],
  ['nordic', ['#c98f55', N.white, N.linen]],
  ['modern', ['#4a5560', M.silver, M.white]],
  ['japanese', ['#8fa891', J.wood, J.washi]],
  ['retro', ['#3f8580', '#d9b45a', R.cream]],
]
const SOFT_PALS: Pal[] = [
  ['cute', [C.sakura, C.white, '#ec8fa8']],
  ['nordic', [N.blue, N.white, '#6f8aa3']],
  ['modern', [M.white, M.light, '#7c93c4']],
  ['retro', [R.cream, '#fbf3de', R.orange]],
]
const PLUNGER_PALS: Pal[] = [
  ['modern', [M.gray, M.silver, M.white]],
  ['nordic', ['#7f8f99', N.oak, N.white]],
  ['cute', ['#e79aae', C.white, C.sakura]],
  ['retro', ['#a5543f', R.caramel, R.cream]],
]
const RETRO_MW_PALS: Pal[] = [
  ['retro', [R.cream, '#e9d6ac', R.orange]],
  ['retro', ['#7fb8ae', R.cream, R.cream]],
  ['cute', [C.sakura, C.white, '#ec8fa8']],
  ['nordic', [N.sage, N.white, N.oak]],
  ['industrial', [I.steel, '#b9bcbd', I.iron]],
]
const FLAT_MW_PALS: Pal[] = [
  ['modern', [M.silver, '#2d3036', '#b3b8be']],
  ['modern', ['#4a4c52', '#2a2c31', '#8a8d93']],
  ['nordic', [N.white, '#474c52', '#e3dfd6']],
  ['japanese', [J.washi, '#4a4542', J.hinoki]],
]
const CHAIR_PALS: Pal[] = [
  ['modern', ['#4a4d55', '#3f9fc4', '#2f3138']],
  ['modern', ['#5a5d63', R.red, '#33353b']],
  ['modern', [M.light, '#8fd0b8', M.white]],
  ['cute', ['#f6d3dc', '#ec8fa8', C.white]],
  ['cute', [C.lilac, C.lemon, C.white]],
]
const BEAD_PALS: Pal[] = [
  ['nordic', ['#8fbfa6', N.oak, N.white]],
  ['cute', ['#f29ab4', C.woodL, C.white]],
  ['japanese', ['#9db7d6', J.wood, J.washi]],
  ['retro', ['#e8a23c', R.caramel, R.cream]],
]
const TOASTER_PALS: Pal[] = [
  ['retro', [R.cream, CHROME, R.caramel]],
  ['retro', [R.red, CHROME, R.cream]],
  ['nordic', [N.sage, '#d9d6cd', N.oak]],
  ['modern', ['#55585f', M.silver, M.black]],
  ['cute', [C.sky, C.white, C.pink]],
]
const ROBOT_PALS: Pal[] = [
  ['retro', ['#7fb0ad', R.orange, '#5a4a40']],
  ['retro', ['#c3c7cc', R.red, INK]],
  ['cute', [C.lemon, C.sky, C.white]],
  ['modern', ['#8a8d93', '#4f9fc4', '#33353b']],
]
const PLA = ['plastic', 'plastic', 'plastic'] as const

export const DAILY_GAPS: AssetDef[] = [
  define('dv-shampoo', '竹节纹按压瓶', 'toiletry', [7.6, 8.4, 21.8], SHAMPOO_PALS, fitBuild(shampooBottle), { ...PROP, type: 'shampoo', tags: ['multi-ok', 'wet-supply'], sizeLabel: '洗发水', mats: ['plastic', 'wood', 'paper'] }),
  define('dv-body-wash', '鹅卵石慕斯瓶', 'toiletry', [7.8, 7.6, 18.7], BODY_PALS, fitBuild(bodyWash), { ...PROP, type: 'body-soap', tags: ['multi-ok', 'wet-supply'], sizeLabel: '沐浴露', mats: [...PLA] }),
  define('dv-skincare', '护肤三件套', 'toiletry', [13, 8.6, 12.6], SKIN_PALS, fitBuild(skincareSet), { ...PROP, type: 'skincare', tags: ['cosmetics'], mats: ['glass', 'metal', 'ceramic'] }),
  define('dv-softener', '提把柔软剂瓶', 'toiletry', [12, 8.4, 26], SOFT_PALS, fitBuild(softenerJug), { ...PROP, type: 'softener', tags: ['laundry-supply', 'multi-ok', 'wet-supply'], mats: ['plastic', 'paper', 'plastic'] }),
  define('dv-plunger', '带筒马桶搋子', 'toiletry', [14.2, 14.2, 49.8], PLUNGER_PALS, fitBuild(plungerPot), { ...PROP, type: 'plunger', tags: ['cleaning', 'wet-supply'], mats: ['plastic', 'plastic', 'ceramic'] }),
  define('dv-microwave-retro', '复古微波炉', 'kitchenware', [46, 38, 28], RETRO_MW_PALS, fitBuild(retroMicrowave), { ...PROP, type: 'microwave', tags: ['kitchenware'], mats: [...PLA] }),
  define('dv-microwave-flat', '下翻门微波炉', 'kitchenware', [47, 38, 27], FLAT_MW_PALS, fitBuild(flatMicrowave), { ...PROP, type: 'microwave', tags: ['kitchenware'], mats: ['metal', 'glass', 'metal'] }),
  define('dv-gaming-mesh', '网背电竞椅', 'study', [69.6, 64, 129], CHAIR_PALS, fitBuild(meshGaming), { type: 'gaming-chair', tags: ['chair', 'hobby:gaming', 'multi-ok', 'seat'], mats: ['fabric', 'fabric', 'plastic'] }),
  define('dv-freshener-beads', '香珠罐', 'toiletry', [7.6, 7.8, 9.7], BEAD_PALS, fitBuild(beadJar), { ...PROP, type: 'air-freshener', tags: ['toilet-shelf-ok', 'wet-supply'], mats: ['glass', 'wood', 'paper'] }),
  define('dv-toaster-long', '长槽烤面包机', 'kitchenware', [33.5, 17, 20], TOASTER_PALS, fitBuild(longToaster), { ...PROP, type: 'toaster', tags: ['cookware', 'food', 'kitchenware', 'multi-ok'], mats: ['metal', 'metal', 'plastic'] }),
  define('dv-figure-robot', '铁皮机器人手办', 'tabletop', [10.6, 9, 18], ROBOT_PALS, fitBuild(tinRobot), { ...PROP, type: 'figure', tags: ['collectible', 'high-ok', 'hobby:otaku', 'multi-ok'], mats: ['metal', 'metal', 'plastic'] }),
]
