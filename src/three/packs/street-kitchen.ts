// 各地厨房和餐桌上的成组陈设（sk- 前缀）：塔吉锅、土耳其咖啡壶套、辣椒串与蒜辫、发酵罐、面包发酵篮、涮肉铜锅、海鲜饭、奶酪火锅、石臼、茶炊。
// 每组自成一件，零件都落在托盘 / 木板 / 台面上；食物用自己的颜色，配色槽只管器皿、木头和布。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cup, cyl, rbox, shade, toon, torus } from '../toon'
import { C, type AssetDef, type Fx } from '../kit'
import { PI, bakeMeshes, cappedTube, cylX, cylZ, fitBuild, ghost, lathe, lit, mesh, noOutline, rod3, type V2, type V3 } from '../geo'
import { CL, CN, F, I, M, N, PROP, R, define, type Pal } from '../packkit'

const COPPER = '#c27a4e'
const IRON = '#3f4044'
const STEEL = '#c3c7cc'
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
/** 绕竖轴一圈摆 n 个 */
const around = (n: number, r: number, f: (i: number, a: number) => THREE.Object3D, a0 = 0) => range(n).map((i) => {
  const a = a0 + (i / n) * PI * 2
  return at(Math.cos(a) * r, 0, Math.sin(a) * r, f(i, a))
})
/** 玻璃车削件：半透明，接缝转到背面 */
function glassJar(pts: V2[], seg = 20, k = 0.32) {
  const m = lathe(pts, C.glass, seg)
  m.material = toon(C.glass, { transparent: k })
  m.castShadow = false
  m.rotation.y = PI
  return noOutline(m)
}
/** 浅碟：底半径 r0、口半径 r、高 h */
const dish = (r: number, r0: number, h: number, color: string, seg = 32) => lathe([[0.001, 0], [r0, 0], [r, h - 0.25], [r - 0.1, h], [r - 0.55, h - 0.1], [r0 - 0.1, 0.55], [0.001, 0.55]], color, seg)
/** 带厚度的圆托盘：平底、边沿立起 h */
const roundTray = (r: number, h: number, color: string, seg = 40) => lathe([[0.001, 0], [r - 0.8, 0], [r, 0.8], [r, h - 0.3], [r - 0.3, h], [r - 0.7, h - 0.2], [r - 0.8, 1], [r - 1.2, 0.7], [0.001, 0.7]], color, seg)
/** 两头收尖的弯条（辣椒、椒条）：从原点往 -y 长 len，中段往 +z 鼓出 bend */
function horn(len: number, r: number, bend: number, color: string) {
  const m = lathe([[0.001, 0], [r * 0.8, -len * 0.04], [r, -len * 0.25], [r * 0.8, -len * 0.6], [r * 0.4, -len * 0.88], [0.001, -len]].reverse() as V2[], color, 7)
  const pos = m.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) + bend * Math.sin((-pos.getY(i) / len) * PI * 0.8))
  m.geometry.computeVertexNormals()
  return m
}
/** 平放的圆角板 */
const board = (w: number, d: number, t: number, color: string) => rbox(w, t, d, color, {}, Math.min(t * 0.4, 0.6))

// ---------- 塔吉锅：八角木垫上一只陶锅，尖顶锅盖画着一圈圈折线；旁边两只小碟，橄榄和腌柠檬 ----------

function tagine(p: string[]) {
  const [glaze, line, clay, wood] = p
  const g = new THREE.Group()
  g.add(cyl(14.4, 14.4, 1.2, wood, { x: -6.6 }, 8))
  const pot = at(-6.6, 1.2, 0)
  // 锅身：外壁上釉、圈足露陶胎；盖沿落在锅沿里
  pot.add(cyl(7.4, 7.8, 0.9, clay, {}, 32), lathe([[0.001, 0.6], [8, 0.6], [11.4, 2.2], [13, 5], [13.2, 5.9], [12.7, 6.2], [12, 5.8], [11.4, 4], [0.001, 3]], glaze, 40))
  const prof: V2[] = [[11.7, 5.4], [11.3, 6.6], [8.6, 9.4], [6, 13.4], [4.1, 17.6], [2.7, 21.4], [2.2, 23.2]]
  pot.add(lathe([[0.001, 5.2], ...prof, [3.1, 24.2], [3.5, 25.4], [3, 26.8], [0.001, 27.2]], glaze, 40))
  const R = (y: number) => {
    const i = prof.findIndex((q) => q[1] >= y)
    const [a, b] = [prof[i - 1], prof[i]]
    return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])
  }
  const band = (a: number, b: number) => noOutline(lathe([[R(a) - 0.4, a], [R(a) + 0.12, a], [R(b) + 0.12, b], [R(b) - 0.4, b]], line, 40))
  pot.add(band(6.9, 7.5), band(11.6, 12.1), band(17.2, 17.7), noOutline(torus(12.75, 0.42, line, { y: 4.7, rx: PI / 2 }, PI * 2, [6, 40])))
  // 折线：贴着盖面走的细条
  const zig = (y0: number, y1: number, n: number, r = 0.26) => noOutline(cappedTube(range(n * 2).map((i): V3 => {
    const a = (i / (n * 2)) * PI * 2
    const y = i % 2 ? y1 : y0
    return [Math.cos(a) * R(y), y, Math.sin(a) * R(y)]
  }), r, line, { seg: n * 8, radial: 5, closed: true }))
  pot.add(zig(8.3, 10.8, 14), zig(13, 16.2, 9))
  for (const a of range(9)) pot.add(noOutline(ball(0.5, line, { x: Math.cos((a / 9) * PI * 2) * R(19.4), y: 19.4, z: Math.sin((a / 9) * PI * 2) * R(19.4) }, [1, 1.4, 1], [8, 6])))
  g.add(pot)
  // 小碟
  for (const [z, kind] of [[-6.6, 0], [6.4, 1]] as const) {
    const s = at(14.4, 0, z, dish(5.4, 2.8, 2.7, glaze, 28), noOutline(torus(5.1, 0.22, line, { y: 2.55, rx: PI / 2 }, PI * 2, [6, 32])))
    if (kind) for (const [x, zz, y, r] of [[-1.4, 0.7, 1.9, 0.3], [1.4, 0.9, 1.9, 1.4], [0.2, -1.4, 1.9, 2.4], [0.1, 0.4, 2.9, 0.9]]) s.add(at(x, y, zz, turn(at(0, 0, 0, ball(1.7, '#e8c13c', {}, [1, 0.7, 0.62], [14, 10]), noOutline(ball(1.45, '#f6e08a', { z: 0.5 }, [1, 0.7, 0.45], [12, 8]))), -0.6, r)))
    else for (const [i, [x, zz, y]] of [[-1.7, 0.6, 1.4], [0.2, 1.8, 1.4], [1.9, 0.4, 1.4], [0.9, -1.6, 1.4], [-1.1, -1.5, 1.4], [0.1, 0.1, 2.5], [-3, -0.7, 1.9], [2.6, 2, 2]].entries()) s.add(ball(0.95, i % 3 ? '#6f7a35' : '#4a3342', { x, y, z: zz }, [1.25, 1, 1], [10, 8]))
    g.add(s)
  }
  return g
}

// ---------- 土耳其咖啡壶套：錾花铜托盘上长柄小铜壶，两只带铜托的小杯，一碟软糖 ----------

function turkishCoffee(p: string[]) {
  const [metal, ware, accent, wood] = p
  const g = new THREE.Group()
  g.add(roundTray(17, 1.7, metal))
  g.add(noOutline(torus(12.4, 0.16, shade(metal, -0.14), { y: 0.72, rx: PI / 2 }, PI * 2, [5, 48])), ...around(16, 14, (_, a) => noOutline(turn(at(0, 0.72, 0, ball(0.8, shade(metal, -0.14), {}, [1.3, 0.14, 0.7], [8, 6])), 0, -a))))
  // 长柄壶：窄颈敞口，壶嘴捏出一个小尖，咖啡沫快到口
  const pot = at(-5.6, 0.7, -4.4)
  pot.add(lathe([[0.001, 0], [4.3, 0], [4.9, 0.8], [4.7, 3], [3.5, 5.8], [3.2, 6.8], [3.7, 8.3], [4.1, 9], [3.9, 9.2], [3.4, 8.6], [2.9, 7], [3.1, 5.8], [0.001, 5.6]], metal, 32), cyl(3.05, 3, 0.6, '#5a3a28', { y: 6.9 }, 24), noOutline(cyl(2.2, 2.2, 0.14, '#a9795a', { y: 7.46, x: 0.3 }, 18)))
  pot.add(...[1.5, 2.3].map((y) => noOutline(torus(4.86, 0.16, shade(metal, -0.14), { y, rx: PI / 2 }, PI * 2, [5, 32]))))
  const spout = mesh(new THREE.ConeGeometry(1.1, 2.6, 4, 1), metal)
  pot.add(at(3.5, 8.3, 0, turn(spout, 0, 0, -1.2)))
  pot.add(cyl(0.9, 0.9, 1.4, metal, { x: -3.7, y: 7 }, 12), rod3([-3.6, 7.8, 0], [-7, 9.6, 0], 0.5, metal, 10), rod3([-6.6, 9.4, 0], [-14.2, 13.2, 0], 0.75, wood, 12), ball(0.95, metal, { x: -14.3, y: 13.25 }, undefined, [12, 8]))
  pot.rotation.y = -0.5
  g.add(pot)
  // 两只小杯：小碟、镂空铜托、瓷杯，咖啡面
  for (const [x, z] of [[7.6, -5], [8.6, 5.4]]) {
    const c = at(x, 0.7, z, dish(4.4, 2.4, 1, metal, 28), lathe([[1.6, 0.5], [2.1, 0.6], [2.7, 2], [2.8, 3.4], [2.5, 3.4], [2.3, 2], [1.5, 0.9]], metal, 24))
    c.add(cup(2.75, 1.6, 4.4, 0.3, ware, { y: 0.9 }, 24), noOutline(torus(2.72, 0.17, accent, { y: 4.9, rx: PI / 2 }, PI * 2, [5, 28])), cyl(2.3, 2.2, 0.3, '#4b2f22', { y: 4.4 }, 20), noOutline(ball(0.7, '#a9795a', { x: 0.7, y: 4.72, z: 0.5 }, [1.6, 0.1, 1], [10, 6])))
    for (const i of range(8)) c.add(noOutline(ball(0.34, accent, { x: Math.cos((i / 8) * PI * 2) * 2.76, y: 2.7, z: Math.sin((i / 8) * PI * 2) * 2.76 }, undefined, [8, 6])))
    g.add(c)
  }
  // 软糖：裹着糖粉的方块
  const plate = at(-3.6, 0.7, 8.8, dish(5, 3, 1.4, ware, 28), noOutline(torus(4.75, 0.17, accent, { y: 1.32, rx: PI / 2 }, PI * 2, [5, 32])))
  for (const [i, [x, y, z, a]] of [[-1.7, 0.55, -1.1, 0.2], [0.9, 0.55, -1.5, -0.3], [-0.9, 0.55, 1.4, 0.6], [1.9, 0.55, 0.9, 0.1], [0.1, 2.3, -0.2, 0.4]].entries()) plate.add(turn(at(x, y, z, rbox(2, 1.9, 2, ['#e79aa8', '#f1d69a', '#bcd39a'][i % 3], {}, 0.45)), 0, a))
  g.add(plate)
  return g
}

// ---------- 辣椒串与蒜辫：旧木挂板上三只铁钩，挂着一辫大蒜、一串干辣椒、一把扎好的香草 ----------

const BR = { mount: 126, y: 172, d: 9.6 }
function garlicBraid(p: string[]) {
  const [wood, iron, twine] = p
  const g = new THREE.Group()
  const zb = -BR.d / 2
  g.add(rbox(48, 7, 1.8, wood, { y: BR.y, z: zb + 0.9 }, 0.5), ...[-21, 21].map((x) => cylZ(0.8, 0.4, iron, x, BR.y + 3.5, zb + 1.9, 12)))
  const [hy, hz] = [BR.y + 0.4, zb + 5]
  for (const x of [-14, 1.5, 15.4]) g.add(cylZ(1.5, 0.4, iron, x, BR.y + 4, zb + 1.9, 16), cappedTube([[x, BR.y + 4, zb + 1.8], [x, BR.y + 3.4, zb + 3.6], [x, BR.y + 0.6, zb + 4.4], [x, hy - 0.8, hz + 0.6], [x, hy + 0.4, hz + 1.8], [x, hy + 1.7, hz + 2.2]], 0.42, iron, { seg: 20, radial: 7 }))
  const loop = (x: number, y1: number) => cappedTube([[x, hy - 1.6, hz], [x - 1, hy - 1, hz], [x - 0.9, hy + 0.3, hz], [x, hy + 0.5, hz + 0.1], [x + 0.9, hy + 0.3, hz], [x + 1, hy - 1, hz], [x, hy - 1.8, hz], [x, y1, hz]], 0.32, twine, { seg: 30, radial: 6 })
  // 蒜辫：中间三股麻花的干叶，蒜头左右交错贴着
  {
    const x = -14
    g.add(loop(x, hy - 6))
    const top = hy - 3
    for (const k of range(3)) g.add(cappedTube(range(27).map((i): V3 => [x + Math.sin(i * 0.62 + (k * PI * 2) / 3) * 0.95, top - i * 1.55, hz - 0.4 + Math.sin(i * 1.24 + (k * PI * 4) / 3) * 0.6]), 0.72, shade('#cdb98a', [0, -0.05, 0.05][k]), { seg: 44, radial: 5 }))
    for (const i of range(13)) {
      const s = i % 3 === 0 ? 0 : i % 3 === 1 ? -1 : 1
      const a = s * 1.05
      const r = 2.5 - (i > 10 ? 0.35 : 0)
      const b = at(0, 0, 2.3, lathe([[0.001, -1.9], [1.1, -1.85], [2.3, -0.9], [2.55, 0.2], [1.9, 1.4], [0.8, 2.2], [0.5, 3.2], [0.001, 3.3]], i % 4 === 1 ? '#efe2e2' : '#f4eee2', 10), ...range(5).map((j) => noOutline(turn(at(0, 0, 0, cappedTube([[1.05, -1.8, 0], [2.42, -0.6, 0], [2.36, 0.7, 0], [0.9, 2.1, 0]], 0.1, '#d3bfc4', { seg: 4, radial: 3, caps: false })), 0, (j / 5) * PI * 2))), cyl(0.7, 0.9, 0.5, '#b39c6c', { y: -2.25 }, 10))
      b.scale.setScalar(r / 2.5)
      g.add(turn(at(x + s * 0.7, top - 6 - i * 2.75, hz - 0.2, b), 0.12, a))
    }
  }
  // 辣椒串：一根麻绳，辣椒绕着密密扎一圈圈
  {
    const x = 1.5
    g.add(loop(x, hy - 44), cyl(0.7, 0.7, 41, twine, { x, y: hy - 44.4, z: hz }, 8))
    const pep = (i: number) => {
      const len = 4.6 + ((i * 7) % 5) * 0.4
      const c = ['#b3261e', '#c9392a', '#8f1f1b'][(i * 5) % 3]
      const t = horn(len, 0.78, 1.3, c)
      return at(0, 0, 0, t, ball(0.72, '#7d7a3a', { y: 0.15 }, [1, 0.6, 1], [6, 4]))
    }
    for (const i of range(54)) {
      const a = i * 2.39996
      const k = Math.min(1, 0.55 + i / 14, (56 - i) / 9)
      const s = pep(i)
      s.rotation.x = -0.35 * k
      g.add(turn(at(x + Math.sin(a) * 0.6 * k, hy - 5 - i * 0.68, hz + Math.cos(a) * 0.6 * k, s), 0, a))
    }
  }
  // 香草：一把迷迭香倒挂，麻绳缠三道
  {
    const x = 15.4
    g.add(loop(x, hy - 5))
    for (const y of range(3)) g.add(torus(1.15, 0.36, twine, { x, y: hy - 5 - y * 0.62, z: hz, rx: PI / 2 }, PI * 2, [6, 16]))
    const stems: THREE.Mesh[] = []
    const leaves: THREE.Mesh[] = []
    for (const i of range(11)) {
      const a = i * 2.4
      const k = 0.25 + ((i * 3) % 4) * 0.25
      const dx = Math.cos(a) * 4.4 * k
      const dz = Math.sin(a) * 3 * k + 0.3
      const L = 24 + ((i * 5) % 7)
      const P = (t: number): V3 => [x + Math.cos(a) * 0.55 + dx * t * t, hy - 3 - L * t, hz + Math.sin(a) * 0.55 + dz * t * t]
      for (const j of range(4)) stems.push(rod3(P(j / 4), P((j + 1) / 4), 0.24, '#7a6a45', 5) as THREE.Mesh)
      for (const j of range(11)) {
        const t = 0.3 + (j / 11) * 0.7
        const q = P(t)
        const b = a + j * 2.1
        const l = rod3(q, [q[0] + Math.cos(b) * 1.25, q[1] - 1.7, q[2] + Math.sin(b) * 1.25], 0.27, '#6f8a5a', 4) as THREE.Mesh
        leaves.push(l)
      }
    }
    g.add(bakeMeshes(stems, '#7a6a45'), bakeMeshes(leaves, '#6f8a5a'))
  }
  return g
}

// ---------- 发酵玻璃罐：木托盘上三只罐，辣白菜、腌黄瓜（卡扣盖）、柠檬盐渍（带单向排气阀） ----------

function fermentJars(p: string[]) {
  const [wood, seal, label] = p
  const g = new THREE.Group()
  g.add(board(42, 17, 1.4, wood), ...[-1, 1].map((s) => rbox(1.4, 1.6, 15.4, shade(wood, -0.06), { x: s * 20, y: 1.2 }, 0.4)))
  // 罐壁 + 里面的实心内容（比内壁小一圈，看得见瓶壁轮廓）；口沿一圈亮边
  const jar = (r: number, h: number) => at(0, 0, 0, glassJar([[0.001, 0], [r - 0.6, 0], [r, 0.7], [r, h - 1.5], [r * 0.84, h - 0.3], [r * 0.84, h], [r * 0.84 - 0.4, h], [r * 0.84 - 0.4, h - 0.4], [r - 0.45, h - 1.7], [r - 0.45, 0.9], [0.001, 0.7]]), noOutline(ghost(torus(r - 0.1, 0.16, C.glass, { y: 0.7, rx: PI / 2 }, PI * 2, [4, 24]), '#8fb7c9', 0.8)), noOutline(ghost(torus(r - 0.06, 0.14, C.glass, { y: h - 1.6, rx: PI / 2 }, PI * 2, [4, 24]), '#8fb7c9', 0.8)), noOutline(ghost(cyl(r * 0.84 + 0.12, r - 0.1, 1.2, C.glass, { y: h - 1.5 }, 24), '#8fb7c9', 0.7)))
  const tag = (r: number, y: number) => {
    const n = 8
    const q = range(n + 1).map((i) => -0.5 + i / n)
    return bakeMeshes(q.slice(1).map((a, i) => { const b = (a + q[i]) / 2; const m = box((r * 1.03) / n, 3.6, 0.16, label, { x: Math.sin(b) * (r + 0.04), y, z: Math.cos(b) * (r + 0.04), ry: b }); return m }), label)
  }
  // 辣白菜：一层层卷叶
  {
    const j = at(-13, 1.4, 0, jar(5.6, 14))
    j.add(cyl(5, 5, 10.6, '#c8492e', { y: 0.8 }, 28))
    for (const i of range(16)) {
      const a = i * 2.4
      j.add(noOutline(turn(at(Math.cos(a) * 4.72, 2.2 + (i % 5) * 1.9, Math.sin(a) * 4.72, ball(1, i % 3 ? '#ecd2a2' : '#e07a45', {}, [1.7, 0.55, 0.36], [7, 5])), 0, PI / 2 - a, (i % 3) * 0.4 - 0.4)))
    }
    j.add(...range(7).map((i) => ball(1.6, i % 2 ? '#d8603a' : '#e9c796', { x: Math.cos(i * 2.2) * 2.6, y: 11.3, z: Math.sin(i * 2.2) * 2.6 }, [1.2, 0.42, 0.9], [10, 6])))
    // 卡扣盖：玻璃盖换成木盖，橡胶圈、钢丝扣
    j.add(torus(4.7, 0.42, seal, { y: 14.1, rx: PI / 2 }, PI * 2, [5, 24]), cyl(4.9, 4.9, 1.3, wood, { y: 14.3 }, 28), noOutline(torus(5.1, 0.18, STEEL, { y: 13.2, rx: PI / 2 }, PI * 2, [4, 24])))
    for (const s of [-1, 1]) j.add(cappedTube([[s * 5.1, 13.2, 0.4], [s * 5.6, 14.2, 0.2], [s * 5.1, 15.4, 0], [s * 4.3, 15.65, 0]], 0.18, STEEL, { seg: 6, radial: 4 }))
    j.add(tag(5.6, 4.6))
    g.add(j)
  }
  // 腌黄瓜：竖着码的小黄瓜、莳萝、蒜瓣，汤色浅绿
  {
    const j = at(0, 1.4, 0, jar(5.9, 16.6))
    j.add(noOutline(ghost(cyl(5.3, 5.3, 13, '#b9c98a', { y: 0.8 }, 28), '#b9c98a', 0.42)))
    for (const [i, [x, z]] of [[-3.1, 1.6], [0, 3.4], [3.1, 1.6], [2.6, -2.2], [-0.2, -3.4], [-3, -1.9], [0, 0]].entries()) j.add(at(x, 0.8, z, cappedTube([[0, 1.3, 0], [0.18, 5, 0.1], [0, 11 - (i % 3) * 0.7, 0]], 1.35, ['#6f8a3e', '#7f9948', '#5f7a37'][i % 3], { seg: 5, radial: 7 })))
    for (const i of range(5)) j.add(noOutline(rod3([Math.cos(i * 1.3) * 4.6, 1.5, Math.sin(i * 1.3) * 4.6], [Math.cos(i * 1.3 + 0.5) * 4.3, 12.4, Math.sin(i * 1.3 + 0.5) * 4.3], 0.18, '#4d7040', 5)))
    for (const i of range(6)) j.add(noOutline(ball(0.7, '#f1ead6', { x: Math.cos(i * 1.05 + 0.4) * 4.5, y: 1.9 + (i % 3) * 0.6, z: Math.sin(i * 1.05 + 0.4) * 4.5 }, [1, 1.3, 0.8], [8, 6])))
    j.add(torus(4.96, 0.42, seal, { y: 16.7, rx: PI / 2 }, PI * 2, [5, 24]), cyl(5.2, 5.2, 1.3, wood, { y: 16.9 }, 28), noOutline(torus(5.4, 0.18, STEEL, { y: 15.8, rx: PI / 2 }, PI * 2, [4, 24])))
    for (const s of [-1, 1]) j.add(cappedTube([[s * 5.4, 15.8, 0.4], [s * 5.9, 16.8, 0.2], [s * 5.4, 18, 0], [s * 4.6, 18.25, 0]], 0.18, STEEL, { seg: 6, radial: 4 }))
    j.add(tag(5.9, 5.4))
    g.add(j)
  }
  // 腌柠檬：贴壁的柠檬片，排气阀
  {
    const j = at(13, 1.4, 0, jar(5.2, 12.2))
    j.add(cyl(4.6, 4.6, 8.8, '#efd772', { y: 0.8 }, 28))
    for (const i of range(10)) {
      const a = (i / 10) * PI * 2
      j.add(noOutline(turn(at(Math.cos(a) * 4.62, 3.1 + (i % 2) * 3.8, Math.sin(a) * 4.62, cylZ(1.75, 0.14, '#e2b52e', 0, 0, 0, 12), cylZ(1.4, 0.2, '#fbf0b4', 0, 0, 0, 12)), 0, PI / 2 - a)))
    }
    j.add(cyl(4.8, 4.8, 1.9, seal, { y: 11.9 }, 28), cyl(0.75, 0.9, 3, seal, { y: 13.6 }, 12), glassJar([[0.001, 14.6], [0.5, 14.6], [0.5, 15.8], [1.4, 16.4], [1.5, 18.6], [0.9, 19.2], [0.001, 19.2]], 16, 0.5), noOutline(cyl(1.2, 1.2, 1.1, '#9fcbd8', { y: 16.6 }, 14)), cyl(1.05, 1.05, 0.5, label, { y: 19 }, 14))
    j.add(tag(5.2, 3.6))
    g.add(j)
  }
  return g
}

// ---------- 面包发酵篮：一圈圈藤条的发酵篮里醒着面团，旁边木板上一条刚割好口的欧包，刮板和割口刀 ----------

function banneton(p: string[]) {
  const [cane, cloth, wood, tool] = p
  const g = new THREE.Group()
  // 垫布：前后两边自然起一点皱
  const cl = rbox(26, 0.4, 27, cloth, { x: -11.4 }, 0.15)
  g.add(cl, ...[-1, 1].map((s) => noOutline(box(26.05, 0.12, 0.7, tool, { x: -11.4, y: 0.36, z: s * 11.6 }))))
  const b = at(-11.4, 0.4, 0)
  const R = (y: number) => 7.4 + 3.9 * Math.sin((Math.min(1, y / 8) * PI) / 2)
  b.add(cyl(7.2, 7.2, 0.9, cane, {}, 32))
  b.add(...range(8).map((i) => torus(R(0.7 + i), 0.62, i % 2 ? cane : shade(cane, -0.05), { y: 0.8 + i * 0.86, rx: PI / 2 }, PI * 2, [7, 36])))
  // 面团：表面有一圈圈粉印
  b.add(ball(10.2, '#f1e3c8', { y: 5 }, [1, 0.4, 1], [28, 16]), ...[4, 6.6, 8.6].map((r) => noOutline(torus(r, 0.16, '#fffaf0', { y: 5 + 4.1 * Math.sqrt(1 - (r / 10.2) ** 2), rx: PI / 2 }, PI * 2, [5, 32]))))
  g.add(b)
  // 木板 + 欧包：椭圆，割一道长口翻起耳朵，两侧麦穗纹
  g.add(at(13.4, 0, 0, board(21, 27, 1.5, wood), cyl(1, 1, 0.1, shade(wood, -0.3), { x: 8, y: 1.46, z: 11 }, 14)))
  const loaf = at(11.6, 1.5, -1.4)
  const L = { a: 6.4, b: 10.6, h: 6.6 }
  const geo = new THREE.SphereGeometry(1, 28, 18)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    pos.setXYZ(i, x * L.a, y < 0 ? y * 1.2 : y * (L.h - 1.2) , z * L.b)
  }
  geo.computeVertexNormals()
  loaf.add(at(0, 1.2, 0, mesh(geo, '#b8763c')))
  const yTop = (x: number, z: number) => 1.2 + (L.h - 1.2) * Math.sqrt(Math.max(0, 1 - (x / L.a) ** 2 - (z / L.b) ** 2))
  loaf.add(noOutline(cappedTube(range(9).map((i): V3 => { const z = -7.6 + i * 1.9; const x = 0.5 + Math.sin((i / 8) * PI) * 0.7; return [x, yTop(x, z) - 0.25, z] }), 0.72, '#efd6a4', { seg: 24, radial: 8 })), cappedTube(range(9).map((i): V3 => { const z = -7.4 + i * 1.85; const x = 1.5 + Math.sin((i / 8) * PI) * 0.9; return [x, yTop(x, z) + 0.1, z] }), 0.42, '#8a4f24', { seg: 24, radial: 7 }))
  for (const s of [-1, 1]) for (const i of range(5)) { const z = -5.4 + i * 2.7; loaf.add(noOutline(cappedTube([[s * 2.4 + 0.6, yTop(s * 2.4 + 0.6, z) - 0.02, z], [s * 3.5, yTop(s * 3.5, z + 0.8) - 0.02, z + 0.8], [s * 4.6, yTop(s * 4.6, z + 1.8) - 0.02, z + 1.8]], 0.2, '#f1ddb2', { seg: 8, radial: 5 }))) }
  loaf.rotation.y = 0.16
  g.add(loaf)
  // 刮板（木柄钢片）和割口刀
  g.add(turn(at(20.6, 1.5, -2.6, rbox(0.9, 0.35, 9, STEEL, { x: -1.4 }, 0.1), rbox(3, 0.18, 9, STEEL, { x: -0.6, y: 0.08 }, 0.05), rbox(1.6, 1.3, 9.2, wood, { x: 1 }, 0.5)), 0, 0.08))
  g.add(turn(at(13.6, 1.5, 11, rbox(9.4, 0.8, 1, tool, {}, 0.3), rbox(3.4, 0.14, 1.3, STEEL, { x: -5.8, y: 0.33 }, 0.05)), 0, 0.12))
  return g
}

// ---------- 涮肉铜锅：带烟囱的铜火锅坐在托盘里，清汤里葱段枸杞；旁边两盘羊肉卷、白菜，一碗麻酱 ----------

const CH = { x: -10.4 }
function copperHotpot(p: string[]) {
  const [metal, ware, blue] = p
  const g = new THREE.Group()
  const dk = shade(metal, -0.16)
  const pot = at(CH.x, 0, 0)
  // 托盘、炉膛脚（开着风口）、锅身、烟囱
  pot.add(roundTray(14.4, 1.6, metal, 36))
  pot.add(lathe([[5, 0.6], [8.2, 0.7], [7.2, 2.4], [6, 4.4], [6, 7.6], [5.2, 7.6], [5.2, 4.2], [6.2, 1.5], [5, 1.4]], metal, 32))
  for (const i of range(4)) pot.add(turn(at(0, 5, 0, turn(at(0, 0, 0, noOutline(ball(1, '#4a2a1e', { z: 5.94 }, [1.5, 0.85, 0.2], [10, 6])), noOutline(torus(1.2, 0.18, dk, { z: 6.05 }, PI * 2, [4, 12]))), 0)), 0, (i * PI) / 2 + 0.6))
  pot.add(lathe([[4.4, 7.2], [6.4, 7.2], [10.4, 8.6], [13, 11.6], [13.4, 15], [13, 16.6], [13.8, 17], [13.6, 17.5], [12.4, 17.2], [12.4, 15], [12, 12], [10, 9.6], [4.4, 8.8]], metal, 28))
  pot.add(lathe([[4.6, 8.4], [4.5, 14], [3.7, 19], [3.3, 25], [3.6, 25.6], [3.6, 26.4], [2.9, 26.4], [2.7, 25], [3.1, 19], [3.8, 14], [3.8, 8.4]], metal, 28), ...[17.6, 22.6].map((y, i) => noOutline(torus(i ? 3.62 : 3.98, 0.2, dk, { y, rx: PI / 2 }, PI * 2, [5, 28]))))
  // 炉膛里的炭火：从烟囱口、风口往里看是红的
  pot.add(cyl(3.9, 4.6, 1.6, '#3a3230', { y: 7 }, 18), ...range(6).map((i) => lit(ball(1.1, '#e2672c', { x: Math.cos(i * 1.05) * 2.1, y: 8.9, z: Math.sin(i * 1.05) * 2.1 }, [1, 0.7, 1], [8, 6]), '#e2672c', 0.7)))
  // 汤：绕着烟囱的一圈，飘着葱段、枸杞、姜片和两片羊肉
  pot.add(lathe([[4, 13.6], [12.3, 13.6], [12.3, 14.8], [4, 14.8]], '#e6cf9f', 40))
  for (const i of range(9)) {
    const a = i * 0.7 + 0.2
    const r = 6.4 + (i % 3) * 1.9
    pot.add(noOutline(turn(at(Math.cos(a) * r, 14.95, Math.sin(a) * r, i % 2 ? cylX(0.6, 1.9, '#8fb36a', 0, 0.1, 0, 6) : cylX(0.62, 1.5, '#f3f0dc', 0, 0.1, 0, 6)), 0, a * 3)))
  }
  for (const i of range(10)) pot.add(noOutline(ball(0.42, '#c8402c', { x: Math.cos(i * 1.9) * (5.6 + (i % 4) * 1.6), y: 14.9, z: Math.sin(i * 1.9) * (5.6 + (i % 4) * 1.6) }, [1.3, 0.8, 0.9], [6, 4])))
  for (const a of [0.9, 3.7]) pot.add(turn(at(Math.cos(a) * 8.4, 14.7, Math.sin(a) * 8.4, cappedTube([[-2, 0.2, 0], [-0.8, 0.5, 0.7], [0.6, 0.2, -0.5], [2, 0.5, 0.3]], 0.42, '#b98068', { seg: 14, radial: 6 })), 0, a))
  // 两耳提环
  for (const s of [-1, 1]) pot.add(cylX(0.9, 1.4, metal, s * 13.6, 13.6, 0, 12), turn(at(s * 14.2, 12.4, 0, torus(1.7, 0.36, metal, {}, PI * 2, [6, 20])), 0, PI / 2))
  pot.rotation.y = 0.35
  g.add(pot)
  // 盘子：青花边
  const plate = (x: number, z: number, r: number) => at(x, 0, z, dish(r, r * 0.6, 1.6, ware, 32), noOutline(torus(r - 0.35, 0.18, blue, { y: 1.52, rx: PI / 2 }, PI * 2, [4, 28])))
  const lamb = plate(13, -8.2, 7.4)
  for (const i of range(9)) {
    const [a, r] = i < 6 ? [(i / 6) * PI * 2, 3.6] : [i * 2.1, 1.3]
    const y = i < 6 ? 1.7 : 3.5
    lamb.add(turn(at(Math.cos(a) * r, y, Math.sin(a) * r, cylX(1.15, 5, '#c9584e', 0, 0, 0, 10), ...[-1, 1].map((s) => noOutline(cylX(0.7, 0.12, '#f2d9cf', s * 2.5, 0, 0, 7))), noOutline(cylX(1.2, 0.7, '#f0d2c6', -0.9, 0, 0, 10)), noOutline(cylX(1.2, 0.4, '#f0d2c6', 1.1, 0, 0, 10))), 0, i < 6 ? -a + PI / 2 : i))
  }
  const veg = plate(14.4, 7.4, 6.2)
  for (const i of range(8)) {
    const a = (i / 8) * PI * 2
    const l = at(0, 0, 0, ball(2.4, i % 2 ? '#d9e3a0' : '#b7cd76', { x: 2.2, y: 0.5 }, [1.1, 0.5, 0.85], [10, 8]), noOutline(ball(1.4, '#f6f3df', { x: 0.7, y: 0.9 }, [1.5, 0.45, 0.5], [6, 5])))
    veg.add(turn(at(Math.cos(a) * 0.9, 1.4 + (i % 2) * 0.7, Math.sin(a) * 0.9, l), 0, -a))
  }
  veg.add(ball(1.7, '#eef0c4', { y: 3.3 }, [1, 0.8, 1], [10, 8]))
  g.add(lamb, veg)
  // 麻酱碗：撒韭菜花、一点红油
  const sauce = at(4.6, 0, 13.4, cup(3.7, 2, 3.6, 0.35, ware, {}, 28), noOutline(torus(3.66, 0.17, blue, { y: 3.3, rx: PI / 2 }, PI * 2, [5, 28])), cyl(3.2, 3, 0.4, '#c79a5e', { y: 2.5 }, 24), noOutline(ball(0.9, '#6f8a3e', { x: -0.8, y: 2.92, z: 0.5 }, [1.2, 0.3, 1], [10, 6])), noOutline(ball(0.8, '#c0392b', { x: 1.1, y: 2.92, z: -0.5 }, [1.2, 0.25, 0.9], [10, 6])))
  g.add(sauce)
  return at(2.1, 0, -0.85, g)
}

// ---------- 海鲜饭：双耳浅铁锅架在藤垫上，黄澄澄的米饭上码着大虾、青口、豌豆和红椒条，柠檬角沿边 ----------

function paella(p: string[]) {
  const [pan, handle, mat] = p
  const g = new THREE.Group()
  g.add(cyl(13.6, 13.6, 0.7, mat, {}, 32), ...[12.9, 10.4].map((r) => noOutline(torus(r, 0.3, shade(mat, -0.08), { y: 0.68, rx: PI / 2 }, PI * 2, [4, 32]))))
  const k = at(0, 0.7, 0, lathe([[0.001, 0], [14.4, 0], [17, 3.8], [17.3, 4.2], [16.8, 4.3], [14.2, 0.6], [0.001, 0.5]], pan, 44))
  for (const s of [-1, 1]) k.add(cappedTube([[s * 16.4, 3.1, -3.4], [s * 18.4, 3.9, -3.2], [s * 20, 4.3, -1.6], [s * 20.2, 4.35, 0], [s * 20, 4.3, 1.6], [s * 18.4, 3.9, 3.2], [s * 16.4, 3.1, 3.4]], 0.62, handle, { seg: 16, radial: 6 }), ...[-3.4, 3.4].map((z) => ball(0.55, STEEL, { x: s * 15.8, y: 3.2, z }, undefined, [8, 6])))
  // 米饭：微微隆起的一整块 + 撒在面上的米粒
  k.add(lathe([[15.7, 2.2], [15.75, 2.75], [12, 3.15], [6, 3.4], [0.001, 3.5]], '#e8b440', 40), cyl(15.4, 14.6, 1.8, '#d99f33', { y: 0.6 }, 40))
  const ry = (r: number) => 3.5 - 0.0032 * r * r
  k.add(noOutline(bakeMeshes(range(70).map((i) => { const a = i * 2.39996; const r = Math.sqrt((i + 0.5) / 70) * 15; return ball(0.34, '#f3cb62', { x: Math.cos(a) * r, y: ry(r) + 0.05, z: Math.sin(a) * r, ry: i }, [1.7, 0.7, 0.8], [4, 3]) }), '#f3cb62')))
  // 大虾：六只围成一圈，尾朝外
  const prawn = () => {
    const q = at(0, 0.7, 0)
    const pts = range(7).map((i): V3 => { const a = -0.5 + (i / 6) * 3.5; return [Math.cos(a) * 2, 0, Math.sin(a) * 2] })
    const w = [0.8, 0.98, 1.02, 0.96, 0.88, 0.76, 0.6]
    pts.forEach((c, i) => q.add(ball(w[i], i % 2 ? '#ec8155' : '#f29a6c', { x: c[0], z: c[2] }, [1.1, 1, 1.1], [7, 5])))
    const e = pts[6]
    q.add(...[-1, 1].map((s) => noOutline(ball(0.7, '#d9583a', { x: e[0] - 0.42, z: e[2] - 0.38 + s * 0.42 }, [1.1, 0.3, 0.5], [6, 4]))), noOutline(ball(0.16, '#2e2420', { x: pts[0][0] + 0.5, y: 0.62, z: pts[0][2] - 0.35 }, undefined, [6, 5])))
    return q
  }
  k.add(...around(6, 8, (_, a) => turn(at(0, ry(8) - 0.05, 0, prawn()), 0, -a + 0.8)))
  // 青口：两片黑壳张开，里面橙色的肉
  const mussel = () => {
    const half = (s: number) => turn(at(0, 0, 0, ball(1.9, '#2f3440', { x: 1.6 }, [1, 0.3, 0.6], [8, 5]), noOutline(ball(1.7, '#a9b3c4', { x: 1.6, y: -s * 0.16 }, [1, 0.28, 0.58], [8, 5]))), 0, 0, s * 0.34)
    return at(0, 0.9, 0, half(1), half(-1), ball(1, '#e59a4e', { x: 1.9 }, [1.2, 0.42, 0.62], [7, 5]))
  }
  k.add(...around(5, 12, (_, a) => turn(at(0, ry(12), 0, mussel()), 0, -a + PI + 0.5), 0.35), ...around(3, 3.2, (_, a) => turn(at(0, ry(3), 0, mussel()), 0, -a + 0.6), 0.9))
  // 红椒条、豌豆、欧芹、柠檬角
  k.add(...range(9).map((i) => { const a = i * 0.72 + 0.1; const r = 5 + (i % 3) * 3.6; return noOutline(turn(at(Math.cos(a) * r, ry(r) + 0.2, Math.sin(a) * r, turn(horn(3.4, 0.42, 0.5, '#c8382c'), 0, 0, PI / 2)), 0, i * 1.3)) }))
  k.add(noOutline(bakeMeshes(range(30).map((i) => { const a = i * 2.1 + 0.5; const r = 2 + ((i * 7) % 12) * 1.05; return ball(0.46, '#7fa84a', { x: Math.cos(a) * r, y: ry(r) + 0.25, z: Math.sin(a) * r }, undefined, [4, 3]) }), '#7fa84a')))
  k.add(...around(4, 14.2, (_, a) => turn(at(0, 3.2, 0, turn(at(0, 0.7, 0, ball(2.1, '#ecc534', {}, [0.62, 0.75, 1.1], [12, 8]), noOutline(ball(1.85, '#f8e79c', { x: -0.32 }, [0.5, 0.74, 1.08], [12, 8]))), 0, 0, 0.5)), 0, -a), 1))
  g.add(k)
  return g
}

// ---------- 奶酪火锅：铁架上一只带柄的陶锅，融化的奶酪冒着泡，下面酒精炉；一圈长叉，旁边面包丁和小腌瓜 ----------

const FD = { x: -7.6 }
function fondue(p: string[]) {
  const [glaze, iron, wood, ware] = p
  const g = new THREE.Group()
  const s = at(FD.x, 0, 0)
  // 垫板、三足架、酒精炉
  s.add(cyl(12, 12, 1.3, wood, {}, 40), torus(7.8, 0.45, iron, { y: 9, rx: PI / 2 }, PI * 2, [7, 36]), torus(9, 0.4, iron, { y: 1.9, rx: PI / 2 }, PI * 2, [7, 36]))
  s.add(...range(3).map((i) => { const a = (i / 3) * PI * 2 + 0.5; const [c, q] = [Math.cos(a), Math.sin(a)]; return at(0, 0, 0, cappedTube([[c * 7.8, 9, q * 7.8], [c * 8.2, 5.6, q * 8.2], [c * 9.6, 2.6, q * 9.6], [c * 10, 1.7, q * 10]], 0.45, iron, { seg: 14, radial: 7 })) }))
  s.add(cyl(3.4, 3.8, 2.4, STEEL, { y: 1.2 }, 24), cyl(2.7, 2.7, 0.5, shade(STEEL, -0.14), { y: 3.5 }, 20), cylX(0.4, 4.4, iron, 5.4, 2.6, 0, 8), cyl(1.5, 1.5, 0.4, iron, { y: 3.85 }, 16))
  // 锅：圆肚带柄
  s.add(lathe([[0.001, 9.2], [7.2, 9.2], [9, 10.4], [9.8, 12.8], [9.4, 15.2], [9, 16], [8.4, 16], [8.7, 14.8], [9, 12.8], [8.2, 11], [0.001, 10.4]], glaze, 40), torus(9.35, 0.2, shade(glaze, 0.16), { y: 15.3, rx: PI / 2 }, PI * 2, [5, 36]))
  s.add(turn(at(0, 13.6, 0, cappedTube([[9, 0, 0], [12, 0.7, 0], [15.4, 1.5, 0]], 1.15, glaze, { seg: 12, radial: 10 })), 0, 2.5))
  s.add(cyl(8.62, 8.8, 2.2, '#f2c95a', { y: 12.4 }, 32), ...range(9).map((i) => noOutline(ball(0.5 + (i % 3) * 0.2, '#f9de8c', { x: Math.cos(i * 2.4) * (1.4 + i * 0.62), y: 14.6, z: Math.sin(i * 2.4) * (1.4 + i * 0.62) }, [1.3, 0.4, 1.3], [10, 6]))))
  // 叉子：木柄搭在锅沿，头扎着面包丁没进奶酪里
  for (const [i, a] of [-0.5, 0.35, 1.25].entries()) {
    const [c, q] = [Math.cos(a), Math.sin(a)]
    const P = (t: number): V3 => [c * (3.4 + t * 5.8), 14.4 + t * 2.1, q * (3.4 + t * 5.8)]
    s.add(rod3(P(0), P(1.75), 0.24, STEEL, 6), rod3(P(1.65), P(2.7), 0.58, i === 1 ? wood : iron, 8), at(c * 3.4, 14.2, q * 3.4, turn(rbox(1.9, 1.7, 1.9, '#e0ae66', { y: -0.4 }, 0.4), 0.1, a)))
  }
  g.add(s)
  // 面包丁篮：竹编浅碗
  const b = at(13.6, 0, -5.6, dish(6.4, 3.8, 3.4, wood, 30), ...[1.2, 2.1, 3].map((y) => noOutline(torus(3.9 + y * 0.77, 0.24, shade(wood, -0.1), { y, rx: PI / 2 }, PI * 2, [5, 30]))))
  for (const i of range(15)) {
    const [r, y] = i < 8 ? [3.1, 1.2] : i < 13 ? [1.7, 2.8] : [0.6, 4.2]
    const a = i * (i < 8 ? PI / 4 : 1.26) + (i < 8 ? 0 : 0.4)
    b.add(turn(at(Math.cos(a) * r, y, Math.sin(a) * r, rbox(2.1, 1.9, 2.1, ['#f3deb0', '#ecd09a', '#d9a25a'][i % 3], {}, 0.4)), 0, i * 0.9))
  }
  g.add(b)
  // 小碟：腌瓜和珍珠洋葱
  const d = at(13, 0, 7.4, dish(5, 3, 1.7, ware, 28))
  for (const [x, z, a, k] of [[-1.6, -0.8, 0.3, 0], [0.4, -1.8, 1.1, 0], [-0.4, 1.4, -0.4, 0], [1.9, 0.6, 1.4, 0], [2.3, -1.6, 0, 1], [-2.2, 1.7, 0, 1], [1.5, 2.4, 0, 1], [0.1, -0.1, 0, 2]]) d.add(k ? ball(0.8, '#f4eedd', { x, y: k > 1 ? 2.3 : 1.35, z }, [1, 0.9, 1], [10, 8]) : turn(at(x, 1.25, z, cappedTube([[-1.4, 0, 0], [0, 0.12, 0.25], [1.4, 0, 0]], 0.66, '#7d9443', { seg: 8, radial: 8 })), 0, a))
  g.add(d)
  return g
}

// ---------- 石臼鳄梨酱：三足火山石臼盛着鳄梨酱，石杵斜靠着；编织盘里堆玉米片，青柠、小番茄和辣椒 ----------

function molcajete(p: string[]) {
  const [stone, weave, stripe, wood] = p
  const g = new THREE.Group()
  g.add(at(0, 0, 0, board(40, 25, 1.4, wood)))
  const m = at(-9.6, 1.4, -0.6)
  m.add(lathe([[0.001, 2.6], [4.4, 2.6], [8, 4.8], [9.8, 8.6], [10, 10.2], [9.6, 10.7], [8.6, 10.5], [7.6, 8], [4, 5.6], [0.001, 5.2]], stone, 32))
  m.add(...around(3, 5.6, (_, a) => turn(at(0, 0, 0, lathe([[0.001, 0], [1.5, 0], [1.9, 1], [2.2, 4.4], [0.001, 4.4]], stone, 12)), 0, -a), PI / 2))
  // 石头的气孔
  m.add(noOutline(bakeMeshes(range(34).map((i) => { const a = i * 2.39996; const t = (i % 7) / 7; const y = 5 + t * 4.8; const r = 8 + (y - 4.8) * 0.474; return ball(0.34, shade(stone, -0.12), { x: Math.cos(a) * (r - 0.1), y, z: Math.sin(a) * (r - 0.1) }, undefined, [6, 5]) }), shade(stone, -0.12))))
  // 鳄梨酱：起伏的一团，番茄丁、洋葱丁、香菜
  m.add(cyl(8.3, 7, 2.6, '#a9b956', { y: 6.8 }, 28), ...range(9).map((i) => ball(2.2, i % 2 ? '#b7c765' : '#9fb04c', { x: Math.cos(i * 0.7) * (i ? 4.4 : 0), y: 9.3, z: Math.sin(i * 0.7) * (i ? 4.4 : 0) }, [1.3, 0.55, 1.2], [12, 8])))
  for (const i of range(16)) { const a = i * 2.4; const r = 1 + (i % 5) * 1.2; m.add(noOutline(turn(at(Math.cos(a) * r, 10.05, Math.sin(a) * r, rbox(0.8, 0.6, 0.8, ['#c8402c', '#f4eedd', '#4f7f3a'][i % 3], {}, 0.2)), 0.2, i))) }
  m.add(turn(at(4, 9.8, -2.4, lathe([[0.001, 0], [1.7, 0.3], [2.1, 1.6], [1.8, 4], [1.4, 7], [1.5, 8.2], [0.001, 8.8]], shade(stone, 0.05), 16)), -0.45, 0, -0.75))
  g.add(m)
  // 玉米片：编织浅盘，三角片一层层插着
  const b = at(9.8, 1.4, -2.6, dish(8.2, 5, 3, weave, 32), ...[0.9, 1.8, 2.7].map((y, i) => noOutline(torus(5.4 + y * 1.05, 0.26, i === 1 ? stripe : shade(weave, -0.07), { y, rx: PI / 2 }, PI * 2, [5, 32]))))
  const chip = (c: string) => {
    const s = new THREE.Shape([[-2.3, -1.6], [2.3, -1.6], [0.35, 2.3], [-0.35, 2.3]].map(([x, y]) => new THREE.Vector2(x, y)))
    return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }).translate(0, 0, -0.12), c)
  }
  b.add(ball(5.4, '#d9a441', { y: 1.4 }, [1, 0.42, 1], [18, 10]))
  for (const i of range(24)) {
    const ring = i < 11 ? 0 : i < 19 ? 1 : 2
    const a = [i / 11, (i - 11) / 8, (i - 19) / 5][ring] * PI * 2 + ring * 0.4
    const r = [4.7, 3, 1.2][ring]
    b.add(turn(at(Math.cos(a) * r, [3.3, 3.9, 4.5][ring], Math.sin(a) * r, turn(chip(['#e8b85a', '#deaa48', '#f0c873'][i % 3]), -PI / 2 + 0.55 + (i % 3) * 0.14, 0, (i % 5) * 0.5)), 0, -a + PI / 2))
  }
  g.add(b)
  // 青柠角、小番茄、青辣椒
  const lime = (x: number, z: number, a: number) => turn(at(x, 1.4, z, ball(1.9, '#7fa63c', { y: 1.1 }, [1, 0.62, 1], [14, 10]), noOutline(cyl(1.62, 1.62, 0.14, '#d8e6a0', { y: 2.2 }, 18)), noOutline(cyl(0.3, 0.3, 0.06, '#f3f6dc', { y: 2.33 }, 8)), ...range(6).map((i) => noOutline(turn(at(0, 2.36, 0, box(1.4, 0.04, 0.12, '#f3f6dc', { x: 0.75 })), 0, (i / 6) * PI * 2)))), 0, a)
  g.add(lime(4.8, 8.8, 0.3), lime(9.6, 9.2, 1), ball(1.4, '#cf4632', { x: 14.2, y: 2.75, z: 8.6 }, undefined, [14, 10]), noOutline(ball(0.5, '#5f8440', { x: 14.2, y: 4.1, z: 8.6 }, [1.3, 0.3, 1.3], [8, 6])))
  g.add(turn(at(-0.6, 2.2, 10.2, cappedTube([[-3, 0, 0], [-1, 0, 0.5], [1.4, 0, 0.4], [3, 0, -0.4]], 0.8, '#4f8a3f', { seg: 14, radial: 8 }), cappedTube([[-3, 0, 0], [-4, 0.3, -0.2], [-4.7, 0.8, -0.2]], 0.24, '#7d9a5a', { seg: 8, radial: 5 })), 0, -0.1))
  return g
}

// ---------- 茶炊：黄铜瓮形茶炊带龙头和木提手，顶上坐着小茶壶；旁边一只带金属杯托的玻璃茶杯、一碟方糖 ----------

const SV = { x: -6 }
function samovar(p: string[]) {
  const [metal, ware, accent, wood] = p
  const g = new THREE.Group()
  const dk = shade(metal, -0.14)
  g.add(at(0, 0, 0, lathe([[0.001, 0], [17.4, 0], [18.4, 0.8], [18.4, 1.4], [18, 1.6], [17.2, 0.8], [0.001, 0.7]], metal, 44)))
  const s = at(SV.x, 0.7, -2)
  // 方座四只球脚、束腰、瓮身、肩、冠圈
  s.add(...[-1, 1].flatMap((a) => [-1, 1].map((b) => ball(1.1, metal, { x: a * 4.4, y: 1, z: b * 4.4 }, undefined, [12, 8]))), rbox(11, 1.8, 11, metal, { y: 1.6 }, 0.6))
  s.add(lathe([[0.001, 3.3], [4.6, 3.3], [3.6, 4.6], [3.2, 6], [4.4, 7.4], [7.6, 10.2], [9.2, 14.6], [9.4, 19], [8.6, 22.4], [8.9, 23], [8.7, 23.8], [6, 25], [4.4, 25.6], [4.2, 27.4], [4.9, 28.4], [4.9, 29], [0.001, 29]], metal, 32))
  s.add(...[[9.34, 16.8], [9.42, 18.2]].map(([r, y]) => noOutline(torus(r, 0.2, dk, { y, rx: PI / 2 }, PI * 2, [4, 32]))))
  // 瓮身竖棱
  s.add(...range(16).map((i) => { const a = (i / 16) * PI * 2; const [c, q] = [Math.cos(a), Math.sin(a)]; return noOutline(cappedTube([[c * 5.2, 8, q * 5.2], [c * 7.7, 10.3, q * 7.7], [c * 9.1, 14.2, q * 9.1], [c * 9.32, 16.4, q * 9.32]], 0.24, dk, { seg: 6, radial: 4, caps: false })) }))
  // 两侧提手：铜臂夹木握把
  for (const k of [-1, 1]) s.add(cappedTube([[k * 8.4, 21.6, 0], [k * 10.6, 22.6, 0], [k * 11.6, 21, 0]], 0.5, metal, { seg: 12, radial: 8 }), cappedTube([[k * 9.2, 16.6, 0], [k * 11, 16.2, 0], [k * 11.6, 17.4, 0]], 0.5, metal, { seg: 12, radial: 8 }), cyl(0.95, 0.95, 4, wood, { x: k * 11.6, y: 17.3 }, 12))
  // 龙头：横管、下弯嘴、花瓣旋钮
  s.add(cylZ(1, 5.4, metal, 0, 10.4, 10, 14), cylZ(1.7, 0.6, metal, 0, 10.4, 8.6, 16), cyl(0.95, 0.7, 2.6, metal, { y: 7.9, z: 12.2 }, 12), ball(1.05, metal, { y: 10.4, z: 12.5 }, undefined, [12, 8]), cyl(0.45, 0.45, 2, metal, { y: 11, z: 11 }, 8), torus(1.1, 0.36, metal, { y: 13.8, z: 11 }, PI * 2, [6, 18]))
  // 顶上的茶壶
  const t = at(0, 29, 0, lathe([[0.001, 0], [3.4, 0], [5.2, 1.6], [5.8, 4], [5, 6.6], [3.2, 7.8], [3.4, 8.2], [2.6, 9.2], [0.8, 9.9], [0.6, 10.4], [1.1, 11.2], [0.7, 12], [0.001, 12.2]], ware, 28), noOutline(torus(5.78, 0.22, accent, { y: 4, rx: PI / 2 }, PI * 2, [4, 28])), noOutline(torus(3.4, 0.2, accent, { y: 8, rx: PI / 2 }, PI * 2, [5, 28])))
  t.add(...range(8).map((i) => noOutline(ball(0.62, accent, { x: Math.cos((i / 8) * PI * 2) * 5.42, y: 5.4, z: Math.sin((i / 8) * PI * 2) * 5.42 }, undefined, [8, 6]))))
  t.add(cappedTube([[5, 3, 0], [7.2, 4, 0], [8, 6.2, 0], [9.2, 7.6, 0]], 0.85, ware, { seg: 16, radial: 8 }), cappedTube([[-4.6, 6.6, 0], [-7.4, 7, 0], [-8.4, 4.8, 0], [-7.2, 2.6, 0], [-5.2, 2.4, 0]], 0.55, ware, { seg: 20, radial: 8 }))
  t.rotation.y = 0.5
  s.add(t)
  g.add(s)
  // 玻璃茶杯 + 金属杯托 + 小碟
  const c = at(10.6, 0.7, 2.4, dish(4.6, 2.8, 1, ware, 28), lathe([[0.001, 0.6], [2.8, 0.6], [3.1, 1], [3.1, 5.6], [2.8, 5.6], [2.8, 1.2], [0.001, 1.1]], metal, 28), cyl(2.42, 2.42, 7.2, '#a5521f', { y: 1.2 }, 24))
  c.add(glassJar([[0.001, 1.1], [2.7, 1.1], [2.72, 9.8], [2.46, 9.8], [2.44, 1.3], [0.001, 1.3]], 24, 0.36), noOutline(ghost(torus(2.6, 0.14, C.glass, { y: 9.8, rx: PI / 2 }, PI * 2, [5, 28]), '#8fb7c9', 0.85)), cappedTube([[3, 5.2, 0], [5, 5.4, 0], [5.6, 3.6, 0], [4.8, 2, 0], [3, 1.8, 0]], 0.38, metal, { seg: 20, radial: 7 }), noOutline(turn(at(0.6, 8.3, 0.4, cylZ(1.6, 0.3, '#eec93f', 0, 0, 0, 14)), -1.35)))
  c.add(...[2.2, 4.8].map((y) => noOutline(torus(3.12, 0.16, dk, { y, rx: PI / 2 }, PI * 2, [5, 28]))))
  g.add(c)
  const sug = at(4.4, 0.7, 11, dish(4, 2.4, 1.6, ware, 26), noOutline(torus(3.75, 0.17, accent, { y: 1.5, rx: PI / 2 }, PI * 2, [5, 28])))
  for (const [x, y, z, a] of [[-1.3, 0.55, -0.6, 0.2], [0.7, 0.55, -1, -0.4], [-0.4, 0.55, 1.2, 0.7], [1.5, 0.55, 0.8, 0.1], [0.1, 1.95, -0.1, 0.5]]) sug.add(turn(at(x, y, z, rbox(1.5, 1.4, 1.5, '#fbf7ee', {}, 0.3)), 0, a))
  g.add(sug)
  return g
}

// ---------- 素材表 ----------

const TAGINE_PALS: Pal[] = [
  ['retro', ['#c8643a', '#f1e2c2', '#a9603c', R.caramel]],
  ['classic', ['#f1ead9', '#3f6a94', '#b5744c', CL.walnut]],
  ['retro', [R.teal, '#f1e2c2', '#a9603c', '#8a5430']],
  ['farmhouse', [F.butter, '#a5532f', '#b5744c', F.oak]],
]
const TURK_PALS: Pal[] = [
  ['retro', [COPPER, '#fbf5e6', R.teal, '#7a4526']],
  ['classic', [CL.gold, '#f7f3ea', CL.wine, CL.walnut]],
  ['classic', ['#b9bdc1', '#f7f3ea', CL.navy, '#6a4632']],
  ['retro', ['#b5673f', '#e7d9b8', R.red, '#8a5430']],
]
const BRAID_PALS: Pal[] = [
  ['farmhouse', [F.oak, F.iron, '#cbb48a']],
  ['farmhouse', [F.white, F.iron, '#b99c6b']],
  ['retro', ['#8a5430', '#8a6a3a', '#d8c08c']],
  ['nordic', [N.oakL, N.gray, '#cbb48a']],
]
const JAR_PALS: Pal[] = [
  ['nordic', [N.oak, '#e08a4a', '#fbf7ee']],
  ['farmhouse', ['#a97a4c', F.barn, F.linen]],
  ['modern', [M.walnut, M.char, M.white]],
  ['retro', [R.caramel, R.mustard, R.cream]],
]
const BANN_PALS: Pal[] = [
  ['farmhouse', ['#d3ab6c', F.linen, F.oak, F.navy]],
  ['nordic', ['#dcbd87', N.blue, N.oakL, N.gray]],
  ['retro', ['#c79a58', R.cream, R.caramel, R.red]],
  ['modern', ['#cfa972', M.light, M.walnut, M.char]],
]
const HOTPOT_PALS: Pal[] = [
  ['chinese', [COPPER, '#f7f5ee', '#3a5a92']],
  ['chinese', ['#c9a25a', CN.ivory, CN.lacquer]],
  ['chinese', ['#8f6a52', CN.celadon, '#5e7f72']],
  ['modern', ['#b9bdc1', M.white, M.char]],
]
const PAELLA_PALS: Pal[] = [
  ['retro', ['#4a4b4f', R.red, '#cda66a']],
  ['farmhouse', ['#3c3a38', F.iron, F.oak]],
  ['modern', [STEEL, '#8a8d93', M.walnut]],
  ['classic', ['#2f4a63', CL.gold, CL.walnut]],
]
const FONDUE_PALS: Pal[] = [
  ['retro', [R.red, IRON, R.caramel, R.cream]],
  ['nordic', [N.blue, '#5b5f66', N.oak, N.white]],
  ['farmhouse', [F.white, F.iron, F.oak, F.linen]],
  ['classic', ['#7a4a30', '#8a6a3a', CL.walnut, CL.ivory]],
]
const MOLCA_PALS: Pal[] = [
  ['retro', ['#5d5f63', '#d8b06a', R.red, R.caramel]],
  ['industrial', ['#4c4d50', '#b98a4e', I.rust, I.walnut]],
  ['farmhouse', ['#7d7b76', F.linen, F.navy, F.oak]],
  ['nordic', ['#8d9094', N.oakL, N.sage, N.oak]],
]
const SAMOVAR_PALS: Pal[] = [
  ['classic', [CL.gold, '#f7f3ea', CL.navy, '#6a4632']],
  ['classic', ['#c3c7cc', '#f7f3ea', CL.wine, '#3f332c']],
  ['retro', [COPPER, R.cream, R.red, '#7a4526']],
  ['classic', ['#b98f4a', CL.sage, CL.ivory, CL.walnut]],
]

const HOTPOT_FX: Fx[] = [{ kind: 'steam', x: -8.3, y: 15.4, z: 6.2, scale: 1.1, height: 22 }]

export const STREET_KITCHEN: AssetDef[] = [
  define('sk-tagine', '塔吉锅', 'kitchenware', [40.8, 28.8, 28.6], TAGINE_PALS, fitBuild(tagine), { ...PROP, type: 'cookware', tags: ['kitchenware', 'spot-counter', 'hobby:cooking', 'spot-table'], mats: ['ceramic', 'ceramic', 'stone', 'wood'] }),
  define('sk-turkish-coffee', '土耳其咖啡壶套', 'tabletop', [36.2, 34, 14.9], TURK_PALS, fitBuild(turkishCoffee), { ...PROP, type: 'coffee-gear', tags: ['tableware', 'hobby:coffee', 'curio-ok', 'spot-shelf'], mats: ['metal', 'ceramic', 'ceramic', 'wood'] }),
  define('sk-garlic-braid', '辣椒串与蒜辫', 'kitchenware', [48, BR.d, 53], BRAID_PALS, garlicBraid, { type: 'decor', tags: ['kitchenware'], mount: BR.mount, mats: ['wood', 'metal', 'fabric'] }),
  define('sk-ferment-jars', '发酵玻璃罐', 'kitchenware', [42, 17, 21], JAR_PALS, fitBuild(fermentJars), { ...PROP, type: 'food', tags: ['kitchenware', 'pantry-ok', 'spot-counter', 'hobby:cooking'], mats: ['wood', 'plastic', 'paper'] }),
  define('sk-banneton', '面包发酵篮', 'kitchenware', [48.4, 27, 9.5], BANN_PALS, fitBuild(banneton), { ...PROP, type: 'kitchenware', tags: ['food', 'spot-counter', 'hobby:cooking'], mats: ['wood', 'fabric', 'wood', 'plastic'] }),
  define('sk-copper-hotpot', '涮肉铜锅', 'tabletop', [45.4, 32.9, 26.4], HOTPOT_PALS, copperHotpot, { ...PROP, type: 'cookware', tags: ['food', 'spot-table'], mats: ['metal', 'ceramic', 'ceramic'], fx: HOTPOT_FX }),
  define('sk-paella', '海鲜饭', 'tabletop', [41.6, 34.6, 6.4], PAELLA_PALS, fitBuild(paella), { ...PROP, type: 'food', tags: ['tableware', 'spot-table'], mats: ['metal', 'metal', 'wood'] }),
  define('sk-fondue', '奶酪火锅', 'tabletop', [41.2, 30.4, 20.6], FONDUE_PALS, fitBuild(fondue), { ...PROP, type: 'cookware', tags: ['food', 'spot-table'], mats: ['ceramic', 'metal', 'wood', 'ceramic'] }),
  define('sk-molcajete', '石臼鳄梨酱', 'tabletop', [40, 25, 17.7], MOLCA_PALS, fitBuild(molcajete), { ...PROP, type: 'food', tags: ['kitchenware', 'spot-table'], mats: ['stone', 'fabric', 'fabric', 'wood'] }),
  define('sk-samovar', '茶炊', 'kitchenware', [37, 36.8, 42], SAMOVAR_PALS, fitBuild(samovar), { ...PROP, type: 'tea-set', tags: ['kettle', 'spot-shelf', 'curio-ok', 'spot-table'], mats: ['metal', 'ceramic', 'ceramic', 'wood'] }),
]
