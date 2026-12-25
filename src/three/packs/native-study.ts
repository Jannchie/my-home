// 工业和乡村的书桌，新中式、和风、古典的书椅，新中式鞋柜，新中式和古典的窄抽屉柜，和风、乡村、古典的收纳盒，古典花瓶，新中式马桶刷（nv- 前缀）：
// 一键布置里这些位置几乎每户都有，对应的风格却只有一两款、甚至一款都没有。尺寸跟着原来占位的通用款走，换款时换得进来。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, rbox, shade, torus } from '../toon'
import { paintPanel, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { PI, at, bakeMeshes, cappedTube, cornerRing, cylX, cylZ, fitBuild, kunmen, lathe, loftSolid, mirrorHalf, noOutline, outlineSlab, range, rod3, sideSlab, smooth, strutBox, taperRod3, tube, turn, type V2, type V3 } from '../geo'
import { drawerLv, drawerOf, hollow, swingDoor } from '../cabinetKit'
import { inCm, leaf, through, type Ctx } from '../brush'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, PROP, define, fronted, type Pal } from '../packkit'

const metal = <T extends THREE.Object3D>(o: T) => tagMat(o, 'metal')
const cloth = <T extends THREE.Object3D>(o: T) => tagMat(o, 'fabric')
const hide = <T extends THREE.Object3D>(o: T) => tagMat(o, 'leather')
const china = <T extends THREE.Object3D>(o: T) => tagMat(o, 'ceramic')
const quad = (x0: number, y0: number, x1: number, y1: number): V2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
/** 圆方截面：半宽 a、半高 b，e 越大越方 */
const pillow = (a: number, b: number, e: number, n: number): V2[] => range(n).map((i): V2 => { const t = (i / n) * PI * 2; const [c, s] = [Math.cos(t), Math.sin(t)]; return [a * Math.sign(c) * Math.abs(c) ** (2 / e), b * Math.sign(s) * Math.abs(s) ** (2 / e)] })

// ---------- 缝纫机铁脚书桌（工业）：两片铸铁花脚、铸铁踏板和飞轮，拼板桌面底下左右各吊一只小抽屉 ----------

const TD = { w: 112, d: 56, h: 75.6, leg: 44, zf: 19.4 }
const TD_DR = [[-53, -31.4], [31.4, 53]] as const
function treadleDesk(p: string[]) {
  const [iron, wood, brass] = p
  const g = new THREE.Group()
  const inn = shade(wood, 0.08)
  const { w, d, h, leg: L, zf } = TD
  for (const i of range(3)) g.add(rbox(w - 10.4, 3.4, d / 3 - 0.2, i === 1 ? shade(wood, -0.05) : wood, { y: h - 3.4, z: (i - 1) * (d / 3) }, 0.5))
  for (const s of [-1, 1]) g.add(rbox(5, 3.6, d, shade(wood, -0.03), { x: s * (w / 2 - 2.5), y: h - 3.6 }, 0.6))
  // 铸铁脚：细腰宽脚，上下两个开光，里面一对卷涡
  const half: V2[] = [[0, 9.4], ...smooth([[5, 8.8], [11, 6], [15, 1.6]], 8), [16, 0], [25, 0], [25, 1.8], ...smooth([[22.6, 5], [19, 14], [15.8, 26], [14.8, 36], [16.6, 46], [19.4, 54]], 18), [19.8, 57.8], [0, 57.8]]
  const low: V2[] = mirrorHalf([[0, 13], ...smooth([[7, 12], [13.4, 8.6], [15.8, 10.4], [14.4, 18], [12, 27.4]], 14), [0, 28.6]])
  const up: V2[] = mirrorHalf([[0, 34], [10.8, 34.6], ...smooth([[11.4, 38], [12.8, 45], [15.4, 53]], 8), [0, 54.2]])
  for (const s of [-1, 1]) {
    const q = new THREE.Group()
    q.add(outlineSlab(mirrorHalf(half), 2.6, iron, { bevel: 0.5, holes: [low, up] }))
    for (const e of [-1, 1]) {
      const scroll = (x: number, y: number, r: number, a0: number, turns: number, k: number) => tube(range(22).map((i): V3 => { const t = i / 21; const a = a0 + e * t * PI * 2 * turns; const rr = r * (1 - t * 0.78); return [x * e + Math.cos(a) * rr, y + Math.sin(a) * rr * k, 0] }), 0.6, iron, { seg: 26, radial: 5 })
      q.add(scroll(6.2, 19.6, 6, e > 0 ? -PI / 2 : -PI / 2, 1.35, 1.25), scroll(6.6, 44, 5.8, PI / 2, 1.35, 1.35))
    }
    q.add(cyl(0.6, 0.6, 16.4, iron, { y: 12.6 }, 8), cyl(0.6, 0.6, 21, iron, { y: 33.6 }, 8), cylZ(2.6, 3.2, iron, 0, 44, 0, 20), cylZ(1.5, 3.6, brass, 0, 44, 0, 16), cylZ(2.2, 3, iron, 0, 19.6, 0, 18))
    g.add(metal(turn(at(s * L, 0, 0, q), 0, PI / 2)))
    // 顶上的托铁：两头伸出去托住抽屉箱
    g.add(metal(rbox(5, 1.2, 42, iron, { x: s * L, y: 57.2 }, 0.3)))
  }
  // 抽屉箱：直接顶着桌面
  for (const [x0, x1] of TD_DR) {
    const cx = (x0 + x1) / 2
    g.add(hollow(x1 - x0 + 3, h - 61.5, 38.8, wood, { x: cx, y: 58.3, z: -0.6 }, 1.4, inn))
    const fw = x1 - x0 - 0.5
    g.add(drawerOf([rbox(fw, 9.8, 1.5, wood, { x: cx, y: 60.2, z: zf - 0.2 }, 0.4), rbox(fw - 4, 6.4, 0.6, shade(wood, -0.07), { x: cx, y: 61.9, z: zf + 0.6 }, 0.25), metal(at(cx, 65.1, zf + 0.9, cylZ(2, 0.4, brass, 0, 0, 0.1, 20), ball(0.6, brass, { y: 0.8, z: 0.5 }, undefined, [10, 8]), torus(1.5, 0.24, brass, { y: -0.7, z: 0.55 }, PI * 2, [6, 20])))], x0, x1, 60, 10.4, zf - 1, 34, inn))
  }
  // 后面的斜十字拉杆，交点一枚铁花
  const zr = -14.2
  for (const s of [-1, 1]) g.add(metal(strutBox([-(L - 0.8) * s, 14, zr + s * 0.35], [(L - 0.8) * s, 50, zr + s * 0.35], 2.2, 0.8, iron, 0.2)))
  g.add(metal(cylZ(4.6, 1.8, iron, 0, 32, zr, 28)), metal(cylZ(2, 2.6, brass, 0, 32, zr, 18)))
  // 踏板：横轴两头插进铁脚，格栅板略往前倾
  g.add(metal(cylX(1, L * 2 - 1, iron, 0, 11.2, 0, 14)))
  const tr = turn(at(-3, 11.2, 0), 0.16)
  tr.add(metal(outlineSlab(cornerRing(44, 27, 3), 1.4, iron, { axis: 'y', at: 0.5, bevel: 0.3, holes: range(18).map((k) => cornerRing(5, 6.4, 0.8, ((k % 6) - 2.5) * 6.6, (Math.floor(k / 6) - 1) * 8, 2)) })), ...[-1, 1].map((s) => metal(rbox(2.4, 2.6, 4, iron, { x: s * 17, y: -1.3 }, 0.4))))
  g.add(tr)
  // 飞轮：挂在右脚内侧的短轴上，一根连杆接到踏板
  const [wx, wy, wz] = [36.6, 31.2, 0]
  g.add(metal(turn(at(wx, wy, wz, torus(13, 1, iron, {}, PI * 2, [6, 32]), torus(13, 0.5, shade(iron, 0.1), { z: 0.9 }, PI * 2, [4, 32]), cylZ(2.4, 3, iron, 0, 0, 0, 18), bakeMeshes(range(6).map((i) => { const a = (i / 6) * PI * 2; return rod3([Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0], [Math.cos(a) * 12.6, Math.sin(a) * 12.6, 0], 0.62, iron, 8) }), iron)), 0, PI / 2)), metal(cylX(0.9, 8, iron, 40, wy, wz, 12)), metal(cylX(1.5, 0.8, brass, wx - 1.7, wy, wz, 14)))
  g.add(metal(rod3([wx - 2.6, wy + 4.4, 3], [18.4, 12.4, 5.2], 0.55, iron, 8)), metal(cylX(0.7, 3, iron, wx - 1.6, wy + 4.4, 2.6, 10)), metal(ball(1.1, iron, { x: 18.4, y: 12.4, z: 5.2 }, undefined, [10, 8])))
  return g
}

// ---------- 锯马架书桌（乡村）：两只刷漆的锯马撑着厚拼板，搭脚横档，中间一只扁抽屉 ----------

const SH = { w: 118, d: 58, h: 75, x: 41, zf: 24.6 }
function sawhorseDesk(p: string[]) {
  const [wood, paint, iron] = p
  const g = new THREE.Group()
  const inn = shade(wood, 0.08)
  const { w, d, h, x: X, zf } = SH
  for (const i of range(4)) g.add(rbox(w - 13.8, 3.6, d / 4 - 0.2, i % 2 ? shade(wood, -0.04) : wood, { y: h - 3.6, z: (i - 1.5) * (d / 4) }, 0.5))
  for (const s of [-1, 1]) g.add(rbox(7, 3.8, d, shade(wood, -0.02), { x: s * (w / 2 - 3.5), y: h - 3.8 }, 0.6), ...[-20, -7, 7, 20].map((z) => tagMat(cyl(0.7, 0.7, 0.3, shade(wood, -0.16), { x: s * (w / 2 - 3.5), y: h - 0.27, z }, 12), 'wood')))
  for (const s of [-1, 1]) {
    const c = s * X
    g.add(rbox(8, 7.4, 51, paint, { x: c, y: h - 10.9 }, 0.7))
    for (const b of [-1, 1]) {
      // 前后各一副八字腿，三角节点板
      const z = b * 20
      for (const e of [-1, 1]) {
        const m = strutBox([c + e * 12.4, 0.26, z], [c + e * 3.4, h - 6, z], 4, 5, paint, 0.6)
        g.add(m)
      }
      const plate: V2[] = [[c - 9.8, 47], [c + 9.8, 47], [c + 5.6, h - 5], [c - 5.6, h - 5]]
      g.add(outlineSlab(plate, 1.2, paint, { at: z + b * 3, bevel: 0.25 }), metal(bakeMeshes([[-6.6, 50], [6.6, 50], [-4.4, 65], [4.4, 65]].map(([dx, y]) => ball(0.62, iron, { x: c + dx, y, z: z + b * 3.6 }, [1, 1, 0.6], [8, 6])), iron)))
      g.add(rbox(23.4, 4, 2.2, paint, { x: c, y: 18, z: z + b * 0.2 }, 0.4))
    }
    // 腿间的搁板
    g.add(...[-1, 0, 1].map((k) => rbox(5.6, 1.6, 45, wood, { x: c + k * 6, y: 21.9 }, 0.35)))
  }
  // 两只锯马之间的后横档
  g.add(rbox(X * 2 - 5, 6, 2.2, paint, { y: 47.6, z: -20 }, 0.5), rbox(X * 2 - 5, 6, 2.2, paint, { y: h - 10, z: -20 }, 0.5))
  // 抽屉：吊在桌面底下
  const [x0, x1] = [-26, 26]
  g.add(hollow(x1 - x0 + 2.6, 8.4, 43, wood, { y: h - 11.9, z: 2.6 }, 1.2, inn))
  g.add(drawerOf([rbox(x1 - x0 - 0.4, 6.2, 1.4, wood, { y: h - 10.8, z: zf - 0.4 }, 0.4), ...[-1, 1].map((s) => metal(at(s * 14, h - 7.6, zf + 0.4, outlineSlab(cornerRing(6.4, 2.6, 0.5), 0.4, iron, { bevel: 0.1 }), tube([[-2.2, 0.2, 0.1], [-2.2, -0.4, 1.3], [0, -0.7, 1.7], [2.2, -0.4, 1.3], [2.2, 0.2, 0.1]], 0.32, iron, { seg: 20, radial: 6 }))))], x0, x1, h - 11, 6.6, zf - 1, 38, inn))
  return g
}

// ---------- 圈背交椅（新中式）：前后腿在座下交叉，腿头弯上来托住椅圈，弯背板嵌如意铜片，绳编软屉，前面一块踏床 ----------

function foldingChair(p: string[]) {
  const [wood, rope, brass] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.05)
  // 椅圈：两头往外翻，中间高
  const half = smooth([[30.6, 21.4], [28.4, 17.4], [28.6, 8], [28, -3], [24.4, -14], [15.4, -22.6], [0, -26]], 24)
  const hY = (z: number) => 69 + 17 * (0.5 - 0.5 * Math.cos(Math.min(1, Math.max(0, (18 - z) / 44)) * PI))
  const loop = [...half, ...[...half].reverse().slice(1).map(([x, z]): V2 => [-x, z])]
  g.add(cappedTube(loop.map(([x, z]): V3 => [x, hY(z), z]), 1.6, wood, { seg: 64, radial: 10 }))
  const X = 25
  for (const s of [-1, 1]) {
    g.add(ball(1.95, wood, { x: s * 30.6, y: hY(21.4), z: 21.4 }, undefined, [14, 10]))
    // 两条交叉的腿：内外错开，都穿过座面的横枨往上弯
    g.add(cappedTube([[s * X, 2.6, 21], [s * X, 24, 0.6], [s * X, 43, -17.6], [s * (X + 0.2), 52, -20], [s * (X - 0.4), 62, -17], [s * 24.6, hY(-13.6) - 0.4, -13.6]], 1.5, wood, { seg: 44, radial: 10 }))
    g.add(cappedTube([[s * (X - 3.1), 2.6, -21], [s * (X - 3.1), 24, -0.6], [s * (X - 2.9), 43, 17.6], [s * (X - 1), 51, 21], [s * (X + 2), 60, 19.6], [s * 28.5, hY(14) - 0.4, 14]], 1.5, wood, { seg: 44, radial: 10 }))
    // 轴钉：两面铜花
    g.add(metal(cylX(0.8, 7.2, brass, s * (X - 1.55), 24, 0, 12)), metal(cylX(2, 0.5, brass, s * (X + 1.7), 24, 0, 18)), metal(cylX(2, 0.5, brass, s * (X - 4.8), 24, 0, 18)))
    // 弯处的铜箍
    for (const [q, r] of [[[s * (X + 0.1), 47.6, -19.2], 1.75], [[s * (X - 2.1), 47, 19.4], 1.75]] as [V3, number][]) g.add(metal(at(...q, cyl(r, r, 2.2, brass, { y: -1.1 }, 16))))
  }
  // 座面的前后横枨、着地的前后横木
  for (const b of [-1, 1]) g.add(rbox(X * 2 + 4, 3.6, 3.4, wood, { y: 42, z: b * 18.4 }, 1), rbox(X * 2 + 5, 3, 4.4, wood, { z: b * 21 }, 0.9), ...[-1, 1].map((s) => metal(rbox(3, 3.2, 4.7, brass, { x: s * (X + 1.4), y: -0.05 + 0.05, z: b * 21 }, 0.7))))
  // 软屉：一股股绳子搭在前后横枨上，中间微微坠下去
  g.add(cloth(loftSolid(range(13).map((i) => { const t = (i / 12) * 2 - 1; const y = 45.9 - 2.2 * (1 - t * t); return cornerRing(X * 2 - 9, 1.1, 0.5, 0, y, 2).map(([x, yy]): V3 => [x, yy, t * 19.2]) }), rope)))
  g.add(cloth(noOutline(bakeMeshes(range(17).map((i) => tube(range(9).map((k): V3 => { const t = k / 4 - 1; return [(i - 8) * 2.4, 46.35 - 2.2 * (1 - t * t), t * 19.2] }), 0.42, rope, { seg: 10, radial: 5 })), shade(rope, -0.09)))))
  // 靠背板：S 形弯，上端顶着椅圈；正面嵌一片如意铜片
  const curve = smooth([[-18.6, 44.6], [-19.6, 52], [-18.6, 60], [-19.6, 69], [-23, 78], [-26, hY(-26) - 0.4]], 18)
  g.add(sideSlab([...curve.map(([z, y]): V2 => [z + 0.7, y]), ...[...curve].reverse().map(([z, y]): V2 => [z - 0.7, y])], 15, wood, 0, { bevel: 0.3 }))
  g.add(turn(at(0, 72.6, -20.1), -0.33))
  const plate = g.children[g.children.length - 1] as THREE.Group
  plate.add(metal(outlineSlab(mirrorHalf([[0, -4.4], ...smooth([[1, -3.6], [1.2, -1.6], [3.6, -2], [4.8, 0.2], [3.4, 2], [2.6, 3.8], [0, 4.8]], 20)] as V2[]), 0.8, brass, { at: 0.35, bevel: 0.15 })), metal(ball(0.9, brass, { z: 0.8 }, [1, 1, 0.5], [12, 8])))
  // 踏床：搁在前横木上，面上两枚铜方胜
  g.add(rbox(38, 1.8, 11.4, wood, { y: 7.4, z: 25.6 }, 0.5), ...[-1, 1].flatMap((s) => [rbox(2.2, 7.8, 9, dk, { x: s * 16.6, z: 25.6 }, 0.5)]), rbox(33, 2.4, 1.2, dk, { y: 5.2, z: 29.4 }, 0.3))
  for (const s of [-1, 1]) g.add(metal(turn(at(s * 9, 9.05, 25.6, box(4.4, 0.3, 4.4, brass)), 0, PI / 4)))
  return g
}

// ---------- 曲木圈背书椅（和风）：一整根曲木从左扶手绕到右扶手，托着一片弯胶合板靠背，蓝染坐垫 ----------

function bentChair(p: string[]) {
  const [wood, indigo, thread] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.06)
  // 四条腿：前腿直上接扶手圈，后腿外撇
  const loop = smooth([[24.6, 18.6], [26.4, 11], [26.4, 0], [23.6, -12], [15.4, -21], [0, -24.4]], 20)
  const hY = (z: number) => 65 + 6.4 * (0.5 - 0.5 * Math.cos(Math.min(1, Math.max(0, (12 - z) / 34)) * PI))
  const path = [...loop, ...[...loop].reverse().slice(1).map(([x, z]): V2 => [-x, z])]
  g.add(cappedTube(path.map(([x, z]): V3 => [x, hY(z), z]), 1.55, wood, { seg: 60, radial: 10 }))
  for (const s of [-1, 1]) {
    g.add(taperRod3([s * 22, 0.12, 21], [s * 26.1, hY(13), 13], 1.35, 1.6, wood, 14))
    g.add(taperRod3([s * 19.4, 0.16, -23], [s * 18.2, 41, -15.8], 1.35, 1.8, wood, 14), rod3([s * 18.2, 40.6, -15.8], [s * 17.6, hY(-19.4), -19.6], 1.35, wood, 12))
    g.add(rod3([s * 23.1, 17.6, 19], [s * 18.9, 17.6, -20], 0.95, dk, 10))
  }
  g.add(rod3([-20.9, 17.6, 0], [20.9, 17.6, 0], 0.95, dk, 10))
  // 座框和坐垫
  const seat = (k: number): V2[] => pillow(23.4 - k, 21.4 - k, 3.2, 44).map(([x, z]): V2 => [x * (1 + z * 0.0035), z])
  g.add(outlineSlab(seat(0), 3.4, wood, { axis: 'y', at: 39.4, bevel: 0.9, seg: 2 }))
  g.add(cloth(loftSolid(([[1.6, 42.4], [0.7, 43], [0.4, 44.2], [0.9, 45.6], [2.4, 46.6], [6, 47.2], [12, 47.5]] as V2[]).map(([k, y]) => seat(k).map(([x, z]): V3 => [x, y, z])), indigo)))
  // 刺子绣：三圈针脚
  for (const [k, y] of [[4.2, 46.96], [7, 47.3], [9.8, 47.42]]) {
    const r = seat(k)
    g.add(cloth(bakeMeshes(r.filter((_, i) => i % 1 === 0).map(([x, z], i) => { const [nx, nz] = r[(i + 1) % r.length]; return box(Math.hypot(nx - x, nz - z) * 0.6, 0.22, 0.34, thread, { x: (x + nx) / 2, y: y - 0.06, z: (z + nz) / 2, ry: -Math.atan2(nz - z, nx - x) }) }), thread)))
  }
  // 靠背板：沿圈弯着，中间高两边收
  const A = 0.95
  g.add(loftSolid(range(29).map((i) => { const t = (i / 28) * 2 - 1; const a = t * A; const hh = 8.6 * Math.max(0.1, (1 - Math.abs(t) ** 5) ** 0.5); return ([[23.1, -hh], [24.2, -hh], [24.6, 0], [24.4, hh * 0.72], [23.3, hh * 0.72], [23.3, 0]] as V2[]).map(([r, y]): V3 => [Math.sin(a) * r, 65.4 + y, 1 - Math.cos(a) * r]) }), shade(wood, 0.05)))
  return g
}

// ---------- 竖褶皮圈椅（欧式古典）：贝壳似的竖褶皮靠背一路矮下来接扶手，一圈铜钉，鎏金弯脚带小轮 ----------

function shellChair(p: string[]) {
  const [skinC, wood, gold] = p
  const g = new THREE.Group()
  const dk = shade(skinC, -0.07)
  // 十字弯脚、立柱
  for (const i of range(4)) {
    const q = new THREE.Group()
    q.add(sideSlab([[1, 9], ...smooth([[8, 9.6], [15, 7.6], [21, 4.6], [26.4, 4.4]], 10), [27.6, 5.4], [27.2, 7.2], ...smooth([[23, 8.2], [16, 12.4], [9, 16.6], [1, 18]], 12)], 4, wood, 0, { bevel: 0.7, bevelSeg: 2 }))
    q.add(metal(at(0, 0, 25.4, cyl(0.6, 0.6, 2, gold, { y: 3.2 }, 10), cylX(1.9, 2.2, gold, 0, 1.92, 0, 18), ...[-1.2, 1.2].map((x) => rbox(0.35, 2.6, 1.8, gold, { x, y: 1.4 }, 0.1)))))
    q.rotation.y = PI / 4 + (i * PI) / 2
    g.add(q)
  }
  g.add(lathe([[0.001, 8], [3.4, 8], [4.2, 9], [4.2, 17], [3, 18.4], [2.4, 20], [3, 21], [3, 22], [2, 23], [2, 36], [0.001, 36]], wood, 24), metal(torus(3.1, 0.45, gold, { y: 21.5, rx: PI / 2 }, PI * 2, [8, 26])))
  // 座圈、坐垫
  const seat = (k: number): V2[] => pillow(25.6 - k, 24.6 - k, 2.7, 48).map(([x, z]): V2 => [x, z + 1])
  g.add(outlineSlab(seat(0), 5, wood, { axis: 'y', at: 34, bevel: 1.2, seg: 2 }), metal(cyl(9, 7, 2, gold, { y: 32.4 }, 24)))
  g.add(hide(loftSolid(([[2.4, 38.8], [1.4, 39.6], [1, 42], [1.5, 45], [3.2, 46.8], [7, 47.8], [14, 48.2]] as V2[]).map(([k, y]) => seat(k).map(([x, z]): V3 => [x, y, z])), skinC)))
  // 靠背：竖褶一鼓一鼓；背后高 88，到扶手前端降到 63
  const A = 2.12
  const top = (t: number) => 62.6 + 25 * (0.5 + 0.5 * Math.cos(Math.min(1, Math.abs(t) * 1.16) * PI))
  const n = 112
  g.add(hide(loftSolid(range(n + 1).map((i) => {
    const t = (i / n) * 2 - 1
    const a = t * A
    const e = Math.max(0.06, (1 - Math.abs(t) ** 26) ** 0.5)
    const rib = Math.abs(Math.cos(t * PI * 7)) ** 0.5
    const [y0, y1] = [37.6, top(t)]
    // 截面：里面带褶，顶上往外翻，外面平
    const sec: V2[] = [[24.2, y0], [23.4 - rib * 1.2, y0 + 3], [22.8 - rib * 1.8, y0 + (y1 - y0) * 0.4], [23.2 - rib * 1.8, y0 + (y1 - y0) * 0.75], [24 - rib * 1.2, y1 - 2.4], [25.6, y1 - 0.2 + rib * 0.6], [27.6, y1 + rib * 0.4], [29, y1 - 1.6], [28.8, y1 - 4], [27.6, y1 - 6], [27.2, y0 + (y1 - y0) * 0.4], [26.8, y0]]
    return sec.map(([r, y]): V3 => { const q = 25.6 + (r - 25.6) * e; return [Math.sin(a) * q, y, 1 - Math.cos(a) * q] })
  }), skinC)))
  // 铜钉：外侧底边一圈
  g.add(metal(bakeMeshes(range(41).map((i) => { const a = ((i / 40) * 2 - 1) * A * 0.97; return ball(0.55, gold, { x: Math.sin(a) * 27, y: 39.6, z: 1 - Math.cos(a) * 27 }, undefined, [8, 6]) }), gold)))
  g.add(hide(tube(range(41).map((i): V3 => { const a = ((i / 40) * 2 - 1) * A * 0.97; return [Math.sin(a) * 26.8, 38.2, 1 - Math.cos(a) * 26.8] }), 0.6, dk, { seg: 60, radial: 6 })))
  return g
}

// ---------- 冰裂纹圆铜鞋柜（新中式）：两扇冰裂纹棂门合成一轮满月铜面叶，壸门牙条，束腰台座 ----------

const YX = { w: 84, d: 33, h: 97, y0: 14, y1: 92, zf: 14.6 }
/** 冰裂纹：0..1 方格里的折线骨架，每段两端都落在别的线或边框上 */
const ICE: [number, number, number, number][] = [
  [0, 0.16, 0.42, 0.09], [0.42, 0.09, 0.5, 0], [0.42, 0.09, 0.62, 0.22], [0.62, 0.22, 1, 0.12], [0.62, 0.22, 0.56, 0.4], [0.28, 0.114, 0.2, 0.34], [0, 0.3, 0.2, 0.34], [0.2, 0.34, 0.56, 0.4], [0.56, 0.4, 1, 0.33],
  [0.2, 0.34, 0.12, 0.56], [0, 0.52, 0.12, 0.56], [0.12, 0.56, 0.46, 0.6], [0.4, 0.373, 0.46, 0.6], [0.46, 0.6, 0.78, 0.54], [0.78, 0.365, 0.78, 0.54], [0.78, 0.54, 1, 0.6], [0.12, 0.56, 0.22, 0.8], [0, 0.76, 0.22, 0.8],
  [0.22, 0.8, 0.52, 0.76], [0.46, 0.6, 0.52, 0.76], [0.52, 0.76, 0.84, 0.82], [0.88, 0.567, 0.84, 0.82], [0.84, 0.82, 1, 0.8], [0.22, 0.8, 0.3, 1], [0.68, 0.79, 0.62, 1], [0.84, 0.82, 0.9, 1],
]
function moonShoeCabinet(p: string[]) {
  const [wood, panel, brass] = p
  const g = new THREE.Group()
  const inn = shade(wood, 0.09)
  const dk = shade(wood, -0.06)
  const { w, d, h, y0, y1, zf } = YX
  g.add(hollow(w - 3, y1 - y0, d - 2.8, wood, { y: y0, z: -0.6 }, 1.8, inn), rbox(w - 3.6, y1 - y0 - 0.4, 0.8, dk, { y: y0 + 0.2, z: -d / 2 + 0.9 }, 0.1))
  g.add(rbox(w, 3.2, d, wood, { y: h - 3.2 }, 1.2), rbox(w - 5, 2.4, d - 4, dk, { y: y1 - 0.2 }, 0.3))
  // 台座：束腰、内翻马蹄脚、壸门牙条
  g.add(rbox(w - 5, 2.2, d - 4.4, dk, { y: y0 - 2 }, 0.2), rbox(w - 1, 2.6, d - 0.8, wood, { y: y0 - 4.4 }, 0.8))
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(loftSolid(([[11, 2.6, 0], [7, 2.4, 0], [3.4, 2.4, -0.3], [1.4, 2.8, -0.8], [0, 2.6, -1]] as V3[]).map(([y, r, o]) => cornerRing(r * 2, r * 2, 0.6, a * (w / 2 - 3.4 + o), b * (d / 2 - 3.3 + o), 3).map(([x, z]): V3 => [x, y, z])), wood))
  for (const s of [-1, 1]) g.add(outlineSlab(kunmen(w / 2 - 5.4, y0 - 3.8, 5), 1.4, wood, { at: s * (d / 2 - 2.4) }), turn(at(s * (w / 2 - 2.6), 0, 0, outlineSlab(kunmen(d / 2 - 5.4, y0 - 3.8, 4.4), 1.4, wood)), 0, PI / 2))
  for (const y of [32.6, 51.2, 69.8]) g.add(rbox(w - 7, 1.4, d - 6.8, inn, { y, z: -0.95 }, 0.2))
  // 门
  const [x1, ya, yb] = [w / 2 - 1.8, y0 + 0.4, y1 - 0.6]
  for (const s of [-1, 1]) {
    const cx = (s * (x1 + 0.15)) / 2
    const [dw, dh] = [x1 - 0.15, yb - ya]
    const [iw, ih] = [dw - 8, dh - 8]
    const z = zf + 0.7
    const pt = (u: number, v: number): V2 => [cx + s * (u - 0.5) * iw, ya + 4 + v * ih]
    const bars = ICE.map(([a, b, c, e]) => { const [q, r] = [pt(a, b), pt(c, e)]; return strutBox([q[0], q[1], z + 0.05], [r[0], r[1], z + 0.05], 1, 0.9, wood, 0.1) })
    const cy = (ya + yb) / 2 + 3
    // 满月铜面叶：各扇上半轮，边上一圈凸线
    const half = (r: number): V2[] => range(23).map((i): V2 => { const a = -PI / 2 + (i / 22) * PI; return [s * (0.2 + Math.cos(a) * r), cy + Math.sin(a) * r] })
    g.add(swingDoor([
      outlineSlab(quad(cx - dw / 2, ya, cx + dw / 2, yb), 1.6, wood, { at: z, bevel: 0.35, holes: [quad(cx - iw / 2, ya + 4, cx + iw / 2, yb - 4)] }),
      rbox(iw + 1, ih + 1, 0.6, panel, { x: cx, y: ya + 3.5, z: z - 0.4 }, 0.05), ...bars,
      metal(outlineSlab(half(9.4), 0.5, brass, { at: z + 0.95, bevel: 0.12 })), metal(tube(half(8.2).map(([x, y]): V3 => [x, y, z + 1.2]), 0.28, brass, { seg: 32, radial: 6 })),
      metal(at(s * 2.8, cy, z + 1.2, ball(0.7, brass, { y: 2.2, z: 0.3 }, undefined, [10, 8]), outlineSlab(mirrorHalf([[0, -2.8], [1, -2.2], [1.1, -0.6], [0.5, 1.6], [0, 2.4]]), 0.4, brass, { at: 0.5, bevel: 0.12 }))),
      metal(bakeMeshes([ya + 10, yb - 10].map((y) => cyl(0.5, 0.5, 5, brass, { x: s * (x1 - 0.6), y: y - 2.5, z: z + 0.7 }, 10)), brass)),
    ], s * x1, z, s > 0 ? 'right' : 'left'))
  }
  return g
}
const YX_SURFS: SurfaceDef[] = [[15.8, 16.2], [34, 16.6], [52.6, 16.6], [71.2, 18.2]].map(([y, hh]) => ({ y, h: hh, inside: true, shape: [rectPoly(-37, -13.4, 37, 11.4)] }))

// ---------- 百子药斗柜（新中式）：两列五层方抽屉，每只面上一张草药小画签和一枚铜环 ----------

const YD = { w: 44, d: 30, h: 82, y0: 9.6, x: 19.2, step: 13.5, zf: 12.6 }
const YD_CELL = range(10).map((k) => { const s = k % 2 ? 1 : -1; const y = YD.y0 + 1.5 + Math.floor(k / 2) * YD.step; return { x0: s < 0 ? -YD.x : 0.4, x1: s < 0 ? -0.4 : YD.x, y } })
/** 药签上的草药：一茎几叶，每张不同 */
function herbTag(c: Ctx, w: number, h: number, k: number, ink: string) {
  c.fillStyle = '#f2e7cc'
  c.fillRect(0, 0, w, h)
  c.strokeStyle = ink
  c.lineWidth = 0.14
  c.strokeRect(0.25, 0.25, w - 0.5, h - 0.5)
  const [g1, g2] = [['#5f7f56', '#3f5a3a'], ['#7f8f4a', '#55633a'], ['#4f7a6a', '#33564a']][k % 3]
  c.strokeStyle = g2
  c.lineWidth = 0.16
  through(c, [[w * 0.5, h - 0.6], [w * 0.46, h * 0.6], [w * 0.52, h * 0.24]])
  c.stroke()
  const n = 3 + (k % 3)
  for (const i of range(n)) for (const s of [-1, 1]) leaf(c, w * 0.49, h * (0.8 - (i / n) * 0.52), -PI / 2 + s * (0.7 + (k % 4) * 0.12), 1.35 - i * 0.12, g1, g2, 0.3 + (k % 2) * 0.14)
  c.fillStyle = ['#b8452f', '#d2a03c', '#7a5a9a', '#c86a7a'][k % 4]
  for (const [dx, dy] of [[0, 0], [-0.32, 0.26], [0.32, 0.26]]) { c.beginPath(); c.arc(w * 0.52 + dx, h * 0.19 + dy, 0.24, 0, PI * 2); c.fill() }
}
function herbDrawers(p: string[]) {
  const [wood, front, brass] = p
  const g = new THREE.Group()
  const inn = shade(front, 0.08)
  const dk = shade(wood, -0.06)
  const { w, d, h, y0, x: X, step, zf } = YD
  const H = step * 5 + 2.4
  g.add(hollow(w - 2, H, d - 1.6, wood, { y: y0, z: -0.4 }, 1.6, inn), rbox(w - 2.6, H - 0.4, 0.8, dk, { y: y0 + 0.2, z: -d / 2 + 0.6 }, 0.1))
  // 柜帽、铜包角
  g.add(rbox(w, 2.8, d, wood, { y: h - 2.8 }, 1), rbox(w - 4, 1.2, d - 3, dk, { y: h - 3.8 }, 0.2))
  for (const s of [-1, 1]) g.add(metal(outlineSlab([[0, 0], [5, 0], ...smooth([[4.4, 1], [1.6, 1.6], [1, 4.4]], 8), [0, 5]].map(([x, y]): V2 => [s * (w / 2 - 1.1 - x), y0 + 0.1 + y]), 0.4, brass, { at: zf + 1.36, bevel: 0.08 })))
  // 格子：横档竖档
  g.add(rbox(0.7, H - 3, d - 4, wood, { y: y0 + 1.5, z: -0.2 }, 0.1), ...range(4).map((i) => rbox(X * 2, 0.8, d - 4, wood, { y: y0 + 1.1 + (i + 1) * step - 0.4, z: -0.2 }, 0.1)))
  // 脚：内翻马蹄 + 牙条
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(loftSolid(([[10, 2.2, 0], [5, 2, 0], [2.4, 2.1, -0.3], [1, 2.4, -0.6], [0, 2.2, -0.8]] as V3[]).map(([y, r, o]) => cornerRing(r * 2, r * 2, 0.5, a * (w / 2 - 3.4 + o), b * (d / 2 - 3.4 + o) - 0.2, 3).map(([x, z]): V3 => [x, y, z])), wood))
  for (const s of [-1, 1]) g.add(outlineSlab(kunmen(w / 2 - 5, y0 + 0.5, 4.6), 1.2, wood, { at: s * (d / 2 - 2.8) - 0.2 }), turn(at(s * (w / 2 - 2.8), 0, -0.2, outlineSlab(kunmen(d / 2 - 5, y0 + 0.5, 4), 1.2, wood)), 0, PI / 2))
  for (const [k, { x0, x1, y }] of YD_CELL.entries()) {
    const cx = (x0 + x1) / 2
    const fw = x1 - x0 - 0.5
    const ring = metal(at(cx, y + 3.4, zf + 1.2, cylZ(1.2, 0.4, brass, 0, 0.6, 0, 14), box(0.6, 0.6, 0.5, brass, { y: 0.7, z: 0.35 }), torus(1.15, 0.2, brass, { y: -0.2, z: 0.45 }, PI * 2, [4, 14])))
    const tag = tagMat(paintPanel(5, 5.6, `nv-herb-${k}`, inCm(5, (c, a, b) => herbTag(c, a, b, k, dk)), { x: cx, y: y + 6, z: zf + 1.3 }), 'paper')
    g.add(drawerOf([rbox(fw, step - 1.3, 1.6, front, { x: cx, y: y + 0.2, z: zf + 0.4 }, 0.4), metal(outlineSlab(cornerRing(5.8, 6.4, 0.5, cx, y + 8.8, 2), 0.3, brass, { at: zf + 1.24, bevel: 0.08, holes: [quad(cx - 2.4, y + 6.1, cx + 2.4, y + 11.5)] })), tag, ring], x0, x1, y, step - 0.9, zf - 0.4, 23, inn))
  }
  return g
}

// ---------- 波面描金五斗小柜（欧式古典）：抽屉面前后起伏成一道波，云石台面，鎏金花叶拉手，弯脚 ----------

const BX = { w: 44, d: 29, h: 84, zb: -14.5, xs: 20, y0: 13.6 }
const BX_H = [14.8, 13.4, 12.2, 11, 10]
/** 抽屉面的波：中间鼓、两旁凹，两头收平 */
const wave = (x: number) => 11 + 1.7 * Math.cos((x / BX.xs) * PI * 1.5) * (1 - 0.35 * (x / BX.xs) ** 2)
const wavePlan = (hw: number, zb: number, off: number): V2[] => [[-hw, zb], [hw, zb], ...range(25).map((i): V2 => { const x = hw - (i / 24) * hw * 2; return [x, wave((x / hw) * BX.xs) + off] })]
const BX_ROW = BX_H.map((hh, i) => ({ y: BX.y0 + 2.2 + BX_H.slice(0, i).reduce((s, v) => s + v + 0.5, 0), h: hh }))
function waveChest(p: string[]) {
  const [paint, gold, stone] = p
  const g = new THREE.Group()
  const inn = shade(paint, -0.03)
  const { w, h, zb, xs, y0 } = BX
  const H = h - 2.6 - y0
  g.add(tagMat(outlineSlab(wavePlan(w / 2, zb, 2.4), 2.2, stone, { axis: 'y', at: h - 2.2, bevel: 0.7, seg: 2 }), 'stone'), metal(outlineSlab(wavePlan(w / 2 - 0.8, zb + 0.3, 1.7), 0.7, gold, { axis: 'y', at: h - 2.8, bevel: 0.15 })))
  g.add(outlineSlab(wavePlan(xs + 1, zb + 0.4, 0.8), 1.8, paint, { axis: 'y', at: h - 4.5, bevel: 0.2 }), outlineSlab(wavePlan(xs + 1.2, zb + 0.4, 1), 2, paint, { axis: 'y', at: y0, bevel: 0.4 }))
  for (const s of [-1, 1]) g.add(rbox(1.6, H, 25.6, paint, { x: s * (xs + 0.2), y: y0 + 0.4, z: -1.1 }, 0.3), rbox(0.5, H - 14, 17, shade(paint, 0.04), { x: s * (xs + 1), y: y0 + 7, z: -1.4 }, 0.2), metal(cyl(0.7, 0.7, H - 3, gold, { x: s * (xs + 0.2), y: y0 + 2, z: 11.8 }, 12)))
  g.add(rbox(xs * 2, H - 1, 1, inn, { y: y0 + 0.6, z: zb + 1 }, 0.1))
  // 弯脚：膝盖外鼓、脚尖外翻，前脚描金
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const cz = b > 0 ? 8.8 : zb + 3.2
    g.add(loftSolid(([[y0 + 1.6, 2.7, 0], [y0 - 1, 2.8, 0.5], [9.6, 2.2, 0.7], [6, 1.5, 0], [3, 1.2, -0.3], [1.2, 1.4, 0.3], [0, 1.6, 0.7]] as V3[]).map(([y, r, o]) => cornerRing(r * 2, r * 2, r * 0.45, a * (xs - 2.2 + o), cz + b * (b > 0 ? o : Math.max(o * 0.4, 0)), 3).map(([x, z]): V3 => [x, y, z])), paint), metal(ball(1.1, gold, { x: a * (xs - 1.9 + 1.9), y: y0 - 1.2, z: cz + b * 1.9 }, [1, 1.3, 1], [12, 8])))
  }
  g.add(outlineSlab(mirrorHalf([[0, y0 - 3.4], ...smooth([[3, y0 - 3], [7, y0 - 1], [11, y0 - 1.8], [16, y0 - 0.6]], 12), [16, y0 + 1], [0, y0 + 1]] as V2[]), 1.2, paint, { at: 9.6, bevel: 0.2 }), metal(ball(1.3, gold, { y: y0 - 1.3, z: 10.4 }, [1.2, 1, 0.6], [14, 8])))
  // 抽屉：面板跟着波走，凸起一圈金线
  for (const { y, h: hh } of BX_ROW) {
    const [hw, k] = [xs - 0.9, 1.7]
    const strip = (off0: number, off1: number, q: number): V2[] => [...range(17).map((i): V2 => { const x = -q + (i / 16) * q * 2; return [x, wave(x) + off0] }), ...range(17).map((i): V2 => { const x = q - (i / 16) * q * 2; return [x, wave(x) + off1] })]
    const line = (yy: number) => tube(range(21).map((i): V3 => { const x = (-1 + i / 10) * (hw - 2); return [x, yy, wave(x) + 0.6] }), 0.24, gold, { seg: 20, radial: 4 })
    const pull = (s: number) => { const x = s * 9.6; const z = wave(x) + 0.5; return metal(at(x, y + hh / 2, z, ...[-1, 1].map((e) => ball(0.9, gold, { x: e * 2.3, z: 0.1 }, [1, 1.3, 0.6], [8, 6])), tube([[-2.3, 0, 0.3], [-1.9, -1, 0.9], [0, -1.6, 1.1], [1.9, -1, 0.9], [2.3, 0, 0.3]], 0.3, gold, { seg: 12, radial: 5 }))) }
    g.add(drawerOf([outlineSlab(strip(-k, 0.5, hw), hh, paint, { axis: 'y', at: y, bevel: 0.25 }), metal(line(y + 1.7)), metal(line(y + hh - 1.7)), ...[-1, 1].map((s) => metal(cyl(0.24, 0.24, hh - 3.4, gold, { x: s * (hw - 2), y: y + 1.7, z: wave(hw - 2) + 0.6 }, 6))), pull(-1), pull(1)], -xs + 0.5, xs - 0.5, y, hh, 8.4, 20.4, inn))
  }
  return g
}

// ---------- 柳条行李（和风）：上下两只柳编箱套在一起，包皮角，两道皮带扣 ----------

/** 柳编：竖着的经条，横着一上一下绕过去的柳条 */
function wicker(c: Ctx, w: number, h: number, col: string) {
  c.fillStyle = shade(col, -0.2)
  c.fillRect(0, 0, w, h)
  const [sx, sy] = [1.9, 0.78]
  for (const j of range(Math.ceil(h / sy))) for (const i of range(Math.ceil(w / sx) + 1)) {
    if ((i + j) % 2) continue
    c.fillStyle = shade(col, ((i * 5 + j * 3) % 7) * 0.014 - 0.03)
    c.beginPath()
    c.ellipse(i * sx, (j + 0.5) * sy, sx * 0.98, sy * 0.44, 0, 0, PI * 2)
    c.fill()
    c.strokeStyle = shade(col, -0.13)
    c.lineWidth = 0.07
    c.stroke()
  }
}
function kori(p: string[]) {
  const [willow, leather, brass] = p
  const g = new THREE.Group()
  const dk = shade(willow, -0.08)
  const shellBox = (w: number, h: number, d: number, y: number, top: boolean) => {
    const q = at(0, y, 0, rbox(w, h, d, willow, {}, 1.2))
    const side = (sw: number, z: number, ry: number) => { const m = paintPanel(sw - 2, h - 2, `nv-wicker-${willow}-${sw}-${h}`, inCm(sw - 2, (c, a, b) => wicker(c, a, b, willow)), { hd: 768 }); return turn(at(0, 0, 0, m.translateZ(z + 0.05).translateY(1)), 0, ry) }
    q.add(side(w, d / 2, 0), side(w, d / 2, PI), side(d, w / 2, PI / 2), side(d, w / 2, -PI / 2))
    if (top) q.add(paintPanel(w - 2.4, d - 2.4, `nv-wickertop-${willow}`, inCm(w - 2.4, (c, a, b) => wicker(c, a, b, willow)), { y: h + 0.05, z: (d - 2.4) / 2, rx: -PI / 2, hd: 1024 }))
    return tagMat(q, 'wood')
  }
  g.add(shellBox(39, 18.8, 28, 0.3, false), shellBox(40.8, 10.6, 29.8, 13.2, true))
  // 盖口一圈粗辫边
  g.add(tagMat(outlineSlab(cornerRing(41.4, 30.4, 1.4), 1.3, dk, { axis: 'y', at: 12.9, bevel: 0.45, seg: 2, holes: [cornerRing(38.4, 27.4, 0.8)] }), 'wood'), hide(outlineSlab(cornerRing(37, 26, 1.2), 0.5, leather, { axis: 'y', bevel: 0.1 })))
  // 皮角
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(hide(rbox(5, 5, 5, leather, { x: a * 18.2, y: 19.1, z: b * 12.7 }, 1.5)), hide(rbox(4.6, 4.6, 4.6, leather, { x: a * 17.5, y: 0.1, z: b * 12 }, 1.4)))
  // 两道皮带：绕一整圈，正面一只铜扣
  for (const s of [-1, 1]) {
    const x = s * 9.4
    g.add(hide(turn(at(x, 0, 0, outlineSlab(cornerRing(31.4, 24.7, 1.7, 0, 12.25, 5), 2.4, leather, { bevel: 0.15, holes: [cornerRing(29.4, 23.1, 1.1, 0, 12.3, 5)] })), 0, PI / 2)))
    g.add(metal(at(x, 10.2, 15.9, outlineSlab(cornerRing(3.8, 3.4, 0.6), 0.5, brass, { bevel: 0.12, holes: [cornerRing(2.6, 2.2, 0.3)] }), rod3([-1.2, 0, 0.25], [1.5, 0, 0.3], 0.2, brass, 6))), hide(rbox(2, 6, 0.4, shade(leather, 0.05), { x, y: 4, z: 15.75 }, 0.15)))
  }
  // 顶上的提手
  g.add(hide(tube([[-6, 24.2, 0], [-5.2, 25.2, 0], [0, 25.4, 0], [5.2, 25.2, 0], [6, 24.2, 0]], 0.6, leather, { seg: 24, radial: 8 })), ...[-1, 1].map((s) => metal(rbox(1.8, 0.6, 2.4, brass, { x: s * 6.2, y: 23.8 }, 0.2))))
  return g
}

// ---------- 毛线木箱（乡村）：条板箱里满满一箱毛线球，正面一排小羊剪影 ----------

function yarnCrate(p: string[]) {
  const [wood, a, b, c0] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.08)
  const [W, D] = [41, 29]
  const flock = inCm(W - 1.4, (c, w, h) => {
    c.fillStyle = wood
    c.fillRect(0, 0, w, h)
    for (const i of range(14)) { c.strokeStyle = shade(wood, i % 2 ? -0.05 : 0.04); c.lineWidth = 0.12; through(c, range(8).map((k): V2 => [(k / 7) * w, (i + 0.5) * (h / 14) + Math.sin(k * 1.7 + i) * 0.12])); c.stroke() }
    c.fillStyle = shade(wood, -0.34)
    for (const i of range(4)) {
      const x = w * (0.17 + i * 0.22)
      const y = h * 0.44
      for (const [dx, dy, r] of [[-1.1, 0, 0.9], [0, -0.35, 1.05], [1.1, 0, 0.9], [0, 0.4, 0.95]]) { c.beginPath(); c.arc(x + dx, y + dy, r, 0, PI * 2); c.fill() }
      c.beginPath()
      c.ellipse(x + 2.4, y - 0.4, 0.75, 0.5, 0.5, 0, PI * 2)
      c.fill()
      for (const dx of [-1.1, -0.5, 0.6, 1.2]) c.fillRect(x + dx - 0.14, y + 0.9, 0.28, 1.2)
    }
  })
  for (const s of [-1, 1]) {
    for (const [i, y] of [1, 7.6, 14.2].entries()) {
      g.add(rbox(W, 6, 1.3, i === 1 ? shade(wood, 0.02) : wood, { y, z: s * (D / 2 - 0.65) }, 0.3))
      if (i === 1) g.add(tagMat(paintPanel(W - 1.4, 5.2, `nv-flock-${wood}`, flock, { y: y + 0.4, z: s * (D / 2 + 0.05), ry: s > 0 ? 0 : PI, hd: 1024 }), 'wood'))
    }
    // 端板：挖一只提手孔
    g.add(turn(at(s * (W / 2 - 1.1), 0, 0, outlineSlab(quad(-D / 2 + 1.35, 1, D / 2 - 1.35, 21.4), 1.6, wood, { bevel: 0.25, holes: [cornerRing(9.4, 3, 1.45, 0, 16.4, 6)] })), 0, PI / 2))
    for (const z of [-1, 1]) g.add(rbox(2, 18.6, 2, dk, { x: s * (W / 2 - 2.8), y: 1.6, z: z * (D / 2 - 2.2) }, 0.3), metal(bakeMeshes([3.8, 10.4, 17].map((y) => ball(0.36, '#6b6660', { x: s * (W / 2 - 2.8), y, z: z * (D / 2 + 0.02) }, [1, 1, 0.5], [6, 4])), '#6b6660')))
  }
  g.add(...range(4).map((i) => rbox(W - 2, 1.2, 6.2, dk, { y: 0.4, z: (i - 1.5) * 6.7 }, 0.25)), cloth(rbox(W - 6.4, 9, D - 5.6, shade(c0, -0.06), { y: 1.5 }, 1.4)))
  // 毛线球：一圈圈线朝不同方向绕
  const yarn = (r: number, col: string, k: number) => { const q = at(0, 0, 0, ball(r, col, {}, undefined, [12, 8]), bakeMeshes(range(4).flatMap((i) => [-0.26, 0.26].map((o) => { const m = torus(r * Math.sqrt(1 - o * o) + 0.08, 0.34, col, {}, PI * 2, [4, 14]); const u = new THREE.Vector3(Math.sin(i * 2.4 + k), Math.cos(i * 1.7 + k * 2), Math.sin(i * 3.1 + k * 3 + 1)).normalize(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), u); m.position.copy(u.multiplyScalar(r * o)); return m })), shade(col, -0.05))); return cloth(q) }
  const spec: [number, number, number, number, string][] = [[-12, 15, -5.6, 5.8, a], [0, 15.2, -6, 5.6, c0], [12, 15, -5.6, 5.8, b], [-12, 15.4, 5.8, 5.6, b], [0, 15, 5.8, 5.8, a], [12, 15.2, 5.8, 5.6, c0], [-6, 20.4, 0.2, 5.4, c0], [6.2, 20.4, 0, 5.4, a]]
  for (const [i, [x, y, z, r, col]] of spec.entries()) g.add(at(x, y, z, yarn(r, col, i)))
  // 两根竹针
  for (const [q, r] of [[[-1.6, 17, 3], [9.6, 25.6, 8.4]], [[2, 17, 4], [-9.4, 25.4, 8]]] as [V3, V3][]) g.add(rod3(q, r, 0.3, '#d9b98c', 8), ball(0.65, dk, { x: r[0], y: r[1], z: r[2] }, undefined, [10, 8]))
  return g
}

// ---------- 大理石纹纸书匣（欧式古典）：两只一大一小叠着，皮脊皮角，铜框签条，缎带打结 ----------

function marbledBoxes(p: string[]) {
  const [paper, leather, ribbon, gold] = p
  const g = new THREE.Group()
  /** 大理石纹纸：梳子梳过的一排排波纹 */
  const comb = (sw: number) => inCm(sw, (c, w, h) => {
    c.fillStyle = paper
    c.fillRect(0, 0, w, h)
    const cols = [shade(paper, -0.16), ribbon, shade(paper, 0.07), gold, shade(ribbon, 0.16)]
    for (const j of range(Math.ceil(h / 0.62) + 4)) {
      c.strokeStyle = cols[(j * 7) % 5]
      c.lineWidth = 0.26 + ((j * 3) % 4) * 0.06
      c.beginPath()
      for (const i of range(Math.ceil(w / 0.25) + 1)) { const x = i * 0.25; const u = ((x % 2.4) / 2.4) * 2 - 1; c[i ? 'lineTo' : 'moveTo'](x, j * 0.62 - 1.6 + (1 - Math.abs(u)) ** 1.6 * 1.7 + Math.sin(x * 0.4 + j * 0.3) * 0.2) }
      c.stroke()
    }
  })
  const casket = (w: number, h: number, d: number, k: string) => {
    const q = new THREE.Group()
    const lid = h * 0.42
    q.add(rbox(w - 0.8, h - lid + 0.6, d - 0.8, paper, {}, 0.5), rbox(w, lid, d, paper, { y: h - lid }, 0.6))
    const put = (sw: number, sh: number, y: number, z: number, ry: number, key: string) => turn(at(0, 0, 0, tagMat(paintPanel(sw, sh, `nv-comb-${p.join('')}-${key}${k}`, comb(sw), { y, z, hd: 768 }), 'paper')), 0, ry)
    for (const [i, ry] of [0, PI / 2, PI, -PI / 2].entries()) {
      const [sw, z] = i % 2 ? [d, w / 2] : [w, d / 2]
      q.add(put(sw - 2, h - lid - 1, 0.6, z - 0.35, ry, `s${i % 2}`), put(sw - 1.6, lid - 1.2, h - lid + 0.6, z + 0.05, ry, `l${i % 2}`))
    }
    q.add(tagMat(paintPanel(w - 1.6, d - 1.6, `nv-comb-${p.join('')}-t${k}`, comb(w - 1.6), { y: h + 0.05, z: (d - 1.6) / 2, rx: -PI / 2, hd: 1024 }), 'paper'))
    for (const a of [-1, 1]) for (const b of [-1, 1]) q.add(hide(rbox(4.4, 3.6, 4.4, leather, { x: a * (w / 2 - 2.05), y: h - 3.45, z: b * (d / 2 - 2.05) }, 0.7)))
    // 签条
    q.add(metal(outlineSlab(cornerRing(8.6, lid - 1.4, 0.5, 0, h - lid / 2), 0.4, gold, { at: d / 2 + 0.2, bevel: 0.1, holes: [cornerRing(7.4, lid - 2.6, 0.2, 0, h - lid / 2)] })), tagMat(box(7.8, lid - 2.2, 0.3, '#f6efdc', { y: h - lid + 1.1, z: d / 2 + 0.05 }), 'paper'), box(5.2, 0.24, 0.1, shade(leather, 0.05), { y: h - lid / 2 + 0.4, z: d / 2 + 0.22 }), box(3.6, 0.24, 0.1, shade(leather, 0.05), { y: h - lid / 2 - 0.7, z: d / 2 + 0.22 }))
    return q
  }
  g.add(casket(39, 11.7, 28.4, 'a'), turn(at(0.6, 11.85, 0.2, casket(34, 11, 24, 'b')), 0, -0.07))
  // 缎带：绕着上面那只，顶上一只蝴蝶结
  const top = turn(at(0.6, 11.85, 0.2), 0, -0.07)
  top.add(cloth(turn(at(11.4, 0, 0, outlineSlab(cornerRing(24.9, 11.3, 0.6, 0, 5.72, 3), 1.8, ribbon, { bevel: 0.1, holes: [cornerRing(23.9, 10.7, 0.4, 0, 5.62, 3)] })), 0, PI / 2)))
  for (const s of [-1, 1]) {
    const m = torus(1.7, 0.3, ribbon, { x: 11.4 + s * 1.9, y: 12.5, z: 0, rz: s * 0.34 }, PI * 2, [6, 20])
    m.scale.set(1.2, 0.62, 2.6)
    top.add(cloth(m), cloth(turn(at(11.4 + s * 1.2, 11.35, 1.4, rbox(1.4, 0.24, 5, ribbon, { z: 1.8 }, 0.08)), 0, s * 0.6)))
  }
  top.add(cloth(rbox(1.7, 1.3, 1.9, shade(ribbon, -0.05), { x: 11.4, y: 11.4 }, 0.5)))
  g.add(top)
  return g
}

// ---------- 描金双耳瓶玫瑰（欧式古典）：高足双耳瓶，鎏金口沿和花环，插一捧重瓣玫瑰 ----------

function urnRoses(p: string[]) {
  const [glaze, petal, gold] = p
  const g = new THREE.Group()
  const green = (o: THREE.Object3D) => tagMat(o, 'plant')
  g.add(china(rbox(6.6, 1.2, 6.6, glaze, {}, 0.2)), china(lathe([[0.001, 1], [2.9, 1], [2.9, 1.7], [1.7, 2.6], [1.2, 3.8], [1.6, 4.8], ...smooth([[2.4, 5.4], [4.2, 7.6], [4.9, 10.6], [4.7, 13], [3.7, 14.8], [3, 16.2], [3.3, 17.6], [4.3, 18.6]], 18), [4.2, 18.9], [3.8, 18.7], [2.7, 17.4], [2.5, 16.4], [0.001, 16]], glaze, 28)))
  for (const [r, y, t] of [[2.95, 1.35, 0.16], [1.24, 3.8, 0.2], [4.86, 11.8, 0.16], [3.05, 16.1, 0.18], [4.28, 18.75, 0.2]]) g.add(metal(torus(r, t, gold, { y, rx: PI / 2 }, PI * 2, [4, 24])))
  // 花环：腹上四段垂下来的金链，挂点一朵小金花
  for (const i of range(4)) {
    const a0 = (i / 4) * PI * 2 + PI / 4
    g.add(metal(tube(range(11).map((k): V3 => { const t = k / 10; const a = a0 + t * (PI / 2); const y = 13 - 2.8 * Math.sin(t * PI); const r = 4.72 + 0.24 * Math.sin(t * PI); return [Math.cos(a) * r, y, Math.sin(a) * r] }), 0.18, gold, { seg: 14, radial: 4 })), metal(ball(0.5, gold, { x: Math.cos(a0) * 4.74, y: 13, z: Math.sin(a0) * 4.74 }, undefined, [8, 6])))
  }
  for (const s of [-1, 1]) g.add(metal(cappedTube([[s * 4.5, 9.2, 0], [s * 6.2, 10.4, 0], [s * 6.9, 13, 0], [s * 6.3, 16, 0], [s * 5, 17.3, 0], [s * 3.6, 17, 0]], 0.4, gold, { seg: 20, radial: 6 })), metal(torus(0.8, 0.26, gold, { x: s * 6.5, y: 17.1 }, PI * 2, [5, 12])))
  // 玫瑰：花心一卷，外面两层花瓣
  const rose = (r: number, col: string) => {
    const parts: THREE.Mesh[] = [ball(r * 0.5, col, { y: r * 0.35 }, [1, 1.1, 1], [10, 6])]
    for (const [n, q, y, tilt, k] of [[3, 0.36, 0.4, 0.25, 0.56], [5, 0.62, 0.12, 0.7, 0.62], [5, 0.8, -0.18, 1.1, 0.7]]) for (const i of range(n)) { const a = (i / n) * PI * 2 + q * 4; const m = ball(r * k, col, { x: Math.cos(a) * r * q, y: y * r, z: Math.sin(a) * r * q }, [1, 1, 0.34], [7, 5]); m.rotation.order = 'YXZ'; m.rotation.set(tilt, PI / 2 - a, 0); parts.push(m) }
    return green(at(0, 0, 0, bakeMeshes(parts, col), ball(r * 0.5, '#6f8f5a', { y: -r * 0.34 }, [1, 0.8, 1], [8, 6])))
  }
  const put: [V3, number, string][] = [
    [[0, 29.2, 0.3], 2.5, petal], [[-3.8, 25.8, 1.2], 2.3, shade(petal, 0.1)], [[3.9, 26.2, 0.8], 2.3, shade(petal, 0.06)], [[-0.4, 24.4, 2.9], 2.2, petal], [[0.6, 25, -2.8], 2.2, shade(petal, 0.08)], [[-2.7, 30.2, -1.2], 1.8, shade(petal, 0.12)], [[3, 30.5, -1], 1.8, petal],
  ]
  const heart = new THREE.Vector3(0, 18, 0)
  for (const [q, r, col] of put) {
    const m = rose(r, col)
    m.position.set(...q)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...q).sub(heart).normalize())
    g.add(m, green(rod3([q[0] * 0.16, 16, q[2] * 0.16], q, 0.24, '#5f7f4e', 6)))
  }
  // 叶子：从瓶口往四面垂
  for (const i of range(9)) {
    const a = (i / 9) * PI * 2 + 0.3
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const [r, y] = [4.7 + (i % 2) * 0.5, 20.6 + (i % 3) * 1.1]
    const l = ball(2.1, i % 2 ? '#7f9f78' : '#6a8c62', {}, [0.5, 1, 0.12], [8, 6])
    l.position.set(c * r, y, s * r * 0.76)
    l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(c, 0.12, s).normalize())
    g.add(green(l), green(rod3([c * 1.2, 15.9, s * 1.2], [c * r, y, s * r * 0.76], 0.16, '#5f7f4e', 5)))
  }
  return g
}

// ---------- 莲瓣瓷罐竹柄马桶刷（新中式）：一层层浮雕莲瓣的小瓷罐，竹节柄，铜盖 ----------

function lotusBrush(p: string[]) {
  const [glaze, bamboo, brass] = p
  const g = new THREE.Group()
  g.add(china(lathe([[0.001, 0.4], [3, 0.4], [3.1, 0], [3.6, 0], ...smooth([[3.7, 0.6], [4.2, 2.6], [4.3, 6], [4.1, 9.6], [3.4, 12], [3.3, 13]], 18), [3.7, 13.8], [3.6, 14.1], [3.2, 13.9], [2.8, 13], [2.9, 12], [3.7, 9], [3.8, 4], [3, 1.4], [0.001, 1.2]], glaze, 40)))
  // 莲瓣：两层交错，尖头微微翘起
  const lotus = (n: number, y: number, r: number, off: number, len: number, w: number, tip: number) => china(bakeMeshes(range(n).map((i) => {
    const m = outlineSlab(mirrorHalf([[0, 0], ...smooth([[w * 0.3, 0.2], [w * 0.5, len * 0.4], [w * 0.4, len * 0.74], [0, len]], 10)] as V2[]), 0.5, glaze, { bevel: 0.2 })
    m.rotation.order = 'YXZ'
    const a = ((i + off) / n) * PI * 2
    m.rotation.set(tip, a, 0)
    m.position.set(Math.sin(a) * r, y, Math.cos(a) * r)
    return m
  }), shade(glaze, 0.03)))
  g.add(lotus(9, 0.7, 4, 0, 6, 3.1, 0.06), lotus(9, 5.4, 4.3, 0.5, 5.6, 3, -0.08))
  g.add(metal(torus(3.65, 0.18, brass, { y: 13.95, rx: PI / 2 }, PI * 2, [6, 36])), metal(lathe([[0.001, 13.7], [3.3, 13.7], [3.4, 14.2], [2.4, 15.2], [1.2, 15.9], [1, 16.8], [0.001, 16.8]], brass, 32)))
  // 竹柄：一节一节，节上一圈凸棱
  const knots = [16.4, 21.4, 27, 32.4, 37.6]
  g.add(tagMat(lathe([[0.001, 16.2], ...knots.slice(0, -1).flatMap((y, i): V2[] => { const e = knots[i + 1]; return [[0.72, y + 0.2], [0.62, y + 1], [0.62, e - 1], [0.72, e - 0.3], [0.9, e]] }), [0.74, 38.2], [0.001, 38.5]], bamboo, 16), 'wood'), metal(cyl(0.35, 0.35, 13, brass, { y: 4 }, 10)), tagMat(ball(2.3, '#f4f1ea', { y: 4.4 }, [1, 1.1, 1], [16, 10]), 'plastic'))
  // 柄头的红绳结
  g.add(cloth(torus(0.78, 0.22, '#b8352b', { y: 36.4, rx: PI / 2 }, PI * 2, [6, 18])), cloth(tube([[0.8, 36.4, 0], [1.6, 35.6, 0.2], [1.5, 33.8, 0.3], [1.3, 32.6, 0.2]], 0.16, '#b8352b', { seg: 14, radial: 5 })), cloth(cyl(0.28, 0.5, 1.7, '#b8352b', { x: 1.3, y: 31.1, z: 0.2 }, 8)))
  return g
}

// ---------- 配色 ----------

const TREADLE_PALS: Pal[] = [
  ['industrial', [I.iron, I.walnut, '#b9935a']],
  ['industrial', ['#4a5a56', '#a47148', '#c3a26a']],
  ['industrial', ['#6e3f30', '#8a6a4a', '#b9b2a2']],
]
const SAW_PALS: Pal[] = [
  ['farmhouse', [F.oak, '#f0ebdf', F.iron]],
  ['farmhouse', ['#a5794f', '#8fa387', F.iron]],
  ['farmhouse', ['#c9a477', '#54687c', '#6a5a48']],
]
const FOLDING_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#d6b980', CN.brass]],
  ['chinese', ['#a5673f', '#dcc79a', CN.brass]],
  ['chinese', ['#3a2f2b', '#c9a56a', '#c9a35a']],
]
const BENT_PALS: Pal[] = [
  ['japanese', [J.wood, '#34507c', '#eef0ea']],
  ['japanese', [J.hinoki, '#7f8f6a', '#f6f0e1']],
  ['japanese', [J.dark, '#9a4a3a', '#f3e8d8']],
]
const SHELL_PALS: Pal[] = [
  ['classic', ['#6f3a32', CL.walnut, CL.gold]],
  ['classic', ['#d9cbb0', '#7a5a42', CL.gold]],
  ['classic', ['#4f6658', '#8a5f42', '#c9a35a']],
]
const MOONCAB_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#d9c9a4', CN.brass]],
  ['chinese', ['#3a2f2b', '#a9c2b0', '#c9a35a']],
  ['chinese', ['#a5673f', '#f0e4c8', '#b98f4e']],
]
const HERB_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#8a4f33', CN.brass]],
  ['chinese', ['#4a3a30', '#6b5240', '#c9a35a']],
  ['chinese', ['#a5673f', '#c08a58', '#b98f4e']],
]
const WAVE_PALS: Pal[] = [
  ['classic', [CL.ivory, CL.gold, '#dcd3c6']],
  ['classic', ['#a3b3ae', CL.gold, '#efe9de']],
  ['classic', ['#8a5f42', '#c9a35a', '#e3d9c8']],
]
const KORI_PALS: Pal[] = [
  ['japanese', ['#d3b27a', '#6b4630', '#b99a5c']],
  ['japanese', ['#b88a5a', '#3f4f6a', '#b99a5c']],
  ['japanese', ['#8a6446', '#8c3f34', '#c9b07a']],
]
const YARN_PALS: Pal[] = [
  ['farmhouse', ['#b88d5e', '#9e4238', '#5a7089', '#ece2cc']],
  ['farmhouse', ['#a57a52', '#8fa387', '#d9b25e', '#f0e8d8']],
  ['farmhouse', ['#cbb08a', '#4f6278', '#b9826a', '#e6dcc6']],
]
const COMB_PALS: Pal[] = [
  ['classic', ['#d9cdb4', '#6e2e36', '#8a3a44', CL.gold]],
  ['classic', ['#c3cfd6', '#3b4a66', '#5a7290', CL.gold]],
  ['classic', ['#cdd3bf', '#4a5a48', '#7f9474', CL.gold]],
]
const URN_PALS: Pal[] = [
  ['classic', ['#f7f2e6', '#d98a94', CL.gold]],
  ['classic', ['#8fa3b8', '#f3e6d2', '#d2ab5a']],
  ['classic', ['#6f8478', '#c9606c', '#d2ab5a']],
]
const BRUSH_PALS: Pal[] = [
  ['chinese', [CN.celadon, '#c9a35a', CN.brass]],
  ['chinese', ['#f3f1e8', '#a5703f', CN.brass]],
  ['chinese', ['#8a3a34', '#c9a86a', '#c9a35a']],
]

const DESKY: Partial<AssetDef> = { type: 'desk', tags: ['desk', 'high-ok', 'multi-ok', 'table', 'big-desk'], openable: true }
const SEAT: Partial<AssetDef> = { type: 'office-chair', tags: ['chair', 'multi-ok', 'office-chair', 'seat'] }
const DRAWERS: Partial<AssetDef> = { type: 'storage-cabinet', tags: ['cabinet', 'storage-cabinet', 'under-stair-ok'], openable: true }
const CLOSET: Partial<AssetDef> = { ...PROP, type: 'storage-box', tags: ['high-ok', 'multi-ok', 'storage-box', 'closet-ok'] }

export const NATIVE_STUDY: AssetDef[] = [
  define('nv-desk-treadle', '缝纫机铁脚书桌', 'study', [TD.w, TD.d, TD.h], TREADLE_PALS, treadleDesk, { ...DESKY, mats: ['metal', 'wood', 'metal'], surface: TD.h, surfaces: TD_DR.map(([a, b]) => drawerLv(a, b, 60, 10.4, TD.zf - 1, 34)) }),
  define('nv-desk-sawhorse', '锯马架书桌', 'study', [SH.w, SH.d, SH.h], SAW_PALS, sawhorseDesk, { ...DESKY, mats: ['wood', 'paint', 'metal'], surface: SH.h, surfaces: [drawerLv(-26, 26, SH.h - 11, 6.6, SH.zf - 1, 38), { y: 23.5, h: 22, shape: [-1, 1].map((s) => rectPoly(s * SH.x - 8, -16, s * SH.x + 8, 16)) }] }),
  define('nv-chair-folding', '圈背交椅', 'study', [65.2, 58.9, 87.5], FOLDING_PALS, fitBuild(foldingChair), { ...SEAT, mats: ['wood', 'fabric', 'metal'] }),
  define('nv-chair-bentwood', '曲木圈背书椅', 'study', [56.4, 48.5, 73.1], BENT_PALS, fitBuild(bentChair), { ...SEAT, mats: ['wood', 'fabric', 'fabric'] }),
  define('nv-chair-shell', '竖褶皮圈椅', 'study', [58, 53.6, 88], SHELL_PALS, fitBuild(shellChair), { ...SEAT, mats: ['leather', 'wood', 'metal'] }),
  fronted(1, 'nv-shoe-moon', '冰裂纹鞋柜', 'entrance', [YX.w, YX.d, YX.h], MOONCAB_PALS, moonShoeCabinet, { type: 'shoe-storage', tags: ['cabinet', 'multi-ok'], openable: true, mats: ['wood', 'fabric', 'metal'], surface: YX.h, surfaces: YX_SURFS }),
  define('nv-drawers-herb', '药斗柜', 'storage', [YD.w, YD.d, YD.h], HERB_PALS, herbDrawers, { ...DRAWERS, mats: ['wood', 'wood', 'metal'], surface: YD.h, surfaces: YD_CELL.map(({ x0, x1, y }) => drawerLv(x0, x1, y, YD.step - 0.9, YD.zf - 0.4, 23)) }),
  fronted(0.6, 'nv-drawers-wave', '波面五斗小柜', 'storage', [BX.w, BX.d, BX.h], WAVE_PALS, waveChest, { ...DRAWERS, mats: ['paint', 'metal', 'stone'], surface: BX.h, surfaceShape: [rectPoly(-21, -14, 21, 11)], surfaces: BX_ROW.map(({ y, h }) => drawerLv(-BX.xs + 0.5, BX.xs - 0.5, y, h, 8.4, 20.4)) }),
  define('nv-box-kori', '柳条行李箱', 'storage', [41.4, 32.1, 26.2], KORI_PALS, fitBuild(kori), { ...CLOSET, mats: ['wood', 'leather', 'metal'] }),
  define('nv-box-yarn', '毛线木箱', 'storage', [41, 29.4, 25.9], YARN_PALS, fitBuild(yarnCrate), { ...CLOSET, mats: ['wood', 'fabric', 'fabric', 'fabric'] }),
  define('nv-box-marbled', '大理石纹纸书匣', 'storage', [39.3, 29, 26.3], COMB_PALS, fitBuild(marbledBoxes), { ...CLOSET, mats: ['paper', 'leather', 'fabric', 'metal'] }),
  define('nv-vase-urn', '双耳瓶玫瑰', 'plants', [15.4, 12.9, 32.9], URN_PALS, fitBuild(urnRoses), { ...PROP, type: 'vase', tags: ['curio-ok', 'high-ok', 'hobby:plants', 'kitchen-shelf-ok', 'leafy', 'multi-ok'], mats: ['ceramic', 'plant', 'metal'] }),
  define('nv-brush-lotus', '莲瓣瓷罐马桶刷', 'toiletry', [9.3, 9.2, 38.5], BRUSH_PALS, fitBuild(lotusBrush), { ...PROP, type: 'toilet-brush', tags: ['wet-supply'], mats: ['ceramic', 'wood', 'metal'] }),
]
