// 有人住的小物（lt- 前缀）：晾着的手冲器具、拆开的快递盒、床头充电盒、毛毯篮、窗台再生的菜头、写到一半的明信片、补到一半的陶碗……
// 都是「用到一半」的样子，每组自成一件、单独看得懂；小零件要么有东西托着，要么直接落在台面上。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cup, cyl, rbox, shade, toon, torus, tray } from '../toon'
import { C, holePanel, type AssetDef, type Poly } from '../kit'
import { PI, bakeMeshes, cappedTube, cylX, cylZ, fitBuild, ghost, lathe, lit, mesh, noOutline, rod3, sideSlab, type V2, type V3 } from '../geo'
import { pillowMesh } from '../bedding'
import { CL, CN, F, J, M, N, PROP, R, define, type Pal } from '../packkit'

const STEEL = '#c3c7cc'
const BRASS = '#c9a25a'
const INK = '#2e3036'
const WATER = '#a9d8e6'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 挪到位的小组合 */
function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  g.position.set(x, y, z)
  return g
}
/** 整组转一下 */
function turn<T extends THREE.Object3D>(o: T, rx: number, ry = 0, rz = 0): T {
  o.rotation.set(rx, ry, rz)
  return o
}
/** 玻璃车削件：半透明，接缝转到背面 */
function glassLathe(pts: V2[], seg = 26) {
  const m = lathe(pts, C.glass, seg)
  m.material = toon(C.glass, { transparent: 0.34 })
  m.castShadow = false
  m.rotation.y = PI
  return noOutline(m)
}
/** 揉皱的纸团：正二十面体细分一次，顶点按位置错开，平面着色 */
function crumple(r: number, color: string, seed: number, flat = 1) {
  const geo = new THREE.IcosahedronGeometry(r, 1)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const k = 1 + 0.17 * Math.sin(x * 3.1 / r * 2 + seed) + 0.15 * Math.cos(z * 4.3 / r * 1.6 + y / r + seed * 2.3)
    p.setXYZ(i, x * k, y * k * flat, z * k)
  }
  geo.computeVertexNormals()
  return mesh(geo, color)
}

// ---------- 晾着的手冲器具：木托盘上一排沥水木条，倒扣的滤杯、控水的分享壶和杯子；后面小横杆上挂着法兰绒滤布和一条擦杯布 ----------

function dripDrying(p: string[]) {
  const [ware, wood, cloth] = p
  const g = new THREE.Group()
  g.add(rbox(38, 1, 21, wood, {}, 0.4))
  for (const s of [-1, 1]) g.add(rbox(38, 2, 1, wood, { y: 0.4, z: s * 10 }, 0.4), rbox(1, 2, 19.4, wood, { x: s * 18.5, y: 0.4 }, 0.4))
  g.add(...range(9).map((i) => rbox(1.5, 1, 18.8, shade(wood, 0.05), { x: -16 + i * 4, y: 0.9 }, 0.3)))
  const y = 1.9
  // 滤杯倒扣：口朝下，底盘和三道凸棱朝上，侧面一只把手
  const drip = at(-11.4, y, 2.6, cup(5.6, 2.5, 7.2, 0.45, ware, { y: 7.2, rx: PI }, 28), cyl(4.9, 4.9, 0.7, ware, { y: 7 }, 28), cyl(2.7, 2.7, 0.9, ware, { y: 7.6 }, 24), cyl(1.1, 1.1, 0.2, shade(ware, -0.3), { y: 8.42 }, 16), torus(5.55, 0.28, ware, { y: 0.4, rx: PI / 2 }, PI * 2, [8, 32]))
  drip.add(torus(2.1, 0.5, ware, { x: -4.9, y: 3.9 }, PI * 2, [8, 20]))
  g.add(drip)
  // 分享壶：玻璃壶身，颈上一圈木箍和皮绳，壶底留着一点水
  const jug = at(1.2, y - 0.13, 1.6, glassLathe([[0, 0.1], [4.6, 0.1], [5.3, 0.9], [5.5, 3], [4.9, 7], [3.2, 9.8], [2.9, 11], [3.6, 13.2], [3.35, 13.2], [2.65, 11], [2.95, 9.6], [4.6, 6.9], [5.2, 3], [5, 1.1], [4.4, 0.5], [0, 0.5]]), noOutline(cyl(4.9, 4.7, 0.5, WATER, { y: 0.55 }, 26)), lathe([[3.05, 9.4], [3.55, 9.4], [3.55, 11.7], [2.95, 11.7], [2.85, 10.8], [3.05, 9.4]], wood, 26), torus(3.5, 0.18, INK, { y: 10.6, rx: PI / 2 }, PI * 2, [6, 24]))
  jug.add(...range(7).map((i) => noOutline(ball(0.24, WATER, { x: Math.cos(i * 1.9) * 5.1, y: 2 + ((i * 1.7) % 5), z: Math.sin(i * 1.9) * 5.1 }, undefined, [6, 4]))))
  g.add(jug)
  // 杯子倒扣着控水，后面躺着一只木豆勺
  const m1 = turn(at(0, 0, 0, cup(3.7, 3.2, 7, 0.4, ware, {}, 26), cappedTube([[3.3, 5.6, 0], [5.4, 5.4, 0], [5.6, 3, 0], [3.2, 1.9, 0]], 0.45, ware, { seg: 12, radial: 8 })), PI, 0.5)
  m1.position.set(12.6, y + 7, 4)
  g.add(m1)
  g.add(turn(at(8.6, y - 0.05, -4.4, lathe([[0, 0], [1.3, 0], [2.4, 1], [2.7, 2.3], [2.4, 2.3], [2.1, 1.2], [0, 0.5]], shade(wood, -0.14), 22), rod3([2.3, 1.8, 0], [8.6, 0.7, 0], 0.5, shade(wood, -0.14), 10)), 0, 0.1))
  // 横杆：两根立柱，左边挂法兰绒滤布（铁圈 + 木柄），右边搭擦杯布
  for (const s of [-1, 1]) g.add(cyl(0.7, 0.8, 21.6, wood, { x: s * 17.2, y: 0.9, z: -8.4 }, 14))
  g.add(cylX(0.6, 36.6, wood, 0, 21.4, -8.4, 14))
  const sock = at(-9.4, 16.6, -5.2, torus(3.4, 0.22, STEEL, { rx: PI / 2 }, PI * 2, [6, 26]), lathe([[0, -8.3], [0.5, -8.2], [2.2, -5.6], [3.2, -2], [3.4, 0.1], [3.1, 0.1], [2.9, -2], [1.9, -5.4], [0.35, -7.7], [0, -7.7]], '#e9dcc0', 22))
  sock.add(rod3([0, 0.1, -3.4], [0, 3, -3.5], 0.24, STEEL, 8), cappedTube([[0, 2.6, -3.5], [0, 4.4, -4.2], [0, 5.6, -3.3], [0, 5.2, -2.3]], 0.24, STEEL, { seg: 12, radial: 8 }))
  g.add(sock)
  const fold = (z: number, h: number, c: string) => rbox(11, h, 0.5, c, { x: 7, y: 21.9 - h, z: -8.4 + z }, 0.2)
  g.add(rbox(11, 0.5, 1.9, cloth, { x: 7, y: 21.8, z: -8.4 }, 0.2), fold(0.8, 14, cloth), fold(-0.8, 11, cloth))
  for (const yy of [9.6, 11.2]) g.add(box(11.05, 0.7, 0.1, shade(cloth, -0.22), { x: 7, y: yy, z: -7.33 }))
  return g
}

// ---------- 拆开的快递盒：四片盖往外翻开，胶带从中间划断；皱纸里露出一只新杯子，旁边搁着美工刀 ----------

function openParcel(p: string[]) {
  const [card, paper, item, knife] = p
  const g = new THREE.Group()
  const [w, d, h, t] = [30, 23, 14, 0.5]
  const inner = shade(card, 0.06)
  g.add(tray(w, h, d, t, card, {}, 0.12), rbox(w - 1.1, 6.4, d - 1.1, shade(paper, -0.07), { y: 0.4 }, 1.2))
  // 盖片：根部接在箱口外沿，往外往下翻；断开的胶带贴在前后两片的边上
  const flap = (len: number, fw: number, a: number, ry: number, off: number, tape: boolean) => {
    const f = at(0, 0, 0, rbox(fw, t, len, inner, { z: len / 2 }, 0.12))
    if (tape) f.add(rbox(5, 0.12, len - 1, '#e8cf9a', { y: t - 0.02, z: len / 2 + 0.6 }, 0.04))
    f.rotation.x = a
    f.position.set(0, h - 0.4, off - 0.3)
    return turn(at(0, 0, 0, f), 0, ry)
  }
  g.add(flap(11, w - 0.4, 0.5, 0, d / 2, true), flap(11, w - 0.4, -0.45, PI, d / 2, true), flap(9.5, d - 0.6, 0.72, PI / 2, w / 2, false), flap(9.5, d - 0.6, 0.3, -PI / 2, w / 2, false))
  // 皱纸 + 新杯子
  const wads: [number, number, number, number][] = [[-10.4, 9, -6.6, 4.4], [-2.6, 8.8, -7, 4.2], [9.8, 9.2, -5.8, 4.5], [-10.4, 8.8, 5.8, 4.4], [10.4, 8.6, 5.8, 4.2], [-3.8, 8, 6.6, 3.9], [2.4, 4.4, 0.6, 3.6]]
  wads.forEach(([x, y, z, r], i) => g.add(at(x, y, z, crumple(r, i % 2 ? paper : shade(paper, 0.05), i * 1.7, 0.8))))
  const cupIn = at(2.4, 7.9, 1.4, cup(4.2, 3.6, 9, 0.45, item, {}, 28), torus(3.95, 0.22, shade(item, -0.2), { y: 6.4, rx: PI / 2 }, PI * 2, [6, 28]), cappedTube([[3.8, 7, 0], [6.4, 6.8, 0], [6.6, 3.8, 0], [3.7, 2.4, 0]], 0.5, item, { seg: 12, radial: 8 }))
  g.add(turn(cupIn, 0.26, 0.6, -0.2))
  // 面单：收件栏的横线 + 一段条码，下面两只向上箭头
  const z = d / 2 + 0.02
  g.add(rbox(12, 8, 0.12, '#fbfaf6', { x: -6.4, y: 3.4, z }, 0.04))
  g.add(bakeMeshes([...range(3).map((i) => box(i ? 7.5 - i : 9, 0.4, 0.06, INK, { x: -7.4 - (i ? 0.75 + i * 0.5 : 0), y: 10 - i * 1.1, z: z + 0.07 })), ...range(12).map((i) => box(0.24 + (i % 3) * 0.14, 2.4, 0.06, INK, { x: -11 + i * 0.8, y: 4.1, z: z + 0.07 }))], INK))
  const arrow: Poly = [[0, 4], [2, 1.7], [0.8, 1.7], [0.8, 0], [-0.8, 0], [-0.8, 1.7], [-2, 1.7]]
  for (const x of [6, 10.6]) {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(arrow.map(([a, b]) => new THREE.Vector2(x + a, 4 + b))), { depth: 0.08, bevelEnabled: false })
    g.add(noOutline(mesh(geo.translate(0, 0, z - 0.02), shade(card, -0.28))))
  }
  // 美工刀：刀身、推钮、伸出的刀片，搁在前右角的空地上
  const cut = at(19.4, 0, 17.8, rbox(12, 1.5, 2.2, knife, {}, 0.6), rbox(2.4, 0.6, 1.2, INK, { x: 1, y: 1.4 }, 0.2), box(3.6, 0.15, 1.3, STEEL, { x: 7.4, y: 0.75 }), rbox(2.4, 1.6, 2.3, shade(knife, -0.15), { x: -4.4, y: 0 }, 0.6))
  g.add(turn(cut, 0, 0.75))
  return g
}

// ---------- 床头理线充电盒：木盖上开槽，手机斜靠着充电，手表挂在小圆台上，耳机盒开着盖；电源线从背后绕出来 ----------

function cableDock(p: string[]) {
  const [body, lid, dev] = p
  const g = new THREE.Group()
  g.add(rbox(28, 6.4, 13, body, { y: 0.4 }, 1.6), rbox(24, 0.8, 10, shade(body, -0.25), {}, 0.3))
  const y = 7.6
  g.add(rbox(28.4, 1.1, 13.4, lid, { y: 6.5 }, 0.5))
  // 通风的小圆孔（侧面）
  for (const s of [-1, 1]) g.add(bakeMeshes(range(4).map((i) => cylX(0.5, 0.2, INK, s * 14, 3.6, -3.6 + i * 2.4, 10)), INK))
  // 手机：槽里一道深色的缝，靠在木背条上；屏幕亮着充电
  g.add(rbox(9.6, 0.25, 2.6, INK, { x: -7.4, y: y - 0.12, z: 0.6 }, 0.1), rbox(9, 5, 1, lid, { x: -7.4, y: y - 0.2, z: -1.05 }, 0.4))
  const phone = at(-7.4, y - 0.1, 0.9, rbox(7.4, 15.2, 0.9, dev, {}, 0.42), noOutline(rbox(6.8, 14.4, 0.12, '#23262c', { y: 0.4, z: 0.46 }, 0.05)))
  phone.add(lit(box(1.7, 3, 0.08, '#7fe0a0', { y: 7, z: 0.56 }), '#7fe0a0', 0.8), lit(box(0.7, 0.35, 0.08, '#e9f2ee', { y: 10.2, z: 0.56 }), '#e9f2ee', 0.8), lit(box(3.4, 0.7, 0.08, '#e9f2ee', { y: 11.6, z: 0.56 }), '#e9f2ee', 0.8), cylZ(0.75, 0.3, INK, -2, 13, -0.55, 14), cylZ(0.75, 0.3, INK, -2, 11.2, -0.55, 14))
  g.add(turn(phone, -0.2))
  // 手表：小圆台上的磁吸盘朝前倾，表带绕一圈扣着
  g.add(cyl(2.6, 2.9, 1, body, { x: 2.8, y: y - 0.2, z: -0.4 }, 24), cyl(0.9, 1.1, 5, body, { x: 2.8, y: y + 0.6, z: -1.4 }, 14))
  const watch = at(2.8, y + 5.6, -0.6, cylZ(1.8, 1.4, body, 0, 0, -0.6, 22), rbox(3.5, 4, 1, dev, { y: -2, z: 0.6 }, 0.45), noOutline(rbox(2.9, 3.4, 0.12, '#1f2228', { y: -1.7, z: 1.08 }, 0.05)), lit(box(1.7, 0.5, 0.06, '#7fe0a0', { y: 0.2, z: 1.17 }), '#7fe0a0', 0.8))
  watch.add(cappedTube([[0, 1.8, 0.5], [0, 2.9, -0.4], [0, 2.6, -2.4], [0, 0, -3.2], [0, -2.6, -2.4], [0, -2.9, -0.4], [0, -1.8, 0.5]], 0.34, shade(dev, -0.1), { seg: 22, radial: 6 }))
  g.add(turn(watch, -0.14))
  // 耳机盒：开着盖，里面两只小耳机
  const pods = at(9.6, y - 0.1, 0.8, rbox(5.4, 2.6, 2.6, C.white, {}, 1.1), ...[-1, 1].map((s) => ball(0.75, '#e6e6ea', { x: s * 1.2, y: 2.7 }, [1, 0.8, 1], [12, 8])), turn(at(0, 2.1, -0.9, rbox(5.4, 2, 2.6, C.white, { y: 0.1, z: 0.4 }, 0.95)), -1))
  pods.add(lit(ball(0.2, '#7fe0a0', { y: 1.4, z: 1.3 }, undefined, [8, 6]), '#7fe0a0', 0.8))
  g.add(turn(pods, 0, -0.2))
  // 电源线：从背面出来贴着台面绕到右边，末端一只插头
  g.add(cyl(0.7, 0.7, 0.6, INK, { y: 1.8, z: -6.9, rx: PI / 2 }, 12))
  g.add(cappedTube([[0, 1.5, -6.6], [0, 1.2, -8.2], [2.6, 0.32, -9.6], [9, 0.32, -9.8], [14, 0.32, -8.6], [17.4, 0.32, -4.6], [16.8, 0.32, 0.4], [17.6, 0.7, 2.6]], 0.3, C.white, { seg: 40, radial: 6 }))
  g.add(turn(at(18.1, 0, 4.4, rbox(2.6, 1.9, 3, C.white, {}, 0.6), ...[-1, 1].map((s) => box(0.25, 0.9, 1.6, STEEL, { x: s * 0.65, y: 0.5, z: 2 }))), 0, 0.2))
  return g
}

/** 卷起来竖放的毯子：阿基米德螺线的一条厚带子往上挤出，外端收成一道搭边 */
function blanketRoll(r: number, h: number, color: string) {
  const [turns, pitch, thick] = [3.1, 1.95, 1.7]
  const n = 56
  const r0 = r - turns * pitch
  const pt = (i: number, off: number) => {
    const a = (i / n) * turns * PI * 2 + 0.6
    const rr = r0 + (i / n) * turns * pitch - off
    return new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  const s = new THREE.Shape([...range(n + 1).map((i) => pt(i, 0)), ...range(n + 1).map((i) => pt(n - i, thick))])
  const geo = new THREE.ExtrudeGeometry(s, { depth: h - 0.8, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.35, bevelOffset: -0.35, bevelSegments: 1 })
  return mesh(geo.translate(0, 0, 0.4).rotateX(-PI / 2), color)
}

// ---------- 毛毯篮：棉绳一圈圈盘成的筐，里面立着两卷毯子，前面叠好的一条从筐沿搭出来，边上带流苏 ----------

function blanketBasket(p: string[]) {
  const [rope, a, b, c] = p
  const g = new THREE.Group()
  // 筐：棉绳的一道道圆棱直接做在车削轮廓里
  const coils = 15
  const rise = 2.3
  const rad = (y: number) => 18.4 + 2.6 * Math.sin((y / (coils * rise)) * 2.2)
  const outer: V2[] = range(coils).flatMap((i) => range(4).map((k): V2 => { const u = (k + 0.5) / 4; const y = (i + u) * rise; return [rad(y) + Math.sin(u * PI) * 0.85, y] }))
  const top = coils * rise
  g.add(lathe([[0, 0], [rad(0) - 0.4, 0], ...outer, [rad(top) - 0.3, top + 0.5], [rad(top) - 1.4, top], ...range(6).map((i): V2 => { const y = top - ((i + 1) * (top - 1.4)) / 6; return [rad(y) - 1.6, y] }), [0, 1.4]], rope, 40))
  const stripe = shade(rope, -0.2)
  for (const i of [11, 12]) g.add(torus(rad((i + 0.5) * rise) + 0.3, 0.75, stripe, { y: (i + 0.5) * rise, rx: PI / 2 }, PI * 2, [8, 40]))
  for (const s of [-1, 1]) g.add(cappedTube([[s * (rad(27) + 0.4), 26, -5], [s * (rad(32) + 1.6), 33, -4.6], [s * (rad(32) + 2.2), 38.4, 0], [s * (rad(32) + 1.6), 33, 4.6], [s * (rad(27) + 0.4), 26, 5]], 0.95, stripe, { seg: 26, radial: 8 }))
  // 两卷毯子：从中心一层层卷出来的，端面看得见卷边
  for (const [x, z, col, h, tilt] of [[-8, -5.6, a, 43, 0.05], [8, -5.6, b, 39, -0.06]] as const) {
    const roll = at(x, 1.2, z, blanketRoll(7.4, h, col), cyl(6.2, 6.2, h - 1.2, shade(col, -0.22), {}, 24))
    g.add(turn(roll, 0, 0, tilt))
  }
  // 叠好的一条：塞在前面，外面那层翻过筐沿垂下来
  g.add(rbox(20, 34, 8.6, c, { y: 2, z: 8.6 }, 3))
  const prof: V2[] = [[3.4, 22], [3.4, 33], [3.9, 35.6], [5.6, 37.2], [8.6, 37.8], [14, 37.5], [18.4, 36.9], [21, 36], [22.6, 34.2], [23.3, 31], [23.3, 24], [23, 15], [21.6, 15], [21.8, 24], [21.7, 31], [21.2, 33.4], [20, 34.6], [17.6, 35.3], [13.6, 35.8], [8.6, 36], [6.4, 35.4], [5.1, 33.6], [4.9, 22]]
  g.add(sideSlab(prof, 21, c, 0, { bevel: 0.4 }))
  for (const y of [18.6, 21.4]) g.add(box(21.1, 1.2, 0.2, shade(c, -0.2), { y, z: 23.2 }))
  g.add(bakeMeshes(range(14).map((i) => cyl(0.38, 0.3, 3, c, { x: -9.75 + i * 1.5, y: 12.4, z: 22.3 }, 6)), c))
  return g
}

// ---------- 窗台再生菜头：长托盘上三样菜根泡着水重新发芽——胡萝卜头、生菜心、青菜根，边上一只小喷壶 ----------

function regrowTray(p: string[]) {
  const [trayC, dish, spray] = p
  const g = new THREE.Group()
  g.add(tray(42, 2.2, 14, 0.8, trayC, {}, 0.4))
  const y = 0.8
  const G1 = '#7fbf5a'
  const G2 = '#a5d472'
  const water = (r: number, x: number, yy: number, z = 0) => noOutline(ghost(cyl(r, r, 0.4, WATER, { x, y: yy, z }, 24), WATER, 0.6))
  // 胡萝卜头：浅碟里两只切下来的头，顶上蓬出细碎的羽状叶
  g.add(at(-14, y, 0, lathe([[0, 0], [3.2, 0], [3.4, 0.5], [5.6, 1.9], [5.5, 2.2], [3.2, 0.9], [0, 0.8]], dish, 28)), water(4.1, -14, y + 1.1))
  const ferns: THREE.Mesh[] = []
  for (const [cx, cz, r] of [[-16, 0.6, 1.8], [-12.1, -0.7, 1.6]]) {
    g.add(at(cx, y + 0.8, cz, lathe([[0, 0], [r * 0.94, 0], [r, 0.4], [r * 0.96, 1.4], [r * 0.6, 2.1], [0, 2.2]], '#ee8a3a', 18)))
    for (const i of range(5)) {
      const a = (i / 5) * PI * 2 + cx
      const lean = i ? 1.9 + (i % 2) * 0.7 : 0.3
      const q = (t: number): V3 => [cx + Math.cos(a) * (0.4 + lean * t * t), y + 2.8 + t * (6.6 + (i % 3)), cz + Math.sin(a) * (0.4 + lean * t * t)]
      ferns.push(rod3(q(0), q(0.5), 0.17, G1, 5), rod3(q(0.5), q(1), 0.13, G1, 5))
      for (const k of range(4)) for (const s of [-1, 1]) {
        const c = q(0.4 + k * 0.18)
        const m = ball(0.85 - k * 0.1, G1, { x: c[0] - Math.sin(a) * s * 0.75, y: c[1] + 0.2, z: c[2] + Math.cos(a) * s * 0.75 }, [1, 0.35, 0.6], [6, 4])
        m.rotation.set(0, -a + (s * PI) / 2.6, 0.5)
        ferns.push(m)
      }
      ferns.push(ball(0.6, G1, { x: q(1)[0], y: q(1)[1], z: q(1)[2] }, [0.7, 1.2, 0.7], [6, 4]))
    }
  }
  g.add(bakeMeshes(ferns, G1))
  // 生菜心 / 青菜根：层层叶片从根部往外张开，坐在玻璃碗和矮杯里
  const head = (x: number, y0: number, n: number, h: number, w: number, open: number, stem: string, tip: string) => {
    for (const [ring, k] of [[0, 1], [1, 0.72], [2, 0.42]]) {
      const cnt = n - ring
      const lf = range(cnt).map((i) => {
        const l = turn(at(0, 0, 0, ball(1, tip, { y: h * k * 0.62, z: 0.5 * k + 0.3 }, [w * (0.6 + k * 0.4), h * k * 0.5, 0.34], [10, 8])), open * k)
        const o = turn(at(x, y0, 0, l), 0, (i / cnt) * PI * 2 + ring * 0.6)
        o.updateMatrixWorld(true)
        const m = l.children[0] as THREE.Mesh
        const geo = m.geometry.clone().applyMatrix4(m.matrixWorld)
        return new THREE.Mesh(geo, m.material)
      })
      g.add(bakeMeshes(lf, ring ? shade(tip, 0.06 * ring) : tip))
    }
    g.add(cyl(w * 1.15, w * 0.95, h * 0.34, stem, { x, y: y0 - h * 0.1 }, 18))
  }
  g.add(at(-1.6, y, 0, glassLathe([[0, 0], [3.4, 0], [4.8, 2], [5.4, 4.4], [5.15, 4.4], [4.5, 2.1], [3.2, 0.4], [0, 0.4]])), water(4.35, -1.6, y + 1.6))
  head(-1.6, y + 1.2, 6, 8, 2.1, 0.55, '#e9efc8', G2)
  g.add(at(9, y, 0, glassLathe([[0, 0], [2.9, 0], [3.3, 0.5], [3.6, 5.4], [3.35, 5.4], [3.05, 0.7], [0, 0.5]])), water(3.05, 9, y + 2.2))
  head(9, y + 1.3, 5, 9.4, 1.6, 0.3, '#eef3e0', '#5fa653')
  // 小喷壶
  g.add(at(16.8, y, 0, lathe([[0, 0], [2.6, 0], [2.9, 0.5], [2.9, 6], [1.3, 8.2], [1.3, 9], [0, 9]], spray, 22)), cyl(1.45, 1.45, 1.2, C.white, { x: 16.8, y: y + 8.6 }, 16), rbox(1.6, 1.6, 4.6, C.white, { x: 16.8, y: y + 9.6, z: 0.6 }, 0.5), cylZ(0.4, 0.8, INK, 16.8, y + 10.5, 3.1, 10))
  g.add(turn(at(16.8, y + 9.9, 2, rbox(1, 3.2, 0.6, C.white, { y: -2.8 }, 0.25)), -0.3))
  return g
}

// ---------- 冰箱顶收纳组：两只带提手孔、贴标签的收纳筐，装着零食袋和卷好的保鲜袋盒；右边摞两只铁罐 ----------

function fridgeTop(p: string[]) {
  const [bin, tin, snack, label] = p
  const g = new THREE.Group()
  const [w, h, d] = [19, 14, 25]
  for (const [i, x] of [-16.6, 3].entries()) {
    const f = at(x, 0, 0)
    f.add(rbox(w, 0.8, d, bin, {}, 0.3), rbox(w, h, 0.8, bin, { z: -d / 2 + 0.4 }, 0.3))
    f.add(holePanel(w, h, 0.8, bin, [{ kind: 'rect', x: 0, y: h - 4.6, w: 7.4, h: 2.4, r: 1.2 }], { z: d / 2 - 0.4 }, 0.6, { seg: 5 }))
    for (const s of [-1, 1]) f.add(rbox(0.8, h, d - 1.4, bin, { x: s * (w / 2 - 0.4) }, 0.3))
    // 标签：白卡片上两行字
    f.add(rbox(8, 4, 0.2, '#fbf8ef', { y: 3, z: d / 2 + 0.06 }, 0.08), box(5.4, 0.55, 0.08, INK, { y: 5.4, z: d / 2 + 0.2 }), box(3.4, 0.4, 0.08, label, { y: 4.1, z: d / 2 + 0.2 }))
    if (!i) {
      // 零食袋：三只鼓鼓的袋子竖着插成一排，上沿压着锯齿封口
      for (const [k, c] of [snack, label, shade(snack, 0.14)].entries()) {
        const bag = at(0, 0.4, -7.6 + k * 7, turn(at(0, 8.6, 0, pillowMesh(15.4, 6, 16.6, c, { y: -3 }, 0.82)), PI / 2), rbox(14, 1.2, 0.5, shade(c, 0.1), { y: 16.2 }, 0.15), cylZ(3, 0.4, '#fbf8ef', 0, 9, 2.9, 20), ball(1.6, shade(c, -0.18), { y: 9, z: 3 }, [1, 1, 0.3], [12, 8]))
        f.add(turn(bag, -0.1))
      }
    } else {
      // 保鲜袋、锡纸的长盒子竖着插，后面一只扎口的干货袋
      for (const [k, c] of ['#6fa8d6', '#e6b84c', '#d8705c'].entries()) f.add(turn(at(-5.6 + k * 5.4, 0.74, 6, rbox(4.8, 20 - k * 2, 4.8, c, {}, 0.4), rbox(4.9, 4, 4.9, C.white, { y: 5 }, 0.4)), 0, 0, 0.02 - k * 0.02))
      f.add(ball(5.4, '#efe6d2', { y: 6.2, z: -5.6 }, [1.25, 1, 0.95], [18, 12]), cyl(3.4, 1.5, 3.4, '#efe6d2', { y: 11.4, z: -5.6 }, 16), torus(1.7, 0.45, label, { y: 11.7, z: -5.6, rx: PI / 2 }, PI * 2, [8, 20]))
    }
    g.add(f)
  }
  // 铁罐：两只摞着，盖子各一道卷边
  for (const [y, r, hh] of [[0, 5.6, 13], [13.7, 5.2, 8.4]]) {
    g.add(cyl(r, r, hh, tin, { x: 19.4, y, z: 3 }, 32), cyl(r + 0.25, r + 0.25, 2.2, shade(tin, -0.1), { x: 19.4, y: y + hh - 1.5, z: 3 }, 32), torus(r, 0.25, shade(tin, -0.1), { x: 19.4, y: y + 0.3, z: 3, rx: PI / 2 }, PI * 2, [6, 32]))
    // 贴着罐身弯过去的标签，上面一道字
    const wrap = (rr: number, h2: number, half: number, c: string) => noOutline(mesh(new THREE.CylinderGeometry(rr, rr, h2, 12, 1, true, -half, half * 2), c))
    g.add(at(19.4, y + hh * 0.45, 3, wrap(r + 0.08, hh * 0.38, 0.55, '#fbf8ef'), wrap(r + 0.16, 0.5, 0.32, INK)))
  }
  // 罐子后面一卷厨房纸
  g.add(cyl(5.4, 5.4, 22, C.white, { x: 19.4, z: -7.4 }, 28), cyl(1.9, 1.9, 0.12, '#c9ab84', { x: 19.4, y: 21.95, z: -7.4 }, 18))
  return g
}

// ---------- 写到一半的明信片：写了三行的一张、压着的钢笔、风景面朝上的几张、撕掉两枚的邮票、插着空白卡片的铁盒 ----------

/** 明信片大小的卡片：厚一点看得出层次 */
const CARD = { w: 14.6, d: 10, t: 0.2 }
function postcardWriting(p: string[]) {
  const [tin, sky, accent, mat] = p
  const g = new THREE.Group()
  g.add(rbox(38, 0.4, 25, mat, {}, 0.18))
  const y = 0.4
  // 写到一半的：左半边三行半字，右半边地址线和贴好的邮票
  const w = at(-4.6, y, 4.6, rbox(CARD.w, CARD.t, CARD.d, '#fbf6ea', {}, 0.08))
  const inkAt = CARD.t + 0.02
  w.add(bakeMeshes([5.4, 5, 5.6, 2.4].map((l, i) => box(l, 0.05, 0.26, '#3a4a6a', { x: -6.5 + l / 2, y: inkAt, z: -2.7 + i * 1.5 })), '#3a4a6a'))
  w.add(bakeMeshes([box(0.1, 0.05, 8, '#c9bfa8', { x: 0, y: inkAt }), ...range(3).map((i) => box(5.6, 0.05, 0.12, '#c9bfa8', { x: 3.8, y: inkAt, z: 0.6 + i * 1.5 }))], '#c9bfa8'))
  w.add(rbox(2.2, 0.12, 2.6, accent, { x: 5.6, y: CARD.t - 0.02, z: -2.9 }, 0.04), box(1.5, 0.06, 1.8, '#fbf6ea', { x: 5.6, y: CARD.t + 0.1, z: -2.9 }))
  g.add(turn(w, 0, 0.12))
  // 钢笔：斜搁在卡片上，笔帽拔下来放在一边
  const pen = at(0, 0, 0, cylX(0.5, 8.4, tin, 0, 0, 0, 14), cylX(0.42, 2, INK, -5, 0, 0, 12), turn(at(-6, 0, 0, cyl(0.36, 0.05, 1.6, BRASS, { y: -1.6 }, 10)), 0, 0, -PI / 2), cylX(0.53, 0.4, BRASS, -4.1, 0, 0, 14))
  g.add(turn(at(1.4, y + CARD.t + 0.5, 6.8, pen), 0, -0.42), turn(at(9.6, y + 0.58, 10, cylX(0.6, 5, tin, 0, 0, 0, 14), rbox(3.4, 0.2, 0.4, BRASS, { x: 0.4, y: 0.52 }, 0.08), cylX(0.62, 0.4, BRASS, -2.3, 0, 0, 14)), 0, 0.2))
  // 风景面：天、太阳、两层山，一共三张错开摞着
  const view = (c: string, hill: string) => {
    const v = at(0, 0, 0, rbox(CARD.w, CARD.t, CARD.d, '#fbf6ea', {}, 0.08), box(13.4, 0.06, 8.8, c, { y: CARD.t - 0.01 }), cyl(1.1, 1.1, 0.06, '#fff3c4', { x: 3.4, y: CARD.t + 0.04, z: -2 }, 18))
    const ridge = (pts: Poly, h: number, col: string) => {
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.06, bevelEnabled: false })
      return noOutline(mesh(geo.rotateX(-PI / 2).translate(0, h, 0), col))
    }
    v.add(ridge([[-6.7, -4.4], [6.7, -4.4], [6.7, 0.4], [3.6, -0.8], [0.4, 1.8], [-2.6, -0.2], [-4.4, 1.2], [-6.7, 0]], CARD.t + 0.06, hill), ridge([[-6.7, -4.4], [6.7, -4.4], [6.7, -2.4], [2.4, -1.6], [-2, -2.8], [-6.7, -1.5]], CARD.t + 0.13, shade(hill, -0.14)))
    return v
  }
  const pile = [[-9.6, -6, -0.1, sky, '#6f9a78'], [-9.2, -5.6, 0.1, accent, '#7d8bb0'], [-9.9, -6.2, -0.04, sky, '#5f8f84']] as const
  // 上面的卡要高过下面那张印出来的山，才不会互相穿
  pile.forEach(([x, z, r, c, hill], i) => g.add(turn(at(x, y + i * (CARD.t + 0.19), z, view(c, hill)), 0, r)))
  // 敞口铁盒，里面立着没写的卡片
  const box1 = at(10.4, y, -5.2, tray(15.4, 5.4, 9, 0.35, tin, {}, 0.8), ...range(4).map((i) => turn(at(0, 0.36, -2.6 + i * 1.5, rbox(13.6, 6.6 + (i % 2) * 0.9, 0.25, i % 2 ? sky : '#fbf6ea', {}, 0.08)), -0.1)))
  g.add(box1)
  // 邮票版：一整版 2×4，撕掉了两枚
  const st = at(14.2, y, 6, ...range(8).filter((i) => i !== 3 && i !== 7).flatMap((i) => {
    const [x, z] = [-1.2 + (i >> 2) * 2.4, -4.2 + (i % 4) * 2.4]
    return [rbox(2.36, 0.14, 2.42, '#fbf6ea', { x, z }, 0.04), box(1.7, 0.06, 1.7, i % 2 ? sky : accent, { x, y: 0.13, z })]
  }))
  g.add(turn(st, 0, -0.14))
  return g
}

// ---------- 补到一半的陶碗：碗沿缺一块，断口描了金；缺的那片躺在旁边，还有金粉碟、描金笔和漆管 ----------

const KB: V2[] = [[2.9, 0.9], [4.3, 1.5], [5.9, 3.2], [6.8, 5.6], [7.1, 7.6]]
/** 碗外壁在高度 y 处的半径 */
function bowlR(y: number) {
  for (let i = 1; i < KB.length; i++) if (y <= KB[i][1]) { const [a, b] = [KB[i - 1], KB[i]]; return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) }
  return KB[KB.length - 1][0]
}
function kintsugi(p: string[]) {
  const [glaze, cloth, wood] = p
  const g = new THREE.Group()
  const GOLD = '#dcae4a'
  g.add(rbox(33, 0.5, 23, cloth, {}, 0.2), bakeMeshes([-1, 1].map((s) => box(32.6, 0.06, 0.5, shade(cloth, 0.16), { y: 0.48, z: s * 10 })), shade(cloth, 0.16)))
  const y = 0.5
  // 碗的下半圈是完整的，上半圈从 -0.42 到 0.42 缺一块；断面贴一条金边
  const cut = 4.3
  const gap = 0.42
  const upper: V2[] = [[bowlR(cut), cut], [6.8, 5.6], [7.1, 7.6], [6.75, 7.75], [6.4, 7.5], [6.15, 5.6], [bowlR(cut) - 0.6, cut], [bowlR(cut), cut]]
  const arc = (from: number, len: number, c: string, seg: number) => mesh(new THREE.LatheGeometry(upper.map(([a, b]) => new THREE.Vector2(a, b)), seg, from, len), c)
  const edge = (phi: number) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(upper.slice(0, -1).map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.24, bevelEnabled: false })
    return mesh(geo.translate(0, 0, -0.12).rotateY(phi - PI / 2), GOLD)
  }
  const on = (phi: number, yy: number, off = 0.04): V3 => [Math.sin(phi) * (bowlR(yy) + off), yy, Math.cos(phi) * (bowlR(yy) + off)]
  const seam = (pts: [number, number][]) => cappedTube(pts.map(([a, b]) => on(a, b)), 0.17, GOLD, { seg: 18, radial: 6 })
  const bowl = at(-6.4, y, 1.2, lathe([[0, 0.5], [2.5, 0.5], [2.6, 0], [3, 0], [2.9, 0.9], [4.3, 1.5], [5.9, 3.2], [bowlR(cut), cut], [bowlR(cut) - 0.6, cut], [5.3, 3.4], [3.8, 2.1], [0, 1.5]], glaze, 36), arc(gap, PI * 2 - gap * 2, glaze, 32), edge(gap), edge(-gap))
  bowl.add(cappedTube(range(9).map((i): V3 => { const a = -gap + (i / 8) * gap * 2; const r = bowlR(cut) - 0.3; return [Math.sin(a) * r, cut + 0.02, Math.cos(a) * r] }), 0.3, GOLD, { seg: 16, radial: 6 }))
  // 已经补好的几道金缮线，从断口往下、往旁边走
  bowl.add(seam([[0.42, 4.3], [0.62, 3.6], [0.58, 2.7], [0.8, 1.8]]), seam([[-0.42, 4.3], [-0.7, 4.7], [-0.96, 4.2], [-1.3, 5.2], [-1.36, 6.4], [-1.5, 7.5]]), seam([[-0.96, 4.2], [-1.05, 3], [-1.3, 1.9]]), seam([[2.3, 7.5], [2.42, 6], [2.2, 4.4], [2.5, 3], [2.4, 1.9]]))
  g.add(turn(bowl, 0, 0.2))
  // 缺的那一片：里朝上躺着，边缘已经描了金
  const shard = at(0, 0, 0, arc(-gap + 0.03, gap * 2 - 0.06, glaze, 8), edge(gap - 0.03), edge(-gap + 0.03))
  shard.children.forEach((m) => m.position.set(0, -6, -6.95))
  g.add(turn(at(4.4, y - 0.09, 6.2, turn(at(0, 0, 0, shard), PI / 2 - 0.16)), 0, 0.5))
  // 金粉碟、漆管、架着的描金笔
  g.add(at(10.6, y, -5.4, lathe([[0, 0], [2.2, 0], [3.4, 1.3], [3.2, 1.4], [2, 0.5], [0, 0.45]], C.white, 26), cyl(1.9, 2.2, 0.5, GOLD, { y: 0.4 }, 20)))
  g.add(turn(at(3.2, y, -7, rbox(6.4, 1.2, 1.9, '#8a2f2a', {}, 0.55), cylX(0.55, 1.3, C.white, 3.7, 0.62, 0, 12), rbox(0.5, 0.9, 2.3, shade('#8a2f2a', -0.12), { x: -3.2, y: 0.16 }, 0.15)), 0, 0.24))
  g.add(at(12, y, 1.4, rbox(4.6, 1.3, 1.6, wood, {}, 0.4)))
  const brush = at(0, 0, 0, cylZ(0.34, 13, '#8a2f2a', 0, 0, 1.6, 10), cylZ(0.42, 1.6, STEEL, 0, 0, -5.4, 12), turn(at(0, 0, -6.1, ball(0.46, INK, { y: 0.5 }, [1, 1.7, 1], [12, 8]), cyl(0.04, 0.4, 1.7, GOLD, { y: 0.7 }, 10)), -PI / 2))
  g.add(turn(at(12, y + 1.62, 1.4, turn(brush, 0.165)), 0, 0.06))
  return g
}

// ---------- 磨到一半的菜刀：双面磨刀石架在防滑座上，刀斜搁着、石面一滩泥浆水；水碗、修石的砂块、抹布 ----------

function whetstone(p: string[]) {
  const [coarse, fine, base, handle] = p
  const g = new THREE.Group()
  // 湿毛巾垫底
  g.add(rbox(34, 0.7, 21, C.white, {}, 0.3), bakeMeshes([-1, 1].flatMap((s) => [15.4, 14.2].map((x) => box(0.5, 0.06, 20.6, fine, { x: s * x, y: 0.68 }))), fine))
  const y = 0.7
  const st = at(-3, y, 1.6, rbox(23, 2, 9, base, {}, 0.7), ...[-1, 1].map((s) => rbox(1.2, 1.7, 7.6, base, { x: s * 10.6, y: 1.7 }, 0.4)), rbox(19.8, 1.6, 6.8, coarse, { y: 1.9 }, 0.2), rbox(19.8, 1.5, 6.8, fine, { y: 3.4 }, 0.25))
  // 泥浆水：两滩扁的深色水痕
  st.add(noOutline(ball(1, shade(fine, -0.2), { x: -7, y: 4.9, z: 2.1 }, [2.4, 0.09, 1], [18, 6])), noOutline(ball(1, shade(fine, -0.2), { x: -3, y: 4.9, z: 2.6 }, [1.1, 0.08, 0.55], [14, 6])))
  g.add(st)
  // 菜刀：刀身平躺，刃口压在石头上，刀背略抬
  const blade = new THREE.Shape([[-9, -2.4], [6.2, -2.4], [9.2, -1.4], [10.8, 0.6], [9.4, 2.2], [-9, 2.3]].map(([a, b]) => new THREE.Vector2(a, b)))
  const bg = new THREE.ExtrudeGeometry(blade, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.25, bevelOffset: -0.25, bevelSegments: 1 })
  const knife = at(0, 0, 0, mesh(bg.rotateX(-PI / 2), STEEL), rbox(1.4, 0.9, 2.6, '#8f949b', { x: -9.4, y: -0.35, z: -1 }, 0.25), rbox(10.6, 1.7, 2.5, handle, { x: -15, y: -0.75, z: -1 }, 0.7), ...[-17.4, -12.6].map((x) => cyl(0.32, 0.32, 0.1, STEEL, { x, y: 0.93, z: -1 }, 10)))
  g.add(turn(at(-3.4, y + 4.95, 1, turn(knife, 0.03)), 0, PI - 0.2))
  // 水碗、修面砂块
  g.add(at(12.6, y, -6.2, lathe([[0, 0], [2.2, 0], [3.9, 2], [4.2, 3.6], [3.9, 3.6], [3.5, 2.1], [2, 0.5], [0, 0.4]], base, 28), noOutline(cyl(3.72, 3.6, 0.3, WATER, { y: 2.6 }, 26))))
  g.add(turn(at(-11.4, y, -7, rbox(8, 2, 4.4, '#8d8f94', {}, 0.3), ...range(3).map((i) => box(0.35, 0.4, 4.1, '#6b6d72', { x: -2 + i * 2, y: 1.7 }))), 0, 0.1))
  return g
}

// ---------- 补到一半的袜子：袜跟撑着木蘑菇头，破洞上织出一块经纬补丁，针还插着；旁边线团、小剪刀和另一只袜子 ----------

const SOCK: Poly = [[-4, 13], [4, 13], [4, 2.6], [5.6, -0.6], [13, -2.2], [15.6, -4.6], [15, -7.8], [11.6, -9], [0.4, -9], [-3.4, -6.8], [-4.4, -3]]
function sockFlat(color: string, trim: string) {
  // 袜口两个角保持直角，其余收圆
  const body = new THREE.CatmullRomCurve3(SOCK.slice(1).map(([a, b]) => new THREE.Vector3(a, b, 0)), false, 'centripetal').getPoints(40)
  const s = new THREE.Shape([new THREE.Vector2(-4, 13), ...body.map((v) => new THREE.Vector2(v.x, v.y))])
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 2 })
  const g = at(0, 0, 0, mesh(geo.translate(0, 0, 0.3).rotateX(-PI / 2), color))
  // 罗纹袜口、两道条
  g.add(rbox(8.3, 1.5, 3.4, trim, { y: -0.02, z: -11.6 }, 0.6), ...[-8.6, -7].map((z) => rbox(8.05, 1.28, 0.7, trim, { y: 0, z }, 0.2)))
  return g
}
function darning(p: string[]) {
  const [sock, trim, patch, wood] = p
  const g = new THREE.Group()
  g.add(turn(at(-14.4, 0, 1, sockFlat(sock, trim)), 0, -0.24))
  // 主角：袜跟里撑着木蘑菇，鼓起一个圆顶
  const [r, k] = [5.2, 0.72]
  const main = at(3.4, 0, 0.6, sockFlat(sock, trim), mesh(new THREE.SphereGeometry(r, 28, 10, 0, PI * 2, 0, PI / 2).scale(1, k, 1).translate(0.6, 0.2, 3.4), sock))
  // 补丁：经线密排、纬线只织到一半，都贴着圆顶弯过去
  const dome = (u: number, v: number, off: number): V3 => [0.6 + u, 0.2 + k * Math.sqrt(Math.max(0, r * r - u * u - v * v)) + off, 3.4 + v]
  const line = (f: (t: number) => V3, c: string) => range(6).map((i) => rod3(f(-1 + i / 3), f(-1 + (i + 1) / 3), 0.15, c, 5))
  main.add(bakeMeshes(range(9).flatMap((i) => line((t) => dome(-2.4 + i * 0.6, t * 2.5, 0.05), patch)), patch))
  main.add(bakeMeshes(range(5).flatMap((i) => line((t) => dome(t * 2.6, 2.2 - i * 0.6, 0.17), shade(patch, -0.16))), shade(patch, -0.16)))
  // 针别在补丁上，线尾拖到台面
  const [a, b] = [dome(-3.6, -0.7, 0.35), dome(3, -0.7, 0.55)]
  main.add(rod3(a, b, 0.13, '#8f949b', 8), cappedTube([b, [4.6, 3.3, 1.4], [6, 1.6, -1], [6.8, 0.14, -4.4], [8.6, 0.14, -8.4], [11.4, 0.14, -8.2], [13.4, 0.5, -7.4], [15, 1.2, -7.2]], 0.12, shade(patch, -0.16), { seg: 34, radial: 5 }))
  g.add(turn(main, 0, 0.1))
  // 线轴：木轴两端大、中间缠着线
  g.add(at(19.4, 0, -8.6, cyl(2.2, 2.2, 0.7, wood, {}, 24), cyl(1.8, 1.8, 3.6, shade(patch, -0.16), { y: 0.6 }, 24), ...range(4).map((i) => torus(1.8, 0.14, patch, { y: 1 + i * 0.85, rx: PI / 2 }, PI * 2, [6, 24])), cyl(2.2, 2.2, 0.7, wood, { y: 4.1 }, 24), cyl(0.5, 0.5, 0.08, INK, { y: 4.76 }, 12)))
  // 小剪刀：两片尖刃交叉，柄圈平放
  const half = (s: number) => {
    const sh = new THREE.Shape([[-0.5, 0], [0.45, 0], [0.12, 6.6], [-0.1, 6.6]].map(([x, z]) => new THREE.Vector2(x, z)))
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false }).rotateX(-PI / 2)
    const h = at(0, s > 0 ? 0.42 : 0.16, 0, mesh(geo, STEEL), rod3([0, 0.12, 0.2], [s * 0.5, 0.12, 2.8], 0.26, BRASS, 8), turn(at(s * 0.95, 0.12, 4.2, torus(1.25, 0.28, BRASS, {}, PI * 2, [8, 22])), PI / 2))
    return turn(h, 0, s * 0.2)
  }
  g.add(turn(at(18.6, 0, -2.4, half(1), half(-1), cyl(0.4, 0.4, 0.75, BRASS, { y: 0.1 }, 12)), 0, 1.35))
  return g
}

// ---------- 倒扣的书：读到一半，翻开扣成一个小帐篷；书页在封面底下露出一条边，旁边眼镜和半杯茶 ----------

function bookFacedown(p: string[]) {
  const [cover, foil, mug, frame] = p
  const g = new THREE.Group()
  const [w, d, a] = [14.4, 21, 0.3]
  // 书脊有多高：外沿那角书页刚好着地
  const top = Math.sin(a) * (w - 1.1) + 1.44 * Math.cos(a)
  const book = at(-6.6, 0, 0)
  // 每半边：封面一片板 + 底下一叠书页；上沿汇到书脊，外沿着地
  for (const s of [-1, 1]) {
    const half = at(s * 0.7, top, 0)
    half.add(at(0, 0, 0, rbox(w, 0.36, d, cover, { x: (s * w) / 2 }, 0.14), rbox(w - 1.1, 1.5, d - 1, '#f6efdc', { x: (s * (w - 1.1)) / 2, y: -1.44 }, 0.2)))
    // 书页的层线（前后两头看得见）
    for (const z of [-1, 1]) half.children[0].add(bakeMeshes(range(3).map((i) => box(w - 1.8, 0.07, 0.06, '#d6cbb0', { x: (s * (w - 1.4)) / 2, y: -1.15 + i * 0.36, z: z * (d / 2 - 0.49) })), '#d6cbb0'))
    if (s > 0) half.children[0].add(box(9, 0.3, 5, foil, { x: 7.4, y: 0.2, z: -5 }), box(6.4, 0.2, 0.7, cover, { x: 7.4, y: 0.4, z: -5.8 }), box(4.2, 0.2, 0.45, cover, { x: 7.4, y: 0.4, z: -4.2 }), cyl(1.9, 1.9, 0.3, foil, { x: 7.4, y: 0.2, z: 4.6 }, 24))
    else half.children[0].add(...range(4).map((i) => box(i === 3 ? 4 : 8.4, 0.3, 0.4, foil, { x: i === 3 ? -9.4 : -7.2, y: 0.2, z: -5 + i * 1.3 })))
    half.rotation.z = -s * a
    book.add(half)
  }
  // 书脊：圆背，两道竹节；丝带书签从下端垂出来
  book.add(cylZ(1.15, d, cover, 0, top - 0.55, 0, 18), ...[-7, 7].map((z) => cylZ(1.24, 0.7, foil, 0, top - 0.55, z, 18)))
  book.add(cappedTube([[0, top - 1.8, d / 2 - 0.6], [0.2, 1.6, d / 2 + 0.6], [0.6, 0.14, d / 2 + 1.7], [1.8, 0.14, d / 2 + 3]], 0.14, foil, { seg: 18, radial: 5 }))
  g.add(turn(book, 0, 0.16))
  // 眼镜：两只圆框、鼻梁、两条腿收拢平放
  const gl = at(14.6, 0, 9.4)
  for (const s of [-1, 1]) {
    gl.add(torus(2.3, 0.26, frame, { x: s * 2.9, y: 2.56 }, PI * 2, [8, 28]), noOutline(ghost(cylZ(2.2, 0.1, C.glass, s * 2.9, 2.56, 0, 24), C.glass, 0.35)))
    gl.add(cappedTube([[s * 5.1, 3.2, 0], [s * 5.5, 3.2, -0.6], [s * 5.3, 2.7, -4.6], [s * 5, 1.4, -8], [s * 4.7, 0.24, -9.6]], 0.24, frame, { seg: 20, radial: 7 }))
  }
  gl.add(cappedTube([[-0.75, 3, 0], [0, 3.4, 0.1], [0.75, 3, 0]], 0.25, frame, { seg: 8, radial: 7 }))
  g.add(turn(gl, 0, -0.35))
  // 杯垫 + 半杯茶
  g.add(at(14.4, 0, -7.6, cyl(5, 5, 0.6, '#c39a68', {}, 28), cup(3.9, 3.4, 8, 0.4, mug, { y: 0.6 }, 28), cyl(3.4, 3.35, 0.2, '#a5642e', { y: 5.4 }, 26), cappedTube([[3.5, 7, 0.4], [5.8, 6.8, 1], [6, 3.9, 1], [3.4, 2.6, 0.4]], 0.45, mug, { seg: 14, radial: 8 })))
  return g
}

// ---------- 竹匾晾晒：浅口圆竹匾，半边摆着香菇、半边是一瓣瓣翻卷的橘皮，底下两根木条垫高透气 ----------

function dryTray(p: string[]) {
  const [bamboo, rim, cap] = p
  const g = new THREE.Group()
  const [r, y] = [19, 2.4]
  for (const s of [-1, 1]) g.add(rbox(34, 2, 2.4, rim, { z: s * 8 }, 0.4))
  // 匾底 + 立沿；沿口外面再箍一圈，缠四道藤扎
  g.add(lathe([[0, y - 0.6], [r - 1.4, y - 0.6], [r, y + 0.4], [r + 0.5, y + 3], [r, y + 3.1], [r - 0.6, y + 0.7], [r - 1.7, y], [0, y]], bamboo, 44), torus(r + 0.35, 0.5, rim, { y: y + 2.8, rx: PI / 2 }, PI * 2, [8, 52]), torus(r + 0.1, 0.35, rim, { y: y + 1.2, rx: PI / 2 }, PI * 2, [8, 52]))
  for (const i of range(8)) g.add(turn(at(0, 0, 0, rbox(1.1, 2.4, 1.3, shade(rim, -0.14), { y: y + 1, z: r + 0.35 }, 0.35)), 0, (i * PI) / 4 + 0.2))
  // 编纹：纵横的篾片，按圆形截短
  const strips = (dir: 0 | 1) => range(9).map((i) => {
    const o = -15.2 + i * 3.8
    const l = 2 * Math.sqrt(17 * 17 - o * o)
    return dir ? box(l, 0.1, 1.5, bamboo, { y: y - 0.02, z: o }) : box(1.5, 0.1, l, bamboo, { x: o, y: y + 0.05 })
  })
  g.add(noOutline(bakeMeshes(strips(1), shade(bamboo, -0.08))), noOutline(bakeMeshes(strips(0), shade(bamboo, 0.06))))
  const f = y + 0.12
  // 香菇：一半伞面朝上带裂花，一半翻过来露出菌褶和短柄
  const shrooms: [number, number, number][] = [[-4.6, -12.4, 2.5], [-10.6, -9.4, 2.4], [-4.8, -6.2, 2.7], [-12.6, -3.6, 2.6], [-6.8, -0.4, 2.4], [-13, 2.6, 2.5], [-8.4, 5.4, 2.7], [-4, 10.4, 2.5], [-10, 10.8, 2.3]]
  shrooms.forEach(([x, z, q], i) => {
    if (i % 2) {
      const m = at(x, f, z, lathe([[0, 0], [q * 0.7, 0.1], [q, 1], [q * 0.94, 1.5], [q * 0.8, 1.35], [0, 1]], cap, 20), noOutline(cyl(q * 0.84, q * 0.7, 0.3, '#ecd9b4', { y: 1.02 }, 20)), cyl(0.5, 0.65, 1.3, '#ecd9b4', { y: 1.2 }, 10))
      m.add(bakeMeshes(range(10).map((k) => turn(at(0, 0, 0, box(q * 0.5, 0.08, 0.1, '#cdb488', { x: q * 0.5, y: 1.31 })), 0, (k * PI) / 5)).map((o) => { o.updateMatrixWorld(true); const c = o.children[0] as THREE.Mesh; return new THREE.Mesh(c.geometry.clone().applyMatrix4(c.matrixWorld), c.material) }), '#cdb488'))
      g.add(m)
    } else {
      const m = at(x, f, z, lathe([[0, 0.3], [q * 0.8, 0], [q, 0.5], [q * 0.92, 1.2], [q * 0.55, 1.9], [0, 2.15]], cap, 20))
      for (const a of [i, i + PI / 2]) m.add(noOutline(turn(at(0, 0, 0, rbox(q * 1.05, 0.2, 0.34, '#ecd9b4', { y: 2.0 }, 0.08)), 0, a)))
      g.add(m)
    }
  })
  // 橘皮：一瓣瓣两头翘起，外皮橙、里子发白
  const peels: [number, number, number][] = [[3.4, -12.6, 0.3], [9.6, -9.8, 1.2], [3, -6.6, 2], [13.2, -4, 0.2], [7.6, -3.4, 2.6], [2.2, 0.4, 1], [11.6, 1.4, 1.9], [6.2, 4, 0.1], [12, 6.6, 2.7], [3, 8.6, 1.6], [8.2, 10.8, 0.5]]
  peels.forEach(([x, z, a], i) => {
    const pts: V2[] = [[-2.5, 1.35], [-1.7, 0.45], [0, 0], [1.7, 0.45], [2.5, 1.35]]
    const strip = (t0: number, t1: number, wd: number, c: string) => sideSlab([...pts.map(([u, v]): V2 => [u, v + t0]), ...[...pts].reverse().map(([u, v]): V2 => [u * 0.97, v + t1])], wd, c, 0, { bevel: 0.08 })
    const q = i % 3 ? at(0, 0, 0, strip(0, 0.34, 2.3, '#e8862e'), strip(0.3, 0.5, 1.9, '#f6e3bd')) : turn(at(0, 1.42, 0, strip(0, 0.34, 2.3, '#e8862e')), PI)
    g.add(turn(at(x, f, z, q), 0, a))
  })
  return g
}

// ---------- 素材表 ----------

const DRIP_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, N.blue]],
  ['japanese', [J.ai, J.wood, J.washi]],
  ['retro', [R.caramel, '#8a5430', R.mustard]],
  ['modern', [M.char, M.walnut, M.light]],
]
const PARCEL_PALS: Pal[] = [
  ['nordic', ['#d3a873', '#f1ece0', N.sage, N.mustard]],
  ['modern', ['#c99c66', M.white, M.char, '#e2574c']],
  ['cute', ['#dcb486', C.sakura, C.sky, C.pink]],
  ['retro', ['#c79460', R.cream, R.teal, R.orange]],
]
const DOCK_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, '#5a6a78']],
  ['modern', [M.char, M.walnut, M.gray]],
  ['japanese', [J.washi, J.hinoki, J.sumi]],
  ['cute', [C.sakura, C.white, C.lilac]],
]
const BASKET_PALS: Pal[] = [
  ['nordic', ['#e2d3b6', N.sage, N.white, N.mustard]],
  ['farmhouse', ['#cdb48c', F.navy, F.linen, F.barn]],
  ['modern', ['#d8d4cb', M.char, M.light, M.gray]],
  ['retro', ['#d9bf94', R.orange, R.cream, R.teal]],
  ['cute', ['#f1e4cf', C.lilac, C.mint, C.pink]],
]
const REGROW_PALS: Pal[] = [
  ['farmhouse', [F.white, F.navy, F.sage]],
  ['nordic', [N.oakL, N.white, N.blue]],
  ['retro', [R.teal, R.cream, R.mustard]],
  ['japanese', [J.wood, J.ai, J.washi]],
]
const FRIDGE_PALS: Pal[] = [
  ['nordic', [N.white, N.sage, N.mustard, '#c8705a']],
  ['modern', [M.light, M.char, '#5f86b8', '#d85f4c']],
  ['retro', [R.cream, R.teal, R.orange, R.red]],
  ['cute', [C.mint, C.pink, C.lemon, C.lilac]],
]
const POSTCARD_PALS: Pal[] = [
  ['nordic', [N.blue, '#a9cfe0', N.mustard, '#d9c7a4']],
  ['retro', [R.teal, '#f0c98a', R.orange, R.caramel]],
  ['classic', [CL.sage, '#b9d3d8', CL.wine, '#7a5238']],
  ['cute', [C.pink, C.sky, C.lilac, C.white]],
]
const KINTSUGI_PALS: Pal[] = [
  ['japanese', ['#54606a', J.washi, J.wood]],
  ['japanese', ['#8fa58c', J.ai, J.hinoki]],
  ['chinese', [CN.celadon, CN.ink, CN.walnut]],
  ['nordic', [N.blue, '#e2d6bf', N.oak]],
]
const WHET_PALS: Pal[] = [
  ['modern', ['#7c8790', '#e0d3b4', M.char, '#4a3a30']],
  ['japanese', ['#a5583c', '#e6d9b8', J.wood, J.hinoki]],
  ['nordic', ['#5f86a0', '#eee6d4', N.oak, N.oak]],
]
const DARN_PALS: Pal[] = [
  ['nordic', [N.gray, N.white, N.mustard, N.oak]],
  ['farmhouse', [F.navy, F.linen, '#d9705a', F.oak]],
  ['retro', [R.mustard, R.cream, R.teal, R.caramel]],
  ['cute', [C.lilac, C.white, C.pink, N.oakL]],
]
const FACEDOWN_PALS: Pal[] = [
  ['nordic', ['#4f7a72', '#e9d9a8', N.white, INK]],
  ['classic', [CL.wine, CL.gold, CL.cream, '#5a3a24']],
  ['modern', ['#d9653f', M.white, M.char, INK]],
  ['japanese', [J.ai, J.washi, '#9aa890', '#5a3a24']],
  ['cute', [C.pink, C.white, C.lemon, '#8a5f4a']],
]
const DRY_PALS: Pal[] = [
  ['chinese', ['#dcbf86', '#b98a4e', '#7a5238']],
  ['farmhouse', ['#e4cfa0', '#9a7448', '#8c6142']],
  ['japanese', ['#c9b277', '#8a6a3c', '#6b4a34']],
]

export const LITTLE_THINGS: AssetDef[] = [
  define('lt-drip-drying', '晾着的手冲器具', 'kitchenware', [38, 21.9, 22.5], DRIP_PALS, fitBuild(dripDrying), { ...PROP, type: 'coffee-gear', tags: ['kitchenware', 'hobby:coffee'], mats: ['ceramic', 'wood', 'fabric'] }),
  define('lt-open-parcel', '拆开的快递盒', 'tabletop', [50.5, 43.5, 19], PARCEL_PALS, fitBuild(openParcel), { ...PROP, type: 'sundries', mats: ['paper', 'paper', 'ceramic', 'plastic'] }),
  define('lt-cable-dock', '床头理线充电盒', 'tabletop', [33.8, 17.5, 22.5], DOCK_PALS, fitBuild(cableDock), { ...PROP, type: 'electronics', mats: ['plastic', 'wood', 'plastic'] }),
  define('lt-blanket-basket', '毛毯篮', 'living', [47.8, 45.4, 44.5], BASKET_PALS, fitBuild(blanketBasket), { type: 'storage-box', tags: ['decor'], mats: ['fabric', 'pile', 'pile', 'pile'] }),
  define('lt-regrow-tray', '窗台再生菜头', 'plants', [42, 14, 12.9], REGROW_PALS, fitBuild(regrowTray), { ...PROP, type: 'kitchenware', tags: ['leafy'], mats: ['paint', 'ceramic', 'plastic'] }),
  define('lt-fridge-top', '冰箱顶收纳组', 'kitchenware', [51.4, 25.6, 22.6], FRIDGE_PALS, fitBuild(fridgeTop), { ...PROP, type: 'storage-box', tags: ['kitchenware', 'high-ok'], mats: ['plastic', 'metal', 'plastic', 'paper'] }),
  define('lt-postcard-writing', '写到一半的明信片', 'tabletop', [38, 25, 8.2], POSTCARD_PALS, fitBuild(postcardWriting), { ...PROP, type: 'stationery', mats: ['metal', 'paper', 'paper', 'leather'] }),
  define('lt-kintsugi-bowl', '补到一半的陶碗', 'hobby', [33, 23, 8.3], KINTSUGI_PALS, fitBuild(kintsugi), { ...PROP, type: 'craft-tool', tags: ['hobby:crafts'], mats: ['ceramic', 'fabric', 'wood'] }),
  define('lt-whetstone', '磨到一半的菜刀', 'kitchenware', [34, 21, 6.7], WHET_PALS, fitBuild(whetstone), { ...PROP, type: 'kitchenware', tags: ['hobby:cooking'], mats: ['stone', 'stone', 'wood', 'wood'] }),
  define('lt-darning', '补到一半的袜子', 'hobby', [44, 25.6, 4.9], DARN_PALS, fitBuild(darning), { ...PROP, type: 'craft-tool', tags: ['hobby:crafts'], mats: ['fabric', 'fabric', 'fabric', 'wood'] }),
  define('lt-book-facedown', '倒扣的书', 'tabletop', [45.2, 25.8, 8.7], FACEDOWN_PALS, fitBuild(bookFacedown), { ...PROP, type: 'book', tags: ['hobby:reading'], mats: ['paper', 'paper', 'ceramic', 'plastic'] }),
  define('lt-dry-tray', '竹匾晾晒', 'kitchenware', [39.8, 39.8, 5.8], DRY_PALS, fitBuild(dryTray), { ...PROP, type: 'kitchenware', tags: ['own-colors'], mats: ['wood', 'wood', 'plant'] }),
]
