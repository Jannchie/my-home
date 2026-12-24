// 居家办公和爱好的大件、成套件（oh- 前缀）：升降工作车、四斗文件柜、播客录音桌、直播背景架、观鸟镜……
// 约定见 kit.ts 开头。落地件靠墙的背面在 -d/2；柜子的把手伸到前面，用 packkit 的 fronted()。

import * as THREE from 'three'
import { ball, box, cup, cyl, rbox, shade, torus } from '../toon'
import { rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { PI, bakeMeshes, cappedTube, cylX, cylZ, fitBuild, lathe, lit, mesh, noOutline, rod3, tube, type V2, type V3 } from '../geo'
import { hollow, swingDoor, trayBoxLevel, trayDrawer, type Tray } from '../cabinetKit'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, M, N, R, define, fronted, type Pal } from '../packkit'

const STEEL = '#c3c7cc'
const DARK = '#3d3f44'
const PAPER = '#f6f1e4'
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
/** 双轮脚轮：原点在地面，顶在 h；轮子朝 a 方向 */
function caster(x: number, z: number, h: number, metal: string, a = 0) {
  return turn(at(x, 0, z, ...[-1, 1].map((s) => cylX(2.6, 1.6, DARK, s * 1.3, 2.6, 0.6, 18)), cylX(0.7, 4.6, metal, 0, 2.6, 0.6, 10), rbox(1.2, h - 2.4, 3, metal, { y: 2, z: 0.2 }, 0.3), cyl(1.1, 1.1, 1, metal, { y: h - 0.8 }, 12)), 0, a)
}
/** 三脚架的一条腿：上节、锁扣、下节、胶脚；从 hub（半径 r0、高 y1）撑到地面半径 R */
function tripodLeg(a: number, r0: number, y1: number, R: number, color: string, lock: string, k = 1) {
  const p = (t: number): V3 => {
    const r = r0 + (R - r0) * t
    return [Math.cos(a) * r, y1 + (1.2 - y1) * t, Math.sin(a) * r]
  }
  return [rod3(p(0), p(0.54), 1.35 * k, color, 12), rod3(p(0.5), p(0.56), 1.75 * k, lock, 12), rod3(p(0.54), p(0.99), 0.95 * k, shade(color, 0.08), 12), ball(1.3 * k, DARK, { x: p(1)[0], y: 1.25 * k, z: p(1)[2] }, undefined, [12, 8])]
}
/** 长条布 / 纸：侧视轮廓中线 [z, y]，厚 t，沿 x 宽 w */
function ribbon(line: V2[], w: number, t: number, color: string) {
  const n = line.length
  const nor = line.map((_, i): V2 => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(n - 1, i + 1)]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
  })
  const side = (s: number) => line.map(([z, y], i): V2 => [z + (nor[i][0] * s * t) / 2, y + (nor[i][1] * s * t) / 2])
  const sh = new THREE.Shape([...side(1), ...side(-1).reverse()].map(([z, y]) => new THREE.Vector2(z, y)))
  return mesh(new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(-PI / 2), color)
}

// ---------- 升降工作车：单立柱、H 形底盘四只脚轮；台面上一台笔记本，前沿一道挡条，立柱上挂毛毡袋 ----------

const SC = { w: 70, d: 46, top: 104, zc: -8 }
function sitCart(p: string[]) {
  const [wood, metal, felt] = p
  const g = new THREE.Group()
  const { zc } = SC
  // 底盘：两只长脚一根横梁，四角脚轮
  for (const s of [-1, 1]) {
    g.add(rbox(4.6, 3, SC.d - 4, metal, { x: s * 27, y: 6 }, 0.8))
    for (const k of [-1, 1]) g.add(caster(s * 27, k * 17.6, 6.4, STEEL, s * k * 0.5))
  }
  g.add(rbox(50.6, 3, 8, metal, { y: 6, z: zc }, 0.8), rbox(16, 1.2, 12, metal, { y: 8.8, z: zc }, 0.4))
  // 立柱：外套管、内升降管、锁紧环，顶上一块托板
  g.add(rbox(8.4, 48, 6.4, metal, { y: 9.6, z: zc }, 1), rbox(9.2, 2.4, 7.2, shade(metal, -0.08), { y: 56, z: zc }, 0.5), rbox(6.4, 45, 4.4, STEEL, { y: 55, z: zc }, 0.8))
  g.add(rbox(38, 1.4, 5, metal, { y: 99.6, z: zc }, 0.3), rbox(9, 1.6, 30, metal, { y: 99.4, z: zc + 6 }, 0.4))
  // 升降手柄
  g.add(cylX(0.5, 12, STEEL, 9, 98.8, 12, 10), rbox(6, 1.4, 2.4, DARK, { x: 17, y: 98.1, z: 12 }, 0.5), rbox(3, 2.4, 3, metal, { x: 3.4, y: 97.7, z: 12 }, 0.4))
  // 台面 + 前沿挡条
  g.add(rbox(SC.w, 2.8, SC.d, wood, { y: SC.top - 2.8 }, 1), rbox(36, 1.3, 1, metal, { x: -11, y: SC.top - 0.1, z: SC.d / 2 - 2 }, 0.3))
  // 毛毡袋：绕立柱挂在前面，插着两本册子
  const fz = zc + 3.2
  const y = 58
  g.add(tagMat(at(0, y, fz, rbox(24, 24, 0.8, felt, { z: 0.6 }, 0.3), rbox(24, 15, 0.8, shade(felt, 0.04), { z: 6 }, 0.3), rbox(24, 0.8, 5.6, felt, { z: 3.3 }, 0.3), ...[-1, 1].map((s) => rbox(0.8, 15, 5.6, felt, { x: s * 11.6, z: 3.3 }, 0.3))), 'fabric'))
  g.add(rbox(12, 1.6, 7, metal, { y: y + 21, z: zc + 0.4 }, 0.3))
  g.add(rbox(15, 20, 1.4, wood, { x: -2.4, y: y + 0.8, z: fz + 2 }, 0.3), rbox(14.4, 19.6, 1, PAPER, { x: -2.2, y: y + 0.9, z: fz + 2.1 }, 0.1), rbox(12, 17.4, 1.2, metal, { x: 3.4, y: y + 0.8, z: fz + 4 }, 0.3))
  // 笔记本：机身、键盘、触摸板，屏幕往后仰
  const lap = at(-11, SC.top, 2)
  lap.add(rbox(32, 1.5, 22, STEEL, {}, 0.5), rbox(28, 0.3, 9.6, DARK, { y: 1.35, z: -3.4 }, 0.1), rbox(10, 0.2, 6.2, shade(STEEL, -0.08), { y: 1.42, z: 6 }, 0.05))
  lap.add(bakeMeshes(range(4).flatMap((r) => range(13).map((c) => box(1.7, 0.2, 1.8, '#6a6d74', { x: (c - 6) * 2.08, y: 1.62, z: -6.7 + r * 2.2 }))), '#6a6d74'))
  const scr = at(0, 1.2, -10.4, rbox(32, 21, 0.9, STEEL, {}, 0.4), rbox(30.6, 19.4, 0.3, DARK, { y: 0.9, z: 0.42 }, 0.1), lit(rbox(29.4, 18, 0.2, '#e9eef2', { y: 1.6, z: 0.56 }, 0.05), '#e9eef2', 0.5))
  const ui = (w: number, h: number, x: number, yy: number, c: string) => noOutline(box(w, h, 0.12, c, { x, y: yy, z: 0.7 }))
  scr.add(ui(5.4, 18, -12, 1.6, '#4d5b6b'), ui(18, 1.4, 1.4, 16, felt), ui(9.6, 7.6, -3, 6.6, '#c7d3dd'), ...range(5).map((i) => ui([8, 6.4, 7.4, 5, 7][i], 0.8, 7.6 - (8 - [8, 6.4, 7.4, 5, 7][i]) / 2, 13.2 - i * 1.6, '#9aa8b4')), ui(18, 0.9, 1.4, 4, '#b8c4ce'))
  lap.add(cylX(0.6, 26, DARK, 0, 1.3, -10.4, 10), turn(scr, -0.3))
  g.add(lap)
  return g
}

// ---------- 四斗文件柜：上两斗挂着彩签文件夹，每斗一只标签框、一道横拉手，顶边一把锁 ----------

const FT = { w: 46, d: 58, h: 132, base: 5, fh: 30.4, fd: 1.8 }
const ftY = (i: number) => FT.base + 1.6 + i * 31.1
const ftTray = (i: number): Tray => [-FT.w / 2 + 2.6, FT.w / 2 - 2.6, ftY(i) + 1.4, 24, FT.d / 2 - FT.fd, 50]
function fileTower(p: string[]) {
  const [front, body, metal] = p
  const g = new THREE.Group()
  const z1 = FT.d / 2
  g.add(rbox(FT.w - 3, FT.base + 0.4, FT.d - 7, shade(body, -0.12), { z: -1.5 }, 0.3))
  g.add(hollow(FT.w, FT.h - FT.base, FT.d - FT.fd, body, { y: FT.base, z: -FT.fd / 2 }, 1.4))
  for (const i of [1, 2, 3]) g.add(rbox(FT.w - 2.6, 1.4, FT.d - 3.8, body, { y: ftY(i) - 0.5, z: 0.1 }, 0.1))
  // 背面压出的加强筋、侧面一道浅槽
  g.add(...[40, 92].map((y) => rbox(FT.w - 10, 3, 0.4, shade(body, -0.05), { y, z: -z1 + 0.1 }, 0.15)))
  const tabs = [metal, '#d98b5f', '#8fae8b', '#e3c06a', '#7f9fbd']
  for (const i of range(4)) {
    const y = ftY(i)
    const face: THREE.Object3D[] = [rbox(FT.w - 1.6, FT.fh, FT.fd, front, { y, z: z1 - FT.fd / 2 }, 0.5)]
    // 标签框 + 纸签，下面一道折边横拉手
    face.push(rbox(10, 5, 0.5, metal, { y: y + 20.4, z: z1 + 0.15 }, 0.15), rbox(8.6, 3.6, 0.3, PAPER, { y: y + 21.1, z: z1 + 0.35 }, 0.08), noOutline(box(5.4, 0.5, 0.1, '#8a8478', { y: y + 22.9, z: z1 + 0.52 })), noOutline(box(3.6, 0.4, 0.1, '#8a8478', { x: -0.9, y: y + 21.9, z: z1 + 0.52 })))
    face.push(rbox(16, 1.2, 2.4, metal, { y: y + 16, z: z1 + 1 }, 0.4), rbox(16, 2.4, 0.7, metal, { y: y + 14, z: z1 + 1.85 }, 0.3))
    const d = trayDrawer(face, ftTray(i), shade(body, 0.05))
    if (i > 1) {
      // 挂钩文件夹：两道导轨，牛皮纸夹一片片往后排，彩色标签错开
      const box0 = d.children[d.children.length - 1]
      const [x0, x1, ty, , tz] = ftTray(i)
      for (const s of [x0 + 1.4, x1 - 1.4]) box0.add(rbox(0.8, 0.8, 48.6, STEEL, { x: s, y: ty + 21.6, z: tz - 25 }, 0.2))
      for (const k of range(9)) {
        const z = tz - 4 - k * 5
        const c = shade('#d8b98a', (k % 3) * -0.03)
        box0.add(turn(at(0, ty + 1, z, rbox(x1 - x0 - 3.6, 21, 0.9, c, {}, 0.2), rbox(x1 - x0 - 5, 19.6, 0.7, PAPER, { y: 0.8, z: -0.5 }, 0.1), rbox(6, 2.6, 0.5, tabs[k % 5], { x: -12 + (k % 4) * 8, y: 20.6 }, 0.15)), -0.05))
      }
    }
    g.add(d)
  }
  // 锁芯
  g.add(cylZ(1, 0.6, STEEL, FT.w / 2 - 4.4, FT.h - 2.6, z1 - FT.fd + 0.1, 16))
  return g
}
const FT_SURFS: SurfaceDef[] = [0, 1].map((i) => trayBoxLevel(...ftTray(i)))

// ---------- 播客录音桌：桌后立一道吸音屏，两支悬臂话筒对着两个座位，中间调音台，两副监听耳机挂在桌侧 ----------

const PD = { w: 140, d: 66, top: 74, screen: 128 }
/** 横放的播音话筒：机身、金属网头、防喷罩，朝 +z；原点在机身中间 */
function podMic(body: string, foam: string) {
  return [cylZ(2.5, 11, body, 0, 0, -2, 20), cylZ(2.65, 0.8, STEEL, 0, 0, 0.6, 20), cylZ(1.4, 1.6, DARK, 0, 0, -8, 14), tagMat(ball(3.7, foam, { z: 5.6 }, [1, 1, 1.12], [20, 14]), 'fabric')]
}
function podcastDesk(p: string[]) {
  const [wood, metal, felt, accent] = p
  const g = new THREE.Group()
  const { w, d, top } = PD
  // 桌面、两副梯形桌腿、后横梁
  g.add(rbox(w, 3.2, d, wood, { y: top - 3.2 }, 0.8))
  for (const s of [-1, 1]) {
    const x = s * 58
    g.add(rbox(5, 2.4, d - 6, metal, { x, y: top - 5.5 }, 0.5), rbox(5, 3, d - 4, metal, { x, y: 0.6 }, 0.8), ...[-1, 1].map((k) => rod3([x, 2.6, k * 24], [x, top - 4.4, k * 15], 1.9, metal, 12)), ...[-1, 1].map((k) => cyl(2, 2, 0.8, DARK, { x, z: k * 26 }, 14)))
  }
  g.add(rbox(114, 7, 2, metal, { y: 60, z: -15.6 }, 0.5))
  // 吸音屏：毛毡面板夹在两根立柱里，压出斜格，背面同样包布
  const zs = -d / 2 + 2.8
  const ph = PD.screen - top - 2
  g.add(tagMat(rbox(w - 8, ph, 3, felt, { y: top + 0.6, z: zs }, 1), 'fabric'))
  for (const s of [-1, 1]) g.add(rbox(3, PD.screen - top + 9, 4.6, metal, { x: s * (w / 2 - 2.5), y: top - 9, z: zs }, 0.7))
  g.add(rbox(w - 5, 2, 4, metal, { y: PD.screen - 2, z: zs }, 0.6))
  const tile = (x: number, y: number, k: number, back: boolean) => tagMat(rbox(19.4, 14.6, 1.8, [felt, shade(felt, 0.05), accent, shade(felt, -0.05)][k], { x, y, z: zs + (back ? -1.4 : 1.6) }, 0.7), 'fabric')
  for (const i of range(6)) for (const j of range(3)) for (const back of [false, true]) g.add(tile((i - 2.5) * 20.6, top + 3 + j * 15.8, (i * 5 + j * 3) % 7 === 2 ? 2 : (i + j) % 2 ? 1 : 3, back))
  // 录制灯：屏顶正中一只小灯箱
  g.add(rbox(22, 6.4, 3.4, DARK, { y: PD.screen - 0.2, z: zs }, 0.8), lit(rbox(19.6, 4.2, 0.4, '#e2574a', { y: PD.screen + 0.9, z: zs + 1.7 }, 0.15), '#e2574a', 0.7), lit(cylZ(1, 0.3, '#fff3ea', -6.6, PD.screen + 3, zs + 1.95, 14), '#fff3ea', 0.7), noOutline(rbox(10, 1, 0.3, '#fff3ea', { x: 1.6, y: PD.screen + 2.5, z: zs + 1.9 }, 0.1)))
  // 悬臂话筒 ×2：桌后沿的夹座，两截平行臂，弹簧，话筒对着座位
  for (const s of [-1, 1]) {
    const b: V3 = [s * 60, top, zs + 7]
    const e: V3 = [s * 56, top + 40, zs + 9.6]
    const h: V3 = [s * 34, top + 33, 5]
    g.add(rbox(6, 1.6, 6, metal, { x: b[0], y: top, z: b[2] }, 0.4), cyl(1.4, 1.4, 5, metal, { x: b[0], y: top + 1.4, z: b[2] }, 14))
    const up = new THREE.Vector3(...h).sub(new THREE.Vector3(...e)).normalize()
    const sd = new THREE.Vector3(-up.z, 0, up.x).normalize().multiplyScalar(1.1)
    for (const k of [-1, 1]) {
      g.add(rod3([b[0] + sd.x * k, b[1] + 6, b[2] + sd.z * k], [e[0] + sd.x * k, e[1], e[2] + sd.z * k], 0.6, metal, 8), rod3([e[0] + sd.x * k, e[1], e[2] + sd.z * k], [h[0] + sd.x * k, h[1], h[2] + sd.z * k], 0.6, metal, 8))
    }
    g.add(ball(2, DARK, { x: b[0], y: b[1] + 6.2, z: b[2] }), ball(2, DARK, { x: e[0], y: e[1], z: e[2] }), ball(1.8, DARK, { x: h[0], y: h[1], z: h[2] }))
    // 话筒：竖直的小吊杆 + U 形叉，朝座位微微下倾
    g.add(cyl(0.7, 0.7, 6, metal, { x: h[0], y: h[1] - 6.6, z: h[2] }, 10))
    const mic = at(h[0], h[1] - 9.8, h[2], ...podMic(metal, accent), rbox(7, 0.9, 1.6, STEEL, { y: 3 }, 0.3), ...[-1, 1].map((k) => rbox(0.7, 4.4, 1.6, STEEL, { x: k * 3.1, y: -0.8 }, 0.2)))
    g.add(turn(mic, 0.12, s * -0.12))
    // 话筒线：沿臂垂下来接进调音台
    g.add(tube([[h[0], h[1] - 9, h[2] - 8.6], [h[0] + s * 3, h[1] - 6, h[2] - 11], [e[0] - s * 1, e[1] - 5, e[2] + 1.8], [b[0] - s * 2.4, b[1] + 14, b[2] + 1.4], [b[0] - s * 5, b[1] + 1.6, b[2] + 1], [s * 46, top + 0.6, zs + 8], [s * 30, top + 0.6, zs + 8], [s * 14, top + 0.7, zs + 9], [s * 9, top + 3.4, zs + 13.4]], 0.32, DARK, { seg: 60, radial: 6 }))
  }
  // 调音台：前低后高的斜面，推子、旋钮、小屏
  const mz = 0
  const mixer = new THREE.ExtrudeGeometry(new THREE.Shape([[-14, 0], [14, 0], [14, 2.2], [-9, 5.6], [-14, 5.6]].map(([z, y]) => new THREE.Vector2(-z, y))), { depth: 35, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 1 })
  g.add(mesh(mixer.translate(0, 0, -17.5).rotateY(PI / 2).translate(0, top, mz), DARK))
  const face = turn(at(0, top + 3.9, mz + 2.5), Math.atan2(3.4, 23))
  for (const i of range(8)) {
    const x = -14 + i * 3.2
    face.add(noOutline(box(0.5, 0.1, 9, '#17181b', { x, z: 5 })), rbox(1.7, 1, 2.4, i % 4 === 3 ? accent : STEEL, { x, y: 0.05, z: 2 + ((i * 5) % 7) }, 0.25))
    for (const k of [0, 1]) face.add(cyl(0.8, 0.9, 1, k ? STEEL : accent, { x, y: -0.05, z: -3 - k * 3 }, 12))
  }
  face.add(lit(rbox(7, 0.4, 5, '#8fd0c8', { x: 13.2, y: -0.1, z: -4.4 }, 0.1), '#8fd0c8', 0.6), ...range(6).map((i) => rbox(2.6, 0.7, 2.2, ['#e2574a', '#e3c06a', '#7fae8b'][i % 3], { x: 11.6 + (i % 2) * 3.2, y: -0.05, z: 1.4 + Math.floor(i / 2) * 3 }, 0.2)))
  g.add(face)
  // 两副监听耳机：搁在桌面左右，头梁立着，耳罩落在桌上
  for (const s of [-1, 1]) {
    const hp = at(s * 24, top, 20.4)
    for (const k of [-1, 1]) hp.add(cylX(3.8, 2.2, DARK, k * 7.2, 3.8, 0, 20), cylX(3.2, 1.4, metal, k * 8.8, 3.8, 0, 20), cylX(3.4, 1.4, accent, k * 5.6, 3.8, 0, 20), rbox(0.8, 5, 1.6, metal, { x: k * 8.6, y: 6 }, 0.2))
    hp.add(noOutline(torus(8.6, 0.8, metal, { y: 10.6 }, PI, [8, 24])), torus(8, 0.8, DARK, { y: 10.8 }, PI, [8, 24]))
    g.add(turn(hp, -0.5, s * -0.25))
  }
  return g
}

// ---------- 直播背景架：两只三脚灯架一根横杆，背景纸从纸筒上垂下来一直铺到地面；横杆上还有两卷备用纸，右边一支灯管 ----------

const BD = { x: 80, bar: 204, w: 138, z: -34, r: 5.4 }
function backdropStand(p: string[]) {
  const [paper, metal, spare, spare2] = p
  const g = new THREE.Group()
  const zb = BD.z
  for (const s of [-1, 1]) {
    const leg = at(s * BD.x, 0, zb)
    // 灯架：三段立杆，低位三条撑腿带拉杆
    leg.add(cyl(1.5, 1.5, 87, metal, { y: 7 }, 14), cyl(1.15, 1.15, 72, STEEL, { y: 92 }, 14), cyl(0.85, 0.85, BD.bar - 160, metal, { y: 162 }, 12))
    for (const y of [92, 162]) leg.add(cyl(2.1, 2.1, 4, DARK, { y: y - 1 }, 14), cylZ(0.5, 4, DARK, 0, y + 1, 2.6, 10), rbox(1, 3.4, 1.2, DARK, { y: y - 0.7, z: 4.4 }, 0.4))
    leg.add(cyl(2.2, 2.2, 3.6, DARK, { y: 40 }, 14), cyl(2.1, 2.1, 3, DARK, { y: 13 }, 14))
    for (const i of range(3)) {
      const a = PI / 2 + (i * PI * 2) / 3
      const [c, k] = [Math.cos(a), Math.sin(a)]
      leg.add(rod3([c * 1.6, 41.6, k * 1.6], [c * 30, 1.2, k * 30], 1, metal, 10), rod3([c * 1.8, 14.4, k * 1.8], [c * 17, 20, k * 17], 0.7, STEEL, 8), ball(1.3, DARK, { x: c * 30, y: 1.3, z: k * 30 }))
    }
    // 顶上三联挂钩：背景纸的横杆在前，备用纸卷在后两档
    leg.add(rbox(2.4, 3, 21, DARK, { y: BD.bar - 9, z: -4 }, 0.6), ...[5, -4.4, -12.6].map((z) => rbox(1.4, 5, 3.4, metal, { x: s * 0.2, y: BD.bar - 6.4, z }, 0.4)))
    g.add(leg)
  }
  // 横杆穿着纸筒
  const zr = zb + 5
  const yr = BD.bar - 2
  g.add(cylX(1.3, BD.x * 2 + 6, STEEL, 0, yr, zr, 14), cylX(BD.r, BD.w, paper, 0, yr, zr, 32), ...[-1, 1].map((s) => cylX(3, 3, '#b08d62', s * (BD.w / 2 + 0.6), yr, zr, 20)))
  for (const [z, c, r] of [[zb - 4.4, spare, 3.8], [zb - 12.6, spare2, 3.8]] as [number, string, number][]) g.add(cylX(1.1, BD.x * 2 + 4, STEEL, 0, yr, z, 12), cylX(r, BD.w - 6, c, 0, yr, z, 24), ...[-1, 1].map((s) => cylX(2.4, 2, '#b08d62', s * (BD.w / 2 - 2.6), yr, z, 16)))
  // 背景纸：从纸筒前面切下来，到地面拐一个大弧往前铺
  const zf = zr + BD.r - 0.1
  const R0 = 30
  g.add(tagMat(ribbon([[zf, yr], [zf, 120], [zf, R0 + 0.3], ...range(9).map((i): V2 => { const a = PI + ((i + 1) / 10) * (PI / 2); return [zf + R0 + Math.cos(a) * R0, R0 + 0.3 + Math.sin(a) * R0] }), [zf + R0, 0.3], [zf + 78, 0.3]], BD.w, 0.4, paper), 'paper'))
  // 两只大力夹固定纸筒，地上纸角压着胶带
  for (const s of [-1, 1]) g.add(at(s * 54, yr, zr, rbox(2.4, 6, 1.2, spare, { y: 3.4, z: 5.4 }, 0.4), rbox(2.4, 6, 1.2, spare, { y: 3.4, z: -5.4 }, 0.4), rbox(2.8, 2, 11.6, DARK, { y: 4.6 }, 0.5), ...[-1, 1].map((k) => turn(rbox(2, 6.6, 1, spare, { y: 5.6, z: k * 3 }, 0.4), k * 0.3))), noOutline(turn(rbox(9, 0.3, 4, '#e8dcbb', { x: s * (BD.w / 2 - 2), y: 0.36, z: zf + 74 }, 0.1), 0, s * 0.7)))
  // 灯管：抱在右边立杆上，朝纸面斜着
  const lx = BD.x - 5.6
  g.add(cyl(1.9, 1.9, 92, DARK, { x: lx, y: 66, z: zb + 7 }, 16), lit(rbox(2.6, 84, 1.6, '#fff4de', { x: lx - 1, y: 70, z: zb + 8 }, 0.6), '#fff4de', 0.8), ...[82, 142].map((y) => at(BD.x - 2.8, y, zb + 3.6, turn(rbox(9.4, 2, 2, metal, { y: -1 }, 0.4), 0, 0.88))))
  // 配重沙袋：骑在每只灯架朝外的撑腿上，两只袋子一左一右，一条织带跨过撑腿
  for (const s of [-1, 1]) {
    const a = s > 0 ? -PI / 6 : -(5 * PI) / 6
    const b = at(s * BD.x + Math.cos(a) * 17, 0, zb + Math.sin(a) * 17, ...[-1, 1].map((k) => tagMat(rbox(11, 13, 5.4, DARK, { y: 4.4, z: k * 4 }, 2), 'fabric')), tagMat(tube([[0, 14, 4.6], [0, 19.4, 3], [0, 20.9, 0], [0, 19.4, -3], [0, 14, -4.6]], 0.9, spare, { seg: 18, radial: 6 }), 'fabric'))
    b.rotation.y = -a
    g.add(b)
  }
  return g
}

// ---------- 观鸟镜：三脚架上一支斜目镜单筒镜，云台带长手柄；中轴挂一只帆布配重包，插着鸟类手册 ----------

const SS = { hub: 104, y: 128 }
function spottingScope(p: string[]) {
  const [tube0, metal, bag] = p
  const g = new THREE.Group()
  const legs = range(3).map((i) => PI / 2 + PI / 3 + (i * PI * 2) / 3)
  for (const a of legs) g.add(...tripodLeg(a, 3.4, SS.hub - 2, 43, metal, DARK, 1.1))
  // 中轴、撑腿座、中间一圈拉杆
  g.add(cyl(4.6, 4, 5, DARK, { y: SS.hub - 4 }, 20), cyl(1.5, 1.5, 36, STEEL, { y: SS.hub - 34 }, 14), cyl(2.4, 2.4, 3, DARK, { y: 72 }, 14))
  for (const a of legs) {
    const t = (SS.hub - 2 - 73.4) / (SS.hub - 3.2)
    const r = 3.4 + (43 - 3.4) * t
    g.add(rod3([Math.cos(a) * 1.6, 73.4, Math.sin(a) * 1.6], [Math.cos(a) * r, 73.4, Math.sin(a) * r], 0.7, STEEL, 8))
  }
  // 云台：水平转盘、俯仰轴、快装板，手柄往后下方伸
  g.add(cyl(3.6, 4, 2.6, DARK, { y: SS.hub + 0.8 }, 20), rbox(5.4, 7, 6, metal, { y: SS.hub + 3 }, 1), cylX(2.6, 8.4, DARK, 0, SS.hub + 7.4, 0, 18), rbox(5, 1.8, 13, DARK, { y: SS.hub + 11, z: 1 }, 0.4), rbox(4.6, 2.6, 5, metal, { y: SS.hub + 9, z: 0 }, 0.5))
  g.add(rod3([4, SS.hub + 7.4, 0], [6.4, SS.hub + 3, -14], 0.6, STEEL, 10), rod3([6.2, SS.hub + 3.4, -12.6], [7.6, SS.hub + 0.6, -22], 1.3, DARK, 12), ball(1.3, DARK, { x: 7.6, y: SS.hub + 0.6, z: -22 }))
  // 镜身：前粗后细一次车成，遮光罩、调焦环、脚座；后端棱镜盒，目镜往上斜 45 度
  const y = SS.y - SS.hub - 6
  const scope = at(0, SS.hub + 6, 2)
  const tubeM = lathe([[0.001, -13], [3.4, -13], [3.6, -12.4], [3.6, -4], [3.9, -3], [4, 6], [4.9, 11], [5, 18], [5.4, 18.4], [5.4, 28], [5.1, 28.4], [4.7, 28.4], [4.6, 25], [0.001, 25]], tube0, 32)
  scope.add(at(0, y - 5.4, 0, turn(at(0, 0, 0, tubeM), PI / 2)))
  scope.add(at(0, y - 5.4, 0, lit(cylZ(4.3, 0.4, '#8fb0c4', 0, 0, 25.2, 24), '#8fb0c4', 0.25), cylZ(4.3, 4, DARK, 0, 0, 0.6, 28), cylZ(5.65, 1.2, metal, 0, 0, 18, 32), rbox(4, 5, 7, DARK, { y: -6.4, z: 0 }, 0.6)))
  scope.add(at(0, y - 5.4, -13, rbox(7.4, 8.4, 8.6, tube0, { y: -3.8, z: -2.4 }, 1.6), turn(at(0, 2.6, -3.6, cyl(2.4, 2.6, 5, metal, {}, 20), cyl(2.9, 2.9, 5.4, DARK, { y: 4.4 }, 20), cyl(3.3, 2.9, 1.6, DARK, { y: 9.4 }, 20), cyl(2.1, 2.1, 0.3, '#8fb0c4', { y: 10.9 }, 16)), -PI / 4)))
  scope.rotation.x = -0.06
  g.add(scope)
  // 帆布包：挂在中轴底下的钩子上
  const by = 68.6
  g.add(cappedTube([[0, 70.4, 0], [0, 69, 0.2], [1.2, by - 0.8, 0.2], [0.4, by - 2, 0.2], [-1, by - 1.2, 0.2]], 0.4, STEEL, { seg: 14, radial: 8 }))
  const sack = at(0, 41, 0)
  sack.add(tagMat(rbox(19, 17, 8, bag, {}, 2.4), 'fabric'), tagMat(rbox(19.4, 8, 8.6, shade(bag, -0.05), { y: 10 }, 1.8), 'fabric'), tagMat(rbox(12, 8, 1.6, shade(bag, 0.04), { y: 1.4, z: 4 }, 0.6), 'fabric'), rbox(2.4, 4, 0.7, metal, { y: 9.4, z: 4.5 }, 0.2))
  sack.add(...[-1, 1].map((s) => tagMat(tube([[s * 9.2, 13, 0], [s * 9, 18.4, 0], [s * 5, 23.4, 0], [s * 0.6, 25.8, 0.2]], 0.55, shade(bag, -0.1), { seg: 16, radial: 6 }), 'fabric')))
  g.add(sack)
  return g
}

// ---------- 木工刨台：厚台面后面一道工具槽，左前一只台钳、右端一只尾钳；台卡夹着一块刨到一半的木板，刨花卷落在旁边 ----------

const PB = { w: 152, d: 62, top: 86, th: 7, bz: 3.4, bd: 40 }
/** 卷起来的刨花：一条越卷越紧的薄片，宽 w */
function curl(r: number, turns: number, w: number, color: string) {
  const n = Math.round(turns * 10)
  const pts = range(n + 1).map((i): V2 => { const a = (i / 10) * PI * 2; const k = r * (1 - (0.62 * i) / n); return [Math.cos(a) * k, Math.sin(a) * k] })
  const y0 = Math.min(...pts.map((q) => q[1])) - 0.08
  return ribbon(pts.map(([z, y]): V2 => [z, y - y0]), w, 0.16, color)
}
function planingBench(p: string[]) {
  const [wood, pale, metal] = p
  const g = new THREE.Group()
  const { top, th } = PB
  const dk = shade(wood, -0.05)
  const zf = PB.bz + PB.bd / 2
  // 台面：前面一整块厚板，后面低下去的工具槽，外沿一道围边
  g.add(rbox(PB.w - 14, th, PB.bd, wood, { x: -7, y: top - th, z: PB.bz }, 0.8))
  const zw = PB.bz - PB.bd / 2
  g.add(rbox(PB.w - 15, 1.6, 10.6, dk, { x: -7, y: top - 5, z: zw - 5.4 }, 0.2), rbox(PB.w - 14, th, 2.4, wood, { x: -7, y: top - th, z: zw - 11.4 }, 0.5), ...[-1, 1].map((s) => rbox(2.4, th, 11.4, wood, { x: -7 + s * (PB.w / 2 - 8.2), y: top - th, z: zw - 5.2 }, 0.4)))
  // 腿架：两副榫接的立框，前后两根大横档，穿榫的楔子露在外面
  for (const s of [-1, 1]) {
    const x = -7 + s * 48
    for (const k of [-1, 1]) g.add(rbox(8, 70, 7, wood, { x, y: 7, z: k * 18 }, 0.7))
    g.add(rbox(9, 7, 54, dk, { x, y: 0.8, z: 0 }, 1.4), rbox(9, 5, 48, dk, { x, y: top - th - 4.9, z: 0 }, 0.8), ...[-1, 1].map((k) => rbox(9, 1, 10, dk, { x, z: k * 21 }, 0.3)))
    for (const k of [-1, 1]) g.add(rbox(4, 4.6, 1.8, dk, { x: x + s * 5, y: 25.4, z: k * 18 }, 0.3), rbox(1.4, 9, 3, pale, { x: x + s * 5.2, y: 23, z: k * 18 }, 0.3))
  }
  for (const k of [-1, 1]) g.add(rbox(89, 11, 3.6, wood, { x: -7, y: 22, z: k * 18 }, 0.6))
  // 下层搁板：几块待用的木料、一只装刨花的木箱
  g.add(rbox(88.4, 1.8, 33, dk, { x: -7, y: 31.4 }, 0.3))
  for (const [y, z, w, d, c] of [[33.2, -8, 62, 13, pale], [36.2, -7, 56, 11, shade(pale, -0.06)], [39.2, -8.6, 50, 9, wood], [33.2, 6.6, 58, 10, shade(pale, -0.03)]] as [number, number, number, number, string][]) g.add(rbox(w, 3, d, c, { x: -20, y, z }, 0.3))
  const bin = at(25, 33.2, 0, ...[-1, 1].map((k) => rbox(20, 15, 1.4, pale, { z: k * 13 }, 0.3)), ...[-1, 1].map((k) => rbox(1.4, 15, 25, pale, { x: k * 9.3 }, 0.3)), rbox(18, 1, 25, pale, {}, 0.2), rbox(17.4, 9.6, 24.8, shade(pale, 0.03), { y: 0.9 }, 1))
  for (const i of range(9)) bin.add(turn(at(-5 + (i % 3) * 5, 9.4 + (i % 2) * 0.3, -8 + Math.floor(i / 3) * 8, curl(2.4 + (i % 3) * 0.4, 1.5, 2.6, shade(pale, (i % 3) * 0.03))), 0, i * 1.3, 0.5))
  g.add(bin)
  // 前台钳：木钳口、两根导杆、丝杠和手柄
  const vx = -52
  g.add(rbox(30, 14, 5, dk, { x: vx, y: top - 14.4, z: zf + 8 }, 0.8), cylZ(1.7, 14, metal, vx, top - 9.4, zf + 6, 16), ...[-1, 1].map((k) => cylZ(1, 8, STEEL, vx + k * 9, top - 10.4, zf + 3, 12)), cylZ(2.8, 2, metal, vx, top - 9.4, zf + 11.2, 20), cylZ(1.9, 4, metal, vx, top - 9.4, zf + 13, 16))
  g.add(turn(at(vx, top - 9.4, zf + 13.2, cylX(0.75, 19, pale, 0, 0, 0, 12), ...[-1, 1].map((k) => ball(1.5, pale, { x: k * 9.6 }, undefined, [12, 8]))), 0, 0, 0.5))
  // 尾钳：右端一块横跨台面的木钳口，丝杠朝右
  const tx = PB.w / 2 - 14
  g.add(rbox(7, 11, PB.bd - 3, dk, { x: tx + 5.2, y: top - 11, z: PB.bz }, 0.8), cylX(1.6, 8, metal, tx + 10.4, top - 6, PB.bz, 16), ...[-1, 1].map((k) => cylX(0.9, 6, STEEL, tx + 1, top - 7.6, PB.bz + k * 12, 12)), cylX(2.4, 2.6, metal, tx + 12, top - 6, PB.bz, 18))
  g.add(turn(at(tx + 12.2, top - 6, PB.bz, cylZ(0.7, 18, pale, 0, 0, 0, 12), ...[-1, 1].map((k) => ball(1.35, pale, { z: k * 9 }, undefined, [12, 8]))), 0.7))
  // 台卡孔 + 两只夹着木板的台卡
  for (const i of range(9)) g.add(noOutline(cyl(1.1, 1.1, 0.15, shade(wood, -0.28), { x: -62 + i * 13.6, y: top - 0.08, z: zf - 5 }, 14)))
  for (const x of [-7.6, 60.4]) g.add(cyl(1.1, 1.1, 1.6, metal, { x, y: top - 0.2, z: zf - 14 }, 14), rbox(2, 1.4, 3, metal, { x: x + (x < 0 ? 0.4 : -0.4), y: top + 0.6, z: zf - 14 }, 0.3))
  g.add(rbox(64.4, 2.4, 15, pale, { x: 26.4, y: top, z: zf - 14 }, 0.2), noOutline(box(30, 0.14, 13, shade(pale, 0.06), { x: 41, y: top + 2.35, z: zf - 14 })))
  // 刨子：木底铁身，前后握把，正推到板子中间
  const pl = at(24, top + 2.4, zf - 14)
  pl.add(rbox(27, 1.4, 6.4, metal, {}, 0.4), rbox(22, 2.8, 0.7, metal, { y: 1, z: 2.85 }, 0.2), rbox(22, 2.8, 0.7, metal, { y: 1, z: -2.85 }, 0.2), turn(rbox(1, 9.4, 5, STEEL, { x: 0.4, y: 1 }, 0.2), 0, 0, 0.62), turn(rbox(2, 5, 4.6, metal, { x: -1.4, y: 1 }, 0.4), 0, 0, 0.62))
  pl.add(lathe([[0.001, 0], [1, 0], [0.9, 1.4], [1.7, 3.2], [1.9, 4.6], [1.2, 5.8], [0.001, 6]], wood, 18).translateX(9.4).translateY(1.2), turn(rbox(2.6, 9, 2, wood, { x: -8.6, y: 0.8 }, 0.9), 0, 0, 0.3), rbox(4.6, 1.8, 1.8, wood, { x: -8, y: 1.1 }, 0.5))
  g.add(pl)
  // 刨花：刨口吐出一卷，台面上散着几卷
  g.add(turn(at(20.6, top + 7.4, zf - 14, curl(2.6, 1.7, 4.6, shade(pale, 0.05))), 0, PI / 2))
  for (const [x, z, r, a] of [[2, 8, 2.2, 0.4], [-8, -6, 2.6, 1.2], [-24, 15, 1.9, 2.2], [40, -10, 2.4, 0.9], [-16, 2, 2, 2.9]]) g.add(at(x, top, z, turn(at(0, 0, 0, curl(r, 1.6, 3.6, shade(pale, 0.03))), 0, a)))
  // 台面左边：木槌、直角尺；工具槽里一排凿子和一把夹背锯
  const ml = at(-44, top, 2, rbox(8, 7.4, 13, wood, { y: 0 }, 1), turn(at(0, 3.7, 6, cylZ(1.3, 22, pale, 0, 0, 10, 14)), 0.11))
  g.add(turn(ml, 0, 0.5))
  const wy = top - 3.4
  for (const i of range(4)) g.add(at(-62 + i * 1.2, wy, zw - 9 + i * 2.5, cylX(1, 10, i % 2 ? pale : wood, 0, 1, 0, 12), cylX(1.15, 1, metal, 5.2, 1, 0, 12), rbox(12, 0.6, [1.6, 1.2, 0.8, 2][i], STEEL, { x: 11, y: 0.7 }, 0.1)))
  const saw = at(24, wy, zw - 5.4, rbox(36, 0.4, 8, STEEL, { x: -6, y: 0.3 }, 0.1), rbox(37, 1.1, 1.2, metal, { x: -6, y: 0, z: -4 }, 0.3), rbox(12, 1.8, 8.4, wood, { x: 17, y: 0 }, 0.8), noOutline(rbox(5, 0.3, 3.4, shade(wood, -0.3), { x: 17.4, y: 1.65 }, 0.1)))
  g.add(saw)
  return g
}

// ---------- 皮具工作台：后面一道工具架（插刀具、挂线轴、上层摆染料瓶），台面垫板上缝着一只包，桌下两根杆挂着几卷皮料 ----------

const LB = { w: 118, d: 60, top: 76, rack: 124 }
function leatherBench(p: string[]) {
  const [wood, hide, metal, hide2] = p
  const g = new THREE.Group()
  const { w, d, top } = LB
  const dk = shade(wood, -0.06)
  g.add(rbox(w, 4, d, wood, { y: top - 4 }, 0.8))
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) g.add(rbox(5.4, top - 3.8, 5.4, wood, { x: s * (w / 2 - 5), z: k * (d / 2 - 5) }, 0.6))
    g.add(rbox(3.4, 7, d - 14, dk, { x: s * (w / 2 - 5), y: top - 11 }, 0.4), rbox(3.4, 5, d - 14, dk, { x: s * (w / 2 - 5), y: 12 }, 0.4))
  }
  g.add(rbox(w - 14, 7, 3, dk, { y: top - 11, z: -d / 2 + 5 }, 0.4), rbox(w - 14, 5, 3, dk, { y: 12, z: -d / 2 + 5 }, 0.4))
  // 桌下：三根横杆，各套一卷皮料，外头搭下一截
  for (const [y, z, r, c, len] of [[52, -8, 6.4, hide, 78], [33, 8, 7.4, hide2, 86], [26, -14, 5.8, shade(hide, -0.1), 70]] as [number, number, number, string, number][]) {
    g.add(cylX(1.1, w - 10, metal, 0, y, z, 12))
    for (const s of [-1, 1]) g.add(rbox(2, 5, d - 12, dk, { x: s * (w / 2 - 5), y: y - 2.5 }, 0.4))
    g.add(tagMat(cylX(r, len, c, 0, y, z, 28), 'leather'), ...[-1, 1].map((s) => noOutline(tagMat(tube(range(26).map((i): V3 => { const a = (i / 25) * PI * 2 * 2.4; const q = 1.6 + (r - 2.2) * (i / 25); return [s * (len / 2 + 0.05), y + Math.sin(a) * q, z + Math.cos(a) * q] }), 0.22, shade(c, 0.12), { seg: 40, radial: 3 }), 'leather'))))
    g.add(tagMat(ribbon([[z + r - 0.3, y + 1], [z + r + 0.1, y - 3], [z + r + 0.5, y - 9], [z + r + 1.4, y - 14.6]], len, 0.6, c), 'leather'))
  }
  // 工具架：两根立柱、下层开槽插刀具的横板、中间一排线轴、顶上一层搁板
  const zb = -d / 2 + 3
  for (const s of [-1, 1]) g.add(rbox(3.4, LB.rack - top, 5, wood, { x: s * (w / 2 - 3), y: top - 0.2, z: zb }, 0.5))
  g.add(rbox(w, 2, 13, wood, { y: LB.rack - 1.6, z: zb + 3.6 }, 0.5), rbox(w - 9, 14, 1.4, dk, { y: top + 31, z: zb - 1 }, 0.3), rbox(w - 9, 2, 7, wood, { y: top + 15, z: zb + 1.4 }, 0.4), rbox(w - 9, 5, 1.2, dk, { y: top + 0.6, z: zb - 1 }, 0.3))
  for (const [i, x] of range(11).map((k) => [k, -47 + k * 6.2] as const)) {
    const hd = [shade(wood, 0.08), hide, metal][i % 3]
    const z = zb + 2
    g.add(cyl(1.15, 0.9, 8, hd, { x, y: top + 16.6, z }, 12), cyl(1, 1, 1, metal, { x, y: top + 15.9, z }, 12), cyl(0.5, 0.3, 9, STEEL, { x, y: top + 7, z }, 8))
    if (i % 3 === 1) g.add(rbox(3.6, 2.6, 0.5, STEEL, { x, y: top + 5, z }, 0.2))
  }
  // 木槌、皮锤靠右插着
  for (const [x, c, r] of [[29, shade(wood, 0.06), 3], [40, hide, 2.6]] as [number, string, number][]) g.add(cyl(1, 1, 16, wood, { x, y: top + 8, z: zb + 2 }, 12), cyl(r, r, 7, c, { x, y: top + 22, z: zb + 2 }, 20))
  // 线轴：两排木钉上套着蜡线
  const thread = ['#d9c7a2', '#8f4a34', '#3f5a66', '#c79a3c', '#5b6b4c', '#e9e2d2', '#6d4a3a', '#a9574a']
  for (const i of range(9)) {
    const x = -48 + i * 12
    g.add(cylZ(0.5, 7, dk, x, top + 38, zb + 2.6, 8), cylZ(2.9, 0.6, PAPER, x, top + 38, zb + 0.4, 18), cylZ(2.5, 3.6, thread[i % 8], x, top + 38, zb + 2.4, 18), cylZ(2.9, 0.6, PAPER, x, top + 38, zb + 4.4, 18))
  }
  // 顶层：染料瓶、油罐、一叠裁好的皮样
  const ty = LB.rack + 0.4
  for (const [i, c] of ['#7a3d2a', '#2f4a5a', '#5a6b3a', '#c08a3a', '#3a2f2c'].entries()) g.add(cyl(2.4, 2.4, 7, shade(c, 0.05), { x: -48 + i * 6.6, y: ty, z: zb + 3.6 }, 18), cyl(1.5, 2.2, 1.6, shade(c, 0.05), { x: -48 + i * 6.6, y: ty + 7, z: zb + 3.6 }, 18), cyl(1.5, 1.5, 1.8, PAPER, { x: -48 + i * 6.6, y: ty + 8.5, z: zb + 3.6 }, 14), cyl(2.45, 2.45, 3.4, PAPER, { x: -48 + i * 6.6, y: ty + 1.6, z: zb + 3.6 }, 18))
  g.add(cyl(4, 4, 6, metal, { x: 0, y: ty, z: zb + 3.6 }, 24), cyl(4.2, 4.2, 1.4, shade(metal, -0.06), { x: 0, y: ty + 5.4, z: zb + 3.6 }, 24), ...range(5).map((i) => tagMat(turn(rbox(17 - (i % 2), 0.7, 9.4, [hide, hide2, shade(hide, -0.12)][i % 3], { x: 40, y: ty + i * 0.7, z: zb + 3.6 }, 0.2), 0, (i % 3) * 0.05 - 0.04), 'leather')))
  // 台面：绿垫板、石板、裁开的皮片和纸样、手缝木夹夹着一只钱包
  g.add(rbox(48, 0.5, 32, '#5f7f6c', { x: -28, y: top, z: 9 }, 0.15), ...range(5).map((i) => noOutline(box(44, 0.08, 0.2, '#a9c0b0', { x: -28, y: top + 0.5, z: -3 + i * 6 }))), ...range(7).map((i) => noOutline(box(0.2, 0.08, 28, '#a9c0b0', { x: -49 + i * 7, y: top + 0.5, z: 9 }))))
  g.add(tagMat(turn(rbox(22, 0.6, 14, hide, { x: -34, y: top + 0.58, z: 8 }, 0.25), 0, 0.12), 'leather'), turn(rbox(15, 0.2, 9, PAPER, { x: -34, y: top + 1.2, z: 8 }, 0.05), 0, 0.12))
  g.add(at(-13, top + 0.55, 12, turn(at(0, 0, 0, cylZ(0.9, 8, wood, 0, 0.95, 5, 12), rbox(5, 0.5, 4.4, STEEL, { y: 0.7, z: -1 }, 0.15)), 0, 0.5)), rbox(3, 0.3, 30, STEEL, { x: -47, y: top + 0.55, z: 9 }, 0.08))
  g.add(tagMat(rbox(20, 5, 15, '#a9a7a2', { x: 44, y: top, z: -8 }, 0.6), 'stone'), cyl(1.4, 1.4, 1.6, metal, { x: 41, y: top + 5, z: -8 }, 14), cyl(0.6, 0.6, 11, STEEL, { x: 46, y: top + 5, z: -7 }, 10), cyl(0.8, 0.6, 2, metal, { x: 46, y: top + 14, z: -7 }, 10))
  const pony = at(22, top, 8, rbox(20, 1.8, 14, wood, {}, 0.5), ...[-1, 1].map((k) => turn(at(k * 1.7, 1.6, 0, rbox(1.5, 25, 7, dk, {}, 0.5), rbox(1.5, 4, 11, dk, { y: 21 }, 0.5)), 0, 0, k * 0.032)), cylX(0.7, 9.6, metal, 0, 14, 0, 12), ...[-1, 1].map((k) => cylX(1.7, 1, metal, k * 4.4, 14, 0, 14)))
  pony.add(tagMat(at(0, 24.4, 0, rbox(0.5, 9, 14, hide2, { x: -0.35 }, 0.2), rbox(0.5, 9, 14, hide2, { x: 0.35 }, 0.2)), 'leather'), ...range(8).map((i) => noOutline(box(1.4, 0.8, 0.3, '#e9e2d2', { y: 32, z: -5.6 + i * 1.6 }))), tube([[0.7, 32.4, 5.6], [3.4, 30, 7.6], [6, 22, 8.4], [7.6, 6, 7], [8.6, 2.1, 5]], 0.13, '#e9e2d2', { seg: 26, radial: 5 }))
  g.add(turn(pony, 0, -0.35))
  return g
}

// ---------- 植物压花器：两块木板夹着纸板和吸水纸，四角螺杆拧紧，纸缝里露出花叶；旁边摊着一张贴好的标本，一把镊子 ----------

function flowerPress(p: string[]) {
  const [wood, card, brass] = p
  const g = new THREE.Group()
  const x0 = -13
  const press = at(x0, 0, 0)
  press.add(rbox(25, 2, 25, wood, { y: 0.4 }, 0.5), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => cyl(1.2, 1.2, 0.5, DARK, { x: s * 10, z: k * 10 }, 14))))
  // 夹层：纸板、吸水纸交替
  const n = 7
  for (const i of range(n)) {
    const y = 2.4 + i * 1.1
    press.add(rbox(20.4, 0.7, 20.4, i % 2 ? card : shade(card, -0.06), { y }, 0.1), rbox(19.4 + (i % 2) * 0.5, 0.44, 19.4, PAPER, { y: y + 0.68 }, 0.05))
  }
  const top = 2.4 + n * 1.1
  press.add(rbox(25, 2, 25, wood, { y: top }, 0.5), noOutline(torus(7.4, 0.25, shade(wood, -0.16), { y: top + 2, rx: PI / 2 }, PI * 2, [5, 36])))
  // 盖板上烙着一枝叶子
  press.add(noOutline(tube([[-3.4, top + 2.05, 4.6], [-0.6, top + 2.05, 0.6], [2.4, top + 2.05, -4.8]], 0.2, shade(wood, -0.22), { seg: 12, radial: 5 })), ...range(6).map((i) => { const t = (i + 0.6) / 6.4; const s = i % 2 ? 1 : -1; return noOutline(turn(ball(1.5, shade(wood, -0.18), { x: -3.4 + 5.8 * t + s * 1.3, y: top + 2, z: 4.6 - 9.4 * t + s * 0.6 }, [0.5, 0.1, 1.1], [10, 6]), 0, s * 0.9 - 0.5)) }))
  // 纸缝里探出来的花叶
  const peek: [number, number, number, string, number][] = [[-10.4, 5.2, 4, '#7d9a62', 0], [10.6, 7.4, -3, '#7d9a62', 0], [10.5, 3, 5, '#c98aa0', 0], [3, 6.3, 10.5, '#7d9a62', 1], [-5, 8.6, 10.4, '#8a7fb0', 1], [6, 4.1, 10.4, '#d9a441', 1], [-10.4, 8.6, -4, '#d9a441', 0]]
  for (const [x, y, z, c, k] of peek) press.add(noOutline(ball(1.7, c, { x, y, z }, k ? [0.8, 0.12, 1.2] : [1.2, 0.12, 0.8], [10, 6])))
  // 螺杆 + 蝶形螺母
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    const q = at(s * 10.9, 0, k * 10.9, cyl(0.45, 0.45, top + 4.6, brass, { y: 0.6 }, 10), cyl(1.3, 1.3, 0.3, brass, { y: top + 2 }, 16), cyl(0.95, 1.1, 1.2, brass, { y: top + 2.2 }, 12))
    q.add(turn(at(0, top + 3, 0, ...[-1, 1].map((m) => turn(rbox(1.7, 1.9, 0.45, brass, { x: m * 1.4, y: -0.3 }, 0.2), 0, 0, m * -0.35))), 0, s * k * 0.6))
    press.add(q)
  }
  g.add(press)
  // 标本页：米白卡纸上一枝花、右下角一张标签，纸胶带固定
  const sheet = at(14.4, 0, 0.6, rbox(24, 0.5, 31, card, {}, 0.1), rbox(21.6, 0.3, 28.6, PAPER, { y: 0.45 }, 0.05))
  const y = 0.82
  const stem = (pts: V3[]) => noOutline(tube(pts, 0.17, '#6f8a52', { seg: 14, radial: 5 }))
  sheet.add(stem([[-2.6, y, 11], [-1.6, y, 4], [0, y, -3], [-0.6, y, -10]]), stem([[-1.5, y, 3.4], [2.4, y, -1.4], [4.8, y, -6]]), stem([[-1, y, 0.6], [-4.6, y, -3], [-6, y, -6.4]]))
  const flower = (x: number, z: number, r: number, c: string, m: number) => [...range(m).map((i) => { const a = (i / m) * PI * 2; return noOutline(turn(ball(r, c, { x: x + Math.cos(a) * r * 1.05, y: y + 0.05, z: z + Math.sin(a) * r * 1.05 }, [1.05, 0.12, 0.62], [10, 6]), 0, -a)) }), noOutline(ball(r * 0.55, '#d9a441', { x, y: y + 0.12, z }, [1, 0.35, 1], [10, 6]))]
  sheet.add(...flower(-0.7, -10.2, 1.5, '#c98aa0', 7), ...flower(5, -6.6, 1.3, '#8a7fb0', 6), ...flower(-6.1, -7, 1.2, '#8a7fb0', 6))
  for (const [x, z, a] of [[-4.2, 6.4, 0.6], [0.6, 6, -0.7], [-3.4, 1.4, 0.8], [2.6, 2, -0.8]]) sheet.add(noOutline(turn(ball(2.1, '#7d9a62', { x, y: y + 0.03, z }, [0.45, 0.09, 1.1], [10, 6]), 0, a)))
  sheet.add(rbox(8, 0.12, 4.6, '#fffaf0', { x: 6, y: 0.74, z: 11 }, 0.03), ...range(3).map((i) => noOutline(box([6, 5, 3.6][i], 0.06, 0.28, '#8a8478', { x: 5.4, y: 0.86, z: 9.7 + i * 1.3 }))), ...[[-1.9, 6.4], [0.1, -5]].map(([x, z]) => noOutline(rbox(3, 0.1, 0.9, '#e0d3b4', { x, y: 0.98, z }, 0.03))))
  sheet.rotation.y = -0.08
  g.add(sheet)
  // 镊子
  g.add(at(23.8, 0.76, 3.4, ...[-1, 1].map((k) => turn(rbox(0.5, 0.35, 11, brass, { x: k * 0.55 }, 0.12), 0, k * 0.07)), rbox(1.2, 0.5, 1.8, brass, { z: 5.2 }, 0.2)))
  return g
}

// ---------- 桌游收纳柜：左边一扇嵌着骰点的柜门，中间三层敞格码着桌游盒，右边四只浅抽屉收骰子、卡牌和小人 ----------

const GC = { w: 126, d: 42, h: 88, leg: 13, t: 2, x: 21, fd: 1.8 }
const GC_Y0 = GC.leg + GC.t
const GC_SHELF = [GC_Y0, GC_Y0 + 24, GC_Y0 + 48]
const gcDr = (i: number) => GC.leg + 0.6 + i * 18.15
const gcTray = (i: number): Tray => [GC.x + 2, GC.w / 2 - 3, gcDr(i) + 1.8, 10.5, GC.d / 2 - GC.fd, 34]
function gameCabinet(p: string[]) {
  const [wood, front, metal, felt] = p
  const g = new THREE.Group()
  const { w, d, h, leg, t } = GC
  const db = d - GC.fd
  const zc = -GC.fd / 2
  const inn = shade(wood, 0.05)
  // 柜体：顶板压着两侧板、两道立板，背板、底板
  g.add(rbox(w, 2.4, d, wood, { y: h - 2.4 }, 0.6), rbox(w, t, db, wood, { y: leg, z: zc }, 0.3))
  for (const x of [-w / 2 + t / 2, -GC.x, GC.x, w / 2 - t / 2]) g.add(rbox(t, h - leg - 2.2, db, wood, { x, y: leg, z: zc }, 0.3))
  g.add(rbox(w - 2, h - leg - 3, 1.2, shade(wood, -0.05), { y: leg + 0.6, z: -d / 2 + 0.7 }, 0.2))
  // 斜腿 + 横撑
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) g.add(rod3([s * (w / 2 - 9), 0.9, k * 15], [s * (w / 2 - 12), leg + 0.4, k * 12.4], 1.6, wood, 14), cyl(1.6, 1.6, 1, metal, { x: s * (w / 2 - 9), z: k * 15 }, 14))
    g.add(rbox(4, 2, 30, wood, { x: s * (w / 2 - 12), y: leg - 1.9 }, 0.4))
  }
  // 中间、左边的层板
  for (const y of GC_SHELF.slice(1)) g.add(rbox(GC.x * 2 - t + 0.2, 1.6, db - 1.4, inn, { y: y - 1.6, z: zc + 0.6 }, 0.2))
  g.add(rbox(w / 2 - GC.x - t + 0.2, 1.6, db - 4, inn, { x: -(w / 2 + GC.x) / 2 - 0.5 + 0.5, y: GC_Y0 + 34, z: zc - 0.6 }, 0.2))
  // 柜门：右边是把手，嵌五点骰面
  const [dx0, dx1] = [-w / 2 + 0.8, -GC.x + 0.7]
  const dcx = (dx0 + dx1) / 2
  const door: THREE.Object3D[] = [rbox(dx1 - dx0, h - leg - 3.2, GC.fd, front, { x: dcx, y: leg + 0.4, z: d / 2 - GC.fd / 2 }, 0.5)]
  const my = leg + (h - leg) / 2 - 1
  door.push(noOutline(at(dcx, my - 13, d / 2, rbox(26, 26, 0.5, shade(front, -0.07), {}, 0.2))), ...[[-8, -8], [8, -8], [0, 0], [-8, 8], [8, 8]].map(([a, b]) => cylZ(2.3, 0.7, metal, dcx + a, my + b, d / 2 + 0.2, 20)))
  door.push(cylZ(0.5, 1.6, metal, dx1 - 3.4, my + 22, d / 2 + 0.6, 10), rbox(2, 2, 1.4, metal, { x: dx1 - 3.4, y: my + 21, z: d / 2 + 1.5 }, 0.4))
  g.add(swingDoor(door, dx0, d / 2, 'left'))
  // 抽屉：面板交替深浅，一颗小骰子当拉手
  for (const i of range(4)) {
    const y = gcDr(i)
    const x0 = GC.x - 0.7
    const x1 = w / 2 - 0.8
    const cx = (x0 + x1) / 2
    const face: THREE.Object3D[] = [rbox(x1 - x0, 17.7, GC.fd, i % 2 ? front : shade(front, -0.05), { x: cx, y, z: d / 2 - GC.fd / 2 }, 0.5), cylZ(0.5, 1.6, metal, cx, y + 9, d / 2 + 0.6, 10), rbox(2, 2, 1.4, metal, { x: cx, y: y + 8, z: d / 2 + 1.5 }, 0.4)]
    const dr = trayDrawer(face, gcTray(i), inn)
    if (i === 3) {
      // 最上层：绒布衬底，骰子一格、小人一格、两叠卡牌一格
      const b = dr.children[dr.children.length - 1]
      const [a0, a1, ty, , tz, td] = gcTray(i)
      const fy = ty + 1
      const mx = (a0 + a1) / 2
      b.add(tagMat(rbox(a1 - a0 - 2.2, 0.4, td - 1.4, felt, { x: mx, y: fy, z: tz - td / 2 }, 0.1), 'fabric'), ...[-6, 6].map((k) => rbox(0.8, 6, td - 1.2, inn, { x: mx + k, y: fy, z: tz - td / 2 }, 0.2)))
      const cs = ['#c8473a', '#3f6b8f', '#e3b549', '#5f8f63', PAPER]
      for (const k of range(12)) b.add(turn(rbox(1.7, 1.7, 1.7, cs[k % 5], { x: mx - 14.4 + (k % 3) * 2.9, y: fy + 0.35, z: tz - 5 - Math.floor(k / 3) * 4 }, 0.3), 0, k * 0.7))
      for (const k of range(10)) b.add(at(mx - 3 + (k % 2) * 6, fy + 0.3, tz - 4 - Math.floor(k / 2) * 5, cyl(0.6, 1.2, 2.4, cs[k % 4], {}, 10), ball(0.8, cs[k % 4], { y: 2.9 }, undefined, [10, 8])))
      for (const k of range(2)) b.add(rbox(6.4, 3 + k, 9, PAPER, { x: mx + 12.4, y: fy + 0.3, z: tz - 7 - k * 12 }, 0.2), rbox(6.5, 0.3, 9.1, cs[k], { x: mx + 12.4, y: fy + 3.2 + k, z: tz - 7 - k * 12 }, 0.1))
    }
    g.add(dr)
  }
  // 桌游盒：三层，平放的一摞、竖插的一排、混放
  const tone = ['#b8473c', '#2f5d73', '#d9a13c', '#5f7f55', '#6d5a86', '#e6dcc6', '#38424a', '#c9764a']
  const gameBox = (bw: number, bh: number, bd: number, c: number, x: number, y: number, z: number) => {
    const col = tone[c % 8]
    const o = tone[(c + 3) % 8]
    return at(x, y, z, rbox(bw, bh, bd, col, {}, 0.25), noOutline(box(bw * 0.5, Math.max(0.8, bh * 0.3), 0.12, o === col ? PAPER : o, { x: -bw * 0.12, y: bh * 0.36, z: bd / 2 + 0.02 })), noOutline(box(bw * 0.12, bh * 0.42, 0.12, PAPER, { x: bw * 0.36, y: bh * 0.3, z: bd / 2 + 0.02 })))
  }
  let y = GC_SHELF[0]
  for (const [i, [bw, bh, bd]] of ([[31, 7, 30], [30, 6.4, 29], [28, 5, 27]] as V3[]).entries()) { g.add(turn(gameBox(bw, bh, bd, i, -2 + i * 0.6, y, 1.6), 0, (i % 2) * 0.04 - 0.02)); y += bh }
  // 竖插：盒脊朝外
  let x = -18.6
  for (const [i, [bw, bh]] of ([[6.4, 20], [5, 19], [7, 20.4], [4.6, 17], [6, 19.6]] as V2[]).entries()) {
    const col = tone[(i + 3) % 8]
    g.add(at(x + bw / 2, GC_SHELF[1], 1.4, rbox(bw - 0.1, bh, 27, col, {}, 0.25), noOutline(box(bw * 0.5, bh * 0.44, 0.12, i % 2 ? PAPER : tone[(i + 6) % 8], { y: bh * 0.34, z: 13.52 })), noOutline(box(bw * 0.5, 1.6, 0.12, PAPER, { y: bh * 0.1, z: 13.52 }))))
    x += bw
  }
  g.add(gameBox(7.4, 4.4, 10, 2, 15.6, GC_SHELF[1], 6), gameBox(7, 4, 10, 6, 15.4, GC_SHELF[1] + 4.4, 5.6))
  y = GC_SHELF[2]
  for (const [i, [bw, bh, bd]] of ([[24, 6, 24], [22, 5, 22], [16, 4.4, 20]] as V3[]).entries()) { g.add(turn(gameBox(bw, bh, bd, i + 4, -6 + i * 0.8, y, 2.4), 0, i * 0.05 - 0.04)); y += bh }
  // 骰子塔：小木塔带一只接骰子的托盘
  g.add(at(13.6, GC_SHELF[2], 1, rbox(8, 14, 7, felt, { z: -2.4 }, 0.4), rbox(9, 1, 8, wood, { y: 13.6, z: -2.4 }, 0.3), noOutline(rbox(5.6, 3.6, 0.3, DARK, { y: 0.8, z: 1.1 }, 0.1)), rbox(9, 0.8, 8, wood, { z: 5 }, 0.2), ...[-1, 1].map((s) => rbox(0.7, 1.8, 8, wood, { x: s * 4.2, z: 5 }, 0.2)), rbox(9, 1.8, 0.7, wood, { z: 8.8 }, 0.2), turn(rbox(1.6, 1.6, 1.6, tone[0], { x: 1.4, y: 0.78, z: 5.4 }, 0.3), 0, 0.5), turn(rbox(1.6, 1.6, 1.6, PAPER, { x: -1.6, y: 0.78, z: 4.6 }, 0.3), 0, -0.3)))
  return g
}
const GC_SURFS: SurfaceDef[] = [
  { y: GC_Y0, h: 31.6, inside: true, shape: [rectPoly(-60.4, -19, -22.6, 17)] },
  { y: GC_Y0 + 35.6, h: 34, inside: true, shape: [rectPoly(-60.4, -19, -22.6, 15)] },
  ...range(3).map((i) => trayBoxLevel(...gcTray(i))),
]

// ---------- 落地鱼竿架：底下一只渔具抽屉，上面六根带轮的竿子插在底座的孔里，中段夹在开口横档上 ----------

const FR = { w: 74, d: 34, body: 26, rail: 98, top: 200, fd: 1.8 }
const FR_TRAY: Tray = [-FR.w / 2 + 3, FR.w / 2 - 3, 7.6, 13, FR.d / 2 - FR.fd, 28]
/** 一根立着的竿：手把、轮座、纺车轮、渐细的竿身、导环；原点在把尾，轮子朝 +z */
function fishingRod(h: number, grip: string, blank: string, reel: string) {
  const g = at(0, 0, 0)
  g.add(cyl(1.25, 1.25, 1.6, DARK, {}, 14), cyl(1.05, 1.15, 13, grip, { y: 1.5 }, 14), cyl(0.9, 0.9, 9, blank, { y: 14.4 }, 12), cyl(0.95, 1.05, 11, grip, { y: 23 }, 14), cyl(0.55, 0.95, 1.6, DARK, { y: 34 }, 12))
  g.add(cyl(0.16, 0.55, h - 35, blank, { y: 35 }, 6))
  const ys = [52, 78, 104, 128, 150, 168].filter((y) => y < h - 6)
  for (const [i, y] of ys.entries()) {
    const r = 1.7 - i * 0.22
    const q = 0.55 - (0.39 * (y - 35)) / (h - 35)
    g.add(torus(r, 0.16, STEEL, { y, z: q + r + 0.45, rx: PI / 2 - 0.25 }, PI * 2, [4, 12]), rod3([0, y - 2.6, q - 0.1], [0, y, q + 0.6], 0.16, STEEL, 4), cyl(q + 0.14, q + 0.14, 1.2, reel, { y: y - 3 }, 6))
  }
  g.add(torus(0.5, 0.13, STEEL, { y: h - 0.3, z: 0.4, rx: PI / 2 }, PI * 2, [5, 12]))
  // 纺车轮：脚、机身、线杯、线壳上的导线钢丝、摇把
  g.add(rbox(1, 6, 1, reel, { y: 16, z: 0.9 }, 0.3), rbox(0.9, 1.6, 4, reel, { y: 18.4, z: 2.6 }, 0.3), ball(2.3, reel, { y: 18, z: 5.6 }, [0.72, 1.2, 1], [12, 8]))
  g.add(cyl(2.5, 2.5, 1.4, DARK, { y: 20, z: 6 }, 18), cyl(1.7, 1.7, 2.6, '#c9d8a0', { y: 21.2, z: 6 }, 16), cyl(2.3, 2, 1, reel, { y: 23.6, z: 6 }, 18), cyl(0.7, 0.7, 0.8, STEEL, { y: 24.4, z: 6 }, 10), torus(2.7, 0.16, STEEL, { y: 21.4, z: 6, rx: 0.5 }, PI, [5, 14]))
  g.add(cylX(0.45, 3.4, STEEL, 2.6, 18, 5.6, 8), rod3([4.2, 18, 5.6], [4.4, 13.8, 6], 0.4, STEEL, 8), capsuleKnob(5.4, 13.6, 6, DARK))
  return g
}
const capsuleKnob = (x: number, y: number, z: number, c: string) => ball(1, c, { x, y, z }, [1.25, 0.8, 0.8], [10, 8])
function rodStand(p: string[]) {
  const [wood, front, metal, cork] = p
  const g = new THREE.Group()
  const { w, d, body, rail } = FR
  const dk = shade(wood, -0.06)
  // 底柜：空心柜体 + 一只抽屉
  g.add(rbox(w - 4, 3.6, d - 5, dk, { z: -0.6 }, 0.3), hollow(w, body - 3.4, d - FR.fd, wood, { y: 3.4, z: -FR.fd / 2 }, 1.8))
  const zf = d / 2
  const face: THREE.Object3D[] = [rbox(w - 1.2, body - 4.4, FR.fd, front, { y: 3.8, z: zf - FR.fd / 2 }, 0.5)]
  for (const s of [-1, 1]) face.push(tube([[s * 18 - 4, 15.6, zf - 0.2], [s * 18 - 3.8, 15.4, zf + 1.3], [s * 18 - 2, 14.4, zf + 1.6], [s * 18 + 2, 14.4, zf + 1.6], [s * 18 + 3.8, 15.4, zf + 1.3], [s * 18 + 4, 15.6, zf - 0.2]], 0.45, metal, { seg: 24, radial: 8 }), ...[-4, 4].map((k) => cylZ(1.1, 0.5, metal, s * 18 + k, 15.6, zf + 0.1, 12)))
  face.push(rbox(11, 4.4, 0.4, metal, { y: 11.6, z: zf + 0.1 }, 0.15), rbox(9.4, 3, 0.3, PAPER, { y: 12.3, z: zf + 0.25 }, 0.08))
  g.add(trayDrawer(face, FR_TRAY, shade(wood, 0.05)))
  // 立板两块，顶端斜切；上横档带六个开口夹，背后一根拉条
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 1.6)
    g.add(rbox(3, rail - body + 5, 12, wood, { x, y: body - 0.2, z: -5 }, 0.7))
  }
  g.add(rbox(w - 5.8, 6, 2, dk, { y: rail - 6, z: -9.6 }, 0.4), rbox(w - 5.8, 5, 2, dk, { y: 52, z: -9.6 }, 0.4), rbox(w - 5.8, 2, 4.4, wood, { y: rail - 4, z: -6.6 }, 0.3))
  // 底座的插孔板
  g.add(rbox(w - 6.2, 2.4, 13, dk, { y: body - 0.2, z: -4 }, 0.5))
  const rods: [number, string, string][] = [[178, cork, '#39465a'], [168, DARK, '#7a2e2a'], [186, cork, '#2f3336'], [172, DARK, '#4c6a4f'], [180, cork, '#5a4630'], [165, cork, '#39465a']]
  for (const [i, [h, grip, blank]] of rods.entries()) {
    const x = -28 + i * 11.2
    const z = -2.4
    g.add(cyl(2, 2, 1, metal, { x, y: body + 1.7, z }, 18))
    g.add(at(x, body + 2.6, z, fishingRod(h - 12, grip, blank, [metal, '#c3c7cc', DARK][i % 3])))
    // 开口夹：软垫抱着竿身
    g.add(at(x, rail - 3, z, cylZ(0.9, 2.6, metal, 0, 0, -2, 10), torus(1.1, 0.42, DARK, { rx: PI / 2, rz: -0.6 }, PI * 1.5, [6, 14])))
  }
  // 右前角挂着抄网和一块布：抄网的圈靠在立板外不占宽，这里只挂一把剪线钳
  g.add(at(w / 2 - 1.6, 70, 1.2, cylZ(0.4, 2.4, metal, 0, 6, 0.6, 8), tube([[0, 5.8, 1.2], [1, 3.6, 1.2], [0, 1.6, 1.2], [-1, 3.6, 1.2], [0, 5.8, 1.2]], 0.16, cork, { seg: 20, radial: 5 }), rbox(1.6, 5, 0.7, metal, { y: -3, z: 1.2 }, 0.2), ...[-1, 1].map((s) => turn(rbox(0.9, 7, 0.8, DARK, { x: s * 0.8, y: -10, z: 1.2 }, 0.3), 0, 0, s * 0.08))))
  return g
}

// ---------- 乐谱柜：顶上斜面谱台摊着一本乐谱，中间八只浅抽屉按编号放散页，最下面敞格竖插着成册的谱子 ----------

const SB = { w: 64, d: 42, h: 104, y0: 38, dh: 8, n: 8, fd: 1.6 }
const sbY = (i: number) => SB.y0 + 2 + i * SB.dh
const sbTray = (i: number): Tray => [-SB.w / 2 + 3.3, SB.w / 2 - 3.3, sbY(i) + 0.8, 5.4, SB.d / 2 - SB.fd - 1, 35]
/** 一面谱纸：四行五线谱加音符，平放在 y = 0，朝上；中心在原点 */
function scorePage(w: number, d: number, seed: number, notesOn = true) {
  const g = new THREE.Group()
  g.add(noOutline(bakeMeshes(range(4).flatMap((r) => range(5).map((l) => box(w - 3, 0.04, 0.12, '#8d877a', { y: 0, z: -d / 2 + 4 + r * (d - 6) / 4 + l * 0.62 }))), '#8d877a')))
  if (!notesOn) return g
  const notes = range(4).flatMap((r) => range(6).flatMap((i) => {
    const k = (i * 3 + r * 5 + seed) % 5
    const x = -w / 2 + 3.4 + i * ((w - 6) / 5.4)
    const z = -d / 2 + 4 + (r * (d - 6)) / 4 + k * 0.62
    return [box(0.75, 0.05, 0.55, '#3a3632', { x, y: 0.02, z }), box(0.14, 0.05, 2, '#3a3632', { x: x + 0.34, y: 0.02, z: z - 1 })]
  }))
  g.add(noOutline(bakeMeshes(notes, '#3a3632')))
  return g
}
function scoreCabinet(p: string[]) {
  const [wood, metal, cover] = p
  const g = new THREE.Group()
  const { w, d, h, y0 } = SB
  const dk = shade(wood, -0.06)
  const inn = shade(wood, 0.05)
  const z1 = d / 2
  // 柜体：两侧板落地、背板、底板、隔板、顶板
  for (const s of [-1, 1]) g.add(rbox(2, h - 1.8, d - 2, wood, { x: s * (w / 2 - 2), z: 0 }, 0.4))
  g.add(rbox(w - 5, h - 6, 1.4, dk, { y: 4, z: -z1 + 2 }, 0.2), rbox(w - 5.8, 2, d - 3.4, wood, { y: 5, z: 0 }, 0.3), rbox(w - 5.8, 4.6, 1.6, dk, { y: 0.6, z: z1 - 4 }, 0.3), rbox(w - 5.8, 2, d - 3, wood, { y: y0 - 0.4, z: 0 }, 0.3), rbox(w, 2, d, wood, { y: h - 2 }, 0.6))
  // 敞格：一道竖隔板，两边插着谱册
  g.add(rbox(1.4, y0 - 7, d - 5, inn, { x: 6, y: 6.6, z: -0.4 }, 0.2))
  const cs = [cover, '#d9cbb0', '#4a5a66', '#8a4a3c', '#6f7f5f', '#c79a4a', '#3b3a3c']
  let x = -w / 2 + 3.4
  for (const i of range(14)) {
    const t = [2.2, 1.4, 3, 1.8, 2.6][i % 5]
    if (x + t > 5) break
    const hh = [29.6, 28.4, 30, 27.6][i % 4]
    g.add(rbox(t - 0.1, hh, 22.6, cs[(i * 3) % 7], { x: x + t / 2, y: 6.9, z: 5 }, 0.2), noOutline(box(t * 0.5, 5, 0.1, i % 3 ? PAPER : metal, { x: x + t / 2, y: 6.9 + hh * 0.62, z: 16.36 })))
    x += t
  }
  // 右格：几只插着分谱的文件盒
  for (const i of range(3)) g.add(at(10.6 + i * 6.8, 6.9, 4, rbox(6.4, 26, 24, [cover, dk, cover][i], {}, 0.4), noOutline(rbox(4, 7, 0.3, PAPER, { y: 14, z: 12 }, 0.1)), noOutline(box(2.6, 0.5, 0.1, '#8a8478', { y: 18.6, z: 12.2 })), noOutline(box(2, 0.4, 0.1, '#8a8478', { y: 16.8, z: 12.2 })), cylZ(1, 0.4, metal, 0, 7, 12.1, 14)))
  // 浅抽屉：面板下沿一道指槽，中间小圆钮，左边标签框
  for (const i of range(SB.n)) {
    const y = sbY(i) - 0.2
    const zf = z1 - 1 - SB.fd / 2
    const face: THREE.Object3D[] = [rbox(w - 6.6, SB.dh - 0.5, SB.fd, i % 2 ? wood : shade(wood, 0.03), { y, z: zf }, 0.4)]
    for (const s of [-1, 1]) face.push(cylZ(0.4, 1, metal, s * 16, y + 3.6, z1 - 0.6, 8), ball(0.95, metal, { x: s * 16, y: y + 3.6, z: z1 + 0.1 }, [1, 1, 0.75], [10, 6]))
    face.push(box(9, 3.4, 0.4, metal, { y: y + 2, z: z1 - 0.95 }), noOutline(box(7.8, 2.4, 0.3, PAPER, { y: y + 2.5, z: z1 - 0.8 })), noOutline(box(4.6, 0.4, 0.08, '#8a8478', { y: y + 3.5, z: z1 - 0.63 })))
    const dr = trayDrawer(face, sbTray(i), inn)
    if (i > 4) {
      // 散页：几叠谱纸，最上面一张看得见五线谱
      const b = dr.children[dr.children.length - 1]
      const [, , ty, , tz] = sbTray(i)
      for (const s of [-1, 1]) {
        const sh = at(s * 13.6, ty + 1, tz - 17, rbox(22, 1.6 + ((i + s) % 2) * 0.5, 30, PAPER, {}, 0.1))
        const pg = scorePage(21, 29, i + s, i === SB.n - 1)
        pg.position.y = 1.65 + ((i + s) % 2) * 0.5
        sh.add(pg)
        b.add(turn(sh, 0, s * 0.03))
      }
    }
    g.add(dr)
  }
  // 谱台：斜面箱，前沿一道托条
  const slope: V2[] = [[-16, 0], [13, 0], [13, 2.4], [-16, 13.4]]
  const body = new THREE.ExtrudeGeometry(new THREE.Shape(slope.map(([z, y]) => new THREE.Vector2(-z, y))), { depth: w - 9, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 1 })
  g.add(mesh(body.translate(0, 0, -(w - 9) / 2).rotateY(PI / 2).translate(0, h - 0.2, 0), dk))
  const a = Math.atan2(11, 29)
  const desk = turn(at(0, h + 2.2, 13), a)
  desk.add(rbox(w - 7, 1.4, 32, wood, { y: 0, z: -15.4 }, 0.4), rbox(w - 7, 3, 1.4, wood, { y: 0, z: 0.2 }, 0.4))
  // 摊开的谱：封皮、两叠纸、五线谱、一支铅笔
  const bk = at(-3, 1.4, -14.6, rbox(43.4, 0.4, 28, cover, {}, 0.15))
  for (const s of [-1, 1]) {
    bk.add(rbox(20.6, 0.9, 26.8, PAPER, { x: s * 10.5, y: 0.35 }, 0.3))
    const pg = scorePage(19, 26, s + 2)
    pg.position.set(s * 10.6, 1.28, 0)
    bk.add(pg)
  }
  desk.add(bk, turn(at(24, 1.75, -9, cylZ(0.36, 13, '#c79a4a', 0, 0, 0, 6), cylZ(0.37, 1.4, '#c0605a', 0, 0, 7, 6), cylZ(0.12, 1.2, DARK, 0, 0, -7, 6)), 0, 0.16))
  g.add(desk)
  return g
}
const SB_SURFS: SurfaceDef[] = range(5).map((i) => trayBoxLevel(...sbTray(i)))

// ---------- 台座式天文望远镜：转盘摇箱上架着一支粗镜筒的反射望远镜，镜筒仰着四十来度，敞口里看得见副镜和支架 ----------

const DB = { r: 13.4, ax: 60, lo: 40, up: 66, tilt: 0.72, x: 15.6 }
function dobsonian(p: string[]) {
  const [tubeC, wood, metal] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.07)
  // 底盘：三只脚、固定底板、转盘
  for (const i of range(3)) { const a = PI / 2 + (i * PI * 2) / 3; g.add(cyl(3, 3.4, 2.4, DARK, { x: Math.cos(a) * 21, z: Math.sin(a) * 21 }, 18)) }
  g.add(cyl(27, 27, 2, dk, { y: 2.3 }, 48), cyl(24, 24, 0.8, metal, { y: 4.2 }, 40), cyl(27, 27, 2, wood, { y: 4.9 }, 48))
  // 摇箱：两块侧板，顶上挖出托耳轴的弧口；前板带提手孔
  const { ax, x } = DB
  const er = 8
  const arc = range(13).map((i): V2 => { const a = -0.25 - (i / 12) * (PI - 0.5); return [Math.cos(a) * er, ax + Math.sin(a) * er] })
  const side: V2[] = [[-20, 6.6], [20, 6.6], [16, ax - 6], [13.4, ax - 1.98], ...arc, [-13.4, ax - 1.98], [-16, ax - 6]]
  for (const s of [-1, 1]) {
    const sh = new THREE.ExtrudeGeometry(new THREE.Shape(side.map(([z, y]) => new THREE.Vector2(-z, y))), { depth: 1.8, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelOffset: -0.2, bevelSegments: 1 })
    g.add(mesh(sh.translate(0, 0, -0.9).rotateY(PI / 2).translate(s * (x + 1.1), 0, 0), wood))
  }
  const fb = at(0, 6.7, 17.4, rbox(x * 2 + 0.4, 30, 1.8, wood, {}, 0.3), noOutline(rbox(11, 3, 0.3, shade(wood, -0.3), { y: 22, z: 0.9 }, 0.14)), noOutline(rbox(11, 3, 0.3, shade(wood, -0.3), { y: 22, z: -0.9 }, 0.14)))
  g.add(fb)
  // 目镜架：侧板外一条小搁板，插着两只目镜
  g.add(rbox(4.6, 1.2, 20, dk, { x: x + 4.2, y: 40, z: 0 }, 0.3), ...[-5, 4].map((z) => at(x + 4.6, 41.1, z, cyl(1.5, 1.5, 3.4, DARK, {}, 16), cyl(1.9, 1.7, 1.6, metal, { y: 3 }, 16))))
  // 镜筒：局部 y 沿光轴朝上，原点在耳轴
  const t = turn(at(0, ax, 0), DB.tilt)
  const { r, lo, up } = DB
  t.add(lathe([[0.001, -lo + 1.2], [r - 0.8, -lo + 1.2], [r - 0.8, -lo], [r, -lo], [r, up], [r - 0.7, up], [r - 0.7, up - 40], [0.001, up - 40]], tubeC, 40))
  t.add(noOutline(lathe([[r - 0.75, up - 0.3], [r - 0.9, up - 0.3], [r - 0.9, up - 39.8], [0.001, up - 39.8]].reverse() as V2[], '#33353a', 40)))
  for (const y of [-lo - 0.2, up - 2.8]) t.add(lathe([[r - 0.4, y], [r + 0.5, y], [r + 0.5, y + 3], [r - 0.4, y + 3], [r - 0.4, y]], metal, 40))
  // 主镜座后面的三颗校准旋钮
  t.add(cyl(r - 1.4, r - 1.4, 1, DARK, { y: -lo + 0.5 }, 32), ...range(3).map((i) => { const a = (i * PI * 2) / 3 + 0.4; return cyl(1.4, 1.4, 2, metal, { x: Math.cos(a) * 8, y: -lo - 1.2, z: Math.sin(a) * 8 }, 14) }))
  // 副镜：四片薄支架、中间斜切的小镜座
  t.add(...[0, 1].map((i) => turn(at(0, up - 6, 0, rbox((r - 0.7) * 2, 3, 0.35, STEEL, {}, 0.08)), 0, PI / 4 + (i * PI) / 2)), cyl(2.4, 2.4, 5.4, DARK, { y: up - 7.6 }, 20))
  // 耳轴：两侧大圆盘落在摇箱弧口里
  for (const s of [-1, 1]) t.add(cylX(er, 3.4, metal, s * (x + 0.4), 0, 0, 36), cylX(er - 2.4, 0.8, dk, s * (x + 2.3), 0, 0, 28), rbox(2.6, 14, 11, dk, { x: s * (r - 0.2), y: -7, z: 0 }, 0.5))
  // 调焦座 + 目镜：装在朝上那一侧偏右；寻星镜并在旁边
  const fo = turn(at(0, up - 11, 0), 0, 0.5)
  fo.add(rbox(7, 7, 1.6, metal, { y: -3.5, z: -r - 0.4 }, 0.4), cylZ(2.5, 5, metal, 0, 0, -r - 3.4, 22), cylZ(2, 4, STEEL, 0, 0, -r - 7, 20), cylZ(2.3, 4, DARK, 0, 0, -r - 10.4, 20), cylX(0.6, 9, STEEL, 0, 0, -r - 3, 10), ...[-1, 1].map((s) => cylX(1.5, 1.4, DARK, s * 4.6, 0, -r - 3, 16)))
  t.add(fo)
  const fi = turn(at(0, up - 22, 0), 0, -0.35)
  fi.add(rbox(3, 6, 4.4, DARK, { y: 0, z: -r - 1.6 }, 0.4), cyl(1.9, 1.9, 19, tubeC, { y: -7, z: -r - 5 }, 18), cyl(2.5, 2.1, 4.6, metal, { y: 11.6, z: -r - 5 }, 20), noOutline(cyl(2.1, 2.1, 0.2, '#8fb0c4', { y: 16.1, z: -r - 5 }, 18)), cyl(1.6, 1.8, 3.4, DARK, { y: -10, z: -r - 5 }, 16), ...[0, 5].map((y) => cyl(2.5, 2.5, 1, DARK, { y, z: -r - 5 }, 18)))
  t.add(fi)
  g.add(t)
  return g
}

// ---------- 橡木陈酿桶：横躺在木架上的小橡木桶，桶头一只铜龙头，架子下层立着接好的酒瓶和一只量杯 ----------

const OB = { len: 58, r: 22, r1: 18.2, y: 66, w: 56 }
const obR = (z: number) => OB.r - (OB.r - OB.r1) * (z / (OB.len / 2)) ** 2
function oakBarrel(p: string[]) {
  const [oak, stand, hoop, brass] = p
  const g = new THREE.Group()
  const L = OB.len / 2
  // 桶身：二十片桶板各是一段车削面，深浅相间；两头的桶沿翻进去
  const b = turn(at(0, OB.y, 0), PI / 2)
  const prof: V2[] = [[obR(L) - 1.6, -L + 3], [obR(L) - 1.6, -L], [obR(L), -L], ...range(11).map((i): V2 => { const z = -L + 2 + (i * (OB.len - 4)) / 10; return [obR(z), z] }), [obR(L), L], [obR(L) - 1.6, L], [obR(L) - 1.6, L - 3]]
  const n = 20
  for (const i of range(n)) b.add(lathe(prof, [oak, shade(oak, -0.035), shade(oak, 0.02)][i % 3], 2, [(i / n) * PI * 2, (PI * 2) / n]))
  // 桶头：拼板圆盖
  for (const s of [-1, 1]) {
    b.add(cyl(obR(L) - 1.4, obR(L) - 1.4, 1.4, shade(oak, 0.02), { y: s * (L - 2.6) - 0.7 }, 40))
    for (const k of [-10, -5, 0, 5, 10]) { const hw = Math.sqrt((obR(L) - 1.7) ** 2 - k * k); b.add(noOutline(box(0.22, 0.1, hw * 2, shade(oak, -0.22), { x: k, y: s * (L - 1.9) - 0.05 }))) }
  }
  for (const z of [-26.4, -20, -9.6, 9.6, 20, 26.4]) { const [a, c] = [z - 1.4, z + 1.4]; b.add(lathe([[obR(a) - 0.6, a], [obR(a) + 0.35, a], [obR(c) + 0.35, c], [obR(c) - 0.6, c], [obR(a) - 0.6, a]], hoop, 40)) }
  g.add(b)
  // 桶口塞
  g.add(cyl(2.4, 2, 3, stand, { y: OB.y + OB.r - 1 }, 18))
  // 龙头：木塞座、铜管、往下的嘴、十字旋把
  const ty = OB.y - 12
  g.add(cylZ(2, 2, stand, 0, ty, L - 1.4, 18), cylZ(1.1, 9, brass, 0, ty, L + 3, 16), cyl(1.3, 1.5, 3.4, brass, { y: ty - 1.6, z: L + 5.4 }, 16), cyl(0.9, 1, 4.4, brass, { y: ty - 5.4, z: L + 7 }, 14), ball(1.4, brass, { y: ty, z: L + 7 }), cyl(0.5, 0.5, 3, brass, { y: ty + 1.4, z: L + 5.4 }, 10), rbox(6, 1, 1.4, brass, { y: ty + 3.8, z: L + 5.4 }, 0.45))
  // 挂牌：麻绳系在塞子上，垂在桶头
  g.add(rbox(11, 6.4, 0.5, PAPER, { y: OB.y + 1.6, z: L - 1.75 }, 0.15), ...[0, 1, 2].map((i) => noOutline(box([7.6, 6, 4.4][i], 0.5, 0.1, '#8a7a62', { y: OB.y + 6 - i * 1.6, z: L - 1.47 }))))
  // 架子：四条腿、前后两块带弧口的托板、侧横档、下层板条
  const W = OB.w
  for (const z of [-17, 17]) {
    const rr = obR(z) + 0.05
    const h0 = 34
    const hw = 20
    const a0 = Math.asin(hw / (rr + 0.001) > 1 ? 1 : 16 / rr)
    const arc = range(15).map((i): V2 => { const a = -PI / 2 + a0 - (i / 14) * a0 * 2; return [Math.cos(a) * rr, OB.y + Math.sin(a) * rr] })
    const top = arc[0][1]
    const sh = new THREE.Shape([[-W / 2 + 2, h0], [W / 2 - 2, h0], [W / 2 - 2, top], ...arc, [-W / 2 + 2, top]].map(([q, y]) => new THREE.Vector2(q, y)))
    g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelOffset: -0.3, bevelSegments: 1 }).translate(0, 0, z - 1.5), stand))
    for (const s of [-1, 1]) g.add(rbox(4.6, top - 2, 4.6, stand, { x: s * (W / 2 - 2.3), z: z + Math.sign(z) * 3.2 }, 0.6))
  }
  for (const s of [-1, 1]) for (const y of [11, 38]) g.add(rbox(2.4, 5, 38, shade(stand, -0.05), { x: s * (W / 2 - 2.3), y }, 0.4))
  for (const k of range(5)) g.add(rbox(W - 5, 1.6, 7, k % 2 ? stand : shade(stand, 0.03), { y: 15.6, z: -15.6 + k * 7.8 }, 0.3))
  // 下层：四只装好的酒瓶，前面一只空的量杯接着龙头滴下的方向
  for (const [x, z, c] of [[-16, -9, '#54402c'], [-5, -11, '#3f4f3a'], [6, -9, '#54402c'], [17, -11, '#3f4f3a']] as [number, number, string][]) {
    g.add(at(x, 17.1, z, lathe([[0.001, 0], [3.5, 0], [3.8, 0.4], [3.8, 9.4], [3.2, 11], [1.4, 12.6], [1.3, 16], [0.001, 16]], c, 22), lathe([[3.78, 2.6], [3.92, 2.6], [3.92, 7.4], [3.78, 7.4]], PAPER, 22), cyl(1.1, 1.1, 1.8, '#c79a6a', { y: 15.8 }, 12)))
  }
  g.add(at(0, 17.1, 9, cup(4.4, 3.8, 6.4, 0.5, brass, {}, 26), tube([[4, 5.2, 0], [6.4, 5.4, 0], [6.8, 3.4, 0], [6, 1.8, 0], [3.8, 1.6, 0]], 0.4, brass, { seg: 18, radial: 6 })))
  return g
}

// ---------- 素材表 ----------

const CART_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, N.sage]],
  ['modern', [M.walnut, M.char, M.gray]],
  ['modern', [M.white, M.light, M.char]],
  ['farmhouse', [F.oak, F.white, F.navy]],
]
const FILE_PALS: Pal[] = [
  ['modern', [M.light, M.light, M.gray]],
  ['industrial', ['#6f7f78', '#6f7f78', I.steel]],
  ['nordic', [N.sage, N.white, '#8d9296']],
  ['retro', [R.teal, R.cream, R.caramel]],
  ['farmhouse', [F.navy, F.navy, '#b99a5e']],
]
const POD_PALS: Pal[] = [
  ['modern', [M.walnut, M.char, '#5b5f68', '#c96f4a']],
  ['nordic', [N.oak, '#8d9296', N.gray, N.mustard]],
  ['industrial', [I.walnut, I.iron, '#6b6863', I.rust]],
  ['retro', [R.caramel, '#5a4a3c', R.teal, R.mustard]],
]
const DROP_PALS: Pal[] = [
  ['modern', [M.white, M.char, M.gray, '#8fa3a8']],
  ['nordic', [N.linen, '#8d9296', N.sage, N.blue]],
  ['cute', ['#ffd6e0', '#c9ced6', '#a8d4f4', '#ffe08f']],
  ['retro', ['#e0b98a', '#5a4a3c', R.teal, R.mustard]],
]
const SCOPE_PALS: Pal[] = [
  ['modern', ['#5a6b57', M.char, '#8a7a5a']],
  ['modern', [M.char, M.gray, '#6b6f63']],
  ['classic', [CL.navy, '#a98a52', CL.walnut]],
  ['farmhouse', [F.sage, F.oak, F.linen]],
]

const PLANE_PALS: Pal[] = [
  ['nordic', [N.oak, '#ecd7b0', '#8d9296']],
  ['industrial', [I.walnut, '#d2ab78', I.iron]],
  ['farmhouse', [F.oak, '#ead9bb', '#6b6f73']],
  ['japanese', [J.hinoki, '#f0e2c4', J.sumi]],
]
const LEATHER_PALS: Pal[] = [
  ['industrial', [I.walnut, I.leather, I.iron, '#5a3b2a']],
  ['farmhouse', [F.oak, '#a8683a', F.iron, F.navy]],
  ['classic', [CL.walnut, '#8a4a34', CL.gold, '#4d5a48']],
  ['nordic', [N.oak, '#c08a57', '#8d9296', '#6f7f78']],
]
const PRESS_PALS: Pal[] = [
  ['nordic', [N.oak, '#cdb48a', '#8d9296']],
  ['farmhouse', [F.oak, '#d8c6a0', '#b99a5e']],
  ['chinese', [CN.rosewood, '#d9c39a', CN.brass]],
  ['classic', [CL.walnut, CL.cream, CL.gold]],
]
const GAME_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, '#8d9296', N.sage]],
  ['modern', [M.walnut, M.char, '#c9a25a', '#4f6a5c']],
  ['retro', [R.caramel, R.teal, R.cream, R.olive]],
  ['chinese', [CN.walnut, '#7a4a33', CN.brass, '#4f6a5c']],
  ['classic', [CL.walnut, CL.navy, CL.gold, CL.wine]],
]

const ROD_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, '#8d9296', '#d3a978']],
  ['farmhouse', [F.oak, F.navy, '#b99a5e', '#d3a978']],
  ['modern', [M.walnut, M.char, M.gray, '#c99a68']],
  ['chinese', [CN.walnut, CN.walnut, CN.brass, '#d3a978']],
]
const SCORE_PALS: Pal[] = [
  ['classic', [CL.walnut, CL.gold, CL.wine]],
  ['classic', [CL.ivory, CL.gold, CL.navy]],
  ['nordic', [N.oak, '#8d9296', N.sage]],
  ['chinese', [CN.rosewood, CN.brass, '#4f6a5c']],
  ['modern', [M.walnut, M.black, M.char]],
]
const DOB_PALS: Pal[] = [
  ['modern', [M.white, '#4a4c52', '#5b5f68']],
  ['nordic', [N.white, N.oak, '#8d9296']],
  ['classic', [CL.navy, CL.walnut, CL.gold]],
  ['retro', [R.red, R.caramel, '#5a4a3c']],
]
const BARREL_PALS: Pal[] = [
  ['farmhouse', ['#b98a58', '#7a573a', F.iron, '#b99a5e']],
  ['industrial', ['#a8764a', I.iron, I.steel, '#b5774d']],
  ['classic', [CL.walnut, '#5f4634', CL.gold, CL.gold]],
  ['nordic', [N.oak, N.white, '#8d9296', '#c9a25a']],
]

export const WORK_HOBBY: AssetDef[] = [
  define('oh-sit-cart', '升降工作车', 'study', [SC.w, SC.d, 126], CART_PALS, sitCart, {
    type: 'table',
    tags: ['spot-workroom', 'hobby:tech'],
    mats: ['wood', 'metal', 'fabric'],
    surfaces: [{ y: SC.top, h: 30, shape: [rectPoly(7, -21, 33, 21)] }],
  }),
  fronted(2.2, 'oh-file-tower', '四斗文件柜', 'study', [FT.w, FT.d, FT.h], FILE_PALS, fileTower, { type: 'cabinet', tags: ['cabinet', 'storage-cabinet', 'spot-workroom'], mats: ['metal', 'metal', 'metal'], surface: FT.h, surfaceShape: [rectPoly(-21.6, -27, 21.6, 26)], surfaces: FT_SURFS, openable: true }),
  define('oh-podcast-desk', '播客录音桌', 'study', [PD.w, PD.d, 134.2], POD_PALS, podcastDesk, {
    type: 'stream-gear',
    tags: ['hobby:streaming', 'spot-workroom'],
    mats: ['wood', 'metal', 'fabric', 'plastic'],
    surfaces: [{ y: PD.top, h: 18, shape: [rectPoly(-68, 8, -36, 31), rectPoly(36, 8, 68, 31)] }],
  }),
  define('oh-backdrop', '直播背景架', 'study', [214.6, 105, 214], DROP_PALS, fitBuild(backdropStand), { type: 'stream-gear', tags: ['hobby:streaming', 'hobby:photo'], mats: ['paper', 'metal', 'plastic', 'plastic'] }),
  define('oh-spotting-scope', '观鸟镜', 'hobby', [77.2, 74.2, 134], SCOPE_PALS, fitBuild(spottingScope), { type: 'science-kit', tags: ['hobby:birds', 'hobby:outdoor', 'spot-workroom'], mats: ['paint', 'metal', 'fabric'] }),
  define('oh-planing-bench', '木工刨台', 'hobby', [152.4, 67.6, 98.4], PLANE_PALS, fitBuild(planingBench), { type: 'craft-tool', tags: ['tool', 'hobby:maker', 'spot-workroom'], mats: ['wood', 'wood', 'metal'] }),
  define('oh-leather-bench', '皮具工作台', 'hobby', [LB.w, LB.d, 134.7], LEATHER_PALS, leatherBench, { type: 'craft-tool', tags: ['hobby:crafts', 'spot-workroom'], mats: ['wood', 'leather', 'metal', 'leather'] }),
  define('oh-flower-press', '植物压花器', 'hobby', [53.6, 32.8, 15.3], PRESS_PALS, fitBuild(flowerPress), { prop: true, type: 'craft-tool', tags: ['hobby:plants', 'hobby:crafts'], mats: ['wood', 'paper', 'metal'] }),
  fronted(2.2, 'oh-game-cabinet', '桌游收纳柜', 'hobby', [GC.w, GC.d, GC.h], GAME_PALS, gameCabinet, { type: 'cabinet', tags: ['cabinet', 'storage-cabinet', 'hobby:boardgames', 'spot-workroom', 'spot-living'], mats: ['wood', 'paint', 'metal', 'fabric'], surface: GC.h, surfaceShape: [rectPoly(-62, -20, 62, 20)], surfaces: GC_SURFS, openable: true }),
  fronted(2.1, 'oh-rod-stand', '落地鱼竿架', 'hobby', [FR.w, FR.d, 202.6], ROD_PALS, rodStand, { type: 'fishing-gear', tags: ['cabinet', 'hobby:fishing', 'spot-workroom', 'spot-utility'], mats: ['wood', 'paint', 'metal', 'wood'], surfaces: [trayBoxLevel(...FR_TRAY)], openable: true }),
  fronted(0.8, 'oh-score-cabinet', '乐谱柜', 'music', [SB.w, SB.d, 118.5], SCORE_PALS, scoreCabinet, { type: 'cabinet', tags: ['cabinet', 'music-accessory', 'hobby:music', 'spot-workroom'], mats: ['wood', 'metal', 'paper'], surfaces: SB_SURFS, openable: true }),
  define('oh-dobsonian', '台座式天文望远镜', 'hobby', [54, 91, 118.9], DOB_PALS, fitBuild(dobsonian), { type: 'science-kit', tags: ['hobby:science', 'spot-workroom'], mats: ['paint', 'wood', 'metal'] }),
  define('oh-oak-barrel', '橡木陈酿桶', 'dining', [OB.w, 66.4, 90], BARREL_PALS, fitBuild(oakBarrel), { type: 'kitchenware', tags: ['drink', 'spot-dining'], mats: ['wood', 'wood', 'metal', 'metal'] }),
]
