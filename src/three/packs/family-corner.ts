// 孩子、宠物、运动、音乐、手作、收藏的角落（fc- 前缀）：厨房学习塔、沙水桌、木偶剧场、弹珠轨道、猫砂柜、喂食柜……
// 约定见 kit.ts 开头。带翻斗 / 抽屉的柜子侧板用 1.2 厚，抽屉盒才不会嵌进去。

import * as THREE from 'three'
import { ball, box, cup, cyl, puck, rbox, shade, torus, tray } from '../toon'
import { C, drawerBox, drawerLevel, holePanel, innards, movable, rectPoly, type AssetDef } from '../kit'
import { G, PI, bakeMeshes, cappedTube, cylX, cylZ, fitBuild, glassPane, lathe, rod3, sideSlab, taperRod3, type V2 } from '../geo'
import { doorPanel, swingDoor } from '../cabinetKit'
import { CL, CN, F, I, J, M, N, PROP, R, define, fronted, type Pal } from '../packkit'

const STEEL = '#c3c7cc'
const INK = '#2e3036'
const RAD = PI / 180
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 挪到位的小组合 */
function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  g.add(...parts)
  g.position.set(x, y, z)
  return g
}

// ---------- 厨房学习塔：两片开洞的侧板夹着踏板和站台，四周围栏，孩子站上去够得着台面 ----------

const LT = { w: 46, d: 50, h: 92, stand: 45 }
function learningTower(p: string[]) {
  const [wood, rail, pad] = p
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    // 侧板：下面一个拱洞、上面一个大方窗
    g.add(holePanel(LT.d, LT.h, 1.8, wood, [{ kind: 'arch', x: 0, y: 6, w: 26, h: 27 }, { kind: 'rect', x: 0, y: 54, w: 34, h: 28, r: 6 }], { x: s * (LT.w / 2 - 0.9), ry: PI / 2 }, 6))
    // 踏板、站台的托条
    g.add(rbox(1.4, 2.4, 40, rail, { x: s * (LT.w / 2 - 2.4), y: LT.stand - 4.1, z: -2 }, 0.4), rbox(1.4, 2.4, 18, rail, { x: s * (LT.w / 2 - 2.4), y: 19.3, z: 14 }, 0.4))
  }
  const iw = LT.w - 3.4
  g.add(rbox(iw, 1.8, 42, wood, { y: LT.stand - 1.8, z: -2.4 }, 0.5), rbox(36, 0.7, 34, pad, { y: LT.stand - 0.1, z: -2.4 }, 0.3))
  g.add(rbox(iw, 1.8, 20, wood, { y: 21.6, z: 14 }, 0.5), rbox(36, 0.7, 14, pad, { y: 23.3, z: 14.4 }, 0.3))
  // 横撑和护栏：后面两根，前面一根
  for (const [y, z] of [[86, -21], [66, -21], [86, 21], [10, -21]]) g.add(cylX(1.5, iw + 0.8, rail, 0, y, z, 16))
  for (const x of [-10, 0, 10]) g.add(cyl(0.8, 0.8, 20, rail, { x, y: 66, z: -21 }, 12))
  return g
}

// ---------- 沙水桌：木架上嵌两只盆，一边沙子和小城堡，一边水和小船；底下搁板放水桶、铲子 ----------

function sensoryTable(p: string[]) {
  const [wood, binA, binB, toy] = p
  const g = new THREE.Group()
  for (const x of [-38, 38]) for (const z of [-21, 21]) g.add(rbox(4, 47, 4, wood, { x, z }, 1))
  for (const s of [-1, 1]) g.add(rbox(84, 5, 2.4, wood, { y: 44, z: s * 23.4 }, 0.7), rbox(2.4, 5, 44.6, wood, { x: s * 40.8, y: 44 }, 0.7))
  g.add(rbox(2.4, 5, 44.6, wood, { y: 44 }, 0.7))
  // 盆：口沿搭在木架上
  for (const s of [-1, 1]) {
    const c = s < 0 ? binA : binB
    g.add(tray(36, 14, 42, 1.2, c, { x: s * 20.3, y: 35.6 }, 0.5))
    for (const k of [-1, 1]) g.add(rbox(39.2, 1.2, 3, c, { x: s * 20.3, y: 48.9, z: k * 21.6 }, 0.5), rbox(3, 1.2, 40.4, c, { x: s * 20.3 + k * 18.1, y: 48.9 }, 0.5))
  }
  // 沙：起伏的沙面、一座城堡、一把铲子
  const sand = '#ecd2a0'
  g.add(rbox(34.2, 5.6, 40.2, sand, { x: -20.3, y: 36.4 }, 0.8), ball(9, sand, { x: -27, y: 41.6, z: 9 }, [1, 0.32, 1.1]), ball(8, sand, { x: -12, y: 41.4, z: 12 }, [0.8, 0.28, 0.9]))
  const cs = shade(sand, -0.05)
  for (const [x, z, h] of [[-26.4, -11, 7], [-16, -11, 7], [-21.2, -11, 10]]) g.add(cyl(2.9, 3.6, h, cs, { x, y: 41.6, z }, 16), ...range(4).map((i) => box(1.5, 1.4, 1.5, cs, { x: x + Math.cos((i * PI) / 2 + PI / 4) * 2.1, y: 41.4 + h, z: z + Math.sin((i * PI) / 2 + PI / 4) * 2.1 })))
  g.add(rod3([-21.2, 51, -11], [-21.2, 58, -11], 0.25, wood, 8), rbox(4, 2.6, 0.4, toy, { x: -19.2, y: 55, z: -11 }, 0.1))
  const sp = at(-15, 45.2, 8, rbox(5, 1, 7, toy, { z: 6 }, 0.45), cylZ(0.8, 9, toy, 0, 0.6, -1.4, 12), rbox(4, 1.4, 1.6, toy, { y: -0.1, z: -6.2 }, 0.6))
  sp.rotation.set(0.3, 0.7, 0)
  g.add(sp)
  // 水：小船、两只小鸭子色的浮球
  g.add(rbox(34.2, 8, 40.2, '#9fd4ea', { x: 20.3, y: 36.4 }, 0.6))
  const boat = at(16, 43.6, -6, lathe([[0, 0], [3.4, 0], [5, 3], [4.4, 3], [3.2, 1], [0, 1]], toy, 24), cyl(0.35, 0.35, 9.6, wood, { y: 0.8 }, 8), sideSlab([[0.4, 3], [0.4, 10], [4, 3.6]], 0.3, C.white))
  boat.children[0].scale.x = 0.6
  boat.rotation.y = 0.6
  g.add(boat)
  for (const [x, z, c] of [[27, 8, C.lemon], [13, 12, C.red]] as [number, number, string][]) g.add(ball(2.6, c, { x, y: 45.4, z }), ball(0.9, C.white, { x: x + 0.7, y: 47.5, z: z + 0.6 }, undefined, [8, 6]))
  // 搁板：两只收纳桶
  g.add(rbox(78, 1.8, 40, wood, { y: 12 }, 0.5))
  g.add(cup(9, 7, 14, 0.8, binB, { x: -20, y: 13.7, z: 0 }, 28), cappedTube([[-28.6, 26.4, 0], [-26, 31.6, 3], [-20, 33.6, 4.4], [-14, 31.6, 3], [-11.4, 26.4, 0]], 0.5, STEEL, { seg: 18, radial: 6 }))
  // 三只沙模倒扣着摞起来
  for (const i of range(3)) g.add(cup(5.4 - i * 0.9, 4.6 - i * 0.9, 5.4, 0.6, [toy, binA, binB][i], { x: 14, y: 19.1 + i * 5.3, z: 2, rx: PI }, 22))
  return g
}

// ---------- 木偶剧场：带幕布的舞台窗，窗台上探出两只手偶；两翼侧板站得住，背面有搁板放手偶 ----------

/** 手偶：上半身长袍 + 圆脑袋 + 两只手；ear 决定耳朵长短 */
function handPuppet(robe: string, skin: string, ear: number) {
  const g = new THREE.Group()
  g.add(lathe([[0, 0], [3.8, 0], [4, 0.6], [3.3, 6], [2.1, 10.4], [0, 11]], robe, 20))
  g.add(ball(3.7, skin, { y: 13.4 }), ball(1.5, shade(skin, 0.12), { y: 12.4, z: 3 }, [1.1, 0.8, 0.7]), ball(0.5, INK, { y: 13, z: 4.05 }, undefined, [8, 6]))
  for (const s of [-1, 1]) {
    g.add(ball(0.45, INK, { x: s * 1.5, y: 14.2, z: 3.35 }, undefined, [8, 6]))
    g.add(ball(1.3, skin, { x: s * 2, y: 16.6 + ear * 0.8, z: -0.2 }, [0.8, 1 + ear, 0.55], [12, 8]))
    g.add(taperRod3([s * 2, 8.6, 0.4], [s * 5.2, 9.6, 2.2], 1.5, 1.2, robe, 10), ball(1.35, skin, { x: s * 5.6, y: 9.8, z: 2.4 }))
  }
  return g
}
const PT = { w: 92, h: 132 }
function puppetTheater(p: string[]) {
  const [wood, curtain, stripe] = p
  const g = new THREE.Group()
  // 正面：下半实板，上面开舞台窗
  g.add(holePanel(PT.w, 118, 1.8, wood, [{ kind: 'rect', x: 0, y: 62, w: 72, h: 46, r: 3 }], { z: 6 }, 2))
  for (const s of [-1, 1]) g.add(sideSlab([[5.4, 0.02], [5.4, 118], [-6, 118], [-20, 62], [-20, 0.02]], 1.8, wood, s * (PT.w / 2 - 0.9), { bevel: 0.3 }))
  g.add(rbox(PT.w - 3.4, 1.8, 24, wood, { y: 16, z: -7 }, 0.4), rbox(PT.w - 3.4, 8, 1.8, wood, { y: 6, z: -17 }, 0.4), rbox(PT.w - 3.4, 1.8, 24, wood, { y: 42, z: -7 }, 0.4), rbox(PT.w - 3.4, 5, 1.6, wood, { y: 43.6, z: -18 }, 0.4))
  // 舞台台面
  g.add(rbox(78, 2, 17, stripe, { y: 60.2, z: 4 }, 0.6))
  // 下半面板的装饰：框线 + 三颗星
  g.add(rbox(70, 34, 0.9, shade(wood, 0.05), { y: 14, z: 7 }, 0.4))
  for (const x of [-20, 0, 20]) {
    const st = new THREE.Shape(range(10).map((i) => new THREE.Vector2(Math.sin((i / 5) * PI) * (i % 2 ? 2.6 : 6), Math.cos((i / 5) * PI) * (i % 2 ? 2.6 : 6))))
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(st, { depth: 0.6, bevelEnabled: false }), rbox(1, 1, 1, stripe).material)
    m.position.set(x, 30.6, 7.3)
    m.castShadow = m.receiveShadow = true
    g.add(m)
  }
  // 幕布：挂在横杆上，左右各一束褶子，腰间用带子收住
  g.add(cylX(0.9, PT.w - 3, stripe, 0, 110, 2.6, 12))
  const cl: THREE.Mesh[] = []
  for (const s of [-1, 1])
    for (const i of range(5)) {
      const top = s * (37 - i * 4.4)
      const mid = s * (38.6 - i * 1.7)
      cl.push(taperRod3([top, 109.4, 2.6 + (i % 2) * 0.8], [mid, 82, 2.6], 2.4, 1.3, curtain, 10), taperRod3([mid, 82.4, 2.6], [s * (38.8 - i * 2.6), 62.4, 2.6 + (i % 2) * 0.8], 1.3, 1.9, curtain, 10))
    }
  g.add(bakeMeshes(cl, curtain))
  for (const s of [-1, 1]) g.add(rbox(10, 2.2, 5, stripe, { x: s * 35, y: 81, z: 2.6 }, 0.9))
  // 雨棚：条纹瓦片，前沿一排圆垂边
  const n = 9
  const bw = 98 / n
  for (const i of range(n)) {
    const c = i % 2 ? C.white : stripe
    const x = -49 + bw * (i + 0.5)
    g.add(sideSlab([[-2, 130], [-2, 132], [0, 132], [15, 119], [15, 117.4], [14, 117.4]], bw, c, x, { bevel: 0.1 }))
    g.add(cylZ(bw / 2, 1, c, x, 118.2, 14.5, 20))
  }
  g.add(rbox(PT.w - 4, 14, 1.6, wood, { y: 117, z: -1.6 }, 0.4))
  for (const s of [-1, 1]) g.add(rbox(1.6, 3, 8, wood, { x: s * 40, y: 116.4, z: 2.4 }, 0.3))
  // 手偶：台上两只，背面搁板上一只
  g.add(at(-13, 62.1, 5, handPuppet(curtain, '#d9a779', 0)), at(12, 62.1, 5.4, handPuppet(stripe, '#f1ece4', 1.3)), at(18, 43.7, -8, handPuppet(C.leaf, '#e8a25c', 0.5)))
  g.add(rbox(26, 14, 16, curtain, { x: -20, y: 43.7, z: -7 }, 1), rbox(8, 2.4, 0.6, C.white, { x: -20, y: 51, z: -15.1 }, 0.2))
  return g
}

// ---------- 弹珠轨道：两排木柱之间五道来回的斜槽，顶上漏斗，底下接珠盘 ----------

function marbleRun(p: string[]) {
  const [base, trackA, trackB] = p
  const g = new THREE.Group()
  g.add(rbox(46, 1.8, 17, base, {}, 0.6))
  for (const x of [-18, 18]) for (const z of [-4.2, 4.2]) g.add(cyl(1.1, 1.1, 37, base, { x, y: 1.6, z }, 14), ball(1.6, trackB, { x, y: 39.4, z }, undefined, [12, 8]))
  for (const x of [-18, 18]) g.add(cylZ(0.8, 8.4, base, x, 36.6, 0, 10))
  const M5 = ['#e2574c', '#4f8fd6', '#f2c14e', '#5fb878', '#a77bd6']
  for (const i of range(5)) {
    const s = i % 2 ? -1 : 1
    const c = i % 2 ? trackB : trackA
    const y = 32 - i * 6.2
    const t = new THREE.Group()
    // 槽：底 + 两侧边 + 低端挡头（中间留落珠的口）
    t.add(rbox(32, 0.8, 4.6, c, { x: -s * 1.4 }, 0.2))
    for (const k of [-1, 1]) t.add(rbox(37.6, 2.2, 1, c, { z: k * 2.7 }, 0.3))
    t.add(rbox(1, 2.6, 6, c, { x: s * 18.6 }, 0.3))
    t.add(ball(0.95, M5[i], { x: s * (i * 5.4 - 11), y: 1.7 }, undefined, [14, 10]))
    t.position.set(0, y, 0)
    t.rotation.z = -s * 0.085
    g.add(t)
  }
  // 漏斗
  g.add(cup(4.4, 1.7, 4.4, 0.5, trackB, { x: -13.6, y: 35.4, z: 0 }, 24), ball(0.95, M5[3], { x: -14.9, y: 37.7, z: 0.4 }, undefined, [14, 10]))
  g.add(cyl(1.3, 1.3, 2.2, trackB, { x: -13.6, y: 33.9 }, 14))
  // 接珠盘
  g.add(tray(38, 2.4, 9, 0.7, trackA, { y: 1.7 }, 0.3))
  for (const [i, x] of [16.4, 14.2, 11.6, -8].entries()) g.add(ball(0.95, M5[(i + 1) % 5], { x, y: 3.35, z: [1.2, -1.4, 0.6, 0.8][i] }, undefined, [14, 10]))
  return g
}

// ---------- 猫砂柜：左边一格是进猫的拱门和落砂垫，隔板再开一个洞通到右边；右边开门拿出砂盆 ----------

/** 猫砂柜里搁板的顶面高度 */
const LC_SHELF = 47.4
const LC = { w: 96, d: 52, h: 60, base: 5, mid: -12 }
function litterCabinet(p: string[]) {
  const [front, body, acc] = p
  const g = new THREE.Group()
  const zf = LC.d / 2
  const db = LC.d - 1.6
  const y0 = LC.base
  for (const x of [-42, 42]) for (const z of [-20, 19]) g.add(cyl(1.9, 1.5, y0 + 0.2, acc, { x, z }, 14))
  g.add(rbox(LC.w, 1.8, LC.d, body, { y: LC.h - 1.8 }, 0.5), rbox(LC.w - 2, 1.8, db - 0.4, body, { y: y0, z: -0.8 }, 0.4))
  for (const s of [-1, 1]) g.add(rbox(1.6, LC.h - y0 - 1.6, db, body, { x: s * (LC.w / 2 - 0.8), y: y0, z: -0.8 }, 0.4))
  // 背板：两排透气圆孔
  g.add(holePanel(LC.w - 3, 51.6, 1.4, shade(body, -0.04), range(12).map((i) => ({ kind: 'circle' as const, x: 14 + (i % 6) * 5, y: 38 + Math.floor(i / 6) * 5, r: 1.4, n: 12 })), { y: y0 + 1.6, z: -zf + 1 }, 0.5))
  // 隔板：靠后开拱洞
  g.add(holePanel(47.4, 51.6, 1.6, body, [{ kind: 'arch', x: 7, y: 2, w: 21, h: 27 }], { x: LC.mid, y: y0 + 1.6, z: -0.6, ry: PI / 2 }, 0.5))
  // 左边：固定面板 + 拱门门框 + 落砂垫
  const lw = LC.w / 2 + LC.mid - 0.4
  const lx = -LC.w / 2 + lw / 2 + 0.2
  g.add(holePanel(lw, LC.h - y0 - 2.4, 1.6, front, [{ kind: 'arch', x: 0, y: 5, w: 21, h: 28 }], { x: lx, y: y0 + 0.3, z: zf - 0.8 }, 0.6))
  const arch: [number, number, number][] = [[lx - 11, y0 + 5.4, zf], [lx - 11, y0 + 22.8, zf]]
  for (let i = 1; i < 8; i++) arch.push([lx - Math.cos((i / 8) * PI) * 11, y0 + 22.8 + Math.sin((i / 8) * PI) * 11, zf])
  arch.push([lx + 11, y0 + 22.8, zf], [lx + 11, y0 + 5.4, zf])
  g.add(cappedTube(arch, 0.7, acc, { seg: 36, radial: 8 }), rbox(23.4, 1.4, 1.4, acc, { x: lx, y: y0 + 4.4, z: zf }, 0.5))
  g.add(rbox(31, 0.8, 42, '#8d949b', { x: lx, y: y0 + 1.7, z: -1.4 }, 0.3))
  // 右边：砂盆、铲子
  const rx = 17.6
  g.add(tray(50, 15, 40, 1.2, '#dfe3e7', { x: rx, y: y0 + 1.7, z: -2 }, 0.5), rbox(47.8, 6.4, 37.8, '#d9cbb2', { x: rx, y: y0 + 2.7, z: -2 }, 0.6))
  for (const [x, z, k] of [[4, 6, 1], [24, -8, 1.3], [30, 8, 0.9]]) g.add(ball(6 * k, '#d9cbb2', { x, y: y0 + 8.8, z }, [1.2, 0.24, 1], [16, 8]))
  const scoop = at(40.6, y0 + 28, 7, rbox(1, 9, 9, acc, { y: -8 }, 0.4), rbox(1, 11, 2, acc, { y: 0 }, 0.4))
  g.add(scoop, cylX(0.7, 6.4, STEEL, 43.8, y0 + 37.4, 7, 10))
  // 砂盆上方靠后一块搁板，放备用猫砂、垃圾袋
  g.add(rbox(58, 1.4, 22, body, { x: rx, y: LC_SHELF - 1.4, z: -13.8 }, 0.3))
  // 门：竖条格栅
  const x0 = LC.mid + 0.2
  const dw = LC.w / 2 - x0 - 0.3
  const dh = LC.h - y0 - 2.4
  const leaf = at(x0 + dw / 2, y0 + 0.3, zf - 0.8, ...doorPanel('slat', front, acc)(dw, dh))
  g.add(swingDoor([leaf, rbox(1.2, 12, 1.4, acc, { x: x0 + 3.4, y: y0 + 34, z: zf + 0.8 }, 0.4)], LC.w / 2 - 0.3, zf - 0.8, 'right', 100 * RAD))
  return g
}

// ---------- 宠物喂食柜：下面一只抽屉，拉出来就是两只嵌着的碗；中间翻斗装粮，最上面一只浅抽屉放零食和牵绳 ----------

const FS = { w: 58, d: 34, h: 66, base: 4, mid: 23, top: 50 }
const FS_DR = { x0: -FS.w / 2, x1: FS.w / 2, y0: FS.top, y1: FS.h - 2, z: FS.d / 2, depth: 30 }
function feedingStation(p: string[]) {
  const [front, body, acc] = p
  const g = new THREE.Group()
  const zf = FS.d / 2
  const db = FS.d - 1.6
  g.add(rbox(FS.w - 6, FS.base + 0.2, db - 5, shade(body, -0.12), { z: -1.6 }, 0.3))
  for (const s of [-1, 1]) g.add(rbox(1.2, FS.h - FS.base - 1.8, db, body, { x: s * (FS.w / 2 - 0.6), y: FS.base, z: -0.8 }, 0.3))
  g.add(rbox(FS.w + 2, 2, FS.d + 1, body, { y: FS.h - 2, z: 0.5 }, 0.6), rbox(FS.w - 2, 1.4, db - 0.8, body, { y: FS.base, z: -0.6 }, 0.3), rbox(FS.w - 2, 1.4, db - 0.8, body, { y: FS.mid, z: -0.6 }, 0.3), rbox(FS.w - 2, 1.2, db - 3, body, { y: FS.top - 0.8, z: -1.6 }, 0.3))
  g.add(drawerBox({ ...FS_DR, color: front, knob: acc }))
  g.add(rbox(FS.w - 2, FS.h - FS.base - 2, 1.4, shade(body, -0.04), { y: FS.base + 0.2, z: -zf + 0.8 }, 0.3))
  // 碗抽屉：面板 + 盒 + 开两个圆孔的碗架板
  const dr = drawerBox({ x0: -FS.w / 2, x1: FS.w / 2, y0: FS.base, y1: FS.mid + 0.6, z: zf, depth: 30, color: front, knob: acc, pull: 25 })
  const bowls = innards(new THREE.Group())
  bowls.add(holePanel(53.4, 24, 1.4, body, [-1, 1].map((s) => ({ kind: 'circle' as const, x: s * 13, y: 12, r: 8.4 })), { y: 11.4, z: -2.6, rx: -PI / 2 }, 0.6))
  for (const s of [-1, 1]) {
    bowls.add(lathe([[0, 5.6], [5.4, 5.6], [8.2, 11.6], [9.4, 12.2], [9.6, 12.6], [9.2, 12.8], [7.8, 12.2], [5, 6.4], [0, 6.4]], STEEL, 32).translateX(s * 13).translateZ(-14.6))
    if (s < 0) bowls.add(ball(6.4, '#a8683a', { x: -13, y: 9, z: -14.6 }, [1, 0.32, 1]), ...range(9).map((i) => ball(0.8, '#8c5230', { x: -13 + Math.cos(i * 2.4) * (1 + i * 0.45), y: 11 - i * 0.1, z: -14.6 + Math.sin(i * 2.4) * (1 + i * 0.45) }, undefined, [6, 5])))
    else bowls.add(cyl(7.1, 5.8, 3.4, '#9fd4ea', { x: 13, y: 7, z: -14.6 }, 28))
  }
  dr.add(bowls)
  g.add(dr)
  // 粮斗
  const y0 = FS.mid + 0.6
  const h = FS.top - y0 - 0.6
  const t = new THREE.Group()
  t.add(...doorPanel('frame', front, acc)(FS.w - 0.6, h), rbox(12, 1.2, 1.4, acc, { y: h - 4.4, z: 1.7 }, 0.4))
  const inn = innards(new THREE.Group())
  const side: V2[] = [[-0.6, 2.4], [-0.6, 21.6], [-22, 16.4], [-22, 2.4]]
  for (const s of [-1, 1]) inn.add(sideSlab(side, 1, STEEL, s * 25.4, { bevel: 0.15 }))
  inn.add(rbox(50, 1, 21.6, STEEL, { y: 2.4, z: -11.4 }, 0.2), rbox(50, 13.4, 1, STEEL, { y: 2.6, z: -21.6 }, 0.2))
  inn.add(sideSlab([[-0.9, 3.3], [-0.9, 15.6], [-21.3, 12.4], [-21.3, 3.3]], 49.6, '#a8683a', 0, { bevel: 0.2 }))
  inn.add(...range(26).map((i) => ball(1.1, i % 3 ? '#8c5230' : '#c08a56', { x: -22 + ((i * 17) % 45), y: 15.1 - (i % 5) * 0.62, z: -3.6 - (i % 5) * 4 }, undefined, [6, 5])))
  t.add(inn)
  t.position.set(0, y0 + 0.3, zf - 0.8)
  g.add(movable(t, { kind: 'flap', angle: 30 * RAD }))
  // 门面上的爪印
  for (const [x, y, r] of [[0, 0, 2.7], [-3.4, 3.2, 1.2], [-1.2, 4.6, 1.25], [1.2, 4.6, 1.25], [3.4, 3.2, 1.2]]) t.add(cylZ(r, 0.6, acc, x, 9 + y, 0.9, 18))
  return g
}

// ---------- 普拉提核心床：铝轨床架，软垫滑车带肩托和头枕，弹簧挂在前端，脚踏杆在前、绳索立柱在后 ----------

const RF = { w: 68, d: 216 }
function reformer(p: string[]) {
  const [frame, pad, acc] = p
  const g = new THREE.Group()
  const zf = RF.d / 2
  // 床架：四条腿、两根轨、两头横梁
  for (const s of [-1, 1]) {
    for (const z of [-zf + 8, zf - 8]) g.add(rbox(7, 27, 7, frame, { x: s * 30, y: 1, z }, 1), cyl(2.4, 2.8, 1.2, INK, { x: s * 30, z }, 16))
    g.add(rbox(6, 9, RF.d - 8, frame, { x: s * 30, y: 21 }, 1.2), rbox(3, 1.6, RF.d - 24, STEEL, { x: s * 25.8, y: 25.4 }, 0.4))
  }
  for (const z of [-zf + 5, zf - 5]) g.add(rbox(54.6, 9, 6, frame, { y: 21, z }, 1))
  // 前端固定站台、后端木踏板
  g.add(rbox(66, 2, 24, frame, { y: 29.8, z: zf - 14 }, 0.6), rbox(58, 2.6, 19, INK, { y: 31.6, z: zf - 14 }, 1))
  g.add(rbox(66, 2, 15, frame, { y: 29.8, z: -zf + 9 }, 0.6))
  // 滑车：底板 + 软垫 + 肩托 + 头枕，轮子压在轨上
  const cz = -10
  g.add(rbox(56, 2.4, 96, INK, { y: 29.6, z: cz }, 0.5), rbox(57, 6, 78, pad, { y: 31.8, z: cz + 9 }, 2.4), rbox(27, 6, 21, pad, { y: 32.6, z: cz - 36, rx: 0.1 }, 2.4))
  for (const s of [-1, 1]) {
    for (const z of [cz - 40, cz + 40]) g.add(cylX(1.6, 1.8, INK, s * 25.8, 28.4, z, 16), rbox(2.6, 2.4, 5, STEEL, { x: s * 23.7, y: 27.6, z }, 0.4))
    g.add(rbox(5, 1.4, 12, STEEL, { x: s * 19, y: 31.9, z: cz - 33 }, 0.4), rbox(3, 11, 3, STEEL, { x: s * 19, y: 32.6, z: cz - 37 }, 0.6), rbox(12, 10, 6, pad, { x: s * 19, y: 38.4, z: cz - 33.6 }, 2.4))
  }
  // 弹簧：五根，挂在滑车前沿和前横梁的弹簧杆之间
  const z0 = cz + 48
  const z1 = zf - 27
  g.add(cylX(1, 55, STEEL, 0, 26.6, z1, 12))
  for (const i of range(5)) {
    const x = -18 + i * 9
    const n = 9
    const pts: [number, number, number][] = range(n * 4 + 1).map((k) => [x + Math.cos((k * PI) / 2) * 1.2, 27.4 + Math.sin((k * PI) / 2) * 1.2, z0 + 3 + ((z1 - z0 - 6) * k) / (n * 4)])
    g.add(cappedTube(pts, 0.35, [acc, STEEL, acc, STEEL, acc][i], { seg: n * 9, radial: 5, caps: false }))
    g.add(rod3([x, 29.8, z0 - 2], [x + 1.2, 27.4, z0 + 3.2], 0.4, STEEL, 6), rod3([x + 1.2, 27.4, z1 - 3.2], [x, 26.8, z1], 0.4, STEEL, 6))
  }
  // 脚踏杆：U 形，中段包着软套
  const fz = zf - 9
  g.add(cappedTube([[-33, 28, fz - 22], [-33, 42, fz - 20], [-32.2, 60, fz - 17], [-29, 65, fz - 16], [-22, 66, fz - 16], [22, 66, fz - 16], [29, 65, fz - 16], [32.2, 60, fz - 17], [33, 42, fz - 20], [33, 28, fz - 22]], 1.5, STEEL, { seg: 56, radial: 10 }), cylX(2.5, 42, pad, 0, 66, fz - 16, 18))
  for (const s of [-1, 1]) g.add(cylX(3, 2.4, INK, s * 33, 28.6, fz - 22, 18))
  // 立柱 + 滑轮 + 绳索，拉环搭在肩托上
  for (const s of [-1, 1]) {
    const x = s * 27
    g.add(cyl(1.6, 1.6, 40, STEEL, { x, y: 30, z: -zf + 9 }, 16), rbox(4, 5, 5, INK, { x, y: 68.6, z: -zf + 9 }, 1), cylX(2.6, 1.6, STEEL, x, 73.4, -zf + 11.4, 18))
    g.add(cappedTube([[x, 75.8, -zf + 11.4], [x, 70, -zf + 24], [s * 24, 58, -zf + 42], [s * 20, 49.4, cz - 36]], 0.45, C.white, { seg: 28, radial: 6 }))
    g.add(cappedTube([[s * 20, 49.6, cz - 36], [s * 23.6, 48.9, cz - 32], [s * 22.6, 48.9, cz - 28], [s * 17, 48.9, cz - 28], [s * 15.8, 48.9, cz - 32], [s * 20, 49.6, cz - 36]], 0.8, acc, { seg: 28, radial: 8 }))
  }
  return g
}

// ---------- 多把吉他架：三把琴前后排开，琴身坐在包软套的底杆上，琴颈靠着上面的横杆 ----------

/** 琴身轮廓（正面，原点在琴身底边中点）：腰身对称 */
const bodyShape = (w: number, h: number, cut = 0) => {
  const s = new THREE.Shape()
  const a = w / 2
  s.moveTo(0, 0)
  s.bezierCurveTo(a * 0.9, 0, a, h * 0.14, a, h * 0.27)
  s.bezierCurveTo(a, h * 0.45, a * 0.6, h * 0.48, a * 0.62, h * 0.6)
  s.bezierCurveTo(a * 0.66, h * 0.7, a * 0.8, h * 0.72, a * 0.78, h * (0.86 + cut * 0.06))
  s.bezierCurveTo(a * 0.74, h * (0.98 + cut * 0.08), a * 0.4, h * (1 - cut * 0.16), 0, h * (1 - cut * 0.12))
  s.bezierCurveTo(-a * 0.4, h * (1 - cut * 0.16), -a * 0.74, h * (0.98 + cut * 0.1), -a * 0.78, h * (0.86 + cut * 0.08))
  s.bezierCurveTo(-a * 0.8, h * 0.72, -a * 0.66, h * 0.7, -a * 0.62, h * 0.6)
  s.bezierCurveTo(-a * 0.6, h * 0.48, -a, h * 0.45, -a, h * 0.27)
  s.bezierCurveTo(-a, h * 0.14, -a * 0.9, 0, 0, 0)
  return s
}
function plateOf(s: THREE.Shape, t: number, color: string, z: number, bevel = 0.4) {
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 7 })
  geo.translate(0, 0, z - t / 2 + bevel)
  const m = rbox(1, 1, 1, color)
  m.geometry = geo
  m.position.set(0, 0, 0)
  return m
}
/** 一把吉他（正面朝 +z，原点在琴身底边中点、琴身厚度正中）：木吉他带音孔；电吉他薄、带护板和两只拾音器 */
function guitarModel(o: { top: string; side: string; neck: string; electric?: boolean }) {
  const g = new THREE.Group()
  const t = o.electric ? 4.4 : 9.4
  const zt = t / 2
  const h = o.electric ? 40 : 48
  const w = o.electric ? 32 : 37
  g.add(plateOf(bodyShape(w, h, o.electric ? 1 : 0), t, o.side, 0, o.electric ? 0.9 : 0.5))
  if (!o.electric) {
    g.add(plateOf(bodyShape(w - 1.2, h - 1.2), 0.7, o.top, zt + 0.1, 0.15).translateY(0.6))
    g.add(cylZ(5.6, 0.3, shade(o.neck, 0.1), 0, 31, zt + 0.5, 28), cylZ(4.6, 0.3, '#3a2a22', 0, 31, zt + 0.7, 28))
  } else {
    g.add(plateOf(bodyShape(w * 0.62, h * 0.66, 1), 0.5, C.white, zt + 0.1, 0.12).translateY(9))
    for (const y of [16.5, 25]) g.add(rbox(8, 2, 1, INK, { y, z: zt + 0.6 }, 0.4))
    for (const [x, y] of [[9.6, 12], [11.4, 8]]) g.add(cylZ(1.3, 1.2, STEEL, x, y, zt + 0.5, 14))
  }
  const by = o.electric ? 11 : 13
  g.add(rbox(o.electric ? 8 : 14, 2, 1.2, o.neck, { y: by, z: zt + 0.7 }, 0.35))
  // 琴颈、指板、琴头、弦钮
  const y0 = o.electric ? 28 : 35.6
  const top = o.electric ? 84 : 88
  g.add(rbox(5, top - y0, 2.4, o.neck, { y: y0, z: zt - 0.6 }, 0.8), rbox(5, top - y0, 0.7, '#4a3428', { y: y0, z: zt + 0.9 }, 0.2))
  g.add(bakeMeshes(range(12).map((i) => box(5, 0.25, 0.2, STEEL, { y: top - 3.4 * (i + 1) + i * i * 0.05, z: zt + 1.3 })), STEEL))
  g.add(rbox(7.2, 15, 1.8, o.neck, { y: top - 0.6, z: zt - 0.4, rx: -0.12 }, 0.6))
  for (const s of [-1, 1]) for (const i of range(3)) g.add(cylX(0.35, 2.4, STEEL, s * 4.2, top + 3.4 + i * 4, zt - 0.6 - i * 0.46, 8), rbox(1.2, 1.9, 0.7, STEEL, { x: s * 5.6, y: top + 2.5 + i * 4, z: zt - 0.6 - i * 0.46 }, 0.3))
  g.add(bakeMeshes(range(6).map((i) => box(0.13, top - by - 0.6, 0.13, '#e9e4d6', { x: -1.75 + i * 0.7, y: by + 1, z: zt + 1.45 })), '#e9e4d6'))
  return g
}
function guitarRack(p: string[]) {
  const [metal, a, b, c] = p
  const g = new THREE.Group()
  // 侧框：两片 U 形管，上面和横杆连成一体
  for (const s of [-1, 1]) {
    const x = s * 19.4
    g.add(cappedTube([[x, 1.6, 30], [x, 1.6, -26], [x, 4, -31.4], [x, 10, -33], [x, 64, -33], [x, 68.4, -31.4], [x, 70, -27], [x, 70, 6], [x, 68.4, 9.6], [x, 64, 11], [x, 2, 11]], 1.4, metal, { seg: 60, radial: 10 }))
    for (const z of [28, -24]) g.add(rbox(4.4, 1.4, 5, INK, { x, y: 0, z }, 0.5))
    // 底杆：托琴身的软套
    g.add(cylZ(2, 60, INK, s * 9.4, 12, -1, 16))
  }
  for (const z of [-30.4, 11, 28.6]) g.add(cylX(1.2, 39, metal, 0, z > 20 ? 1.8 : 12, z, 12))
  g.add(...[-1, 1].map((s) => rod3([s * 9.4, 11.6, 28], [s * 9.4, 1.8, 28.6], 1.1, metal, 10)))
  // 靠杆：三根，跨在两侧框上，包着软套，两侧各一颗挡珠
  const zs = [-27.4, -9.6, 8.2]
  for (const z of zs) {
    g.add(cylX(1.1, 39, metal, 0, 70, z, 12), cylX(1.7, 17, INK, 0, 70, z, 14))
    for (const s of [-1, 1]) g.add(cylZ(1, 5, INK, s * 5.4, 70.4, z + 2.4, 12))
  }
  const gs = [guitarModel({ top: b, side: shade(b, -0.1), neck: '#7a5236' }), guitarModel({ top: c, side: c, neck: '#c79a6b', electric: true }), guitarModel({ top: a, side: shade(a, -0.14), neck: '#6a4530' })]
  gs.forEach((m, i) => {
    // 琴颈背面靠在软套上：略微后仰
    const tilt = -0.075
    const back = i === 1 ? 0.45 : 2.95
    m.rotation.x = tilt
    m.position.set(0, 13.9, zs[i] + 1.7 - back + 0.075 * 56)
    g.add(m)
  })
  return g
}

// ---------- 手纺车：斜长凳架着大轮，前面锭子上绕着线，后面立着一根裹羊毛的纺杆，底下脚踏板 ----------

function spinningWheel(p: string[]) {
  const [wood, wool, yarn] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.08)
  // 斜凳面 + 三条车旋腿
  const bench = at(0, 40, 0, rbox(74, 4, 17, wood, { y: -2 }, 1.2))
  bench.rotation.z = 0.16
  g.add(bench)
  const leg = (x0: number, y0: number, z0: number, x1: number, z1: number) => {
    const l = Math.hypot(x1 - x0, y0, z1 - z0)
    const m = lathe([[0, 0], [1.5, 0], [1.7, 1], [1.3, 5], [2.3, 9], [2.3, l * 0.3], [1.5, l * 0.36], [2.5, l * 0.44], [2.5, l * 0.72], [1.6, l * 0.8], [1.9, l], [0, l]], dk, 14)
    m.position.set(x1, 0, z1)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x0 - x1, y0, z0 - z1).normalize())
    return m
  }
  g.add(leg(-28, 34.6, 0, -36, 0), leg(20, 42.4, -4, 27, -18), leg(20, 42.4, 4, 27, 18))
  // 大轮：轮圈、轮毂、十根车旋辐条，架在两根立柱之间
  const wx = 14
  const wy = 74
  for (const s of [-1, 1]) g.add(taperRod3([wx, 42, s * 6], [wx, wy + 3, s * 6], 2, 1.5, dk, 14), ball(2, dk, { x: wx, y: wy + 4.6, z: s * 6 }, undefined, [14, 10]))
  g.add(cylZ(0.9, 15, STEEL, wx, wy, 0, 12), cylZ(3.6, 6, wood, wx, wy, 0, 24), torus(27, 2.1, wood, { x: wx, y: wy }, PI * 2, [8, 48]), torus(27, 1, wood, { x: wx, y: wy, z: 1.6 }, PI * 2, [6, 48]))
  const sp: THREE.Mesh[] = []
  for (const i of range(10)) {
    const a = (i / 10) * PI * 2 + 0.1
    const q = (r: number): [number, number, number] => [wx + Math.cos(a) * r, wy + Math.sin(a) * r, 0]
    sp.push(rod3(q(3), q(11), 0.7, dk, 8), taperRod3(q(10.6), q(16), 1.2, 1, dk, 8), rod3(q(15.6), q(26), 0.7, dk, 8))
  }
  g.add(bakeMeshes(sp, dk))
  // 锭子座：两根小立柱夹着锭子和线轴，传动绳绕过大轮
  const fx = -25
  const fy = 57
  for (const s of [-1, 1]) g.add(taperRod3([fx, 35, s * 7], [fx, fy + 4, s * 7], 1.7, 1.2, dk, 12), ball(1.6, dk, { x: fx, y: fy + 5, z: s * 7 }, undefined, [12, 8]))
  g.add(cylZ(0.6, 17, STEEL, fx, fy, 0, 10), cylZ(3, 1.2, wood, fx, fy, -4, 20), cylZ(3, 1.2, wood, fx, fy, 4, 20), cylZ(2.5, 7, yarn, fx, fy, 0, 20))
  const db: [number, number, number][] = []
  const dir = Math.atan2(wy - fy, wx - fx)
  for (const i of range(13)) {
    const a = dir - PI / 2 + (i / 12) * PI
    db.push([wx + Math.cos(a) * 29.2, wy + Math.sin(a) * 29.2, 3.2])
  }
  for (const i of range(5)) {
    const a = dir + PI / 2 + (i / 4) * PI
    db.push([fx + Math.cos(a) * 3.1, fy + Math.sin(a) * 3.1, 4.8])
  }
  g.add(cappedTube(db, 0.35, C.cream, { seg: 90, radial: 6, closed: true }))
  // 纺杆：顶端裹一团羊毛，拉一根线到锭子
  g.add(taperRod3([-33.4, 34.4, -5], [-36, 88, -6], 1.2, 0.8, dk, 12), ball(6.2, wool, { x: -36, y: 86, z: -6 }, [0.9, 1.5, 0.9]), ball(4.2, wool, { x: -35, y: 79, z: -5 }, [1, 1.2, 0.95]), torus(5, 0.5, yarn, { x: -35.8, y: 84, z: -6, rx: PI / 2 }, PI * 2, [6, 22]))
  g.add(cappedTube([[-34, 77, -4], [-30, 68, 0], [-26.4, 59.6, 0]], 0.25, wool, { seg: 12, radial: 5 }))
  // 脚踏板 + 连杆
  g.add(cylX(1.1, 58, dk, -2, 9, -14.8, 12), rbox(30, 1.6, 9, wood, { x: 2, y: 5.4, z: 3 }, 0.6), rbox(4, 1.8, 20, dk, { x: 2, y: 6.8, z: -7, rx: 0.12 }, 0.5))
  g.add(rod3([11, 6.8, 4], [wx + 3, wy - 4, 8.6], 0.6, dk, 8), rod3([wx, wy, 7.4], [wx + 3, wy - 4, 8.6], 0.6, STEEL, 8))
  // 凳子后端一筐羊毛卷
  g.add(ball(4.6, wool, { x: -14, y: 42.4, z: 0 }, [1.3, 0.7, 1]), ball(3.4, yarn, { x: -6, y: 43.6, z: 2 }, undefined))
  return g
}

// ---------- 裁剪台：站着用的高台面铺一张切割垫，下面左边三只抽屉、右边开放格，侧面桶里插着布卷 ----------

const CT = { w: 128, d: 68, h: 90, top: 86.6 }
const CT_DR = range(3).map((i) => ({ x0: -52, x1: -8, y0: 12 + i * 24.4, y1: 12 + (i + 1) * 24.4, z: 28, depth: 50 }))
function cuttingTable(p: string[]) {
  const [top, body, acc] = p
  const g = new THREE.Group()
  // 柜体：左抽屉柜、右开放格共用底座和背板
  g.add(rbox(100, 8.2, 48, shade(body, -0.12), { z: -2 }, 0.4), rbox(104, 1.8, 54.4, body, { y: 8, z: -0.8 }, 0.4), rbox(104, 1.8, 54.4, body, { y: 85, z: -0.8 }, 0.4))
  for (const x of [-51.4, -8.6, 51.4]) g.add(rbox(1.2, 75.6, 54.4, body, { x, y: 9.6, z: -0.8 }, 0.3))
  g.add(rbox(102, 75.6, 1.4, shade(body, -0.05), { y: 9.6, z: -27.2 }, 0.3))
  for (const d of CT_DR) g.add(drawerBox({ ...d, color: top, knob: acc, inner: shade(body, 0.05) }))
  for (const y of [34, 59]) g.add(rbox(59.4, 1.6, 51, body, { x: 21.4, y: y - 1.6, z: -0.8 }, 0.3))
  // 台面 + 切割垫（方格线、尺边）
  g.add(rbox(CT.w, 3.4, CT.d, top, { y: CT.top }, 0.9))
  const y = CT.h
  g.add(rbox(92, 0.5, 56, '#4f8a78', { x: -8, y: y - 0.1 }, 0.2))
  const grid = [...range(10).map((i) => box(0.3, 0.12, 52, '#d9ece4', { x: -8 - 42.3 + i * 9.4, y: y + 0.4 })), ...range(6).map((i) => box(88, 0.12, 0.3, '#d9ece4', { x: -8, y: y + 0.41, z: -23.5 + i * 9.4 }))]
  g.add(bakeMeshes(grid, '#d9ece4'))
  // 右边台下伸出的挂杆：两卷布带
  g.add(cylZ(0.8, 44, STEEL, 58, 74, -2, 12))
  for (const z of [-22, 18]) g.add(rbox(8, 2, 2, STEEL, { x: 55.6, y: 73, z }, 0.4))
  for (const [z, c, r2] of [[-13, acc, 4.4], [-4, C.white, 3.8], [5, '#e2574c', 4.6]] as [number, string, number][]) g.add(cylZ(r2, 6, c, 58, 74, z, 24), cylZ(r2 + 0.7, 0.8, body, 58, 74, z - 3.2, 24), cylZ(r2 + 0.7, 0.8, body, 58, 74, z + 3.2, 24))
  return g
}

// ---------- 锁边机：四只线锥立在后面，线穿过伸缩导线架进机身，前盖上四只彩色张力旋钮 ----------

function serger(p: string[]) {
  const [body, trim, acc] = p
  const g = new THREE.Group()
  const cones = ['#e2574c', '#4f8fd6', '#f2c14e', '#5fb878']
  for (const x of [-12, 12]) for (const z of [-8, 7]) g.add(cyl(1.2, 1.4, 0.8, INK, { x, z }, 12))
  g.add(rbox(31, 4, 20, body, { y: 0.6, z: -1 }, 1.4), rbox(15, 16, 13, body, { x: 7.4, y: 3.6, z: -2.6 }, 2.6), rbox(29, 9, 11, body, { x: 0, y: 16, z: -3 }, 2.8))
  // 机头底下的缝台、压脚和针
  g.add(rbox(14.4, 7, 14, trim, { x: -8, y: 3.8, z: 0.4 }, 1), rbox(9, 0.5, 8, STEEL, { x: -8.6, y: 10.6, z: 1 }, 0.15))
  g.add(cyl(0.5, 0.5, 4.4, STEEL, { x: -9, y: 12.2, z: -0.4 }, 10), rbox(1.8, 0.7, 4.4, STEEL, { x: -9, y: 11.5, z: 0.8 }, 0.25), cyl(0.25, 0.12, 4.6, STEEL, { x: -7.4, y: 11.6, z: -0.4 }, 6), rbox(4, 2, 3, STEEL, { x: -8.4, y: 15.4, z: -0.4 }, 0.5))
  g.add(rbox(13.4, 8.6, 1, trim, { x: 7.4, y: 5.4, z: 4.2 }, 0.4), rbox(6, 0.8, 0.8, acc, { x: 7.4, y: 11.4, z: 4.8 }, 0.3))
  for (const i of range(4)) g.add(cylZ(1.5, 1.6, cones[i], -7.6 + i * 5, 20.8, 2.8, 18), box(0.4, 1.8, 0.3, C.white, { x: -7.6 + i * 5, y: 19.9, z: 3.65 }))
  // 手轮
  g.add(cylX(3.4, 1.8, acc, 15.7, 11, -3, 24), cylX(1.4, 1, trim, 16.8, 11, -3, 16))
  // 线架：后面一条托板，四只线锥，立杆顶上一根横梁带导线圈
  g.add(rbox(31, 1.4, 8, trim, { y: 2.6, z: -14 }, 0.5), cyl(0.6, 0.6, 33, STEEL, { y: 3.6, z: -11 }, 12), rbox(25, 0.9, 1.2, STEEL, { y: 36, z: -11 }, 0.3))
  for (const i of range(4)) {
    const x = -11.4 + i * 7.6
    g.add(lathe([[0, 0], [3.2, 0], [3.3, 0.5], [1.8, 10.6], [1.2, 11], [0, 11]], cones[i], 22).translateX(x).translateY(4).translateZ(-14.2), cyl(0.9, 0.9, 1.2, C.white, { x, y: 14.8, z: -14.2 }, 12))
    g.add(torus(0.7, 0.2, STEEL, { x, y: 37.4, z: -11 }, PI * 2, [6, 12]))
    g.add(cappedTube([[x, 15.8, -14.2], [x * 0.98, 30, -12.6], [x, 37.4, -11]], 0.12, cones[i], { seg: 8, radial: 4, caps: false }), rod3([x, 37.4, -11], [-7.6 + i * 5, 24.4, -1.6], 0.12, cones[i], 4))
  }
  // 台上半截正在锁边的布
  g.add(rbox(13, 0.4, 13, acc, { x: -11.4, y: 11, z: 3.6 }, 0.15))
  return g
}

// ---------- 自动上链表盒：钢琴漆箱体，玻璃门后四只圆窗，每只窗里一块表套在表枕上 ----------

function watchWinder(p: string[]) {
  const [box1, inner, metal] = p
  const g = new THREE.Group()
  const W = 28
  const H = 29
  const D = 17
  for (const x of [-10.6, 10.6]) for (const z of [-5.6, 5.6]) g.add(puck(1.3, 1, metal, { x, z }))
  g.add(rbox(W, 1.6, D, box1, { y: 0.8 }, 0.6), rbox(W, 1.6, D, box1, { y: H - 0.8 }, 0.6), rbox(W - 1, H - 2.4, 1.4, box1, { y: 1.6, z: -D / 2 + 0.9 }, 0.4))
  for (const s of [-1, 1]) g.add(rbox(1.6, H - 2.4, D - 0.6, box1, { x: s * (W / 2 - 0.9), y: 1.6 }, 0.4))
  // 内衬面板：四只圆窗，后面是衬布
  const cs = [-1, 1].flatMap((sx) => [-1, 1].map((sy): V2 => [sx * 6.1, 14.5 + sy * 6]))
  g.add(holePanel(W - 3, H - 3, 1.2, inner, cs.map(([x, y]) => ({ kind: 'circle' as const, x, y: y - 1.6, r: 5 })), { y: 1.7, z: 3.4 }, 0.3))
  g.add(rbox(W - 3, H - 3, 0.8, shade(inner, -0.14), { y: 1.7, z: -4.4 }, 0.2))
  const dials = [C.white, '#2f4a6b', '#2f3034', '#3f6a55']
  cs.forEach(([x, y], i) => {
    const strap = ['#5a3b2a', STEEL, '#2e3036', '#a8683a'][i]
    g.add(torus(5.1, 0.35, metal, { x, y, z: 4.1 }, PI * 2, [8, 32]), cylZ(3.7, 7, shade(inner, 0.08), x, y, -0.6, 24))
    // 表带绕着表枕，表盘朝前
    g.add(rbox(2.4, 9, 1, strap, { x, y: y - 4.5, z: 2.7 }, 0.4), cylZ(2.5, 1.4, metal, x, y, 3.4, 24), cylZ(2.1, 0.4, dials[i], x, y, 4.1, 24), cylX(0.35, 0.9, metal, x + 2.8, y, 3.5, 8))
    g.add(box(0.25, 1.4, 0.15, i ? C.white : INK, { x, y, z: 4.35 }), box(1.1, 0.25, 0.15, i ? C.white : INK, { x: x + 0.45, y: y - 0.12, z: 4.36 }))
  })
  // 玻璃门：金属边框 + 小拉手
  for (const s of [-1, 1]) g.add(rbox(1.2, H - 0.6, 1.4, box1, { x: s * (W / 2 - 0.7), y: 1.1, z: D / 2 + 0.2 }, 0.3), rbox(W - 2.6, 1.2, 1.4, box1, { y: 14.8 + s * (H / 2 - 0.9) + 0.0, z: D / 2 + 0.2 }, 0.3))
  g.add(glassPane(W - 2.2, H - 2.4, 0.3, { y: 2, z: D / 2 + 0.2 }), cylZ(0.8, 1.2, metal, W / 2 - 0.8, 15.4, D / 2 + 1.2, 14))
  return g
}

// ---------- 蝴蝶标本框：木框 + 白衬板 + 玻璃，九只蝴蝶按三排钉好，每只下面一张小标签 ----------

const BF = { w: 46, h: 54, d: 4.6, mount: 128 }
/** 一只展翅的蝴蝶（贴在 xy 平面，正面朝 +z），翼展约 10·k */
function butterfly(wing: string, spot: string, k: number) {
  const g = new THREE.Group()
  const fore: [number, number][] = [[0.3, 0.2], [1.4, 2.2], [3.4, 3.7], [4.9, 3.9], [4.8, 2.8], [3.9, 1.2], [2.6, 0.1], [0.3, -0.3]]
  const hind: [number, number][] = [[0.3, -0.1], [2.7, 0], [3.5, -1.1], [3.2, -2.5], [2.3, -3.2], [1.5, -2.9], [0.7, -1.6]]
  const mk = (pts: [number, number][], s: number, c: string, z: number, t = 0.25) => {
    const q = pts.map(([x, y]) => new THREE.Vector2(x * s * k, y * k))
    const sh = new THREE.Shape(s > 0 ? q : q.reverse())
    const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false })
    geo.translate(0, 0, z)
    const m = rbox(1, 1, 1, c)
    m.geometry = geo
    m.position.set(0, 0, 0)
    return m
  }
  const inset = (pts: [number, number][], f: number): [number, number][] => {
    const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length
    const cy = pts.reduce((a, q) => a + q[1], 0) / pts.length
    return pts.map(([x, y]) => [cx + (x - cx) * f, cy + (y - cy) * f])
  }
  for (const s of [-1, 1]) {
    g.add(mk(hind, s, shade(wing, -0.1), 0), mk(fore, s, wing, 0.2), mk(inset(hind, 0.5), s, spot, 0.1, 0.24), mk(inset(fore, 0.45), s, spot, 0.3, 0.24))
    g.add(rod3([s * 0.1, 1.5 * k, 0.4], [s * 1.1 * k, 3.6 * k, 0.4], 0.1, INK, 5))
  }
  g.add(ball(0.42 * k, INK, { y: 0.1, z: 0.15 }, [1, 4.4, 1.7], [8, 10]))
  return g
}
function butterflyFrame(p: string[]) {
  const [frame, mat, wingA, wingB] = p
  const g = new THREE.Group()
  g.add(rbox(BF.w - 2, BF.h - 2, 1, shade(frame, -0.1), { y: 1, z: -1.7 }, 0.2), rbox(BF.w - 4, BF.h - 4, 0.8, mat, { y: 2, z: -0.9 }, 0.2))
  for (const s of [-1, 1]) g.add(rbox(3, BF.h, BF.d - 0.4, frame, { x: s * (BF.w / 2 - 1.5), z: 0.2 }, 0.6), rbox(BF.w - 5.6, 3, BF.d - 0.4, frame, { y: s < 0 ? 0 : BF.h - 3, z: 0.2 }, 0.6))
  const cols = [wingA, wingB, '#5f8fc4', '#e9a13b', wingA, '#8a6fb0', wingB, '#6fa57c', '#d8674f']
  const spots = [C.cream, '#2e3036', '#cfe6f5', '#3a2a22', '#e9c46a', C.white, C.cream, '#2e3036', '#3a2a22']
  for (const i of range(9)) {
    const x = ((i % 3) - 1) * 13
    const y = 44 - Math.floor(i / 3) * 16
    const b = butterfly(cols[i], spots[i], [1.15, 1.05, 1.25][(i * 2) % 3])
    b.position.set(x, y, -0.2)
    g.add(b, rbox(5, 1.6, 0.4, C.white, { x, y: y - 7.2, z: -0.35 }, 0.1), box(3.6, 0.25, 0.15, '#8a8d93', { x, y: y - 6.5, z: -0.1 }))
  }
  g.add(glassPane(BF.w - 5.4, BF.h - 5.4, 0.3, { y: 2.7, z: 1.5 }))
  g.position.set(0, BF.mount, 0)
  return G(g)
}

// ---------- 素材表 ----------

const TOWER_PALS: Pal[] = [
  ['nordic', [N.oakL, N.white, N.sage]],
  ['cute', [C.white, C.woodL, C.pink]],
  ['modern', [M.white, M.walnut, M.gray]],
  ['farmhouse', [F.sage, F.oak, F.linen]],
]
const SENSE_PALS: Pal[] = [
  ['nordic', [N.oakL, N.sage, N.blue, N.mustard]],
  ['cute', [C.woodL, C.pink, C.sky, C.lemon]],
  ['retro', [R.caramel, R.mustard, R.teal, R.red]],
  ['modern', [M.white, M.light, M.gray, '#e2574c']],
]
const PUPPET_PALS: Pal[] = [
  ['retro', [R.cream, R.red, R.mustard]],
  ['nordic', [N.oakL, N.blue, N.sage]],
  ['cute', [C.white, C.lilac, C.pink]],
  ['classic', [CL.ivory, CL.wine, CL.gold]],
]
const RUN_PALS: Pal[] = [
  ['nordic', [N.oakL, N.white, N.sage]],
  ['cute', [C.woodL, C.sky, C.pink]],
  ['retro', [R.caramel, R.mustard, R.teal]],
  ['modern', [M.white, M.gray, M.char]],
]
const LITTER_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, N.oak]],
  ['modern', [M.char, M.walnut, M.black]],
  ['japanese', [J.hinoki, J.wood, J.sumi]],
  ['farmhouse', [F.sage, F.white, F.iron]],
]
const FEED_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, N.gray]],
  ['farmhouse', [F.navy, F.oak, F.linen]],
  ['modern', [M.light, M.char, M.gray]],
  ['cute', [C.mint, C.white, C.pink]],
]

const REF_PALS: Pal[] = [
  ['nordic', [N.oakL, N.linen, N.sage]],
  ['modern', [M.white, M.char, M.gray]],
  ['classic', [CL.walnut, CL.wine, CL.gold]],
  ['cute', [C.woodL, C.sakura, C.pink]],
]
const RACK_PALS: Pal[] = [
  ['modern', [M.char, '#e3b87a', '#c98a4e', '#c8473a']],
  ['industrial', [I.steel, '#d9a566', '#8a5836', '#2f3034']],
  ['retro', [R.caramel, '#e8c48c', '#a8583a', R.teal]],
  ['nordic', [N.white, '#ecd0a0', '#d2a268', N.blue]],
]
const SPIN_PALS: Pal[] = [
  ['farmhouse', [F.oak, F.white, F.barn]],
  ['nordic', [N.oakL, N.linen, N.blue]],
  ['classic', [CL.walnut, CL.ivory, CL.wine]],
  ['japanese', [J.wood, J.washi, J.ai]],
]
const CUT_PALS: Pal[] = [
  ['nordic', [N.white, N.oakL, N.mustard]],
  ['farmhouse', [F.white, F.sage, F.iron]],
  ['modern', [M.light, M.char, M.silver]],
  ['retro', [R.cream, R.caramel, R.teal]],
]
const SERGE_PALS: Pal[] = [
  ['modern', [M.white, M.light, '#5a7fb0']],
  ['retro', [R.cream, R.teal, R.orange]],
  ['cute', [C.sakura, C.white, C.lilac]],
  ['nordic', [N.linen, N.white, N.sage]],
]
const WINDER_PALS: Pal[] = [
  ['modern', [M.char, M.light, M.silver]],
  ['classic', [CL.walnut, CL.ivory, CL.gold]],
  ['chinese', [CN.rosewood, CN.ivory, CN.brass]],
  ['nordic', [N.white, N.linen, N.oak]],
]
const BUTTER_PALS: Pal[] = [
  ['nordic', [N.oak, '#faf7f0', '#e58f3c', '#4a8f9e']],
  ['classic', [CL.gold, CL.ivory, '#3f6fb0', '#c8583c']],
  ['modern', [M.black, M.white, '#4a7fc0', '#e2b23c']],
  ['farmhouse', [F.white, F.linen, '#c86a3c', '#5f8a6a']],
]

const FC_KID = { tags: ['for-kids' as const] }

export const FAMILY_CORNER: AssetDef[] = [
  define('fc-learning-tower', '厨房学习塔', 'kids', [LT.w, LT.d, LT.h], TOWER_PALS, learningTower, { ...FC_KID, type: 'kitchenware', tags: ['for-kids', 'spot-kitchen'], mats: ['wood', 'wood', 'plastic'] }),
  define('fc-sensory-table', '沙水桌', 'kids', [84, 49.2, 58], SENSE_PALS, fitBuild(sensoryTable), { ...FC_KID, type: 'toy', tags: ['for-kids', 'spot-play'], mats: ['wood', 'plastic', 'plastic', 'plastic'] }),
  define('fc-puppet-theater', '木偶剧场', 'kids', [98, 35, PT.h], PUPPET_PALS, fitBuild(puppetTheater), { ...FC_KID, type: 'toy', tags: ['for-kids', 'spot-play'], mats: ['wood', 'fabric', 'paint'] }),
  define('fc-marble-run', '弹珠轨道', 'kids', [46, 17, 41], RUN_PALS, fitBuild(marbleRun), { ...PROP, ...FC_KID, type: 'toy', mats: ['wood', 'wood', 'wood'] }),
  fronted(1.5, 'fc-litter-cabinet', '猫砂柜', 'pets', [LC.w, LC.d, LC.h], LITTER_PALS, litterCabinet, {
    type: 'litter-box',
    tags: ['cat', 'pet-supply', 'hobby:cats', 'cabinet', 'spot-living'],
    mats: ['wood', 'wood', 'metal'],
    surface: LC.h,
    surfaceShape: [rectPoly(-46, -24, 46, 24)],
    surfaces: [{ y: LC_SHELF, h: 10, inside: true, shape: [rectPoly(-10, -23.6, 45, -3.6)] }],
    openable: true,
  }),
  fronted(1.6, 'fc-feeding-station', '宠物喂食柜', 'pets', [FS.w + 2, FS.d, FS.h], FEED_PALS, feedingStation, {
    type: 'dog',
    tags: ['cat', 'pet-supply', 'hobby:dogs', 'cabinet', 'spot-living'],
    mats: ['wood', 'wood', 'metal'],
    surface: FS.h,
    surfaceShape: [rectPoly(-28, -15.6, 28, 15.6)],
    surfaces: [drawerLevel(FS_DR)],
    openable: true,
  }),
  define('fc-reformer', '普拉提核心床', 'fitness', [69.1, 212.5, 76.3], REF_PALS, fitBuild(reformer), { type: 'yoga', tags: ['sports-gear', 'spot-workroom'], mats: ['wood', 'leather', 'fabric'] }),
  define('fc-guitar-rack', '多把吉他架', 'music', [43.2, 66.7, 116.8], RACK_PALS, fitBuild(guitarRack), { type: 'guitar', tags: ['instrument', 'hobby:music'], mats: ['metal', 'wood', 'wood', 'paint'] }),
  define('fc-spinning-wheel', '手纺车', 'hobby', [85, 38.9, 104], SPIN_PALS, fitBuild(spinningWheel), { type: 'craft-tool', tags: ['hobby:crafts', 'spot-workroom'], mats: ['wood', 'pile', 'fabric'] }),
  define('fc-cutting-table', '裁剪台', 'hobby', [CT.w, CT.d, CT.h], CUT_PALS, cuttingTable, {
    type: 'craft-tool',
    tags: ['hobby:crafts', 'cabinet', 'spot-workroom'],
    mats: ['wood', 'wood', 'metal'],
    surface: CT.h + 0.5,
    surfaceShape: [rectPoly(-53, -27, 37, 27)],
    surfaces: [...CT_DR.map((d) => drawerLevel(d)), ...[9.8, 34, 59].map((y) => ({ y, h: y === 59 ? 25 : 22, shape: [rectPoly(-7.4, -25.6, 50.2, 23.6)] }))],
    openable: true,
  }),
  define('fc-serger', '锁边机', 'hobby', [35.2, 28.1, 38.3], SERGE_PALS, fitBuild(serger), { ...PROP, type: 'craft-tool', tags: ['hobby:crafts'], mats: ['plastic', 'plastic', 'fabric'] }),
  define('fc-watch-winder', '自动上链表盒', 'hobby', [28, 18.8, 29.8], WINDER_PALS, fitBuild(watchWinder), { ...PROP, type: 'decor', tags: ['collectible', 'hobby:collecting', 'high-ok'], mats: ['wood', 'fabric', 'metal'] }),
  define('fc-butterfly-frame', '蝴蝶标本框', 'deco', [BF.w, BF.d, BF.h], BUTTER_PALS, butterflyFrame, { type: 'wall-art', tags: ['decor', 'hobby:collecting'], mount: BF.mount, mats: ['wood', 'paper', 'paper', 'paper'] }),
]
