// 玄关、家务、浴室、厨房的实用收纳（eu- 前缀）：翻斗脏衣柜、垃圾分类抽拉柜、米柜、收件柜、家政水槽柜、雨具滴水架……
// 约定见 kit.ts 开头。翻斗（门板后面带一只斗，底边铰链往外翻）用 tiltDoor：斗的轮廓写成侧视图 [z, y]，原点在铰链线上。

import * as THREE from 'three'
import { ball, box, cup, cyl, markMirror, puck, rbox, shade, torus, tray } from '../toon'
import { C, carcass, drawerBox, doorParts, drawerLevel, hingedDoor, holePanel, innards, movable, rectPoly, slab, type AssetDef, type Poly, type SurfaceDef } from '../kit'
import { PI, bakeMeshes, cappedTube, cylX, cylZ, glassPane, lathe, mesh, rod3, sideSlab, taperRod3, tube, type V3 } from '../geo'
import { cabinetModel, cabinetSurfaces, doorPanel, swingDoor, type CabSpec } from '../cabinetKit'
import { CL, F, I, J, M, N, R, define, fronted, type Pal } from '../packkit'

type P2 = [number, number]
const BRASS = '#c9a25a'
const STEEL = '#c3c7cc'
const DARK = '#3d3f44'

/** 侧视图里从 a 到 b 的一条薄板（厚 t，往 side 一侧长），沿 x 宽 w */
function plank(a: P2, b: P2, t: number, w: number, color: string, side: 1 | -1) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  const n: P2 = [(-(b[1] - a[1]) / l) * t * side, ((b[0] - a[0]) / l) * t * side]
  return sideSlab([a, b, [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]], w, color, 0, { bevel: 0.15 })
}

/** 翻斗里的斗：侧面轮廓 [前下, 前上, 后上, 后下]，宽 w，两侧板 + 底板 + 后板，前面就是门板 */
function scoop(w: number, pts: [P2, P2, P2, P2], color: string) {
  const g = innards(new THREE.Group())
  for (const s of [-1, 1]) g.add(sideSlab(pts, 1, color, s * (w / 2 - 0.5), { bevel: 0.15 }))
  g.add(plank(pts[0], pts[3], 1, w - 1.8, shade(color, -0.03), -1))
  g.add(plank(pts[3], pts[2], 1, w - 1.8, shade(color, -0.03), -1))
  return g
}

/** 翻斗门：门洞 x0..x1 × y0..y1、正面在 z，底边铰链往外翻 angle；inner 是跟着翻的斗（原点在铰链线、门厚中间） */
function tiltDoor(o: { x0: number; x1: number; y0: number; y1: number; z: number; angle: number; panel: (w: number, h: number) => THREE.Object3D[]; knob: string; inner: THREE.Object3D[] }) {
  const w = o.x1 - o.x0 - 0.6
  const h = o.y1 - o.y0 - 0.6
  const g = new THREE.Group()
  for (const m of o.panel(w, h)) g.add(m)
  g.add(rbox(Math.min(12, w * 0.3), 1.2, 1.4, o.knob, { y: h - 5, z: 1.5 }, 0.4))
  for (const m of o.inner) g.add(m)
  g.position.set((o.x0 + o.x1) / 2, o.y0 + 0.3, o.z - 0.8)
  return movable(g, { kind: 'flap', angle: o.angle })
}

// 带抽屉的柜体用 1.2 厚的侧板：drawerBox 的盒子两边只比抽屉口收 1.3，板再厚就嵌进去了

// ---------- 翻斗脏衣柜：上面一只抽屉，下面百叶翻斗门，斗里一堆待洗的衣服 ----------

const TH = { w: 46, d: 34, h: 84, base: 6, mid: 66 }
const TH_DR = { x0: -23, x1: 23, y0: TH.mid + 0.9, y1: TH.h, z: TH.d / 2, depth: 29 }
function tiltHamper(p: string[]) {
  const [front, body, bag] = p
  const g = new THREE.Group()
  const b = carcass(TH.w, TH.h, TH.d - 1.6, body, { base: TH.base, t: 1.2 })
  b.position.z = -0.8
  g.add(b, rbox(TH.w - 2.2, 1.8, 30, body, { y: TH.mid, z: 0 }, 0.3))
  g.add(drawerBox({ ...TH_DR, color: front, knob: BRASS }))
  const pile = innards(new THREE.Group())
  for (const [x, y, z, r, c, s] of [
    [-9, 38, -13, 9, C.white, [1.15, 0.6, 0.95]],
    [9, 37, -12, 9.5, N.blue, [1.05, 0.62, 0.9]],
    [0, 40.5, -14, 7.5, C.sakura, [1.2, 0.55, 1]],
    [0, 31, -13, 13, N.linen, [1.35, 0.6, 0.7]],
  ] as [number, number, number, number, string, [number, number, number]][])
    pile.add(ball(r, c, { x, y, z }, s, [16, 10]))
  g.add(
    tiltDoor({
      x0: -23,
      x1: 23,
      y0: TH.base,
      y1: TH.mid + 0.9,
      z: TH.d / 2,
      angle: (34 * PI) / 180,
      knob: BRASS,
      panel: doorPanel('louver', front, BRASS),
      inner: [scoop(39, [[-0.6, 3.4], [-0.6, 51], [-27, 43], [-27, 3.4]], bag), pile],
    }),
  )
  return g
}

// ---------- 垃圾分类抽拉柜：上面一只放垃圾袋的抽屉，下面左边一只大桶、右边前后两只小桶，桶跟着门板拉出来 ----------

const SB = { w: 60, d: 42, h: 86, base: 8, mid: 68, pull: 33 }
const SB_DR = { x0: -30, x1: 30, y0: SB.mid + 0.9, y1: SB.h, z: SB.d / 2, depth: 36 }
function sortCabinet(p: string[]) {
  const [front, body, bin] = p
  const g = new THREE.Group()
  const b = carcass(SB.w, SB.h, SB.d - 1.6, body, { base: SB.base, t: 1.2 })
  b.position.z = -0.8
  g.add(b, rbox(SB.w - 2.2, 1.8, 38, body, { y: SB.mid, z: 0 }, 0.3))
  g.add(rbox(1.6, SB.mid - SB.base - 1.6, 36, body, { y: SB.base + 1.7, z: 0.2 }, 0.3))
  g.add(drawerBox({ ...SB_DR, color: front, knob: DARK, front: (w, h) => [rbox(w, h, 1.6, front, { z: -0.8 }, 0.5)] }))
  const zf = SB.d / 2
  const tags = [C.leaf, C.sky, C.orange]
  for (const s of [-1, 1]) {
    const x = s * 15
    const o = new THREE.Group()
    o.add(rbox(29.4, SB.mid - SB.base + 0.3, 1.6, front, { x, y: SB.base + 0.3, z: zf - 0.8 }, 0.5))
    o.add(rbox(11, 1.2, 1.4, DARK, { x, y: SB.mid - 5, z: zf + 0.7 }, 0.4))
    const inn = innards(new THREE.Group())
    inn.add(rbox(25, 1.4, 33, STEEL, { x, y: SB.base + 2.6, z: zf - 18 }, 0.2))
    const bins: [number, number, string][] = s < 0 ? [[zf - 18, 31, tags[0]]] : [[zf - 9.8, 15, tags[1]], [zf - 26, 15, tags[2]]]
    for (const [z, d, c] of bins) {
      const t = tray(24, 46, d, 1, bin, { x, y: SB.base + 3.9, z }, 0.4)
      inn.add(t)
      // 套在桶口上的垃圾袋：翻出来的一圈边
      const y = SB.base + 45.6
      for (const k of [-1, 1]) {
        inn.add(rbox(24.8, 4.6, 0.6, C.white, { x, y, z: z + k * (d / 2 + 0.1) }, 0.2))
        inn.add(rbox(0.6, 4.6, d, C.white, { x: x + k * 12.1, y, z }, 0.2))
      }
      inn.add(rbox(10, 6, 0.5, c, { x, y: SB.base + 34, z: z + d / 2 + 0.2 }, 0.2))
    }
    o.add(inn)
    // 门面上的分类色标
    const marks = s < 0 ? [tags[0]] : [tags[1], tags[2]]
    marks.forEach((c, i) => o.add(cylZ(2.2, 0.8, c, x + (i - (marks.length - 1) / 2) * 6.4, SB.mid - 14, zf + 0.2, 20)))
    g.add(movable(o, { kind: 'drawer', dz: SB.pull }))
  }
  return g
}

// ---------- 米柜：最下面翻斗装米（门上一条玻璃窗看余量），中间三只杂粮小抽屉，上面敞开的格子里一块能拉出来的电饭煲托板 ----------

const RC = { w: 48, d: 44, h: 100, base: 6, a: 44, b: 60 }
const RC_DR = [0, 1, 2].map((i) => ({ x0: -24 + 16 * i, x1: -8 + 16 * i, y0: RC.a + 0.9, y1: RC.b + 0.9, z: RC.d / 2, depth: 38 }))
function riceCabinet(p: string[]) {
  const [front, body, acc] = p
  const g = new THREE.Group()
  const b = carcass(RC.w, RC.h, RC.d - 1.6, body, { base: RC.base, t: 1.2 })
  b.position.z = -0.8
  g.add(b)
  for (const y of [RC.a, RC.b]) g.add(rbox(RC.w - 2.2, 1.8, 40, body, { y, z: 0 }, 0.3))
  for (const x of [-8, 8]) g.add(rbox(1.2, RC.b - RC.a - 1.6, 38, body, { x, y: RC.a + 1.7, z: 0 }, 0.2))
  // 抽屉口比面板窄：抽屉盒按各自的隔断收
  for (const d of RC_DR) g.add(drawerBox({ ...d, color: front, knob: acc, inner: shade(body, 0.05) }))
  // 米从玻璃窗里看得见，关着门也要画
  const rice = new THREE.Group()
  rice.add(sideSlab([[-1, 4.2], [-1, 23.4], [-26.2, 18], [-26.2, 4.2]], 37, '#fbf6ea', 0, { bevel: 0.2 }))
  g.add(
    tiltDoor({
      x0: -24,
      x1: 24,
      y0: RC.base,
      y1: RC.a + 0.9,
      z: RC.d / 2,
      angle: (28 * PI) / 180,
      knob: acc,
      panel: (w, h) => [holePanel(w, h, 1.6, front, [{ kind: 'rect', x: -15, y: 7, w: 5, h: 20, r: 2.5 }], {}, 0.4), glassPane(6, 21, 0.4, { x: -15, y: 6.5, z: 0 }), rbox(11, 6, 0.6, shade(front, 0.05), { x: 3, y: 14, z: 0.9 }, 0.2), ...[0, 1].map((i) => box(8 - i * 3, 0.7, 0.2, shade(front, -0.35), { x: 3, y: 17.8 - i * 1.8, z: 1.25 }))],
      inner: [scoop(40, [[-0.6, 3.4], [-0.6, 30], [-27, 21], [-27, 3.4]], shade(body, 0.05)), rice],
    }),
  )
  // 电饭煲托板：前沿一条拉手槽
  const t = new THREE.Group()
  t.add(rbox(RC.w - 4.4, 1.8, 38, body, { y: RC.b + 2, z: 0.8 }, 0.3))
  t.add(rbox(RC.w - 4.4, 3, 1.4, acc, { y: RC.b + 2, z: 20.4 }, 0.4))
  g.add(movable(t, { kind: 'drawer', dz: 24 }))
  return g
}

// ---------- 收件柜：上面翻斗投递口，下面带密码锁的取件门，台面往外出一圈 ----------

const PC = { w: 44, d: 28, h: 98, base: 6, slot: 68, top: 92 }
function parcelCabinet(p: string[]) {
  const [front, body, acc] = p
  const g = new THREE.Group()
  const zf = PC.d / 2
  const b = carcass(PC.w, PC.h - 2, PC.d - 1.6, body, { base: PC.base })
  b.position.z = -0.8
  g.add(b, rbox(PC.w + 2, 2, PC.d + 1.4, front, { y: PC.h - 2, z: 0.7 }, 0.5))
  // 投递口和取件门之间的横档（只在正面）；里面上下相通
  g.add(rbox(PC.w - 3.2, 3, 1.8, body, { y: PC.slot - 1.5, z: zf - 2.6 }, 0.3))
  const icon = new THREE.Group()
  icon.add(rbox(11, 7.6, 0.8, acc, { y: 5, z: 1 }, 0.3), box(2, 7.7, 0.3, shade(acc, 0.22), { y: 5, z: 1.4 }), box(11, 0.4, 0.3, shade(acc, -0.2), { y: 9.6, z: 1.35 }))
  g.add(
    tiltDoor({
      x0: -PC.w / 2,
      x1: PC.w / 2,
      y0: PC.slot,
      y1: PC.h - 2,
      z: zf,
      angle: (42 * PI) / 180,
      knob: DARK,
      panel: (w, h) => [rbox(w, h, 1.6, front, {}, 0.5)],
      inner: [icon, scoop(38, [[-0.6, 2.4], [-0.6, 21], [-17, 13], [-15, 11.6]], STEEL)],
    }),
  )
  const door = hingedDoor({ x0: -PC.w / 2, x1: PC.w / 2, y0: PC.base, y1: PC.slot, z: zf, hinge: 'left', color: front, knob: DARK, knobY: 27 })
  const lock = new THREE.Group()
  lock.add(rbox(7, 13, 1.2, DARK, { x: 35.6, y: 43, z: 1.2 }, 0.5))
  for (let i = 0; i < 9; i++) lock.add(box(1.2, 1.2, 0.4, M.light, { x: 33.8 + (i % 3) * 1.8, y: 44.6 + Math.floor(i / 3) * 1.9, z: 1.9 }))
  lock.add(box(4.8, 2.6, 0.3, C.mint, { x: 35.6, y: 51.4, z: 1.85 }))
  door.add(lock)
  g.add(door)
  return g
}

// ---------- 家政水槽柜：陶瓷深盆嵌在台面里，靠着一块搓衣板，右边留一块沥水台面；盆下面是下水弯管和对开门 ----------

const US = { w: 84, d: 50, h: 118, top: 86, sx: -15 }
function utilitySink(p: string[]) {
  const [front, stone, metal] = p
  const g = new THREE.Group()
  const zf = US.d / 2
  const b = carcass(US.w, 83, US.d - 1.6, front, { base: 8, top: false })
  b.position.z = -0.8
  g.add(b)
  g.add(rbox(US.w - 0.4, 12.6, 1.6, front, { y: 70.2, z: zf - 0.8 }, 0.4))
  g.add(rbox(US.w - 3.2, 12.6, 1.6, shade(front, -0.05), { y: 70.2, z: zf - 2.2 }, 0.3))
  g.add(holePanel(US.w, 51, 3, stone, [{ kind: 'rect', x: US.sx, y: 9, w: 46, h: 32, r: 4 }], { y: 84.5, z: zf + 1, rx: -PI / 2 }, 0.6))
  g.add(rbox(US.w, 14, 2, stone, { y: 85.9, z: -zf + 1 }, 0.4))
  // 盆：四壁贴着台面开口往下
  g.add(tray(48, 24, 34, 1.4, C.white, { x: US.sx, y: 59.4, z: 1 }, 0.5))
  g.add(cyl(2.6, 2.6, 0.6, metal, { x: US.sx, y: 60.7, z: 1 }, 20))
  g.add(cyl(2.2, 2.2, 9, STEEL, { x: US.sx, y: 51, z: 1 }, 16))
  g.add(cappedTube([[US.sx, 52, 1], [US.sx, 42, 1], [US.sx, 37, -3], [US.sx, 37, -8], [US.sx, 42, -13], [US.sx, 42, -23]], 1.8, STEEL, { seg: 28, radial: 10 }))
  // 高弯龙头 + 单把手
  const tz = -19
  g.add(puck(2.8, 1.6, metal, { x: US.sx, y: 85.8, z: tz }))
  g.add(cappedTube([[US.sx, 86, tz], [US.sx, 104, tz], [US.sx, 113, tz + 2.6], [US.sx, 116.6, tz + 8.4], [US.sx, 113, tz + 14.4], [US.sx, 104, tz + 16]], 1.2, metal, { seg: 32, radial: 12 }))
  g.add(cylX(1.1, 3.4, metal, US.sx + 2, 91, tz, 12), rod3([US.sx + 3.4, 91, tz], [US.sx + 5.4, 98, tz], 0.6, metal, 8))
  // 搓衣板：下端抵着盆底，上段靠在后沿
  const wb = new THREE.Group()
  const wood = '#d9b98c'
  wb.add(rbox(20, 36, 1.4, wood, {}, 0.6))
  for (let i = 0; i < 11; i++) wb.add(box(16, 0.9, 0.5, shade(wood, -0.12), { y: 6 + i * 2.4, z: 0.8 }))
  wb.position.set(US.sx - 11, 61.1, -1)
  wb.rotation.x = -0.482
  g.add(wb)
  for (const s of [-1, 1]) g.add(hingedDoor({ x0: s < 0 ? -US.w / 2 : 0, x1: s < 0 ? 0 : US.w / 2, y0: 8, y1: 70, z: zf, hinge: s < 0 ? 'left' : 'right', color: front, knob: metal, panel: doorPanel('frame', front, metal) }))
  return g
}

// ---------- 雨具滴水架：下面木框套着接水盘，长伞插在里面；背板上一排木钉挂着雨衣，水滴进盘里；顶上一条小搁板 ----------

function rainStand(p: string[]) {
  const [wood, coat, umb] = p
  const g = new THREE.Group()
  const D = 28
  g.add(tray(32, 4, D, 0.8, DARK, {}, 0.3))
  const wd = shade(wood, -0.05)
  g.add(rbox(32, 104, 1.8, wood, { y: 4, z: -D / 2 + 0.9 }, 0.4))
  // 两侧和正面：立档 + 横条，透气
  for (const s of [-1, 1]) {
    g.add(rbox(1.8, 40, 2.6, wood, { x: s * 15.1, y: 3.6, z: D / 2 - 1.3 }, 0.4))
    for (const y of [10, 22, 34]) g.add(rbox(1.4, 6, D - 4, wd, { x: s * 15.1, y, z: 0 }, 0.3))
  }
  for (const y of [10, 22, 34]) g.add(rbox(28.8, 6, 1.4, wd, { y, z: D / 2 - 1.3 }, 0.3))
  g.add(rbox(32, 1.8, 13, wood, { y: 108, z: -D / 2 + 6.5 }, 0.4))
  for (const s of [-1, 1]) g.add(sideSlab([[-D / 2 + 1.6, 98], [-D / 2 + 1.6, 108.2], [-D / 2 + 11, 108.2]], 1.4, wd, s * 14.4, { bevel: 0.2 }))
  // 木钉
  for (const x of [-9, 0, 9]) g.add(cylZ(0.8, 5, wd, x, 97, -D / 2 + 4, 12), cylZ(1.3, 1, wd, x, 97, -D / 2 + 6.6, 12))
  // 雨衣：挂绳套在中间的木钉上，扁扁地垂着
  const c = new THREE.Group()
  const bodyM = lathe([[0, 0], [11.2, 0], [12.2, 0.8], [11.4, 14], [10, 26], [9.4, 33], [6.4, 37.4], [3.2, 39.4], [0, 39.8]], coat, 28)
  bodyM.scale.z = 0.3
  c.add(bodyM)
  c.add(ball(5.4, coat, { y: 39.6, z: 0.2 }, [1, 0.85, 0.52], [18, 12]))
  c.add(ball(3.6, shade(coat, -0.2), { y: 39.2, z: 2 }, [1, 0.85, 0.42], [16, 10]))
  for (const s of [-1, 1]) {
    c.add(taperRod3([s * 7.6, 34.6, 0], [s * 11.6, 13, 0.6], 2.6, 2.4, coat, 12), ball(2.6, coat, { x: s * 7.6, y: 34.6 }, undefined, [12, 8]))
    c.add(rbox(6, 4.6, 0.5, shade(coat, -0.06), { x: s * 5.6, y: 9, z: 3 }, 0.2))
  }
  c.add(box(0.7, 34, 0.5, shade(coat, -0.12), { y: 1.4, z: 3.25, rx: -0.03 }))
  for (let i = 0; i < 4; i++) c.add(cylZ(0.75, 0.5, C.white, 1.7, 7 + i * 7.4, 3.2 - i * 0.24, 10))
  c.add(cappedTube([[-1, 43.4, -0.4], [-1.2, 45.6, -0.6], [0, 46.8, -0.6], [1.2, 45.6, -0.6], [1, 43.4, -0.4]], 0.3, shade(coat, -0.2), { seg: 14, radial: 6 }))
  c.position.set(0, 51, -D / 2 + 5.6)
  g.add(c)
  // 一把收拢的长伞，斜靠在右前角
  const u = new THREE.Group()
  u.add(lathe([[0, 0], [0.5, 0.2], [0.6, 6], [2, 7], [3, 22], [2.8, 44], [1.6, 56], [0.7, 57], [0.6, 58]], umb, 14))
  u.add(rbox(6.2, 1.4, 6.2, shade(umb, -0.12), { y: 33 }, 0.6))
  u.add(cappedTube([[0, 57, 0], [0, 71, 0], [0.8, 74.4, 0], [3.4, 75.4, 0], [6, 74.2, 0], [6.6, 70.6, 0]], 0.9, wd, { seg: 24, radial: 10 }))
  u.position.set(4.6, 0.75, 7.6)
  u.rotation.set(-0.01, 0, -0.035)
  g.add(u)
  return g
}

// ---------- 玄关挂衣墙板：竖条木饰面背板，下面换鞋长凳（两格鞋、一层隔板），墙上一排挂钩、一面圆镜，顶上放帽子的搁板 ----------

const HW = { w: 120, d: 38, h: 186, seat: 41, rail: 146, hooks: [-48, -31, -14, 3] }
function hallWall(p: string[]) {
  const [wood, panel, pad] = p
  const g = new THREE.Group()
  const zb = -HW.d / 2
  const base = carcass(HW.w, HW.seat, HW.d - 2, wood, { base: 5 })
  base.position.z = 0
  g.add(base)
  g.add(rbox(1.8, HW.seat - 8.4, HW.d - 4, wood, { y: 6.7, z: 0.6 }, 0.3))
  for (const s of [-1, 1]) g.add(rbox(57.6, 1.6, HW.d - 6, shade(wood, 0.04), { x: s * 29.5, y: 21.4, z: 0 }, 0.3))
  // 坐垫：两块，中间一道缝
  for (const s of [-1, 1]) g.add(rbox(58.8, 5, 33, pad, { x: s * 29.6, y: HW.seat - 0.1, z: 1.8 }, 1.8))
  g.add(rbox(HW.w, HW.h - HW.seat + 0.2, 1.6, shade(panel, -0.06), { y: HW.seat - 0.2, z: zb + 1.8 }, 0.3))
  const n = 13
  const step = HW.w / n
  g.add(bakeMeshes(Array.from({ length: n }, (_, i) => box(step - 1.4, HW.h - HW.seat - 7, 0.9, panel, { x: -HW.w / 2 + step * (i + 0.5), y: HW.seat + 5.4, z: zb + 3 })), panel))
  g.add(rbox(64, 9, 1.6, wood, { x: -22.5, y: HW.rail - 6, z: zb + 4.1 }, 0.4))
  for (const x of HW.hooks) {
    const z = zb + 4.8
    g.add(cylZ(1.7, 0.6, DARK, x, HW.rail, z + 0.2, 16))
    g.add(cappedTube([[x, HW.rail, z], [x, HW.rail, z + 4], [x, HW.rail + 0.8, z + 5.6], [x, HW.rail + 2.8, z + 6.2]], 0.5, DARK, { seg: 16, radial: 8 }), ball(1, DARK, { x, y: HW.rail + 3, z: z + 6.2 }, undefined, [12, 8]))
    g.add(cappedTube([[x, HW.rail - 1, z], [x, HW.rail - 4, z + 1.8], [x, HW.rail - 3.6, z + 3.2]], 0.45, DARK, { seg: 12, radial: 8 }))
  }
  // 圆镜：木圈 + 镜面
  g.add(torus(18, 1.2, wood, { x: 37, y: 122, z: zb + 4 }))
  g.add(cylZ(18, 0.8, wood, 37, 122, zb + 3.6, 40))
  const glass = cylZ(17.4, 0.4, '#e3edf3', 37, 122, zb + 4.2, 40)
  glass.userData.noOutline = true
  g.add(markMirror(glass))
  g.add(rbox(HW.w, 2, 25, wood, { y: HW.h - 14, z: zb + 14.4 }, 0.4))
  for (const x of [-52, 0, 52]) g.add(sideSlab([[zb + 3.2, HW.h - 25], [zb + 3.2, HW.h - 13.8], [zb + 21, HW.h - 13.8], [zb + 19, HW.h - 16.4]], 1.8, wood, x, { bevel: 0.2 }))
  return g
}

// ---------- 家庭药品柜：下面柜门（门上一只绿十字牌），中间两只抽屉，上面玻璃门里三层 ----------

const MT = { w: 46, d: 30, h: 158 }
const MT_SPEC = {
  ...MT,
  base: 6,
  t: 1.2,
  sections: [
    { y1: 60, front: 'doors', door: 'frame', n: 1, shelves: [34] },
    { y1: 90, front: 'drawers', n: 1, rows: 2 },
    { y1: MT.h - 1.2, front: 'doors', door: 'glass', n: 1, shelves: [112, 134] },
  ],
} satisfies CabSpec
function medicineTower(p: string[]) {
  const g = cabinetModel(MT_SPEC, p)
  // 十字牌钉在下面那扇门上，跟着门转；门的原点在左侧铰链线
  const low = doorParts(g).find((o) => o.position.y < 20)!
  const sign = new THREE.Group()
  sign.add(cylZ(7, 0.8, C.white, 0, 0, 0, 28))
  for (const [w, h] of [[8, 2.6], [2.6, 8]]) sign.add(rbox(w, h, 0.6, C.leafD, { y: -h / 2, z: w > h ? 0.6 : 0.56 }, 0.2))
  sign.position.set(MT.w / 2 - 0.3, 27, 1.1)
  low.add(sign)
  return g
}

// ---------- 壁挂双开调料柜：两扇厚门里各带三层瓶架，合上是一只浅柜，打开两边都是调料 ----------

const SW = { w: 60, h: 62, mount: 125, back: 9, door: 8, ys: [2, 21.6, 41.2] }
function spiceWall(p: string[]) {
  const [front, inside, cap] = p
  const g = new THREE.Group()
  const D = SW.back + SW.door
  const zm = -D / 2 + SW.back
  const m = SW.mount
  const b = carcass(SW.w, SW.h, SW.back, inside, { t: 1.4 })
  b.position.set(0, m, -D / 2 + SW.back / 2)
  g.add(b)
  for (const y of SW.ys.slice(1)) g.add(rbox(SW.w - 2.6, 1.2, SW.back - 1.6, inside, { y: m + y - 1.2, z: zm - SW.back / 2 + 0.6 }, 0.2))
  const jar = [C.red, '#b5803e', C.leafD, '#e3b549', '#6e4f37', '#d8c7a4']
  for (const s of [-1, 1]) {
    const w = SW.w / 2 - 0.2
    const cx = (s * SW.w) / 4
    const z0 = zm + 0.2
    const parts: THREE.Object3D[] = [rbox(w, SW.h, 1.6, front, { x: cx, y: m, z: zm + SW.door - 0.8 }, 0.4)]
    for (const k of [-1, 1]) {
      parts.push(rbox(1.2, SW.h, SW.door - 1.4, front, { x: cx + (k * (w - 1.2)) / 2, y: m, z: z0 + (SW.door - 1.4) / 2 }, 0.2))
      parts.push(rbox(w - 2, 1.2, SW.door - 1.4, front, { x: cx, y: k < 0 ? m : m + SW.h - 1.2, z: z0 + (SW.door - 1.4) / 2 }, 0.2))
    }
    parts.push(rbox(1.2, 11, 1.4, BRASS, { x: s * 3, y: m + 25, z: zm + SW.door + 0.6 }, 0.4))
    // 瓶架：层板 + 拦瓶子的横杆；瓶身按颜色合并
    const zj = z0 + 3.2
    const inn = innards(new THREE.Group())
    const bodies: THREE.Mesh[][] = jar.map(() => [])
    const caps: THREE.Mesh[] = []
    SW.ys.forEach((y, r) => {
      if (r) inn.add(rbox(w - 2, 1, 6, inside, { x: cx, y: m + y - 1.8, z: z0 + 3.2 }, 0.2))
      inn.add(cylX(0.35, w - 2, BRASS, cx, m + y + 3.6, z0 + 0.4, 8))
      for (let i = 0; i < 5; i++) {
        const c = (i * 2 + r * 3 + (s > 0 ? 1 : 0)) % jar.length
        const h = 7.6 + ((i + r) % 3) * 1.3
        const x = cx + (i - 2) * 5.2
        bodies[c].push(cyl(2.1, 2.1, h, jar[c], { x, y: m + y - 0.85, z: zj }, 14))
        caps.push(cyl(1.7, 1.9, 1.8, cap, { x, y: m + y - 0.9 + h, z: zj }, 14))
      }
    })
    bodies.forEach((list, i) => list.length && inn.add(bakeMeshes(list, jar[i])))
    inn.add(bakeMeshes(caps, cap))
    parts.push(inn)
    g.add(swingDoor(parts, (s * SW.w) / 2, zm + 0.2, s < 0 ? 'left' : 'right', (105 * PI) / 180))
  }
  return g
}

// ---------- 浴室转角立柜：扇形，两面靠墙；下面一扇弧形门，上面三层敞开的扇形搁板带围杆 ----------

const BT = { r: 33, h: 170, base: 5, mid: 78, ys: [79.6, 109, 138] }
/** 以墙角为圆心的扇形（半径 r，两直边从墙面往外 in） */
const wedge = (r: number, inset = 0): Poly => {
  const o = -BT.r / 2 + inset
  const a0 = Math.asin(Math.min(1, inset / r))
  const n = 14
  return [[o, o], ...Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const a = a0 + ((PI / 2 - 2 * a0) * i) / n
    return [-BT.r / 2 + Math.cos(a) * r, -BT.r / 2 + Math.sin(a) * r]
  })]
}
function bathTower(p: string[]) {
  const [front, body, metal] = p
  const g = new THREE.Group()
  const o = -BT.r / 2
  g.add(rbox(BT.r, BT.h, 1.4, body, { z: o + 0.7 }, 0.3))
  g.add(rbox(1.4, BT.h, BT.r - 1.3, body, { x: o + 0.7, z: 0.65 }, 0.3))
  g.add(slab(wedge(BT.r - 3.4, 1.2), BT.base + 0.2, shade(body, -0.12), 0))
  g.add(slab(wedge(BT.r - 1.8, 1.2), 1.6, body, BT.base))
  g.add(slab(wedge(BT.r - 2, 1.2), 1.4, body, 40))
  for (const y of [BT.mid, BT.ys[1] - 1.6, BT.ys[2] - 1.6]) g.add(slab(wedge(BT.r - 0.2, 1.2), 1.6, body, y))
  g.add(slab(wedge(BT.r, 0), 1.6, body, BT.h - 1.4))
  // 围杆：两头插进背板
  for (const y of BT.ys) g.add(tube(Array.from({ length: 13 }, (_, i): V3 => {
    const a = 0.04 + ((PI / 2 - 0.08) * i) / 12
    return [o + Math.cos(a) * (BT.r - 1.4), y + 4.4, o + Math.sin(a) * (BT.r - 1.4)]
  }), 0.45, metal, { seg: 26, radial: 8 }))
  // 弧形门：圆环段挤出来
  const s = new THREE.Shape()
  const [a0, a1] = [0.055, PI / 2 - 0.055]
  s.absarc(0, 0, BT.r, a0, a1, false)
  s.absarc(0, 0, BT.r - 1.5, a1, a0, true)
  const dh = BT.mid - BT.base - 0.8
  const geo = new THREE.ExtrudeGeometry(s, { depth: dh - 0.5, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelOffset: -0.25, bevelSegments: 1, curveSegments: 16 })
  geo.rotateX(PI / 2)
  geo.translate(o, BT.base + 0.6 + dh - 0.25, o)
  const ka = 1.32
  const knob: V3 = [o + Math.cos(ka) * (BT.r - 0.2), 56, o + Math.sin(ka) * (BT.r - 0.2)]
  g.add(swingDoor([mesh(geo, front), ball(1.3, metal, { x: knob[0], y: knob[1], z: knob[2] }, undefined, [14, 10])], o + BT.r - 0.7, o + 1.9, 'right', (95 * PI) / 180))
  return g
}

// ---------- 宠物洗护台：抬高的浅池三面围挡，墙上淋浴头；下面左边一只能拉出来的踏台，右边对开门放毛巾 ----------

const PW = { w: 80, d: 54, h: 110, tub: 50 }
function pawWash(p: string[]) {
  const [front, tub, metal] = p
  const g = new THREE.Group()
  const zf = PW.d / 2
  const zc = -0.8
  const body = shade(front, -0.03)
  // 柜身：左半边没有底板，踏台直接在地上走
  for (const x of [-PW.w / 2 + 0.8, 0, PW.w / 2 - 0.8]) g.add(rbox(1.6, PW.tub, PW.d - 1.6, body, { x, z: zc }, 0.3))
  g.add(rbox(PW.w - 2.8, PW.tub, 1.6, body, { z: -zf + 0.8 }, 0.3))
  g.add(rbox(PW.w / 2 - 2, 1.6, PW.d - 4, body, { x: PW.w / 4, y: 6, z: zc }, 0.3), rbox(PW.w / 2 - 2, 6.2, 1.6, shade(front, -0.12), { x: PW.w / 4, z: zf - 5 }, 0.3))
  g.add(rbox(PW.w / 2 - 2, 17.6, 1.6, front, { x: -PW.w / 4, y: 32, z: zf - 2.4 }, 0.3))
  // 池子：侧挡前低后高
  for (const s of [-1, 1]) g.add(sideSlab([[-zf, PW.tub], [zf, PW.tub], [zf, 64], [zf - 1.2, 65.4], [14, 68], [-14, 88], [-zf + 1, 89.4], [-zf, 89.4]], 2.4, tub, s * (PW.w / 2 - 1.2), { bevel: 0.5, bevelSeg: 2 }))
  g.add(rbox(PW.w - 4.4, 2, PW.d - 0.6, tub, { y: PW.tub, z: 0 }, 0.4))
  g.add(rbox(PW.w - 4.4, 14.6, 2.4, tub, { y: PW.tub + 0.2, z: zf - 1.4 }, 0.8))
  g.add(rbox(PW.w, PW.h - PW.tub - 1, 2.2, tub, { y: PW.tub + 1, z: -zf + 1.3 }, 0.6))
  const mat = shade(metal, -0.1)
  g.add(rbox(60, 0.9, 38, mat, { y: PW.tub + 1.9, z: 0.6 }, 0.4))
  g.add(bakeMeshes(Array.from({ length: 24 }, (_, i) => cyl(1.1, 1.3, 0.5, mat, { x: -26 + (i % 6) * 9, y: PW.tub + 2.7, z: -13 + Math.floor(i / 6) * 9 }, 10)), shade(mat, 0.1)))
  g.add(cyl(2.6, 2.6, 0.7, STEEL, { x: 33.4, y: PW.tub + 1.8, z: 0 }, 18))
  // 混水阀 + 升降杆 + 手持花洒，软管垂下来绕回阀上
  const zw = -zf + 2.4
  g.add(cylX(1.9, 17, metal, 6, 82, zw + 3, 16))
  for (const s of [-1, 1]) g.add(cylX(2.5, 3.4, metal, 6 + s * 9.6, 82, zw + 3, 18), cylZ(2.4, 0.8, metal, 6 + s * 5, 82, zw + 0.2, 18), cylZ(1, 3, metal, 6 + s * 5, 82, zw + 1.5, 12))
  g.add(cyl(0.8, 0.8, 34, metal, { x: 28, y: 76, z: zw + 3.4 }, 12))
  for (const y of [77.4, 108]) g.add(cylZ(1.3, 3.6, metal, 28, y, zw + 1.6, 12))
  g.add(rbox(3.4, 4, 4.4, metal, { x: 28, y: 99, z: zw + 4 }, 0.8))
  g.add(taperRod3([28, 97, zw + 5], [28, 106, zw + 10], 0.9, 1.3, metal, 12))
  const head = cyl(3.8, 2.4, 2.4, metal, {}, 20)
  head.position.set(28, 106.2, zw + 11.2)
  head.rotation.x = 2.1
  g.add(head)
  g.add(tube([[28, 97.4, zw + 5.2], [28, 90, zw + 4.8], [24, 74, zw + 4.6], [16, 69.6, zw + 4.4], [9, 73, zw + 3.8], [6, 80.6, zw + 3]], 0.6, shade(metal, 0.06), { seg: 40, radial: 8 }))
  // 踏台：两级，顶面防滑垫，拉出来就是台阶
  const st = new THREE.Group()
  const sw = PW.w / 2 - 3.4
  const sx = -PW.w / 4
  st.add(rbox(sw, 27.6, 24, front, { x: sx, y: 3, z: zf - 34 }, 0.6))
  st.add(rbox(sw, 13.4, 21.4, front, { x: sx, y: 3, z: zf - 12.3 }, 0.6))
  st.add(rbox(sw - 5, 0.6, 19, mat, { x: sx, y: 30.4, z: zf - 34 }, 0.2), rbox(sw - 5, 0.6, 17, mat, { x: sx, y: 16.2, z: zf - 12.6 }, 0.2))
  st.add(rbox(12, 1.6, 1, metal, { x: sx, y: 9.6, z: zf - 1.4 }, 0.4))
  for (const s of [-1, 1]) for (const z of [zf - 6, zf - 40]) st.add(cylX(1.7, 2, DARK, sx + s * (sw / 2 - 5), 1.7, z, 14), rbox(2.6, 2.6, 3, STEEL, { x: sx + s * (sw / 2 - 5), y: 1.8, z }, 0.3))
  g.add(movable(st, { kind: 'drawer', dz: 34 }))
  g.add(hingedDoor({ x0: 0.3, x1: PW.w / 2, y0: 6, y1: PW.tub - 0.2, z: zf, hinge: 'right', color: front, knob: metal, panel: doorPanel('frame', front, metal) }))
  return g
}

// ---------- 分类洗衣车：钢管架上并排三只帆布袋（深色 / 浅色 / 毛巾），顶上一块叠衣板，带脚轮 ----------

const SC = { w: 80, d: 42, h: 86 }
function sorterCart(p: string[]) {
  const [wood, metal, c1, c2, c3] = p
  const g = new THREE.Group()
  const [x, z] = [SC.w / 2 - 2.4, SC.d / 2 - 2.4]
  g.add(rbox(SC.w, 2.4, SC.d, wood, { y: SC.h - 2.4 }, 0.8))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    g.add(cyl(1.2, 1.2, SC.h - 8.4, metal, { x: sx * x, y: 6.4, z: sz * z }, 12))
    g.add(rbox(1.6, 4, 3.4, DARK, { x: sx * x, y: 3.6, z: sz * z }, 0.4), cylX(2.6, 2, DARK, sx * x, 2.6, sz * z, 18))
  }
  for (const y of [12, 74]) {
    for (const s of [-1, 1]) g.add(cylX(0.9, x * 2, metal, 0, y, s * z, 10), cylZ(0.9, z * 2, metal, s * x, y, 0, 10))
  }
  for (let i = 0; i < 5; i++) g.add(cylX(0.5, x * 2, metal, 0, 12, -12 + i * 6, 8))
  const bw = (x * 2 - 4) / 3
  ;[c1, c2, c3].forEach((c, i) => {
    const bx = (i - 1) * (bw + 0.6)
    // 袋身四壁上宽下窄不明显，直接做直的；袋口的布边翻在前后横杆外面
    g.add(tray(bw - 0.6, 59, 34.6, 0.8, c, { x: bx, y: 13, z: 0 }, 0.3))
    for (const s of [-1, 1]) {
      g.add(rbox(bw - 0.8, 8, 0.7, shade(c, 0.05), { x: bx, y: 67.4, z: s * (z + 1.1) }, 0.3))
      g.add(rbox(bw - 0.8, 1, 3.4, shade(c, 0.05), { x: bx, y: 74.6, z: s * (z - 0.3) }, 0.3))
      g.add(rbox(bw - 0.8, 4, 0.7, c, { x: bx, y: 71.2, z: s * 17.4 }, 0.2))
    }
    g.add(rbox(9, 5, 0.5, C.white, { x: bx, y: 69, z: z + 1.6 }, 0.3))
    g.add(torus(1.1, 0.35, shade(c, -0.3), { x: bx, y: 71.5, z: z + 1.85 }, undefined, [6, 16]))
    const pile = [C.white, N.blue, C.sakura]
    g.add(ball(10.9, i === 0 ? '#4d5566' : pile[i], { x: bx, y: 55 + i * 2, z: -5 }, [1, 0.62, 1.05], [18, 12]), ball(9.4, i === 0 ? '#7a5a63' : i === 1 ? N.linen : C.white, { x: bx + 1, y: 54 + i * 2, z: 6.6 }, [1, 0.6, 1], [18, 12]))
  })
  return g
}

// ---------- 清洁工具高柜：一侧通高挂扫帚、平板拖把，底下放水桶；另一侧四层搁板 ----------

const BR = { w: 60, d: 36, h: 188, base: 6, x: 6, ys: [46, 82, 116] }
function broomCabinet(p: string[]) {
  const [front, body, acc] = p
  const g = new THREE.Group()
  const b = carcass(BR.w, BR.h, BR.d - 1.6, body, { base: BR.base })
  b.position.z = -0.8
  g.add(b)
  const zb = -BR.d / 2 + 1.8
  g.add(rbox(BR.w - 3.2, 1.6, 31.6, body, { y: 154, z: -0.6 }, 0.3))
  g.add(rbox(1.6, 146.4, 31.6, body, { x: BR.x, y: 7.7, z: -0.6 }, 0.3))
  const rw = BR.w / 2 - 1.8 - BR.x
  for (const y of BR.ys) g.add(rbox(rw + 0.4, 1.6, 31, body, { x: BR.x + rw / 2, y: y - 1.6, z: -0.6 }, 0.3))
  // 挂条 + 两只夹扣
  const inn = innards(new THREE.Group())
  inn.add(rbox(32, 5, 1.4, shade(body, -0.12), { x: -11.4, y: 134, z: zb + 0.6 }, 0.3))
  for (const x of [-20, -5]) inn.add(rbox(4.4, 3.4, 3.6, DARK, { x, y: 134.8, z: zb + 2.8 }, 0.6))
  // 扫帚
  const stick = '#d9b98c'
  inn.add(cyl(1.1, 1.1, 104, stick, { x: -20, y: 42, z: zb + 5 }, 12), ball(1.5, acc, { x: -20, y: 146, z: zb + 5 }, undefined, [12, 8]))
  inn.add(sideSlab([[-1.8, 0], [1.8, 0], [1.6, 13], [-1.6, 13]], 14, '#c9a25a', -20, { bevel: 0.4 }))
  inn.children[inn.children.length - 1].position.set(-20, 29.6, zb + 5)
  inn.add(rbox(13, 4, 3.8, acc, { x: -20, y: 40.6, z: zb + 5 }, 0.8))
  // 平板拖把：板头竖着贴墙
  inn.add(cyl(1, 1, 100, STEEL, { x: -5, y: 46, z: zb + 5 }, 12), ball(1.4, acc, { x: -5, y: 146, z: zb + 5 }, undefined, [12, 8]))
  inn.add(rbox(5, 5, 3, DARK, { x: -5, y: 42.6, z: zb + 4.6 }, 0.6), rbox(12, 22, 1.6, acc, { x: -5, y: 32, z: zb + 3 }, 0.6), rbox(11, 21, 1.4, C.white, { x: -5, y: 32.5, z: zb + 1.6 }, 0.5))
  // 水桶 + 提手
  inn.add(cup(12, 9, 22, 0.8, acc, { x: -12, y: 7.8, z: 1.6 }, 28))
  inn.add(torus(11.9, 0.4, STEEL, { x: -12, y: 28, z: 1.6, rx: PI / 2 - 0.02 }, PI, [8, 24]))
  g.add(inn)
  for (const s of [-1, 1]) g.add(hingedDoor({ x0: s < 0 ? -BR.w / 2 : BR.x, x1: s < 0 ? BR.x : BR.w / 2, y0: BR.base, y1: BR.h, z: BR.d / 2, hinge: s < 0 ? 'left' : 'right', color: front, knob: acc, panel: doorPanel('frame', front, acc) }))
  return g
}

// ---------- 配色 ----------

const HALL_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, N.sage]],
  ['modern', [M.walnut, M.light, M.char]],
  ['farmhouse', [F.oak, F.white, F.navy]],
  ['japanese', [J.hinoki, J.washi, J.ai]],
  ['classic', [CL.walnut, CL.ivory, CL.wine]],
]
const MED_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, BRASS]],
  ['modern', [M.white, M.gray, M.black]],
  ['retro', [R.cream, R.teal, R.caramel]],
  ['cute', [C.mint, C.white, C.woodL]],
]
const SPICE_PALS: Pal[] = [
  ['farmhouse', [F.sage, F.oak, F.iron]],
  ['nordic', [N.white, N.oak, N.gray]],
  ['modern', [M.char, M.walnut, M.silver]],
  ['retro', [R.mustard, R.cream, R.caramel]],
]
const TOWER_PALS: Pal[] = [
  ['modern', [M.white, M.light, M.silver]],
  ['nordic', [N.sage, N.white, BRASS]],
  ['japanese', [J.hinoki, J.wood, J.sumi]],
  ['classic', [CL.blue, CL.ivory, CL.gold]],
]
const PAW_PALS: Pal[] = [
  ['nordic', [N.blue, N.white, N.gray]],
  ['modern', [M.walnut, M.white, M.gray]],
  ['farmhouse', [F.sage, F.white, F.iron]],
  ['cute', [C.lemon, C.white, C.sky]],
]
const CART_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, N.blue, N.linen, N.sage]],
  ['industrial', [I.walnut, I.iron, I.concrete, I.leather, I.steel]],
  ['modern', [M.walnut, M.black, M.char, M.light, M.gray]],
  ['cute', [C.woodL, C.white, C.sky, C.white, C.pink]],
]
const BROOM_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, N.blue]],
  ['modern', [M.light, M.gray, M.char]],
  ['farmhouse', [F.sage, F.white, F.barn]],
  ['japanese', [J.washi, J.wood, J.ai]],
]

const CAB_A: Pal[] = [
  ['nordic', [N.white, N.oak, N.linen]],
  ['japanese', [J.hinoki, J.wood, J.washi]],
  ['farmhouse', [F.sage, F.white, F.linen]],
  ['modern', [M.light, M.char, M.gray]],
]
const SORT_PALS: Pal[] = [
  ['modern', [M.white, M.light, M.gray]],
  ['nordic', [N.sage, N.oak, N.linen]],
  ['farmhouse', [F.navy, F.white, F.linen]],
  ['retro', [R.cream, R.caramel, R.teal]],
]
const RICE_PALS: Pal[] = [
  ['japanese', [J.hinoki, J.wood, J.dark]],
  ['nordic', [N.white, N.oak, BRASS]],
  ['farmhouse', [F.butter, F.white, F.iron]],
  ['modern', [M.char, M.walnut, M.silver]],
]
const PARCEL_PALS: Pal[] = [
  ['nordic', [N.white, N.oak, '#c79a6b']],
  ['modern', [M.char, M.gray, '#c79a6b']],
  ['farmhouse', [F.barn, F.white, '#d2ab7c']],
  ['cute', [C.sky, C.white, '#e0b98a']],
]
const SINK_PALS: Pal[] = [
  ['nordic', [N.sage, N.white, BRASS]],
  ['modern', [M.white, M.gray, M.black]],
  ['farmhouse', [F.white, F.oak, F.iron]],
  ['classic', [CL.navy, CL.ivory, CL.gold]],
]
const RAIN_PALS: Pal[] = [
  ['nordic', [N.oak, '#f2c84b', '#34465e']],
  ['japanese', [J.wood, J.ai, J.sumi]],
  ['modern', [M.walnut, M.gray, M.black]],
  ['cute', [C.woodL, C.pink, C.sky]],
]

const inLevel = (y: number, h: number, x0: number, z0: number, x1: number, z1: number, more: Partial<SurfaceDef> = {}): SurfaceDef => ({ y, h, inside: true, shape: [rectPoly(x0, z0, x1, z1)], ...more })

const quarter = (inset: number): Poly[] => [wedge(BT.r - 3.2, inset)]

export const ENTRY_UTILITY: AssetDef[] = [
  define('eu-hall-wall', '玄关挂衣墙板（带换鞋凳）', 'entrance', [HW.w, HW.d - 1.4, HW.h], HALL_PALS, hallWall, {
    type: 'coat-rack',
    tags: ['cabinet', 'seat', 'spot-entry'],
    mats: ['wood', 'paint', 'fabric'],
    surfaces: [
      ...[-1, 1].flatMap((s): SurfaceDef[] => {
        const cx = s * 29.5
        const shape = [rectPoly(cx - 27.8, -15, cx + 27.8, 16)]
        return [{ y: 6.8, h: 12.6, shape }, { y: 23, h: 15.8, shape }]
      }),
      { y: HW.h - 12, h: 40, shape: [rectPoly(-58, -15, 58, 7)] },
      { y: HW.rail + 0.95, kind: 'hook', h: HW.rail - HW.seat - 8, shape: HW.hooks.map((x) => rectPoly(x - 2.5, -HW.d / 2 + 5.4, x + 2.5, -HW.d / 2 + 8.4)) },
    ],
  }),
  fronted(1.4, 'eu-medicine-tower', '家庭药品柜', 'storage', [MT.w, MT.d, MT.h], MED_PALS, medicineTower, {
    type: 'storage-cabinet',
    tags: ['cabinet', 'spot-utility'],
    mats: ['wood', 'wood', 'metal'],
    surface: MT.h,
    surfaces: cabinetSurfaces(MT_SPEC),
    openable: true,
  }),
  fronted(1.3, 'eu-spice-wall', '壁挂双开调料柜', 'dining', [SW.w, SW.back + SW.door, SW.h], SPICE_PALS, spiceWall, {
    type: 'storage-cabinet',
    tags: ['cabinet', 'spice', 'spot-kitchen'],
    mats: ['wood', 'wood', 'metal'],
    mount: SW.mount,
    surfaces: SW.ys.map((y, i) => inLevel(SW.mount + (i ? y : 1.4), i < 2 ? 16.8 : 18.6, -28, -6.6, 28, -0.2)),
    openable: true,
  }),
  define('eu-bath-tower', '浴室转角立柜', 'toiletry', [BT.r, BT.r, BT.h + 0.2], TOWER_PALS, bathTower, {
    type: 'bath-corner-shelf',
    tags: ['cabinet', 'wet-supply'],
    mats: ['wood', 'wood', 'metal'],
    surface: BT.h + 0.2,
    surfaceShape: quarter(2),
    surfaces: [
      { y: BT.base + 1.6, h: 33, inside: true, shape: quarter(2.4) },
      { y: 41.4, h: 36, inside: true, shape: quarter(2.4) },
      ...BT.ys.map((y, i): SurfaceDef => ({ y, h: (BT.ys[i + 1] ?? BT.h) - y - 2, shape: quarter(2.4) })),
    ],
    openable: true,
  }),
  fronted(1.4, 'eu-paw-wash', '宠物洗护台', 'pets', [PW.w, PW.d, PW.h], PAW_PALS, pawWash, {
    type: 'pet-supply',
    tags: ['dog', 'cabinet', 'wet-supply', 'spot-laundry'],
    mats: ['wood', 'ceramic', 'metal'],
    surfaces: [inLevel(7.6, 40, 2.4, -24.6, 37.6, 22.6)],
    openable: true,
  }),
  define('eu-sorter-cart', '三袋分类洗衣车', 'toiletry', [SC.w, SC.d, SC.h], CART_PALS, sorterCart, {
    type: 'hamper',
    tags: ['wet-supply', 'spot-laundry'],
    mats: ['wood', 'metal', 'fabric', 'fabric', 'fabric'],
    surface: SC.h,
  }),
  fronted(1.4, 'eu-broom-cabinet', '清洁工具高柜', 'storage', [BR.w, BR.d, BR.h], BROOM_PALS, broomCabinet, {
    type: 'storage-cabinet',
    tags: ['cabinet', 'spot-utility'],
    mats: ['wood', 'wood', 'plastic'],
    surface: BR.h,
    surfaces: [
      ...[7.8, ...BR.ys].map((y, i, a) => inLevel(y, (a[i + 1] ?? 154) - y - 2.2, 7.4, -15.4, 27.4, 13.6)),
      inLevel(155.6, 30, -27.6, -15.4, 27.6, 13.6),
    ],
    openable: true,
  }),
  fronted(1.5, 'eu-tilt-hamper', '翻斗脏衣柜', 'toiletry', [TH.w, TH.d, TH.h], CAB_A, tiltHamper, {
    type: 'hamper',
    tags: ['cabinet', 'wet-supply'],
    mats: ['wood', 'wood', 'fabric'],
    surface: TH.h,
    surfaces: [drawerLevel(TH_DR)],
    openable: true,
  }),
  fronted(1.4, 'eu-sort-cabinet', '垃圾分类抽拉柜', 'storage', [SB.w, SB.d, SB.h], SORT_PALS, sortCabinet, {
    type: 'trash-bin',
    tags: ['cabinet', 'spot-kitchen'],
    mats: ['wood', 'wood', 'plastic'],
    surface: SB.h,
    surfaces: [drawerLevel(SB_DR)],
    openable: true,
  }),
  fronted(1.5, 'eu-rice-cabinet', '米柜', 'storage', [RC.w, RC.d, RC.h], RICE_PALS, riceCabinet, {
    type: 'pantry',
    tags: ['cabinet', 'spot-kitchen'],
    mats: ['wood', 'wood', null],
    surface: RC.h,
    surfaces: [...RC_DR.map((d) => drawerLevel(d)), { y: RC.b + 3.8, h: RC.h - RC.b - 6.2, slide: 24, shape: [rectPoly(-20.6, -17, 20.6, 19)] }],
    openable: true,
  }),
  fronted(1.5, 'eu-parcel-cabinet', '收件柜', 'entrance', [PC.w + 2, PC.d, PC.h], PARCEL_PALS, parcelCabinet, {
    type: 'storage-cabinet',
    tags: ['cabinet', 'spot-entry'],
    mats: ['wood', 'wood', 'paper'],
    surface: PC.h,
    surfaces: [inLevel(PC.base + 1.8, 56, -19.6, -11.4, 19.6, 10.6)],
    openable: true,
  }),
  fronted(1.4, 'eu-utility-sink', '家政水槽柜', 'toiletry', [US.w, US.d, US.h], SINK_PALS, utilitySink, {
    type: 'storage-cabinet',
    tags: ['cabinet', 'laundry-supply', 'wet-supply', 'spot-laundry'],
    mats: ['wood', 'stone', 'metal'],
    surface: US.top,
    surfaceShape: [rectPoly(12, -21, 40, 23)],
    surfaces: [inLevel(9.8, 24, -39.6, -22, 39.6, 21.6)],
    openable: true,
  }),
  define('eu-rain-stand', '雨具滴水架', 'entrance', [32, 28, 109.8], RAIN_PALS, rainStand, {
    type: 'umbrella-stand',
    tags: ['cabinet'],
    mats: ['wood', 'plastic', 'fabric'],
    surface: 109.8,
    surfaceShape: [rectPoly(-15, -13, 15, -2)],
  }),
]
