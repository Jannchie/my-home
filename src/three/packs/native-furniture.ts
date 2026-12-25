// 新中式、和风、欧式古典、美式乡村还缺专属款的家具、家电和地毯（nf- 前缀）：靠造型认得出风格，不是换个颜色。
// 占地和对应类型的默认款接近，一键布置按风格换款时换得进来（decorate.ts sameShapeSlot）。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, markMirror, puck, rbox, shade, torus } from '../toon'
import { C, paintMat, paintOn, paintPanel, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { drawerLv, drawerOf, hollow, swingDoor } from '../cabinetKit'
import { PI, at, bakeMeshes, cappedTube, cornerRing, cylX, cylZ, ellipseRing, faceSlab, fitBuild, kunmen, lathe, mirrorHalf, noOutline, outlineSlab, range, rod3, sideSlab, smooth, softLoft, tiltFrame, tube, turn, type V2, type V3 } from '../geo'
import { dotAt, inCm, kiku, leaf, peony, through, type Bloom, type Ctx } from '../brush'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, N, define, type Pal } from '../packkit'

/** 如意云头：根在 (0, 0) 朝上，宽 w 高 h */
const ruyiHead = (w: number, h: number): V2[] =>
  mirrorHalf([[0, 0], [w * 0.14, 0], ...smooth([[w * 0.15, h * 0.1], [w * 0.3, h * 0.05], [w * 0.47, h * 0.17], [w * 0.5, h * 0.36], [w * 0.38, h * 0.5], [w * 0.31, h * 0.52]], 14), ...smooth([[w * 0.32, h * 0.66], [w * 0.22, h * 0.82], [w * 0.08, h * 0.9]], 8), [0, h]])
/** 海棠形开光：四瓣 */
const begonia = (rx: number, ry: number, cx: number, cy: number): V2[] => range(48).map((i): V2 => { const a = (i / 48) * PI * 2; const k = 0.86 + 0.14 * Math.abs(Math.sin(a * 2)) ** 0.6; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k] })
const metal = <T extends THREE.Object3D>(o: T) => tagMat(o, 'metal')
const wooden = <T extends THREE.Object3D>(o: T) => tagMat(o, 'wood')

// ---------- 扣板空调（美式乡村）：一条条横扣板拼的面板，两头竖边带螺栓，顶上一道木檐 ----------

const AC = { w: 94, d: 22.6, h: 28.4, mount: 205 }
function shiplapAircon(p: string[]) {
  const [paint, wood, iron] = p
  const g = at(0, AC.mount, 0)
  const zb = -AC.d / 2
  g.add(sideSlab([[zb, 0.3], [zb, 27.6], [zb + 0.6, 28], [5.4, 28], [8.2, 27], [8.4, 9], [0.4, 0.3]], 90.4, paint, 0, { bevel: 0.2 }))
  for (const s of [-1, 1]) g.add(sideSlab([[zb, 0], [zb, 27.8], [zb + 0.4, 28.1], [6, 28.1], [9.6, 27], [9.6, 7.4], [6.6, 2.4], [3, 0]], 1.8, paint, s * 45.9, { bevel: 0.35 }))
  // 四条扣板：每条之间一道深缝
  const n = 4
  const [y0, y1] = [9.2, 26]
  const step = (y1 - y0) / n
  const face = range(n).flatMap((i): V2[] => { const [a, b] = [y0 + i * step, y0 + (i + 1) * step]; return [[9.5, a + 0.12], [9.6, a + 0.3], [9.6, b - 0.45], [9.5, b - 0.3], [8.85, b - 0.3], [8.85, b + 0.1]] })
  g.add(sideSlab([[7.6, y0], ...face.slice(0, -1), [8.85, y1], [7.6, y1]], 89.6, shade(paint, -0.015), 0, { bevel: 0.05 }))
  // 两头的竖边压在扣板上，上下各一颗螺栓
  for (const s of [-1, 1]) {
    g.add(rbox(4.6, 17.2, 1.4, paint, { x: s * 42.6, y: 9, z: 9.5 }, 0.35))
    for (const y of [11.6, 23.6]) g.add(metal(at(s * 42.6, y, 10.1, cylZ(0.75, 0.4, iron, 0, 0, 0.1, 6), cylZ(0.42, 0.5, shade(iron, 0.12), 0, 0, 0.25, 12))))
  }
  // 木檐和下沿
  g.add(wooden(sideSlab([[6.4, 26], [9.8, 26], [10.2, 26.5], [10.4, 27.1], [11.1, 27.4], [11.3, 27.8], [11.3, 28.2], [11.1, 28.4], [6.4, 28.4]], AC.w, wood, 0, { bevel: 0.15 })), wooden(rbox(89.8, 1.5, 3.6, wood, { y: 7.9, z: 8.6 }, 0.45)))
  // 出风口：斜面上的深色内腔、竖向风片、导风板
  const f = tiltFrame([0.7, 0.6], [8.4, 8.6])
  g.add(f.g)
  f.g.rotation.x = Math.atan2(8.4 - 0.7, 8.6 - 0.6)
  f.g.add(rbox(88, 9.4, 0.5, '#33363c', { y: 0.7, z: 0.1 }, 0.1), bakeMeshes(range(21).map((i) => box(0.3, 7.6, 1.1, '#54585f', { x: (i - 10) * 4.1, y: 1.6, z: 0.7 })), '#54585f'))
  const blade = at(0, 5.2, 2.2, rbox(87.4, 6, 0.8, paint, { y: -3 }, 0.35), rbox(87.4, 0.5, 0.3, shade(paint, -0.12), { y: -0.2, z: 0.4 }, 0.1))
  blade.rotation.x = -0.3
  f.g.add(blade, ...[-30, 0, 30].map((x) => rbox(1.2, 1.4, 2.4, shade(paint, -0.16), { x, y: 4.4, z: 1.2 }, 0.3)))
  // 指示灯、顶上的进风格栅
  for (const [i, c] of ['#9fe3cf', '#ffd98a'].entries()) g.add(noOutline(cylZ(0.3, 0.3, c, 36.6 + i * 1.5, 8.65, 10.42, 10)))
  g.add(rbox(84, 0.3, 11.4, '#4a4e55', { y: 27.75, z: -2.6 }, 0.1), bakeMeshes(range(9).map((i) => box(84, 0.5, 0.55, paint, { y: 27.7, z: -7.8 + i * 1.3 })), shade(paint, -0.06)))
  return g
}

// ---------- 条案电视柜（新中式）：平头案的样子，案面两头出挑、下面托云纹牙头，腿间三只抽屉，底下一层敞着放机顶盒 ----------

const TA = { w: 150, d: 42, h: 50, lx: 56, sh: 11.8 }
const TA_DR: [number, number][] = [[-52.5, -18.2], [-16.8, 16.8], [18.2, 52.5]]
function altarTv(p: string[]) {
  const [wood, panel, brass] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.07)
  g.add(rbox(TA.w, 3.4, TA.d, wood, { y: TA.h - 3.4 }, 1.2), rbox(140, 0.8, 35, panel, { y: 46 }, 0.2))
  for (const s of [-1, 1]) {
    const x = s * TA.lx
    g.add(sideSlab([[-20.4, 0], [-14.6, 0], [-12.6, 1.2], [12.6, 1.2], [14.6, 0], [20.4, 0], [20.4, 2.2], [18.6, 3.6], [-18.6, 3.6], [-20.4, 2.2]], 5.4, wood, x, { bevel: 0.5 }))
    for (const z of [-1, 1]) {
      g.add(rbox(4.4, 44, 4.4, wood, { x, y: 3, z: z * 16.4 }, 1))
      // 云纹牙头：腿外侧托着案面，根上一卷
      const ya: V2[] = [[s * 57.6, 46.9], [s * 72.4, 46.9], [s * 72.4, 45.4], ...smooth([[70, 45], [66.6, 43.6], [66.8, 41.4], [64.6, 40.2], [62.4, 41.4], [61.2, 38.6], [59.8, 35.4], [57.6, 34.4]], 22).map(([a, b]): V2 => [s * a, b])]
      g.add(faceSlab(ya, 1.6, wood, z * 16.4), ...[-1, 1].map((k) => torus(1.25, 0.26, shade(wood, -0.1), { x: s * 64.4, y: 42.6, z: z * 16.4 + k * 0.78 }, PI * 1.6, [6, 18])))
    }
    // 腿间的挡板：海棠形开光
    g.add(turn(at(0, 0, 0, outlineSlab([[-14.4, 3.4], [14.4, 3.4], [14.4, 46.9], [-14.4, 46.9]], 1.6, panel, { holes: [begonia(9.6, 7.4, 0, 21.6)] })), 0, PI / 2, 0).translateZ(x))
  }
  // 抽屉箱
  g.add(hollow(107.8, 15.4, 37.6, wood, { y: 31.6 }, 1.4, inner))
  for (const x of [-17.5, 17.5]) g.add(rbox(1.4, 12.8, 36, wood, { x, y: 32.9, z: 0.6 }, 0.2))
  for (const [x0, x1] of TA_DR) {
    const cx = (x0 + x1) / 2
    const pull = metal(at(cx, 39, 19.5, turn(outlineSlab(begonia(3, 3, 0, 0), 0.5, brass, { bevel: 0.15 }), 0, 0, PI / 4), ball(0.6, brass, { y: 1.1, z: 0.55 }, undefined, [10, 8]), torus(1.35, 0.2, brass, { y: -0.35, z: 0.62 }, PI * 2, [6, 20])))
    g.add(drawerOf([rbox(x1 - x0 - 0.5, 11.8, 1.4, wood, { x: cx, y: 33.4, z: 18.4 }, 0.4), rbox(x1 - x0 - 4.4, 8, 0.6, panel, { x: cx, y: 35.3, z: 19 }, 0.2), pull], x0, x1, 33, 12, 17.7, 32, inner))
  }
  // 抽屉下的壸门牙条、底层搁板
  for (const s of [-1, 1]) g.add(outlineSlab(kunmen(53.9, 32, 5), 1.3, wood, { at: s * 17.4 }), rbox(107.8, 2.6, 2.4, wood, { y: 9.5, z: s * 16.4 }, 0.5))
  g.add(rbox(108.4, 1.6, 32, panel, { y: TA.sh - 1.6 }, 0.2))
  return g
}

// ---------- 面条柜（新中式）：圆柱腿往外撇，柜帽出沿，两扇瘿木心门硬挤着关，门缝正中一轮圆铜面叶 ----------

const NC = { w: 80, d: 44, h: 87, zf: 19.4, lean: 1.4, y0: 12.2, y1: 81.4 }
/** 高 y 处柜腿中心的 x（下宽上窄） */
const ncX = (y: number) => 36.6 - (NC.lean * y) / NC.h
function noodleCabinet(p: string[]) {
  const [wood, burl, brass] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.08)
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) g.add(rod3([s * ncX(0), 0, z * 18.4], [s * ncX(84.4), 84.4, z * 18.4], 2.1, wood, 18))
    // 侧板跟着腿斜
    const side = at(s * 36.5, 0, 0, rbox(1.5, 74.1, 35, burl, { y: 9.6 }, 0.2), rbox(2.2, 3.2, 34.6, wood, { y: 9.4 }, 0.5), rbox(2.2, 2.6, 34.6, wood, { y: 81.6 }, 0.5), rbox(2.2, 2.4, 34.6, wood, { y: 45.4 }, 0.5))
    side.rotation.z = (s * NC.lean) / NC.h
    g.add(side, sideSlab(kunmen(17, 10, 6), 1.4, wood, s * 36.3), outlineSlab(kunmen(35, 10.4, 6.6), 1.4, wood, { at: s * 18.3 }))
    g.add(rbox(ncX(10) * 2, 3, 2, wood, { y: 9.2, z: s * 18.2 }, 0.4), rbox(ncX(83) * 2, 2.8, 2, wood, { y: 81.7, z: s * 18.2 }, 0.4))
  }
  // 背板、底、中间搁板、柜帽
  const trap = (y0: number, y1: number, k: number): V2[] => [[-ncX(y0) + k, y0], [ncX(y0) - k, y0], [ncX(y1) - k, y1], [-ncX(y1) + k, y1]]
  g.add(faceSlab(trap(9.6, 84, 0.6), 1.3, wood, -18), rbox(71.4, 1.6, 35.4, inner, { y: 10.4 }, 0.2), rbox(69.6, 1.6, 33, inner, { y: 46, z: -1.2 }, 0.2))
  g.add(...[-1, 1].map((s) => rbox(2.4, 71, 0.8, wood, { x: s * 11.6, y: 11, z: -18.8 }, 0.25)))
  g.add(rbox(NC.w, 3, NC.d, wood, { y: NC.h - 3 }, 1.4), rbox(74.4, 1, 39, wood, { y: 83.4 }, 0.4))
  // 门：外边跟着腿斜，门心板略凹，半轮铜面叶各在一扇上
  for (const s of [-1, 1]) {
    const e = (y: number) => ncX(y) - 1.95
    const [y0, y1] = [NC.y0, NC.y1]
    const rim: V2[] = [[0.12, y0], [e(y0), y0], [e(y1), y1], [0.12, y1]].map(([x, y]): V2 => [s * x, y])
    const hole: V2[] = [[4.6, y0 + 5], [e(y0) - 4.4, y0 + 5], [e(y1) - 4.4, y1 - 5], [4.6, y1 - 5]].map(([x, y]): V2 => [s * x, y])
    const pane: V2[] = [[4, y0 + 4.4], [e(y0) - 3.8, y0 + 4.4], [e(y1) - 3.8, y1 - 4.4], [4, y1 - 4.4]].map(([x, y]): V2 => [s * x, y])
    const half: V2[] = range(19).map((i): V2 => { const a = -PI / 2 + (i / 18) * PI; return [s * (0.12 + Math.cos(a) * 5.8), 47 + Math.sin(a) * 5.8] })
    const tag: V2[] = [...ellipseRing(0.85, 1.9, s * 2, 44.4, 18)]
    g.add(swingDoor([
      faceSlab(rim, 2, wood, NC.zf - 1, [hole], 0.3), faceSlab(pane, 1, burl, NC.zf - 1.1, [], 0.1),
      metal(faceSlab(half, 0.5, brass, NC.zf + 0.15, [], 0.12)), metal(torus(4.6, 0.14, shade(brass, -0.16), { x: s * 0.12, y: 47, z: NC.zf + 0.4, rz: s > 0 ? -PI / 2 : PI / 2 }, PI, [5, 24])),
      metal(ball(0.62, brass, { x: s * 2, y: 47.4, z: NC.zf + 0.7 }, undefined, [10, 8])), metal(faceSlab(tag, 0.4, brass, NC.zf + 0.75, [], 0.1)),
    ], s * e(y0), NC.zf, s > 0 ? 'right' : 'left'))
  }
  return g
}

// ---------- 姿見（和风）：两只抱脚夹着细立柱，长镜可以前后摆，镜头上搭一块印菊纹的镜掛け布 ----------

const SG = { w: 47, d: 36, py: 86 }
function sugatamiMirror(p: string[]) {
  const [wood, cloth, print] = p
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    const x = s * 21.4
    g.add(sideSlab([[-18, 0], [-12, 0], [-9.6, 1.4], [9.6, 1.4], [12, 0], [18, 0], [18, 2], [13, 4.4], [4, 6.6], [-4, 6.6], [-13, 4.4], [-18, 2]], 4, wood, x, { bevel: 0.5 }))
    g.add(rbox(3, 95, 3.4, wood, { x, y: 5 }, 0.7), rbox(3.6, 0.9, 4, shade(wood, -0.08), { x, y: 99.6 }, 0.3), rbox(2.2, 1.2, 2.6, wood, { x, y: 100.3 }, 0.5))
    // 轴钮：拧紧镜框的木旋钮
    g.add(cylX(1.5, 1.6, shade(wood, -0.12), s * 22.7, SG.py, 0, 18), cylX(0.7, 4, shade(wood, -0.12), s * 19.8, SG.py, 0, 12))
  }
  g.add(rbox(40.4, 6.4, 1.8, wood, { y: 6 }, 0.4), rbox(40.4, 1.4, 2.8, wood, { y: 12.2 }, 0.4))
  const m = at(0, SG.py, 0)
  const [y0, y1] = [-69, 67]
  const o = cornerRing(37, y1 - y0, 1, 0, (y0 + y1) / 2, 4)
  const hole = cornerRing(31.4, y1 - y0 - 5.6, 0.2, 0, (y0 + y1) / 2)
  const glassY = cornerRing(32.4, y1 - y0 - 4.6, 0.2, 0, (y0 + y1) / 2)
  m.add(faceSlab(o, 2.8, wood, 0, [hole], 0.45), markMirror(noOutline(faceSlab(glassY, 0.3, C.glass, 0.6, [], 0.05))), faceSlab(glassY, 0.9, shade(wood, 0.06), -0.6, [], 0.1))
  m.add(...[-34, 0, 34].map((y) => rbox(32, 2, 0.8, wood, { y: y - 1, z: -1.2 }, 0.2)))
  // 镜掛け：搭在镜框顶上，前面短、后面长
  const [f, b] = [y1 - 15, y1 - 46]
  const drape: V2[] = [[1.95, f], [2, y1 - 3], [1.9, y1 + 0.3], [1.3, y1 + 0.75], [-1.3, y1 + 0.75], [-1.9, y1 + 0.3], [-2, y1 - 3], [-2.1, b], [-1.65, b], [-1.55, y1 - 3], [-1.35, y1], [1.35, y1], [1.55, y1 - 3], [1.5, f]]
  m.add(tagMat(sideSlab(drape, 33, cloth, 0, { bevel: 0.08 }), 'fabric'))
  const kikuCloth = (len: number, back: boolean) => paintPanel(32.4, len, `nf-sugatami-${cloth}${print}${back}`, inCm(32.4, (c, w, h) => {
    c.fillStyle = cloth
    c.fillRect(0, 0, w, h)
    const flower: Bloom = { petal: print, deep: shade(print, -0.08), line: cloth, core: cloth }
    // 大小三朵菊，花枝一笔带过；下沿两道细线
    const spots: [number, number, number][] = back ? [[9, 13, 5.2], [21, 23, 6.6], [10.4, 33.4, 4], [26, 9, 3.4]] : [[8, 6.4, 4], [23.6, 5.6, 4.8]]
    c.strokeStyle = print
    c.lineWidth = 0.3
    for (const [a, b2] of [[0, 1], [1, 2], [0, 3]]) if (spots[a] && spots[b2]) (through(c, [[spots[a][0], spots[a][1]], [(spots[a][0] + spots[b2][0]) / 2 + 2, (spots[a][1] + spots[b2][1]) / 2 - 2], [spots[b2][0], spots[b2][1]]]), c.stroke())
    for (const [x, y, r] of spots) {
      for (const k of [0.7, 2.4, 4.1]) leaf(c, x + Math.cos(k) * r * 0.8, y + Math.sin(k) * r * 0.8, k, r * 0.8, print, cloth, 0.34)
      dotAt(c, x, y, r * 1.06, cloth)
      kiku(c, x, y, r, flower, 14)
    }
    c.fillStyle = print
    for (const [y, t] of [[h - 1.7, 0.5], [h - 2.6, 0.18]]) c.fillRect(0, y, w, t)
  }), back ? { y: b + 0.3, z: -2.14, ry: PI, rx: 0 } : { y: f + 0.2, z: 2.06 })
  m.add(tagMat(kikuCloth(14, false), 'fabric'), tagMat(kikuCloth(42.5, true), 'fabric'))
  m.rotation.x = -0.07
  g.add(m)
  return g
}

// ---------- 木制转椅：十字弯脚带轮，铁丝杠升降，马鞍面坐板垫一块皮，圈背弯扶手，木条靠背 ----------

const DC = { sh: 45, arm: 66 }
/** 圈背：半径 r 的弧（圆心在 z = -1）加两段往前伸的扶手，a 从左扶手头走到右扶手头 */
function bowPath(r: number, front: number, n = 28): V2[] {
  return [[-r, front], ...range(n + 1).map((i): V2 => { const a = PI + (i / n) * PI; return [Math.cos(a) * r, -1 + Math.sin(a) * r] }), [r, front]]
}
function bankerChair(p: string[]) {
  const [wood, leather, iron] = p
  const g = new THREE.Group()
  // 脚：四只弯脚插进轮毂
  for (const i of range(4)) {
    const leg = at(0, 0, 0, sideSlab([[1, 9.4], [8, 9.2], [17, 7], [24.6, 5.2], [27.4, 5.4], [27.4, 8], [24.8, 8.6], [17, 11.4], [9, 14.6], [1, 15.6]], 4.2, wood, 0, { bevel: 0.7, bevelSeg: 2 }))
    leg.add(metal(at(0, 0, 25.6, cyl(0.55, 0.55, 2.2, iron, { y: 3.4 }, 10), rbox(2.8, 0.7, 2.8, iron, { y: 3.7, z: -0.5 }, 0.2), ...[-1.25, 1.25].map((x) => rbox(0.35, 2.9, 2, iron, { x, y: 1.4, z: -0.9 }, 0.12)))), at(0, 0, 24.4, cylX(2, 1.7, shade(iron, -0.05), 0, 2, 0, 20)))
    leg.rotation.y = PI / 4 + (i * PI) / 2
    g.add(leg)
  }
  g.add(lathe([[0.001, 8], [3.6, 8], [4.2, 8.8], [4.2, 15.4], [3.6, 16.6], [2.6, 18], [0.001, 18]], wood, 24))
  // 丝杠、调高的手轮、座板下的铁架
  g.add(metal(cyl(1.4, 1.4, 24, iron, { y: 17 }, 16)), metal(bakeMeshes(range(7).map((i) => torus(1.42, 0.2, iron, { y: 20.4 + i * 1.3, rx: PI / 2 }, PI * 2, [5, 16])), shade(iron, 0.08))))
  g.add(metal(lathe([[1.3, 31], [4.4, 31], [5.2, 31.6], [5.2, 32.6], [4.4, 33.2], [2.4, 34.4], [2.4, 39], [1.3, 39]], iron, 22)))
  g.add(metal(rbox(26, 1.6, 4, iron, { y: 38.8, z: 0 }, 0.4)), metal(rbox(4, 1.5, 26, iron, { y: 38.7 }, 0.4)))
  // 座板：前宽后收，边上圆；皮垫用一圈钉压住
  const seat = (k: number): V2[] => smooth([[0, 23.4], [12, 23], [20.6, 20.6], [23.4, 13], [23, 2], [20.6, -10], [14.4, -18.4], [5, -21.4], [0, -21.7]].map(([x, z]): V2 => [x * k, z * k + (1 - k) * 0.6]), 30)
  const full = (k: number) => { const h = seat(k); return [...h, ...h.slice(1, -1).reverse().map(([x, z]): V2 => [-x, z])] }
  g.add(outlineSlab(full(1), 4.2, wood, { axis: 'y', at: 40.2, bevel: 1.1, seg: 3 }))
  g.add(tagMat(outlineSlab(full(0.83), 1.6, leather, { axis: 'y', at: 43.8, bevel: 0.7, seg: 3 }), 'leather'))
  // 圈背扶手：一整条弯木，两头收圆
  const bow = (r0: number, r1: number, front: number): V2[] => {
    const [o, q] = [bowPath(r1, front), bowPath(r0, front).reverse()]
    const cap = (cx: number, dir: number) => range(7).map((i): V2 => { const a = dir > 0 ? (i / 6) * PI : (i / 6) * PI; return [cx + Math.cos(a) * ((r1 - r0) / 2), front + Math.sin(a) * ((r1 - r0) / 2)] })
    const m = (r0 + r1) / 2
    return [...o, ...cap(m, 1).slice(1, -1), ...q, ...cap(-m, 1).slice(1, -1)]
  }
  g.add(outlineSlab(bow(23.2, 28, 11), 2.8, wood, { axis: 'y', at: DC.arm, bevel: 0.8, seg: 2 }))
  // 上层靠背板：沿同一段弧，中间高两边低
  const arc = (r: number, a0: number, a1: number, n: number) => range(n + 1).map((i): V2 => { const a = a0 + ((a1 - a0) * i) / n; return [Math.cos(a) * r, -1 + Math.sin(a) * r] })
  const [a0, a1] = [PI * 1.16, PI * 1.84]
  g.add(outlineSlab([...arc(28.4, a0, a1, 22), ...arc(26, a0, a1, 22).reverse()], 6.6, wood, { axis: 'y', at: 79, bevel: 0.7, seg: 2 }))
  // 扶手下的车旋短柱、靠背的扁木条（一直从座板通到靠背板）
  for (const s of [-1, 1]) for (const [x, z, X, Z] of [[20.6, 11.4, 25.4, 9], [20.6, 1.6, 25.5, -2.2]]) {
    const [a, b]: V3[] = [[s * x, 43.4, z], [s * X, DC.arm + 0.6, Z]]
    const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
    g.add(rod3(a, b, 1.05, wood, 12), at(...mid, turn(ball(1.7, wood, {}, [1, 1.8, 1], [14, 10]), 0, 0, -s * 0.2)))
  }
  for (const i of range(7)) {
    const a = PI * 1.5 + (i - 3) * 0.29
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const slat: V3[] = [[c * 18.2, 43, -0.6 + s * 18.2], [c * 22.8, 57, -1 + s * 22.8], [c * 25.7, 67.6, -1 + s * 25.7], [c * 27.2, 80, -1 + s * 27.2]]
    g.add(tube(slat, 0.95, wood, { seg: 14, radial: 8 }))
  }
  return g
}

// ---------- 麻花柱伞架（欧式古典）：胡桃木座里嵌黄铜接水盘，四根麻花柱托一圈隔框，插一把长伞、一根手杖 ----------

const UR = { w: 30, d: 26, top: 62 }
/** 麻花柱：两股拧在一起 */
const twist = (y0: number, y1: number, c: string) => [0, PI].map((o) => tube(range(29).map((i): V3 => { const a = o + (i / 28) * PI * 7; return [Math.cos(a) * 0.72, y0 + ((y1 - y0) * i) / 28, Math.sin(a) * 0.72] }), 0.8, c, { seg: 46, radial: 5 }))
function twistUmbrella(p: string[]) {
  const [wood, brass, canopy] = p
  const g = new THREE.Group()
  const [x, z] = [12.2, 10.2]
  // 座：带线脚的木框，中间铜盘
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(lathe([[0.001, 0], [1.5, 0], [2, 0.7], [1.9, 1.6], [1.2, 2.2], [0.001, 2.2]], wood, 18).translateX(a * x).translateZ(b * z))
  g.add(outlineSlab(cornerRing(UR.w, UR.d, 1.4), 2, wood, { axis: 'y', at: 2, bevel: 0.6, seg: 2 }), outlineSlab(cornerRing(28, 24, 1.1), 2.2, wood, { axis: 'y', at: 3.8, bevel: 0.5, holes: [cornerRing(20, 16.4, 1)] }))
  g.add(metal(outlineSlab(cornerRing(20.6, 17, 1.2), 0.5, brass, { axis: 'y', at: 3.8, bevel: 0.1 })), metal(outlineSlab(cornerRing(21.2, 17.6, 1.5), 0.6, brass, { axis: 'y', at: 5.7, bevel: 0.2, holes: [cornerRing(19.2, 15.6, 0.9)] })))
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const post = at(a * x, 0, b * z)
    post.add(rbox(3.4, 5, 3.4, wood, { y: 5.4 }, 0.5), lathe([[0.001, 10], [1.7, 10], [1.8, 10.8], [1, 11.8], [1.5, 12.6], [0.001, 12.6]], wood, 16), ...twist(12.2, 53.4, wood), lathe([[0.001, 53], [1.5, 53], [1, 53.8], [1.8, 54.8], [1.7, 55.8], [0.001, 55.8]], wood, 16), rbox(3.4, UR.top - 55.4, 3.4, wood, { y: 55.4 }, 0.5))
    post.add(metal(lathe([[0.001, 62], [1.3, 62], [1.4, 62.5], [0.7, 63], [0.7, 63.4], [1.35, 64.2], [1.5, 65.2], [1.1, 66.2], [0.4, 66.8], [0.3, 67.4], [0.001, 67.6]], brass, 16)))
    g.add(post)
  }
  // 顶框：四根横枨加一根隔条，框里衬铜条
  for (const s of [-1, 1]) g.add(rbox(21.4, 3.6, 1.9, wood, { y: 57.2, z: s * z }, 0.5), rbox(1.9, 3.6, 17.4, wood, { x: s * x, y: 57.2 }, 0.5), rbox(21.4, 2, 1.7, wood, { y: 7.4, z: s * z }, 0.4), rbox(1.7, 2, 17.4, wood, { x: s * x, y: 7.4 }, 0.4), outlineSlab(kunmen(10.6, 57.6, 3.6), 1, wood, { at: s * z }))
  g.add(rbox(1.7, 2.6, 19.4, wood, { y: 57.7 }, 0.4))
  // 长伞：收拢的伞面有褶，铜箍，弯木柄
  const fold = (r: number, y: number): [number, number, number, number] => [r, r, y, 2]
  const umb = at(-5.6, 4.2, -0.6, metal(cyl(0.4, 0.25, 7, brass, {}, 10)))
  umb.add(tagMat(softLoft([fold(0.45, 5.6), fold(1.1, 8), fold(1.9, 24), fold(2.4, 40), fold(2.5, 50), fold(1.8, 56), fold(0.9, 60.4), fold(0.5, 61)], canopy, { bottom: true, top: true, seg: 24 }), 'fabric'))
  umb.add(tagMat(bakeMeshes(range(8).map((i) => { const a = (i / 8) * PI * 2; return tube([[Math.cos(a) * 1, 8, Math.sin(a) * 1], [Math.cos(a + 0.35) * 1.9, 24, Math.sin(a + 0.35) * 1.9], [Math.cos(a + 0.7) * 2.42, 40, Math.sin(a + 0.7) * 2.42], [Math.cos(a + 0.9) * 2.5, 50, Math.sin(a + 0.9) * 2.5], [Math.cos(a + 1) * 1.75, 56.2, Math.sin(a + 1) * 1.75]], 0.17, canopy, { seg: 16, radial: 4 }) }), shade(canopy, -0.12)), 'fabric'))
  umb.add(tagMat(torus(2.5, 0.35, shade(canopy, -0.2), { y: 45, rx: PI / 2 }, PI * 2, [6, 24]), 'fabric'), metal(cyl(0.6, 0.6, 1.6, brass, { y: 60.8 }, 14)))
  umb.add(wooden(cappedTube([[0, 62, 0], [0, 74, 0], [0, 79, 0], [1.2, 82, 0], [3.6, 82.8, 0], [5.6, 81, 0], [5.9, 78, 0]], 0.72, shade(wood, 0.1), { seg: 34, radial: 10 })))
  umb.rotation.set(-0.03, 0.5, 0.035)
  // 手杖：黑杆、铜圆头
  const cane = at(5.4, 4.2, 1.4, cyl(0.62, 0.42, 74, '#3a2f2b', { y: 1 }, 12), metal(cyl(0.55, 0.5, 1.8, brass, {}, 12)), metal(lathe([[0.62, 73.6], [0.95, 73.8], [0.95, 74.8], [0.7, 75.4], [1.3, 76.4], [1.75, 78], [1.4, 79.4], [0.001, 79.9]], brass, 20)))
  cane.rotation.set(0.05, 0, -0.03)
  g.add(umb, cane)
  return g
}

// ---------- 木条提篮洗衣篮（美式乡村）：一圈薄木条往外撇，两道箍、铁丝提把，里头衬亚麻布翻到篮沿外 ----------

function bushelHamper(p: string[]) {
  const [wood, linen, stripe] = p
  const g = new THREE.Group()
  const H = 38
  const [rb, rt] = [15.4, 19.4]
  const r = (y: number) => rb + ((rt - rb) * y) / H
  g.add(puck(rb - 0.2, 1.4, shade(wood, -0.05), { y: 0.6 }))
  const n = 22
  const tiltA = Math.atan2(rt - rb, H)
  for (const i of range(n)) {
    const a = (i / n) * PI * 2
    const slat = at(0, 0, 0, turn(at(0, 0, rb, rbox(4.1, H, 0.6, i % 3 === 1 ? shade(wood, -0.05) : wood, {}, 0.2)), 0, 0, 0))
    slat.children[0].rotation.x = tiltA
    slat.rotation.y = a
    g.add(slat)
  }
  // 箍：扁木圈，贴在木条外面
  const hoop = (y: number, h: number) => lathe([[r(y) + 0.15, y], [r(y) + 0.8, y], [r(y + h) + 0.8, y + h], [r(y + h) + 0.15, y + h], [r(y) + 0.15, y]], shade(wood, -0.12), 40)
  g.add(hoop(3.4, 2.6), hoop(18, 2.6))
  // 亚麻衬布：里面一层，翻过篮沿垂下来，下摆一圈起伏
  g.add(tagMat(lathe([[0.001, 2.1], [rb - 0.9, 2.1], [r(20) - 0.8, 20], [rt - 0.8, H - 0.4], [rt + 0.1, H + 0.7], [rt + 1, H + 0.2], [rt + 1.05, H - 1], [r(29) + 1.2, 29], [r(29) + 0.75, 29], [rt + 0.5, H - 1.4]].reverse() as V2[], linen, 40), 'fabric'))
  g.add(...[30.4, 31.4, 34].map((y, i) => tagMat(noOutline(lathe([[r(y) + 1.05, y], [r(y) + 1.34, y + 0.06], [r(y) + 1.36, y + (i === 2 ? 1.3 : 0.44)], [r(y) + 1.05, y + (i === 2 ? 1.36 : 0.5)]], stripe, 40)), 'fabric')))
  // 提把：铁丝挂在第二道箍上，中间套木握
  for (const s of [-1, 1]) {
    const x = r(33) + 1.4
    g.add(metal(cappedTube([[s * (x - 2), 33.4, -6.4], [s * (x + 0.5), 33.6, -6.4], [s * (x + 1), 30, -5.4], [s * (x + 0.9), 27.4, -3.6], [s * (x + 0.9), 27, 0], [s * (x + 0.9), 27.4, 3.6], [s * (x + 1), 30, 5.4], [s * (x + 0.5), 33.6, 6.4], [s * (x - 2), 33.4, 6.4]], 0.24, '#4a4a4c', { seg: 40, radial: 6 })), wooden(cylZ(0.75, 6.2, shade(wood, -0.16), s * (x + 0.9), 27, 0, 14)))
  }
  // 篮里：叠着的毛巾和一件揉成团的衬衣
  g.add(tagMat(rbox(23, 4.4, 17, '#f2ece0', { x: -1, y: 33.4, z: -2.4, ry: 0.2 }, 2), 'fabric'), tagMat(rbox(21.6, 3.8, 15.6, stripe, { x: -0.6, y: 37.2, z: -2.8, ry: 0.08 }, 1.8), 'fabric'), tagMat(rbox(24, 30, 18, shade(linen, -0.04), { y: 4 }, 5), 'fabric'))
  g.add(tagMat(softLoft([[8, 4.4, 34, 2.4], [9, 5, 36.4, 2.4], [7.6, 4.2, 39, 2.2], [4, 2.4, 40.4, 2]], shade(linen, -0.07), { bottom: true, top: true, seg: 24 }), 'fabric').translateZ(9.4))
  return g
}

// ---------- 描金彩绘铁皮桶（欧式古典）：漆铁皮上手绘一束牡丹，口沿描金，穹顶盖、铜球钮，三只球脚 ----------

function toleBin(p: string[]) {
  const [ground, rose, gold] = p
  const g = new THREE.Group()
  for (const i of range(3)) { const a = (i / 3) * PI * 2 + PI / 6; g.add(metal(ball(1.3, gold, { x: Math.sin(a) * 7.2, y: 1.3, z: Math.cos(a) * 7.2 }, [1, 1, 1], [14, 10]))) }
  const [r0, r1, y0, y1] = [9.2, 10.8, 2.2, 23.4]
  g.add(metal(lathe([[0.001, y0], [r0, y0], [r1, y1], [r1 - 0.5, y1], [r0 - 0.4, y0 + 0.6], [0.001, y0 + 0.6]], ground, 44)))
  // 画：前后各一束，中间用金色卷草连起来
  const W = PI * 2 * r1
  const mat = paintMat(`nf-tole-${p.join('')}`, 1024, Math.round((1024 * 20.4) / W), inCm(W, (c, w, h) => {
    c.fillStyle = ground
    c.fillRect(0, 0, w, h)
    const bloomC: Bloom = { petal: rose, deep: shade(rose, -0.14), line: shade(rose, -0.24), core: '#f0d27a' }
    const pale: Bloom = { petal: '#f7efe2', deep: '#e6cfc0', line: '#b99a8a', core: '#f0d27a' }
    const [lf, lv]: [string, string] = ['#6f8f62', '#a9c08f']
    c.fillStyle = gold
    for (const y of [0.9, h - 1.3]) c.fillRect(0, y, w, 0.4)
    c.fillRect(0, 1.7, w, 0.14)
    c.fillRect(0, h - 1.7, w, 0.14)
    for (const cx of [w / 4, (w * 3) / 4]) {
      const cy = h / 2 + 0.2
      for (const s of [-1, 1]) {
        c.strokeStyle = gold
        c.lineWidth = 0.28
        through(c, [[cx + s * 6, cy + 2], [cx + s * 9.4, cy + 4.6], [cx + s * 12.6, cy + 2.6], [cx + s * 12.2, cy - 1], [cx + s * 9.8, cy - 1.2], [cx + s * 10.2, cy + 1]])
        c.stroke()
        through(c, [[cx + s * 5.6, cy - 3], [cx + s * 9.4, cy - 5.8], [cx + s * 13.4, cy - 4.6], [cx + s * 15, cy - 1.4]])
        c.stroke()
        for (const [dx, dy, a, l] of [[5.2, 1, 0.3, 4.4], [4.2, 4, 0.9, 4], [4.8, -2.6, -0.4, 4.4], [2, -5, -1.2, 3.4], [2.2, 5, 1.4, 3.2]]) leaf(c, cx + s * dx, cy + dy, s > 0 ? a : PI - a, l, lf, lv, 0.3)
        peony(c, cx + s * 4.6, cy + 1.6, 2.7, pale, s)
        peony(c, cx + s * 3.6, cy - 3.6, 2, bloomC, s * 2)
        for (const [dx, dy] of [[8.6, -0.6], [7.8, 3.6], [7.4, -5.2]]) (dotAt(c, cx + s * dx, cy + dy, 0.5, pale.petal), dotAt(c, cx + s * dx, cy + dy, 0.2, gold))
      }
      peony(c, cx, cy, 4.4, bloomC, 0.2)
    }
  }), { loop: true })
  const [ya, yb] = [2.6, 23]
  const rr = (y: number) => r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) + 0.07
  const skin = paintOn(new THREE.LatheGeometry([new THREE.Vector2(rr(ya), ya), new THREE.Vector2(rr(yb), yb)], 44, -PI / 2), mat)
  skin.userData.mat = 'metal'
  skin.userData.skin = true
  g.add(skin)
  g.add(metal(torus(r0 + 0.02, 0.32, gold, { y: y0 + 0.2, rx: PI / 2 }, PI * 2, [8, 44])), metal(torus(r1 - 0.1, 0.4, gold, { y: y1, rx: PI / 2 }, PI * 2, [8, 44])))
  // 盖：台阶 + 穹顶，一圈起鼓的瓣
  g.add(metal(lathe([[10.2, 23.4], [11, 23.5], [11.1, 24.3], [10.2, 24.8], [9.4, 25.6], [7.6, 27.2], [4.6, 28.5], [2, 29], [0.001, 29.1]], ground, 44)), metal(torus(10.95, 0.28, gold, { y: 24.1, rx: PI / 2 }, PI * 2, [6, 44])), metal(torus(4.4, 0.2, gold, { y: 28.5, rx: PI / 2 }, PI * 2, [6, 32])))
  g.add(metal(lathe([[0.001, 28.8], [1.7, 28.9], [1.5, 29.4], [0.7, 29.8], [0.7, 30.4], [1.4, 31.2], [1.6, 32.2], [1.2, 33.2], [0.001, 33.6]], gold, 20)))
  // 两侧铜环提手
  for (const s of [-1, 1]) g.add(metal(at(s * 10.55, 18.4, 0, turn(at(0, 0, 0, cylZ(1.3, 0.6, gold, 0, 0, 0.1, 18), torus(1.9, 0.26, gold, { y: -1.7, z: 0.62 }, PI * 2, [6, 24]), ball(0.6, gold, { z: 0.55 }, undefined, [10, 8])), 0, (s * PI) / 2, 0))))
  return g
}

// ---------- 如意云头毛巾杆（新中式）：长条背板两头收成云头，两只卷头木托夹一根圆杆 ----------

const RY = { w: 60, d: 7.4, mount: 100, y: 3.6, z: 1.7 }
function ruyiRail(p: string[]) {
  const [wood, dark, brass] = p
  const g = at(0, RY.mount, 0)
  const zb = -RY.d / 2
  g.add(rbox(46, 4, 1.2, wood, { y: 3, z: zb + 0.6 }, 0.3), rbox(38, 1.4, 0.5, dark, { y: 4.3, z: zb + 1.3 }, 0.15))
  for (const s of [-1, 1]) {
    // 云头躺着朝外
    g.add(at(s * 21.4, 5, zb + 0.75, turn(at(0, 0, 0, outlineSlab(ruyiHead(9.4, 8.6), 1.5, wood, { bevel: 0.35, seg: 2 }), ...[-1, 1].map((k) => torus(1.15, 0.24, dark, { x: k * 2.75, y: 2.4, z: 0.74 }, PI * 1.6, [6, 18])), metal(cylZ(0.8, 0.5, brass, 0, 4.6, 0.85, 16))), 0, 0, (-s * PI) / 2)))
    // 木托：从背板伸出来，前头往上卷
    g.add(sideSlab([[zb + 0.8, 1.2], ...smooth([[-1, 1.4], [1.6, 1.3], [3.1, 2.2], [3.7, 4], [3.2, 5.8], [1.9, 6.4], [0, 6.2], [zb + 0.8, 7.4]], 24)], 1.9, wood, s * 17.6, { bevel: 0.35 }), cylX(0.75, 0.6, brass, s * 18.6, RY.y, RY.z, 16))
  }
  g.add(cylX(1, 34, dark, 0, RY.y, RY.z, 18))
  return g
}

// ---------- 地毯 ----------

type Rug = (c: Ctx, w: number, h: number) => void
const rugSlab = (w: number, d: number, color: string) => { const m = rbox(w, 1.7, d, color, {}, 0.6); m.castShadow = false; return m }
/** 毯面的织花：按 cm 画，画布顶边朝后 */
const woven = (w: number, d: number, key: string, draw: Rug) => tagMat(paintPanel(w, d, key, inCm(w, draw), { y: 1.8, z: d / 2, rx: -PI / 2, hd: 1024 }), 'fabric')
/** 两头的流苏：dir 'x' 在左右，'z' 在前后 */
function tassels(half: number, span: number, len: number, color: string, dir: 'x' | 'z') {
  const n = Math.floor(span / 2.6)
  const m = bakeMeshes([-1, 1].flatMap((s) => range(n).map((i) => { const [u, v] = [s * (half + len / 2 - 0.4 - (i % 3) * 0.2), -span / 2 + ((i + 0.5) * span) / n]; return dir === 'x' ? box(len, 0.6, 1.2, color, { x: u, z: v }) : box(1.2, 0.6, len, color, { x: v, z: u }) })), color)
  m.castShadow = false
  return noOutline(m)
}

/** 海水江崖团花毯：正中一轮缠枝牡丹团花，两头海水江崖，边上双线 */
function seaCliffRug(p: string[]) {
  const [ground, blue, gold, ivory] = p
  const g = new THREE.Group()
  g.add(rugSlab(200, 140, blue))
  g.add(woven(198, 138, `nf-seacliff-${p.join('')}`, (c, w, h) => {
    c.fillStyle = blue
    c.fillRect(0, 0, w, h)
    c.fillStyle = gold
    c.fillRect(4, 4, w - 8, h - 8)
    c.fillStyle = ground
    c.fillRect(5.2, 5.2, w - 10.4, h - 10.4)
    c.save()
    c.beginPath()
    c.rect(5.2, 5.2, w - 10.4, h - 10.4)
    c.clip()
    const [mid, pale] = [shade(blue, 0.16), shade(blue, 0.32)]
    const cols = [blue, ivory, mid, gold, pale, ivory]
    for (const s of [-1, 1]) {
      // 坐标转到「底边在下、宽 L」：左右两头各一条海水
      c.save()
      c.translate(s < 0 ? 5.2 : w - 5.2, h / 2)
      c.rotate((s < 0 ? 1 : -1) * (PI / 2))
      const L = h - 10.4
      // 平水：三排叠着的圆浪，从远往近画
      for (const k of range(3)) {
        const y = -17.5 + k * 3.4
        const nW = 12
        for (let i = -1; i <= nW; i++) {
          const x = -L / 2 + ((i + (k % 2 ? 0.5 : 0) + 0.5) * L) / nW
          for (const [j, r] of [7, 5.6, 4.2, 2.8, 1.4].entries()) dotAt(c, x, y + 4, r, [ivory, blue, ivory, mid, ivory][j])
        }
      }
      // 江崖：海水上立三座山石，中间高
      const peak = (x: number, W: number, H: number) => {
        for (const [k, col] of [[1, gold], [0.86, blue], [0.68, ivory], [0.52, mid], [0.34, gold]] as const) {
          c.fillStyle = col
          c.beginPath()
          c.moveTo(x - (W / 2) * k, -8)
          c.bezierCurveTo(x - (W / 2) * k, -8 - H * 0.5 * k, x - W * 0.2 * k, -8 - H * 0.55 * k, x, -8 - H * k)
          c.bezierCurveTo(x + W * 0.2 * k, -8 - H * 0.55 * k, x + (W / 2) * k, -8 - H * 0.5 * k, x + (W / 2) * k, -8)
          c.fill()
        }
      }
      for (const sx of [-1, 1]) (peak(sx * 13, 17, 19), peak(sx * 54, 15, 15))
      peak(0, 21, 28)
      // 立水：一道道斜着的彩条，压住山脚
      const step = 1.5
      const bandN = Math.ceil(L / 2 / step) + 14
      c.save()
      c.beginPath()
      c.moveTo(-L / 2, 0)
      c.lineTo(-L / 2, -9)
      for (const i of range(41)) c.lineTo(-L / 2 + (i / 40) * L, -9 - Math.abs(Math.sin((i / 40) * PI * 6)) * 1.6)
      c.lineTo(L / 2, 0)
      c.clip()
      for (const sx of [-1, 1]) for (const i of range(bandN)) {
        c.fillStyle = cols[i % cols.length]
        c.beginPath()
        const x = i * step
        c.moveTo(sx * x, -11)
        c.bezierCurveTo(sx * (x + 1), -7, sx * (x + 4), -6, sx * (x + 5), 0)
        c.lineTo(sx * (x + 5 + step + 0.05), 0)
        c.bezierCurveTo(sx * (x + 4 + step), -6, sx * (x + 1 + step), -7, sx * (x + step + 0.05), -11)
        c.fill()
      }
      c.restore()
      c.restore()
    }
    c.restore()
    // 正中团花：双圈线里一朵大牡丹，四朵小的，叶子填空
    const [cx, cy] = [w / 2, h / 2]
    const bloomA: Bloom = { petal: ivory, deep: gold, line: blue, core: gold }
    const bloomB: Bloom = { petal: pale, deep: mid, line: blue, core: ivory }
    c.strokeStyle = blue
    for (const [r, t] of [[35, 1.1], [32.6, 0.4]]) (c.lineWidth = t, c.beginPath(), c.arc(cx, cy, r, 0, PI * 2), c.stroke())
    for (const i of range(4)) {
      const a = (i / 4) * PI * 2 + PI / 4
      const q = (da: number, r: number): V2 => [cx + Math.cos(a + da) * r, cy + Math.sin(a + da) * r]
      c.strokeStyle = gold
      c.lineWidth = 0.7
      through(c, [q(0, 12), q(0.3, 20), q(0.75, 28), q(1.15, 27), q(1.2, 21)])
      c.stroke()
      for (const [da, r, turnA, l] of [[0.42, 16, 0.5, 9], [-0.42, 16, -0.5, 9], [0.6, 27, 1.5, 7], [-0.6, 27, -1.5, 7]]) leaf(c, ...q(da, r), a + turnA, l, mid, pale, 0.3)
      peony(c, ...q(0, 23), 7.4, bloomB, a)
    }
    peony(c, cx, cy, 14, bloomA, 0.2)
    // 四朵如意云：三个卷头叠成一朵，后面拖一道云尾
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      c.save()
      c.translate(cx + sx * 46, cy + sy * 38)
      c.scale(sx, 1)
      c.fillStyle = gold
      c.beginPath()
      c.moveTo(-8.6, 4.4)
      c.bezierCurveTo(-2, 6.4, 6, 5.6, 9, 4)
      c.bezierCurveTo(14, 3.4, 15, 0.6, 19, 1)
      c.bezierCurveTo(16.6, 4.4, 12, 8, 4, 8)
      c.bezierCurveTo(-3, 8, -7, 6.6, -8.6, 4.4)
      c.fill()
      for (const [x, y, r] of [[-5.6, 2, 4.2], [5.6, 2, 4.2], [0, -1.8, 5.4]]) dotAt(c, x, y, r, gold)
      // 卷头里一笔往里收的螺线
      c.strokeStyle = ground
      c.lineWidth = 0.75
      for (const [x, y, r, d] of [[-5.6, 2, 3, -1], [5.6, 2, 3, 1], [0, -1.8, 3.9, 1]]) {
        through(c, range(20).map((i): V2 => { const a = PI * 0.6 + d * (i / 19) * PI * 2.7; const q = r * (1 - (i / 19) * 0.78); return [x + Math.cos(a) * q, y + Math.sin(a) * q] }))
        c.stroke()
      }
      c.restore()
    }
  }))
  return g
}

/** 波斯长毯：深色地上三枚串起来的菱花，花叶填地，外圈缠枝花边，两头流苏 */
function persianRunner(p: string[]) {
  const [ground, navy, ivory, accent] = p
  const g = new THREE.Group()
  const [W, D] = [72, 204]
  g.add(rugSlab(W, D, navy), tassels(D / 2, W - 2, 3.4, shade(ivory, -0.03), 'z'))
  g.add(woven(W - 1.6, D - 1.6, `nf-persian-${p.join('')}`, (c, w, h) => {
    const [soft, leafC] = [shade(accent, 0.12), '#7f9a86']
    const warm: Bloom = { petal: ivory, deep: accent, line: ground, core: accent }
    const red: Bloom = { petal: ground, deep: accent, line: ivory, core: ivory }
    const box4 = (m: number, col: string) => ((c.fillStyle = col), c.fillRect(m, m, w - m * 2, h - m * 2))
    box4(0, navy)
    box4(1.2, ivory)
    box4(1.8, accent)
    box4(3.4, navy)
    box4(12.4, ivory)
    box4(13, accent)
    box4(14.4, navy)
    box4(14.9, ground)
    // 细边：小菱点
    const dots = (m: number, col: string, step: number) => {
      const [nx, ny] = [Math.round((w - m * 2) / step), Math.round((h - m * 2) / step)]
      for (const i of range(nx + 1)) for (const y of [m, h - m]) dotAt(c, m + (i * (w - m * 2)) / nx, y, 0.42, col)
      for (const i of range(ny + 1)) for (const x of [m, w - m]) dotAt(c, x, m + (i * (h - m * 2)) / ny, 0.42, col)
    }
    dots(2.6, ivory, 2.1)
    dots(13.7, navy, 2.1)
    // 主边：藤蔓一上一下，花头一大一小
    const border = (x0: number, y0: number, x1: number, y1: number, n: number) => {
      const [dx, dy] = [(x1 - x0) / n, (y1 - y0) / n]
      const l = Math.hypot(dx, dy)
      const [nx, ny] = [-dy / l, dx / l]
      c.strokeStyle = leafC
      c.lineWidth = 0.5
      through(c, range(n * 4 + 1).map((i): V2 => { const k = Math.sin((i / 4) * PI) * 2.5; return [x0 + (dx * i) / 4 + nx * k, y0 + (dy * i) / 4 + ny * k] }))
      c.stroke()
      for (const i of range(n)) {
        const s = i % 2 ? -1 : 1
        const [x, y] = [x0 + dx * (i + 0.5), y0 + dy * (i + 0.5)]
        const a = Math.atan2(dy, dx)
        for (const k of [-1, 1]) leaf(c, x + (dx / l) * k * 2, y + (dy / l) * k * 2, a + (k > 0 ? 0 : PI) - s * k * 0.7, 3.4, leafC, navy, 0.3)
        if (i % 2) peony(c, x + nx * s * 0.8, y + ny * s * 0.8, 2.9, warm, a)
        else kiku(c, x + nx * s * 0.8, y + ny * s * 0.8, 2.3, red, 10)
      }
    }
    const m = 7.9
    border(m + 4, m, w - m - 4, m, 6)
    border(m + 4, h - m, w - m - 4, h - m, 6)
    border(m, m + 4, m, h - m - 4, 22)
    border(w - m, m + 4, w - m, h - m - 4, 22)
    for (const x of [m, w - m]) for (const y of [m, h - m]) peony(c, x, y, 3.6, warm)
    // 地纹：对生的小花叶
    const [fx, fy] = [w / 2, h / 2]
    for (const iy of range(23)) for (const ix of [-1, 0, 1]) {
      const [x, y] = [fx + ix * 13.4 + (iy % 2 ? 6.7 : 0), fy + (iy - 11) * 7.4]
      if (x > w - 18 || x < 18) continue
      for (const s of [-1, 1]) leaf(c, x + s * 0.8, y, s > 0 ? -0.5 : PI + 0.5, 4, leafC, ground, 0.28)
      kiku(c, x, y, 1.5, { petal: soft, deep: ivory, line: ground, core: navy }, 8)
    }
    // 三枚菱花：锯齿外沿，层层套色，正中一朵；之间用小坠连着
    const lozenge = (cy: number, rx: number, ry: number, col: string) => {
      c.fillStyle = col
      c.beginPath()
      const n = 64
      for (const i of range(n)) {
        const a = (i / n) * PI * 2
        const q = 1 / (Math.abs(Math.cos(a)) ** 1.35 + Math.abs(Math.sin(a)) ** 1.35) ** (1 / 1.35)
        const k = q * (1 + 0.045 * Math.cos(a * 16))
        const pt: V2 = [fx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]
        if (i) c.lineTo(...pt)
        else c.moveTo(...pt)
      }
      c.fill()
    }
    for (const k of [-1, 0, 1]) {
      const cy = fy + k * 56
      for (const s of [-1, 1]) if (k + s > -2 && k + s < 2) (lozenge(cy + s * 28, 5.4, 5.4, ivory), lozenge(cy + s * 28, 4.5, 4.5, navy), kiku(c, fx, cy + s * 28, 2.4, warm, 10))
      lozenge(cy, 20.6, 25, ivory)
      lozenge(cy, 19.6, 23.8, navy)
      for (const s of [-1, 1]) {
        for (const [dx, dy, a, l] of [[3, 14, -0.7, 6], [8.4, 5.6, 0.2, 5.4]]) for (const sy of [-1, 1]) leaf(c, fx + s * dx, cy + sy * dy, s > 0 ? sy * a : PI - sy * a, l, leafC, navy, 0.3)
        peony(c, fx + s * 12.4, cy, 3.3, red, s)
        peony(c, fx, cy + s * 16, 3.6, red, s)
      }
      lozenge(cy, 10.4, 12.4, accent)
      lozenge(cy, 9.4, 11.3, ivory)
      peony(c, fx, cy, 7.4, { petal: ground, deep: accent, line: ivory, core: navy }, 0.1)
    }
  }))
  return g
}

/** 木屋拼布毯：拼布被的 log cabin 纹——方心外一圈圈布条，半边深半边浅，转着拼成同心的菱形 */
function logCabinRug(p: string[]) {
  const [d1, d2, l1, heart] = p
  const g = new THREE.Group()
  g.add(rugSlab(193, 140, d1), tassels(96.5, 138, 3.6, shade(l1, -0.02), 'x'))
  g.add(woven(191.6, 138.6, `nf-logcabin-${p.join('')}`, (c, w, h) => {
    c.fillStyle = d1
    c.fillRect(0, 0, w, h)
    const darks = [d1, d2, shade(d1, 0.12), shade(d2, 0.1)]
    const lights = [l1, shade(l1, -0.08), shade(l1, 0.03), shade(l1, -0.13)]
    const [nx, ny] = [8, 6]
    const B = 22.2
    const [ox, oy] = [(w - nx * B) / 2, (h - ny * B) / 2]
    c.fillStyle = l1
    c.fillRect(ox - 1.2, oy - 1.2, nx * B + 2.4, ny * B + 2.4)
    for (const i of range(nx)) for (const j of range(ny)) {
      c.save()
      c.translate(ox + (i + 0.5) * B, oy + (j + 0.5) * B)
      // 深色的两边都朝外：四个象限对着拼，深浅相间成同心的菱形
      const [qx, qy] = [i < nx / 2 ? -1 : 1, j < ny / 2 ? -1 : 1]
      c.scale(qx, qy)
      const t = 2.45
      const core = B / 2 - t * 3.6
      for (const k of [3, 2, 1, 0]) {
        const o = core + t * 0.9 * (k + 1)
        const q = core + t * 0.9 * k
        const strip = (x0: number, y0: number, x1: number, y1: number, col: string) => {
          c.fillStyle = col
          c.fillRect(x0, y0, x1 - x0, y1 - y0)
          c.strokeStyle = shade(col, -0.1)
          c.lineWidth = 0.16
          c.strokeRect(x0, y0, x1 - x0, y1 - y0)
        }
        strip(-o, -o, q, -q, lights[(k + i + j) % 4])
        strip(-o, -q, -q, q, lights[(k + i + j + 1) % 4])
        strip(-o, q, o, o, darks[(k + i * 3 + j) % 4])
        strip(q, -o, o, q, darks[(k + i * 3 + j + 1) % 4])
      }
      c.fillStyle = heart
      c.fillRect(-core, -core, core * 2, core * 2)
      c.restore()
    }
    // 布条的织纹：横向的细纬线
    c.globalAlpha = 0.09
    c.fillStyle = '#3a2f28'
    for (let y = 0; y < h; y += 0.9) c.fillRect(0, y, w, 0.26)
    c.globalAlpha = 1
  }))
  return g
}

// ---------- 配色 ----------

const SHIP_PALS: Pal[] = [
  ['farmhouse', ['#f6f2e8', F.oak, F.iron]],
  ['farmhouse', ['#b9c4b0', '#8c6a4a', F.iron]],
  ['farmhouse', ['#a9b8c0', '#c4a077', F.iron]],
  ['nordic', [N.white, N.oakL, '#8a9096']],
]
const HUALI: Pal[] = [
  ['chinese', ['#8a4f33', '#a5653f', CN.brass]],
  ['chinese', [CN.rosewood, '#6e3a2a', '#c9a35a']],
  ['chinese', ['#b98a58', '#d0a877', CN.brass]],
  ['chinese', ['#4a3a34', '#6a5246', CN.brass]],
]
const SG_PALS: Pal[] = [
  ['japanese', [J.wood, '#34507c', '#f1ead8']],
  ['japanese', [J.hinoki, '#a8443c', '#f6ead4']],
  ['japanese', [J.dark, '#6b7f5a', '#efe9d2']],
]
const BANKER_PALS: Pal[] = [
  ['japanese', [J.wood, '#6b3f2c', '#4a4a4c']],
  ['retro', ['#a5673c', '#8a3f2c', '#5a5550']],
  ['industrial', [I.walnut, I.leather, I.iron]],
  ['farmhouse', [F.oak, '#6f4a34', F.iron]],
]
const TWIST_PALS: Pal[] = [
  ['classic', [CL.walnut, CL.gold, '#2f4a40']],
  ['classic', ['#5a3426', CL.gold, '#6e2a30']],
  ['classic', ['#a47148', '#c9a35a', '#33415f']],
]
const BUSHEL_PALS: Pal[] = [
  ['farmhouse', ['#c9a477', '#f3ecdc', '#6f8aa0']],
  ['farmhouse', ['#a9825a', '#ece4d2', '#a5564a']],
  ['nordic', [N.oakL, '#f2efe6', '#8fa391']],
]
const TOLE_PALS: Pal[] = [
  ['classic', ['#2c3a35', '#d98a8c', '#d2ab5a']],
  ['classic', ['#f1e8d4', '#c9707a', '#c9a35a']],
  ['classic', ['#7a2c30', '#efb9a8', '#d8b25e']],
]
const SEA_PALS: Pal[] = [
  ['chinese', ['#e4d3ae', '#2f4a72', '#c9984a', '#f5ecd8']],
  ['chinese', ['#a8433a', '#2f3f5c', '#d9b064', '#f3e6cb']],
  ['chinese', ['#c9d2c4', '#3f6468', '#c7a25c', '#f4efdf']],
]
const PERSIAN_PALS: Pal[] = [
  ['classic', ['#8e2f30', '#263552', '#ecdcba', '#c98a4a']],
  ['classic', ['#2f4662', '#7a2c30', '#eadfc6', '#c79a5c']],
  ['classic', ['#b9886a', '#4a5a56', '#f1e6cf', '#a5563c']],
]
const CABIN_PALS: Pal[] = [
  ['farmhouse', ['#7a3b34', '#3f5470', '#e9dcc2', '#c9983f']],
  ['farmhouse', ['#4f6650', '#7d6a50', '#ebe2cc', '#a5483c']],
  ['farmhouse', ['#46586e', '#6f8798', '#efe7d6', '#a84a40']],
]

const TA_SURFS: SurfaceDef[] = [{ y: TA.sh, h: 15, shape: [rectPoly(-53, -15, 53, 15)] }, ...TA_DR.map(([a, b]) => drawerLv(a, b, 33, 12, 17.7, 32))]
const NC_SURFS: SurfaceDef[] = [12, 47.6].map((y) => ({ y, h: 33, inside: true, shape: [rectPoly(-33.4, -17, 33.4, 15)] }))
const RUG = { type: 'rug', mats: ['fabric', 'fabric', 'fabric', 'fabric'], surface: 1.8 } as const

export const NATIVE_FURNITURE: AssetDef[] = [
  define('nf-aircon-shiplap', '壁挂空调', 'appliance', [AC.w, AC.d, AC.h], SHIP_PALS, shiplapAircon, { type: 'aircon', sizeLabel: '横扣板', mount: AC.mount, mats: ['paint', 'wood', 'metal'] }),
  define('nf-tv-altar', '条案电视柜', 'living', [TA.w, TA.d, TA.h], HUALI, altarTv, { type: 'tv-stand', tags: ['cabinet', 'tv-stand'], openable: true, mats: ['wood', 'wood', 'metal'], surface: TA.h, surfaces: TA_SURFS }),
  define('nf-dresser-noodle', '面条柜', 'bedroom', [NC.w, NC.d, NC.h], HUALI, noodleCabinet, { type: 'dresser', tags: ['cabinet', 'dresser'], openable: true, mats: ['wood', 'wood', 'metal'], surface: NC.h, surfaces: NC_SURFS }),
  define('nf-mirror-sugatami', '搭布姿见镜', 'bedroom', [SG.w, SG.d, 154], SG_PALS, sugatamiMirror, { type: 'floor-mirror', tags: ['floor-mirror', 'hobby:beauty', 'mirror', 'multi-ok'], mats: ['wood', 'fabric', 'fabric'] }),
  define('nf-chair-banker', '木制转椅', 'study', [56, 53, 85.6], BANKER_PALS, fitBuild(bankerChair), { type: 'office-chair', tags: ['chair', 'multi-ok', 'office-chair', 'seat'], mats: ['wood', 'leather', 'metal'] }),
  define('nf-umbrella-twist', '伞架', 'entrance', [UR.w, UR.d, 87.8], TWIST_PALS, twistUmbrella, { type: 'umbrella-stand', tags: ['cabinet', 'umbrella-stand'], sizeLabel: '麻花柱', mats: ['wood', 'metal', 'fabric'] }),
  define('nf-basket-bushel', '洗衣篮', 'storage', [44, 41, 41], BUSHEL_PALS, fitBuild(bushelHamper), { type: 'laundry-basket', tags: ['high-ok', 'laundry-basket', 'laundry-supply', 'multi-ok', 'storage-box', 'wet-supply'], sizeLabel: '木条提篮', mats: ['wood', 'fabric', 'fabric'] }),
  define('nf-bin-tole', '带盖小垃圾桶', 'storage', [23.4, 22.6, 33.6], TOLE_PALS, fitBuild(toleBin), { type: 'trash-bin', tags: ['sanitary-bin', 'trash-bin'], sizeLabel: '彩绘铁皮', mats: ['metal', 'metal', 'metal'] }),
  define('nf-rail-ruyi', '如意云头毛巾杆', 'storage', [RY.w, RY.d, 9.8], HUALI, ruyiRail, { type: 'towel-rail', tags: ['multi-ok', 'towel-bar'], mount: RY.mount, mats: ['wood', 'wood', 'metal'], surfaces: [{ y: RY.mount + RY.y + 1.5, kind: 'hook', h: RY.mount, shape: [rectPoly(-15, RY.z - 1.7, 15, RY.z + 1.3)] }] }),
  define('nf-rug-seacliff', '海水江崖地毯', 'living', [200, 140, 1.8], SEA_PALS, seaCliffRug, RUG as unknown as Partial<AssetDef>),
  define('nf-rug-persian', '波斯长地毯', 'living', [72, 210, 1.8], PERSIAN_PALS, persianRunner, RUG as unknown as Partial<AssetDef>),
  define('nf-rug-cabin', '木屋拼布地毯', 'living', [199.4, 140, 1.8], CABIN_PALS, logCabinRug, RUG as unknown as Partial<AssetDef>),
]
