// 三种传统风格的专属造型（hh- 前缀）：新中式、欧式古典、美式乡村以前只有个别类型有自己的款，
// 梳妆台、落地镜、地毯、衣帽架、鞋柜、儿童床、伞架、屏风这些都是通用款换色，这里各补一件靠造型就认得出的。
// 占地和对应类型的默认款接近，一键布置按风格换款时换得进来（decorate.ts sameShapeSlot）。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, markMirror, rbox, shade, torus } from '../toon'
import { C, ellipsePoly, gridHoles, holePanel, paintPanel, rectPoly, type AssetDef, type Hole, type Poly, type SurfaceDef } from '../kit'
import { duvet, pillowMesh } from '../bedding'
import { drawerLv, drawerOf, hollow, slideDoor, swingDoor } from '../cabinetKit'
import { PI, bakeMeshes, cappedTube, cylX, cylZ, fitBuild, lathe, mesh, noOutline, sideSlab, type V2, type V3 } from '../geo'
import { tagMat } from '../mats'
import { CL, CN, F, J, M, N, define, fronted, hookRing, type Pal } from '../packkit'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 挪到位的小组合 */
function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  g.position.set(x, y, z)
  return g
}

/** 正面轮廓 [x, y] 挤出的板：厚 t，厚度中心在 z，可以带洞；倒角往里收 */
function faceSlab(pts: V2[], t: number, color: string, z = 0, holes: V2[][] = [], bevel = Math.min(0.4, t * 0.2)) {
  const v = (q: V2[]) => q.map(([x, y]) => new THREE.Vector2(x, y))
  const s = new THREE.Shape(v(pts))
  for (const h of holes) s.holes.push(new THREE.Path(v(h)))
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1 })
  return mesh(geo.translate(0, 0, z - t / 2 + bevel), color)
}
/** 圆 / 椭圆轮廓 */
const oval = (rx: number, ry: number, cx: number, cy: number, n = 48): V2[] => range(n).map((i): V2 => [cx + Math.cos((i / n) * PI * 2) * rx, cy + Math.sin((i / n) * PI * 2) * ry])
/** 右半边轮廓镜像成整圈（从底边中间走到顶边中间） */
const mirrorHalf = (r: V2[]): V2[] => [...r, ...[...r].reverse().map(([x, y]): V2 => [-x, y])]
/** 过控制点的平滑曲线 */
function smooth(pts: V2[], n = 24): V2[] {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  return c.getPoints(n).map((q): V2 => [q.x, q.y])
}
/** 镜面：薄片（开反射时换成真实倒影） */
const looking = (pts: V2[], z: number) => markMirror(noOutline(faceSlab(pts, 0.3, C.glass, z, [], 0.05)))

/** 壸门牙板的轮廓：上沿平，下沿两头垂、中间起尖；半宽 hw，上沿 y，垂下 h */
const kunmen = (hw: number, y: number, h: number): V2[] =>
  mirrorHalf([[0, y - h * 0.42], ...smooth([[hw * 0.08, y - h * 0.5], [hw * 0.45, y - h * 0.36], [hw * 0.72, y - h * 0.55], [hw * 0.9, y - h * 0.8], [hw, y - h]], 12), [hw, y]])

/** 铜面叶 + 吊环：贴在 z 面上 */
function ringPull(x: number, y: number, z: number, r: number, brass: string) {
  return at(x, y, z, cylZ(r, 0.4, brass, 0, 0, 0.15, 24), ball(r * 0.24, brass, { y: r * 0.32, z: 0.6 }, undefined, [10, 8]), torus(r * 0.44, 0.22, brass, { y: -r * 0.16, z: 0.75 }, PI * 2, [6, 20]))
}

// ---------- 月镜妆台：马蹄腿、壸门牙板的条桌，后沿一排小抽屉的镜台，两根立柱夹着一轮圆镜，搭脑两头挑起 ----------

const YV = { w: 90, d: 46, top: 75, tier: 87, cy: 115.8 }
const YV_DR: [number, number][] = [[-38.2, -13.5], [-12.3, 12.3], [13.5, 38.2]]
const YV_UP: [number, number][] = [[-37.2, -15.8], [15.8, 37.2]]
function moonVanity(p: string[]) {
  const [wood, dark, brass] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.06)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(4.4, 72, 4.4, wood, { x: sx * 41, z: sz * 19 }, 0.7), rbox(5.8, 3.6, 5.8, wood, { x: sx * 40.4, z: sz * 18.4 }, 1.2))
  // 牙板：前后左右都有；左右和后面再加一根罗锅枨
  for (const s of [-1, 1]) {
    g.add(faceSlab(kunmen(38.9, 58.4, 8), 1.4, wood, s * 19.2), sideSlab(kunmen(16.9, 58.4, 8), 1.4, wood, s * 41.2))
    g.add(cappedTube([[s * 41, 22, -17], [s * 41, 22, -11], [s * 41, 25.4, -7], [s * 41, 25.4, 7], [s * 41, 22, 11], [s * 41, 22, 17]], 1.1, wood, { seg: 18, radial: 8 }))
  }
  g.add(cappedTube([[-39, 22, -19], [-28, 22, -19], [-23, 25.4, -19], [23, 25.4, -19], [28, 22, -19], [39, 22, -19]], 1.1, wood, { seg: 24, radial: 8 }))
  g.add(hollow(80, 14.4, 40, wood, { y: 57.8 }, 1.6, inner), ...[-12.9, 12.9].map((x) => rbox(1.2, 11.6, 38, wood, { x, y: 59.2, z: 0.4 }, 0.3)))
  for (const [x0, x1] of YV_DR) {
    const cx = (x0 + x1) / 2
    const w = x1 - x0 - 0.4
    g.add(drawerOf([rbox(w, 10.8, 1.2, dark, { x: cx, y: 59.6, z: 20.3 }, 0.4), rbox(w - 3, 7.8, 0.5, wood, { x: cx, y: 61.1, z: 20.95 }, 0.2), ringPull(cx, 65.4, 21.2, 2, brass)], x0, x1, 59.2, 11.6, 19.7, 36, inner))
  }
  g.add(rbox(87, 1.2, 43, dark, { y: 71.2 }, 0.4), rbox(YV.w, 2.8, YV.d, wood, { y: 72.2 }, 1))
  // 镜台：两头小抽屉、中间一格空着
  g.add(hollow(78, 11, 12, wood, { y: 74.9, z: -15.6 }, 1.4, inner), ...[-15.1, 15.1].map((x) => rbox(1.2, 8.6, 10.6, wood, { x, y: 76.1, z: -15 }, 0.3)))
  for (const [x0, x1] of YV_UP) {
    const cx = (x0 + x1) / 2
    g.add(drawerOf([rbox(x1 - x0 - 0.4, 7.8, 1, dark, { x: cx, y: 76.5, z: -9.3 }, 0.35), ringPull(cx, 80.6, -8.8, 1.4, brass)], x0, x1, 76.1, 8.4, -9.8, 10, inner))
  }
  g.add(rbox(80, 1.4, 13.4, wood, { y: YV.tier - 1.4, z: -15.6 }, 0.5))
  // 镜架：立柱、前后站牙、两头挑起的搭脑
  const z = -15.6
  for (const s of [-1, 1]) {
    g.add(rbox(2.6, 59.6, 2.6, wood, { x: s * 31, y: YV.tier - 0.4, z }, 0.6))
    for (const k of [-1, 1]) g.add(sideSlab([[z + k * 1.1, YV.tier - 0.2], ...smooth([[z + k * 6, YV.tier - 0.2], [z + k * 5.4, YV.tier + 4], [z + k * 3, YV.tier + 6], [z + k * 2.6, YV.tier + 10], [z + k * 1.1, YV.tier + 14]], 12)], 1.2, wood, s * 31))
    // 镜圈和立柱之间的转轴
    g.add(cylX(0.8, 3.4, brass, s * 28.6, YV.cy, z, 14), cylX(1.6, 0.8, brass, s * 32.5, YV.cy, z, 18))
  }
  g.add(cappedTube([[-42, 149, z], [-37, 146.8, z], [-28, 146, z], [-10, 147.4, z], [0, 148.4, z], [10, 147.4, z], [28, 146, z], [37, 146.8, z], [42, 149, z]], 1.5, wood, { seg: 44, radial: 12 }))
  // 圆镜：木圈里外两道线，顶上一朵云头顶着搭脑
  g.add(faceSlab(oval(27.4, 27.4, 0, YV.cy, 56), 2.4, wood, z, [oval(24.4, 24.4, 0, YV.cy, 56)], 0.5), torus(25.4, 0.45, brass, { y: YV.cy, z: z + 1.2 }, PI * 2, [6, 56]))
  g.add(looking(oval(24.6, 24.6, 0, YV.cy, 56), z + 0.5), faceSlab(oval(24.8, 24.8, 0, YV.cy, 56), 0.7, dark, z - 0.4, [], 0.1))
  g.add(faceSlab(mirrorHalf([[0, 141.6], [3, 141.8], ...smooth([[7.6, 142.4], [6.4, 144.6], [4, 144.4], [3, 146.6], [0, 147.8]], 12)]), 1.6, wood, z))
  return g
}
const YV_SURFS: SurfaceDef[] = [
  ...YV_DR.map(([x0, x1]) => drawerLv(x0, x1, 59.2, 11.6, 19.7, 36)),
  ...YV_UP.map(([x0, x1]) => drawerLv(x0, x1, 76.1, 8.4, -9.8, 10)),
  { y: 76.3, h: 8, shape: [rectPoly(-13.8, -19.8, 13.8, -10.2)] },
]

// ---------- 插屏穿衣镜：两只抱鼓墩、站牙夹着立柱，下面一块开光的绦环板，镜框四角委角，顶上云纹冠板 ----------

/** 委角矩形（四角往里凹一个小方圆） */
function weijiao(hw: number, y0: number, y1: number, r: number): V2[] {
  return ([[1, y0, 1, false], [1, y1, -1, true], [-1, y1, -1, false], [-1, y0, 1, true]] as const).flatMap(([sx, y, sy, rev]) =>
    range(7).map((i): V2 => {
      const a = ((rev ? 6 - i : i) / 6) * (PI / 2)
      return [sx * (hw - Math.cos(a) * r), y + sy * Math.sin(a) * r]
    }),
  )
}
function screenMirror(p: string[]) {
  const [wood, dark, brass] = p
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    const x = s * 23
    g.add(sideSlab([[-22, 0], [-15, 0], [-12, 2], [12, 2], [15, 0], [22, 0], [22, 4], [17, 6.4], [-17, 6.4], [-22, 4]], 5, wood, x, { bevel: 0.6 }))
    for (const k of [-1, 1]) {
      g.add(cylX(5.2, 4.4, wood, x, 11, k * 12.4, 28), cylX(3.6, 5, dark, x, 11, k * 12.4, 24), cylX(1, 5.6, brass, x, 11, k * 12.4, 12))
      g.add(sideSlab([[k * 1.6, 6], ...smooth([[k * 8, 6], [k * 8.2, 17], [k * 9.4, 22], [k * 6, 25], [k * 6.4, 31], [k * 3.6, 35], [k * 1.6, 42]], 18)], 1.8, wood, x))
    }
    g.add(rbox(4, 148, 4, wood, { x, y: 5 }, 0.8), rbox(4.8, 1.2, 4.8, dark, { x, y: 152.8 }, 0.4), ball(2.2, wood, { x, y: 155.6 }, [1, 1.1, 1], [16, 12]))
  }
  // 下段：两根横枨夹绦环板，板上海棠形开光
  g.add(rbox(42.6, 3, 3, wood, { y: 9 }, 0.5), rbox(42.6, 3, 3, wood, { y: 26 }, 0.5))
  g.add(faceSlab([[-21.2, 11.6], [21.2, 11.6], [21.2, 26.4], [-21.2, 26.4]], 1.4, dark, 0, [oval(13, 3.4, 0, 19, 32)]))
  for (const s of [-1, 1]) g.add(faceSlab(kunmen(21.1, 9.4, 5.4), 1.2, wood, s * 0.7))
  // 镜框
  const [y0, y1] = [28.8, 150]
  const o: V2[] = [[-21.2, y0], [21.2, y0], [21.2, y1], [-21.2, y1]]
  g.add(faceSlab(o, 2.8, wood, 0, [weijiao(17.4, y0 + 3.8, y1 - 3.8, 2.6)], 0.5))
  const gl: V2[] = [[-18, y0 + 3.2], [18, y0 + 3.2], [18, y1 - 3.2], [-18, y1 - 3.2]]
  g.add(looking(gl, 0.6), faceSlab(gl, 0.8, dark, -0.5, [], 0.1))
  // 背板压两条竖线、一圈细框
  g.add(...[-1, 1].map((s) => rbox(1.2, 108, 0.6, wood, { x: s * 8, y: 35, z: -1.1 }, 0.2)))
  // 冠板：左右两朵如意云，中间托一颗珠
  const top = mirrorHalf([[0, 149.4], [20.6, 149.4], ...smooth([[20.6, 152], [16.6, 156.4], [12, 154.4], [10.4, 158], [12.6, 161.4], [7.6, 163.6], [4.4, 161.6], [3, 165.2], [0, 166.4]], 34)])
  g.add(faceSlab(top, 2, wood), ...[-1, 1].flatMap((s) => [torus(2.1, 0.45, dark, { x: s * 7.8, y: 158.6, z: 1 }, PI * 1.5, [6, 18]), torus(2.1, 0.45, dark, { x: s * 7.8, y: 158.6, z: -1 }, PI * 1.5, [6, 18])]), cylZ(2.2, 3, brass, 0, 155.6, 0, 20))
  return g
}

// ---------- 回纹地毯：深色毯边一圈回纹，正中团花，四角拐子纹 ----------

type Paint = (g: CanvasRenderingContext2D, W: number, H: number) => void
/** 毯面上的织花：材质标成和毯面一样的布 */
const woven = (w: number, d: number, key: string, draw: Paint, y: number) => tagMat(paintPanel(w, d, key, draw, { y, z: d / 2, rx: -PI / 2 }), 'fabric')
/** 地毯底子：不投影 */
function rugSlab(w: number, d: number, h: number, color: string) {
  const m = rbox(w, h, d, color, {}, 0.6)
  m.castShadow = false
  return m
}
function fretRug(p: string[]) {
  const [ground, line, field] = p
  const g = new THREE.Group()
  g.add(rugSlab(200, 140, 1.8, ground))
  g.add(woven(196, 136, `hh-fret-${ground}${line}${field}`, (x, W, H) => {
    const u = W / 196
    x.fillStyle = ground
    x.fillRect(0, 0, W, H)
    x.strokeStyle = line
    x.lineWidth = 1 * u
    x.strokeRect(2.5 * u, 2.5 * u, W - 5 * u, H - 5 * u)
    x.strokeRect(18.5 * u, 18.5 * u, W - 37 * u, H - 37 * u)
    x.fillStyle = field
    x.fillRect(21 * u, 21 * u, W - 42 * u, H - 42 * u)
    // 回纹：一格 12 宽的方螺旋，四边各排整数个
    const key = (cx: number, cy: number, rot: number, m: number) => {
      x.save()
      x.translate(cx * u, cy * u)
      x.rotate(rot)
      x.scale(m, 1)
      x.lineWidth = 1.7 * u
      x.beginPath()
      for (const [i, [a, b]] of [[-6, 5], [5, 5], [5, -5], [-3.4, -5], [-3.4, 1.6], [1.4, 1.6], [1.4, -1.8]].entries()) i ? x.lineTo(a * u, b * u) : x.moveTo(a * u, b * u)
      x.stroke()
      x.restore()
    }
    for (const s of [-1, 1]) {
      for (const i of range(13)) key(98 + (i - 6) * 13.2, 68 + s * 57.5, s > 0 ? PI : 0, i < 6.5 ? 1 : -1)
      for (const i of range(7)) key(98 + s * 87.5, 68 + (i - 3) * 13.6, (s * PI) / 2, 1)
    }
    // 团花：两圈细线里八瓣如意，中间一朵
    const [cx, cy] = [98 * u, 68 * u]
    x.strokeStyle = ground
    x.lineWidth = 1.6 * u
    for (const r of [31, 28]) (x.beginPath(), x.arc(cx, cy, r * u, 0, PI * 2), x.stroke())
    x.lineWidth = 1.5 * u
    for (const i of range(8)) {
      x.save()
      x.translate(cx, cy)
      x.rotate((i / 8) * PI * 2)
      for (const s of [-1, 1]) {
        x.beginPath()
        x.moveTo(0, -9 * u)
        x.bezierCurveTo(s * 2 * u, -14 * u, s * 9 * u, -14 * u, s * 7.6 * u, -20 * u)
        x.bezierCurveTo(s * 6 * u, -25 * u, s * 1.6 * u, -22 * u, s * 3.6 * u, -18.6 * u)
        x.stroke()
      }
      x.restore()
    }
    x.fillStyle = ground
    for (const i of range(6)) (x.beginPath(), x.ellipse(cx + Math.cos((i / 6) * PI * 2) * 4.4 * u, cy + Math.sin((i / 6) * PI * 2) * 4.4 * u, 2.6 * u, 2 * u, (i / 6) * PI * 2, 0, PI * 2), x.fill())
    // 四角拐子
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      x.lineWidth = 1.7 * u
      x.beginPath()
      for (const [i, [a, b]] of [[70, 20], [70, 40], [48, 40], [48, 33], [63, 33], [63, 26], [56, 26]].entries()) i ? x.lineTo(cx + sx * a * u, cy + sy * b * u) : x.moveTo(cx + sx * a * u, cy + sy * b * u)
      x.stroke()
    }
  }, 1.9))
  return g
}

// ---------- 云头衣帽架：十字墩四面站牙夹一根方柱，顶上两根搭脑十字相交，四头挑起如意云 ----------

const YJ = { h: 176, y: 160, r: 15.6 }
function cloudStand(p: string[]) {
  const [wood, dark, brass] = p
  const g = new THREE.Group()
  const foot: V2[] = [[-23, 0], [-17, 0], [-14, 2.2], [14, 2.2], [17, 0], [23, 0], [23, 3.6], [18, 6.6], [-18, 6.6], [-23, 3.6]]
  g.add(sideSlab(foot, 5, wood, 0, { bevel: 0.6 }), sideSlab(foot.map(([a, b]): V2 => [a, b > 6 ? 6.3 : b]), 4.8, wood, 0, { bevel: 0.6 }).rotateY(PI / 2))
  const ya: V2[] = [[2, 6], ...smooth([[13, 6], [13.6, 10], [9, 13], [10, 18], [6, 21], [6.4, 27], [3.4, 31], [2, 40]], 20)]
  for (const i of range(4)) g.add(at(0, 0, 0, sideSlab(ya, 1.8, wood)).rotateY((i * PI) / 2))
  g.add(rbox(4.6, 159, 4.6, wood, { y: 6 }, 1.1))
  for (const y of [46, 140]) g.add(rbox(5.8, 1.4, 5.8, dark, { y }, 0.5), rbox(5.4, 0.8, 5.4, brass, { y: y + 2.4 }, 0.3))
  // 搭脑：两头往上挑，末端如意云头
  for (const [i, dy] of [0, -5].entries()) {
    const bar = at(0, YJ.y + dy, 0, cappedTube([[-19.4, 5, 0], [-17.6, 1.2, 0], [-14, 0, 0], [-6, 0.4, 0], [0, 1, 0], [6, 0.4, 0], [14, 0, 0], [17.6, 1.2, 0], [19.4, 5, 0]], 1.3, wood, { seg: 44, radial: 12 }))
    for (const s of [-1, 1]) bar.add(at(s * 19.6, 4.4, 0, faceSlab(mirrorHalf([[0, 0], [1, 0.2], ...smooth([[3.4, 1.4], [4.2, 3.6], [2.6, 5], [1.6, 7], [0, 8]], 14)]), 1.8, wood), cylZ(0.9, 2.4, dark, 0, 3.4, 0, 12)))
    bar.rotation.y = i * (PI / 2)
    g.add(bar)
  }
  g.add(lathe([[0, 0], [2.4, 0], [2.6, 1.4], [1.5, 2.6], [2.9, 5.6], [2, 9], [0.7, 11], [0.001, 11.4]], dark, 20).translateY(YJ.h - 11.4))
  return g
}

// ---------- 直棂鞋柜：四面平的柜身，上面两只抽屉，下面一对直棂门，圆铜面叶合在门缝上；壸门牙板落地 ----------

const ZL = { w: 82, d: 37.6, h: 98, z: 17 }
const ZL_DR: [number, number][] = [[-36.8, -0.7], [0.7, 36.8]]
const ZL_SH = [35.6, 55.8]
function latticeShoe(p: string[]) {
  const [wood, dark, brass] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.06)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(3.6, 95, 3.6, wood, { x: sx * 39, z: sz * 16 }, 0.6))
  for (const s of [-1, 1]) g.add(faceSlab(kunmen(37.3, 14.6, 8.4), 1.4, wood, s * 16), sideSlab(kunmen(14.3, 14.6, 8.4), 1.4, wood, s * 39))
  g.add(hollow(77, 81, 34, wood, { y: 14 }, 1.6, inner), rbox(74, 1.6, 31.6, wood, { y: 76.4, z: 0.8 }, 0.3), rbox(1.4, 15.8, 31.4, wood, { y: 77.8, z: 0.8 }, 0.3))
  for (const y of ZL_SH) g.add(rbox(74, 1.4, 30.4, inner, { y: y - 1.4, z: -0.4 }, 0.3))
  // 侧面：攒边镶板
  for (const s of [-1, 1]) g.add(sideSlab([[-12.6, 18], [12.6, 18], [12.6, 91], [-12.6, 91]], 0.8, dark, s * 38.6, { bevel: 0.2 }))
  g.add(faceSlab([[-35, 18], [35, 18], [35, 91], [-35, 91]], 0.8, dark, -17.1), ...[-12, 12].map((x) => rbox(1.6, 73, 1, wood, { x, y: 18, z: -17.3 }, 0.2)))
  g.add(rbox(79, 1, 34.8, dark, { y: 94.4 }, 0.3), rbox(ZL.w, 2.8, ZL.d, wood, { y: ZL.h - 2.8 }, 0.9))
  for (const [x0, x1] of ZL_DR) {
    const cx = (x0 + x1) / 2
    g.add(drawerOf([rbox(x1 - x0 - 0.4, 14.4, 1.2, wood, { x: cx, y: 78.5, z: 17.4 }, 0.4), rbox(x1 - x0 - 4, 10.8, 0.5, dark, { x: cx, y: 80.3, z: 18 }, 0.2), ringPull(cx, 86, 18.1, 1.7, brass)], x0, x1, 78.2, 15, ZL.z - 0.2, 31, inner))
  }
  // 门：攒边框里一片背板，外面一排竖棂、中间一道腰串
  for (const s of [-1, 1]) {
    const [a, b] = [0.2, 36.8]
    const cx = (s * (a + b)) / 2
    const w = b - a
    const zc = ZL.z + 0.75
    const [y0, h] = [15.8, 61]
    const parts: THREE.Object3D[] = [
      ...[-1, 1].map((k) => rbox(3, h, 1.4, wood, { x: cx + k * (w / 2 - 1.5), y: y0, z: zc }, 0.3)),
      ...[0, h / 2 - 1.3, h - 3].map((y) => rbox(w - 5.8, y === h / 2 - 1.3 ? 2.6 : 3, 1.4, wood, { x: cx, y: y0 + y, z: zc }, 0.3)),
      rbox(w - 5, h - 5, 0.5, dark, { x: cx, y: y0 + 2.5, z: zc - 0.3 }, 0.1),
      bakeMeshes(range(9).map((i) => box(1.1, h - 5.6, 0.8, wood, { x: cx + (i - 4) * 3.1, y: y0 + 2.8, z: zc + 0.25 })), wood),
      faceSlab(range(17).map((i): V2 => [s * (0.3 + Math.sin((i / 16) * PI) * 4), 46.4 - Math.cos((i / 16) * PI) * 4]), 0.5, brass, ZL.z + 1.6, [], 0.1),
      at(s * 2, 47, ZL.z + 2, ball(0.45, brass, { y: 0.8 }, undefined, [8, 6]), torus(1, 0.2, brass, { y: -0.4, z: 0.1 }, PI * 2, [6, 16])),
    ]
    g.add(swingDoor(parts, s * b, ZL.z + 1.45, s > 0 ? 'right' : 'left', (96 * PI) / 180))
  }
  return g
}
const ZL_SURFS: SurfaceDef[] = [
  { y: 15.6, h: 18, inside: true, shape: [rectPoly(-36, -15, 36, 14.4)] },
  { y: ZL_SH[0], h: 18.2, inside: true, shape: [rectPoly(-36, -15, 36, 14.4)] },
  { y: ZL_SH[1], h: 20, inside: true, shape: [rectPoly(-36, -15, 36, 14.4)] },
  ...ZL_DR.map(([x0, x1]) => drawerLv(x0, x1, 78.2, 15, ZL.z - 0.2, 31)),
]

// ---------- 儿童床的铺盖：床垫 + 一只枕头 + 被子（被头翻折）；床垫宽 mw、长 ml、厚 mh，底面 y，床头端 z0 ----------

function kidLinen(g: THREE.Group, o: { mw: number; ml: number; mh: number; y: number; z0: number; cover: string; seed: number }) {
  const top = o.y + o.mh
  g.add(rbox(o.mw, o.mh, o.ml, C.white, { y: o.y, z: o.z0 + o.ml / 2 }, 4))
  g.add(pillowMesh(o.mw - 30, 12, 36, C.white, { y: top - 1, z: o.z0 + 22, rx: -0.25 }))
  const zs = o.z0 + 50
  const z1 = o.z0 + o.ml + 1.6
  g.add(duvet({ w: o.mw + 3.2, len: z1 - zs, top: top + 3.6, z1, drop: 9, sway: 0.3, color: o.cover, seed: o.seed }))
  g.add(pillowMesh(o.mw + 3.6, 4.6, 16, shade(o.cover, 0.08), { y: top + 2.2, z: zs + 8 }, 0.5))
}

// ---------- 月洞门儿童床：四根立柱的小架子床，两侧各一扇月洞门，圆洞外面填满方格棂子；床头也是格心，床尾敞着 ----------

const YD = { w: 102, l: 204, h: 166, rail: 32, top: 156, x: 48.6, z: 99.6, r: 57, cy: 95 }
function moonBed(p: string[]) {
  const [wood, dark, cover] = p
  const g = new THREE.Group()
  const { x, z } = YD
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(rbox(4.8, 160, 4.8, wood, { x: sx * x, z: sz * z }, 0.8), rbox(5.6, 3.4, 5.6, dark, { x: sx * (x - 0.6), z: sz * (z - 0.6) }, 1))
  // 床围：一圈大边 + 壸门牙板
  for (const s of [-1, 1]) {
    g.add(rbox(3.6, 9, z * 2 - 4, wood, { x: s * x, y: 23 }, 0.6), rbox(x * 2 - 4, 9, 3.6, wood, { y: 23, z: s * z }, 0.6))
    g.add(sideSlab(kunmen(97.3, 23.6, 11), 1.8, wood, s * x), faceSlab(kunmen(46.3, 23.6, 11), 1.8, wood, s * z))
  }
  g.add(...range(9).map((i) => rbox(94.4, 1.8, 8, dark, { y: 27, z: -88 + i * 22 }, 0.3)))
  // 两侧月洞门：格子留在圆外，棂条贴着月圈收口
  const [w, h] = [z * 2 - 4.4, YD.top - YD.rail + 0.4]
  const cy = YD.cy - YD.rail + 0.2
  const cells = gridHoles(w, h, 17, 11, 1.8, 2.6).filter((c): c is Extract<Hole, { kind: 'rect' }> => {
    if (c.kind !== 'rect') return false
    const dx = Math.max(0, Math.abs(c.x) - c.w / 2)
    const dy = Math.max(0, Math.abs(c.y + c.h / 2 - cy) - c.h / 2)
    return Math.hypot(dx, dy) > YD.r + 2.6
  })
  for (const s of [-1, 1]) {
    const side = holePanel(w, h, 2, wood, [{ kind: 'circle', x: 0, y: cy, r: YD.r }, ...cells], { x: s * x, y: YD.rail - 0.2, ry: PI / 2 }, 0, { seg: 32, bevel: 0 })
    g.add(side, at(s * x, YD.cy, 0, torus(YD.r + 0.3, 1.5, dark, {}, PI * 2, [8, 72])).rotateY(PI / 2))
  }
  // 床头：上段格心、下段镶板
  const hw = x * 2 - 4.4
  g.add(holePanel(hw, 66, 2, wood, gridHoles(hw, 66, 8, 6, 1.8, 3), { y: 90.4, z: -z }, 0, { bevel: 0 }))
  g.add(rbox(hw + 0.4, 2.6, 3, wood, { y: 88, z: -z }, 0.5), rbox(hw + 0.4, 57, 1.6, dark, { y: 31.6, z: -z }, 0.2), ...[-1, 1].map((s) => rbox(1.8, 57, 2.4, wood, { x: s * 15.6, y: 31.6, z: -z }, 0.3)))
  // 床尾：矮格子围栏 + 顶上一道挂落
  g.add(holePanel(hw, 17, 2, wood, gridHoles(hw, 17, 8, 1, 1.8, 2.6), { y: 31.8, z }, 0, { bevel: 0 }), rbox(hw + 0.4, 2.6, 3.4, wood, { y: 48.4, z }, 0.8))
  g.add(holePanel(hw, 13.4, 2, wood, gridHoles(hw, 13.4, 9, 1, 1.8, 2.4), { y: 143, z }, 0, { bevel: 0 }))
  // 顶：一圈楣子、三道横枨，外面一圈冰盘沿
  for (const s of [-1, 1]) g.add(rbox(4, 5, z * 2 - 4, wood, { x: s * x, y: YD.top }, 0.6), rbox(x * 2 - 4, 5, 4, wood, { y: YD.top, z: s * z }, 0.6), rbox(4.8, 5, YD.l, dark, { x: s * (YD.w / 2 - 2.4), y: 161 }, 1), rbox(YD.w - 9, 5, 4.8, dark, { y: 161, z: s * (YD.l / 2 - 2.4) }, 1))
  g.add(...[-50, 0, 50].map((k) => rbox(x * 2 - 3, 2.6, 3, wood, { y: 157.4, z: k }, 0.4)))
  kidLinen(g, { mw: 88, ml: 189, mh: 14, y: 28.8, z0: -96, cover, seed: 3 })
  return g
}

// ---------- 青花伞缸：木座托着青花瓷缸，缸里插一把收拢的油纸伞和一把弯柄伞 ----------

function qinghuaJar(p: string[]) {
  const [glaze, blue, wood, paper] = p
  const g = new THREE.Group()
  // 座：束腰圆几，四只马蹄小脚
  g.add(cyl(13.2, 13.2, 2, wood, { y: 6 }, 36), cyl(11.6, 12, 1.4, shade(wood, -0.08), { y: 4.8 }, 32), torus(11.4, 1.3, wood, { y: 4.2, rx: PI / 2 }, PI * 2, [8, 36]))
  for (const i of range(4)) g.add(at(0, 0, 0, sideSlab([[8, 5], [12.6, 5], [13, 3], [12, 1.6], [12.4, 0], [9.2, 0], [9.6, 2]], 3.6, wood)).rotateY((i * PI) / 2 + PI / 4))
  const y0 = 7.8
  const prof: V2[] = [[0.001, 0], [9.6, 0], [10.2, 1], [11.6, 8], [12.3, 20], [12.3, 32], [11.8, 40], [12.6, 44], [13, 45.6], [12.6, 46.6], [11.4, 46.4], [10.8, 44], [10.6, 40], [11.1, 32], [11.1, 20], [10.4, 8], [9, 2], [0.001, 1.6]]
  g.add(lathe(prof, glaze, 40).translateY(y0))
  // 青花：贴着瓷胎外皮放出 0.15 的色带；腹部四朵团花、下面一圈莲瓣
  const R = (y: number) => {
    const i = prof.findIndex((q, k) => k > 0 && q[1] >= y && k < 9)
    const [a, b] = [prof[i - 1], prof[i]]
    return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1)
  }
  const band = (a: number, b: number) => noOutline(lathe([[R(a) - 0.3, a], [R(a) + 0.12, a], [R(b) + 0.12, b], [R(b) - 0.3, b]], blue, 40).translateY(y0))
  g.add(band(1.4, 2.4), band(12, 12.7), band(34.6, 35.3), band(38, 39.6), band(42.6, 43.4))
  const patch = (a: number, y: number, m: THREE.Object3D) => at(Math.sin(a) * (R(y) - 0.02), y0 + y, Math.cos(a) * (R(y) - 0.02), m).rotateY(a)
  const petals = range(16).map((i) => patch((i / 16) * PI * 2, 7.2, at(0, 0, 0, ball(1.7, blue, {}, [0.8, 2.2, 0.16], [8, 6])).rotateX(-0.16)))
  const flower = range(4).flatMap((i) => {
    const a = (i / 4) * PI * 2
    const l = (dx: number, dy: number, k: number, rz: number, c = blue) => patch(a + dx / 12.3, 23.6 + dy, at(0, 0, 0, ball(1, c, {}, [k, k * 0.55, 0.2], [8, 6])).rotateZ(rz))
    return [
      ...range(7).map((j) => l(Math.cos((j / 7) * PI * 2) * 3.4, Math.sin((j / 7) * PI * 2) * 3.4, 2, (j / 7) * PI * 2)),
      patch(a, 23.6, ball(1.4, blue, {}, [1, 1, 0.24], [10, 6])),
      ...[-1, 1].flatMap((s) => [l(s * 6.6, 3, 1.7, s * 0.9), l(s * 7.6, -1, 1.7, -s * 0.4), l(s * 6, -4.6, 1.5, -s * 1), l(s * 4, 7, 1.4, s * 0.3)]),
    ]
  })
  const dots = range(12).map((i) => patch(((i + 0.5) / 12) * PI * 2, 36.8, ball(0.8, blue, {}, [1.3, 0.8, 0.24], [8, 6])))
  for (const q of [...petals, ...flower, ...dots]) g.add(noOutline(q))
  // 油纸伞：伞头朝下，一道道伞骨撑起的褶，竹柄朝上
  const lean = (from: V3, to: V3, ...parts: THREE.Object3D[]) => {
    const m = at(from[0], from[1], from[2], ...parts)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize())
    return m
  }
  const n = 24
  const pleat = (ys: V2[], color: string) => {
    const pos: number[] = []
    const idx: number[] = []
    for (const [r, y] of ys) for (const i of range(n)) pos.push(Math.cos((i / n) * PI * 2) * r * (i % 2 ? 0.8 : 1), y, Math.sin((i / n) * PI * 2) * r * (i % 2 ? 0.8 : 1))
    for (let k = 0; k + 1 < ys.length; k++) for (const i of range(n)) {
      const j = (i + 1) % n
      idx.push(k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + i, (k + 1) * n + j, k * n + j)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return mesh(geo, color)
  }
  g.add(lean([4.6, 9.6, 3], [-4.8, 90, -2.6], cyl(1.1, 0.7, 3, wood, {}, 12), pleat([[0.3, 2.4], [1.5, 4], [2.4, 24], [3.1, 46], [2.7, 50], [0.3, 50.4]], paper), torus(2.75, 0.3, wood, { y: 40, rx: PI / 2 }, PI * 2, [6, 20]), cyl(0.95, 0.95, 28, '#d3b06c', { y: 48 }, 12), ...[56, 64, 72].map((y) => cyl(1.12, 1.12, 0.5, '#b08c4a', { y }, 12))))
  g.add(lean([-4.4, 9.6, -3], [5, 86, 3.4], cyl(0.4, 0.3, 6, '#8a8d93', {}, 10), pleat([[0.3, 5], [1.3, 6], [2.2, 28], [2.5, 48], [1.9, 53], [0.3, 53.4]], blue), cyl(0.6, 0.6, 14, '#8a8d93', { y: 52 }, 10), cappedTube([[0, 64, 0], [0, 71, 0], [1.4, 75, 0], [4.4, 76, 0], [6.4, 73, 0], [6.4, 70, 0]], 1, wood, { seg: 24, radial: 10 })))
  return g
}

// ---------- 曲面零件：里外两张网格面围成的实体，四条边各自封口（不和曲面平均法线） ----------

type Patch = (u: number, v: number) => V3
/** 外表面 out、里表面 inn（u、v 都是 0..1），nu × nv 格 */
function patchSolid(out: Patch, inn: Patch, nu: number, nv: number, color: string) {
  const pos: number[] = []
  const idx: number[] = []
  const sheet = (f: Patch, a: number, b: number, flip: boolean) => {
    const o = pos.length / 3
    for (const j of range(b + 1)) for (const i of range(a + 1)) pos.push(...f(i / a, j / b))
    for (const j of range(b)) for (const i of range(a)) {
      const [p, q, r, s] = [o + j * (a + 1) + i, o + j * (a + 1) + i + 1, o + (j + 1) * (a + 1) + i + 1, o + (j + 1) * (a + 1) + i]
      idx.push(...(flip ? [p, r, q, p, s, r] : [p, q, r, p, r, s]))
    }
  }
  const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  sheet(out, nu, nv, false)
  sheet(inn, nu, nv, true)
  for (const e of [0, 1]) {
    sheet((u, v) => mix(out(u, e), inn(u, e), v), nu, 1, e === 0)
    sheet((u, v) => mix(out(e, u), inn(e, u), v), nv, 1, e === 1)
  }
  // 绕向随调用方的坐标：体积为负就整个翻面
  let vol = 0
  const v3 = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
  for (let i = 0; i < idx.length; i += 3) vol += v3(idx[i]).dot(v3(idx[i + 1]).cross(v3(idx[i + 2])))
  if (vol < 0) idx.reverse()
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, color)
}
/** 弯腿：一串 [往外偏多少, 高度, 半径]（从上到下），沿 (dx, dz) 往外弯；两头封平 */
function bowLeg(pts: V3[], dx: number, dz: number, color: string, seg = 12) {
  const q = new THREE.CatmullRomCurve3(pts.map((k) => new THREE.Vector3(...k))).getPoints(pts.length * 2)
  const n = q.length - 1
  const ring = (k: number, u: number): V3 => {
    const c = q[k]
    return [dx * c.x + Math.cos(u * PI * 2) * c.z, c.y, dz * c.x + Math.sin(u * PI * 2) * c.z]
  }
  const pos: number[] = []
  const idx: number[] = []
  for (const k of range(n + 1)) for (const i of range(seg)) pos.push(...ring(k, i / seg))
  for (const k of range(n)) for (const i of range(seg)) {
    const [a, b] = [k * seg + i, k * seg + ((i + 1) % seg)]
    idx.push(a, b, b + seg, a, b + seg, a + seg)
  }
  for (const [k, up] of [[0, true], [n, false]] as const) {
    const o = pos.length / 3
    for (const i of range(seg)) pos.push(...ring(k, i / seg))
    for (const i of range(seg - 2)) idx.push(...(up ? [o, o + i + 2, o + i + 1] : [o, o + i + 1, o + i + 2]))
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, color)
}
/** 平面轮廓 [x, z] 的板：底面在 y，厚 t */
const topSlab = (pts: Poly, t: number, color: string, y: number, bevel = Math.min(0.6, t * 0.25)) => {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 })
  return mesh(geo.rotateX(-PI / 2).translate(0, y + bevel, 0), color)
}

// ---------- 鼓肚斗柜：柜身上段往外鼓、正面和两侧都是曲面，三只抽屉跟着鼓；大理石面，金色拉手、包脚和贝壳 ----------

const BO = { y0: 14, y1: 82, zb: -22, in: 34.6, core: 12.4, h: 86 }
/** 鼓出的程度（0..1）：高处最鼓，往下收 */
const BO_B: V2[] = [[0, 0], [0.2, 0.16], [0.4, 0.55], [0.6, 0.93], [0.72, 1], [0.86, 0.86], [1, 0.56]]
const boBulge = (y: number) => {
  const t = Math.min(1, Math.max(0, (y - BO.y0) / (BO.y1 - BO.y0)))
  const i = Math.max(1, BO_B.findIndex((q) => q[0] >= t))
  const [a, b] = [BO_B[i - 1], BO_B[i]]
  const k = (t - a[0]) / (b[0] - a[0])
  const s = k * k * (3 - 2 * k)
  return a[1] + (b[1] - a[1]) * (s * 0.45 + k * 0.55)
}
const boHw = (y: number) => 37 + 7 * boBulge(y)
const boZ = (x: number, y: number) => 14.6 + 6 * boBulge(y) + 1.2 * Math.cos((x / boHw(y)) * PI)
const BO_ROWS: V2[] = [[15.6, 37.2], [38.4, 59.4], [60.6, 79.4]]
function bombeChest(p: string[]) {
  const [body, marble, gold] = p
  const g = new THREE.Group()
  const inner = shade(body, 0.07)
  const dk = shade(body, -0.07)
  const Y = (v: number) => BO.y0 + v * (BO.y1 - BO.y0)
  // 两侧：外皮跟着鼓，里面是平的；前沿另有一条窄边夹着抽屉面板
  for (const s of [-1, 1]) {
    g.add(patchSolid((u, v) => [s * boHw(Y(v)), Y(v), BO.zb + 1.7 + u * (boZ(boHw(Y(v)), Y(v)) - 1.9 - BO.zb - 1.7)], (u, v) => [s * BO.in, Y(v), BO.zb + 1.7 + u * (boZ(boHw(Y(v)), Y(v)) - 1.9 - BO.zb - 1.7)], 6, 18, body))
    g.add(patchSolid((u, v) => [s * (boHw(Y(v)) - 2 + u * 2), Y(v), boZ(boHw(Y(v)), Y(v))], (u, v) => [s * (boHw(Y(v)) - 2 + u * 2), Y(v), boZ(boHw(Y(v)), Y(v)) - 2.4], 1, 18, body))
    // 前角的金色包线：沿着窄边的棱
    g.add(cappedTube(range(13).map((i): V3 => { const y = Y(0.02 + i * 0.08); return [s * (boHw(y) - 0.4), y, boZ(boHw(y), y) - 0.1] }), 0.7, gold, { seg: 24, radial: 8 }))
  }
  const sil = range(19).map((i): V2 => [boHw(Y(i / 18)) - 0.15, Y(i / 18)])
  g.add(faceSlab([...sil, ...[...sil].reverse().map(([x, y]): V2 => [-x, y])], 1.8, dk, BO.zb + 0.9, [], 0.2), ...[-13, 13].map((x) => rbox(2.4, 66, 0.8, dk, { x, y: 15, z: BO.zb - 0.2 }, 0.2)), ...[16, 77.6].map((y) => rbox(68, 2.4, 0.7, dk, { y, z: BO.zb - 0.2 }, 0.2)))
  // 横档：底、两道隔板、顶，前沿跟着鼓
  for (const [y, t] of [[14, 1.6], [37.3, 1], [59.5, 1], [79.6, 2.2]]) {
    const hw = boHw(y) - 1.9
    g.add(topSlab([[-BO.in - 0.2, BO.zb + 1.6], [BO.in + 0.2, BO.zb + 1.6], [BO.in + 0.2, 11], ...range(13).map((i): V2 => { const x = hw * (1 - i / 6); return [x, Math.min(boZ(x, y), boZ(x, y + t)) - 0.7] }), [-BO.in - 0.2, 11]], t, inner, y, 0))
  }
  // 抽屉：曲面面板后面补实到一个平面，再接方盒子
  for (const [y0, y1] of BO_ROWS) {
    const V = (v: number) => y0 + v * (y1 - y0)
    const X = (u: number, v: number) => (u * 2 - 1) * (boHw(V(v)) - 2.4)
    const face = patchSolid((u, v) => [X(u, v), V(v), boZ(X(u, v), V(v))], (u, v) => [X(u, v), V(v), boZ(X(u, v), V(v)) - 1.6], 14, 6, body)
    const core = patchSolid((u, v) => [(u * 2 - 1) * 33.6, y0 + 1.6 + v * (y1 - y0 - 4.6), boZ((u * 2 - 1) * 33.6, y0 + 1.6 + v * (y1 - y0 - 4.6)) - 1.2], (u, v) => [(u * 2 - 1) * 33.6, y0 + 1.6 + v * (y1 - y0 - 4.6), BO.core], 8, 3, inner)
    // 面板上一圈细金线、两只花叶拉手、正中锁孔花
    const [m, n] = [0.035, 0.12]
    const loop: V2[] = [...range(9).map((i): V2 => [m + (i / 8) * (1 - m * 2), n]), ...range(3).map((i): V2 => [1 - m, n + ((i + 1) / 4) * (1 - n * 2)]), ...range(9).map((i): V2 => [1 - m - (i / 8) * (1 - m * 2), 1 - n]), ...range(3).map((i): V2 => [m, 1 - n - ((i + 1) / 4) * (1 - n * 2)])]
    const line = cappedTube(loop.map(([u, v]): V3 => [X(u, v), V(v), boZ(X(u, v), V(v)) + 0.05]), 0.32, gold, { seg: 56, radial: 6, closed: true })
    const ym = (y0 + y1) / 2
    const slope = Math.atan2(boZ(0, ym + 2) - boZ(0, ym - 2), 4)
    const on = (x: number, ...q: THREE.Object3D[]) => at(x, ym, boZ(x, ym), at(0, 0, 0, ...q).rotateX(slope))
    const pull = (x: number) => on(x, ...[-1, 1].flatMap((s) => [ball(1.2, gold, { x: s * 4.4, y: 1 }, [1, 1.3, 0.45], [10, 8]), ball(0.7, gold, { x: s * 5.6, y: 2.4 }, [1, 1.4, 0.5], [8, 6])]), cappedTube([[-4.4, 1, 0.7], [-3.8, -1.2, 1], [0, -2.2, 1.1], [3.8, -1.2, 1], [4.4, 1, 0.7]], 0.42, gold, { seg: 18, radial: 6 }))
    g.add(drawerOf([face, core, line, pull(-19), pull(19), on(0, ball(1.5, gold, {}, [0.8, 1.4, 0.4], [10, 8]), ball(0.9, gold, { y: 2.2 }, [1.5, 0.8, 0.4], [8, 6]))], -BO.in, BO.in, y0, y1 - y0, BO.core + 0.2, 33, inner))
  }
  // 裙边 + 贝壳
  g.add(faceSlab(mirrorHalf([[0, 6.4], ...smooth([[5, 7.4], [10, 10.4], [20, 10], [28, 11.4], [34, 9]], 14), [35, 14.6], [0, 14.6]]), 1.8, body, 13.4))
  g.add(...range(5).map((i) => at(0, 8.4, 14.6, at(0, 0, 0, ball(1.1, gold, { y: 1.9 }, [0.75, 2, 0.6], [8, 6])).rotateZ((i - 2) * -0.55))), ball(1.1, gold, { y: 8.2, z: 14.8 }, undefined, [10, 8]))
  for (const s of [-1, 1]) g.add(sideSlab([[-20, 14.6], [13, 14.6], [13, 9.6], [6, 11.6], [-13, 11.6], [-20, 9.6]], 1.6, body, s * 35.6))
  // 脚：前面两只外撇的弯脚，后面两只短些；金色包脚
  for (const s of [-1, 1]) for (const [z, dz] of [[12.6, 0.75], [-18.6, -0.1]]) {
    const leg = bowLeg([[0, 15, 3.4], [1.2, 11, 3], [1, 6, 1.9], [1.6, 2.6, 1.5], [2.4, 0, 1.7]], s * 0.75, dz, body)
    leg.position.set(s * 35, 0, z)
    const shoe = bowLeg([[1.36, 3.4, 1.9], [1.8, 1.8, 1.95], [2.4, 0, 2.1]], s * 0.75, dz, gold)
    shoe.position.copy(leg.position)
    g.add(leg, shoe)
  }
  // 台面：前沿跟着正面起伏的大理石
  const edge = range(17).map((i): V2 => { const x = 45.6 * (1 - i / 8); return [x, 22.4 + 1.5 * Math.cos((x / 45.6) * PI) - 2.6 * (Math.abs(x) / 45.6) ** 6] })
  g.add(topSlab([[-45.6, -24], [45.6, -24], ...edge], 3.2, marble, BO.h - 3.2, 0.9), topSlab([[-43, -22], [43, -22], ...edge.map(([x, z]): V2 => [x * 0.943, z - 2.2])], 1, gold, 82, 0.2))
  return g
}
const BO_SURFS: SurfaceDef[] = BO_ROWS.map(([y0, y1]) => drawerLv(-BO.in, BO.in, y0, y1 - y0, BO.core + 0.2, 33))

// ---------- 弯腿茶几：花边轮廓的大理石面嵌在木框里，四条鹿腿、镂花裙边，腿间一副弯弯的十字枨 ----------

const CT = { w: 100, d: 66, h: 45 }
/** 花边长方：四角内收、四边中间外鼓 */
const cartouche = (hw: number, hd: number, n = 64): V2[] => range(n).map((i): V2 => {
  const a = (i / n) * PI * 2
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const k = (Math.abs(c) ** 3.6 + Math.abs(s) ** 3.6) ** (-1 / 3.6)
  const wob = 1 - 0.035 * (0.5 - 0.5 * Math.cos(a * 8))
  return [c * k * hw * wob, s * k * hd * wob]
})
function cabrioleCoffee(p: string[]) {
  const [wood, marble, gold] = p
  const g = new THREE.Group()
  g.add(topSlab(cartouche(CT.w / 2, CT.d / 2), 3.4, wood, CT.h - 3.8, 1), topSlab(cartouche(CT.w / 2 - 3.2, CT.d / 2 - 3.2), 1.4, marble, CT.h - 1.4, 0.3))
  g.add(cappedTube(cartouche(CT.w / 2 - 3, CT.d / 2 - 3, 48).map(([x, z]): V3 => [x, CT.h - 0.5, z]), 0.45, gold, { seg: 72, radial: 6, closed: true }))
  g.add(topSlab([[-37, -20], [37, -20], [37, 20], [-37, 20]], 2, shade(wood, -0.06), 39.4, 0.2))
  // 裙边：下沿花边 + 贝壳
  const skirt = (hw: number): V2[] => mirrorHalf([[0, 31.4], ...smooth([[3, 32], [7, 35], [hw * 0.5, 34], [hw * 0.8, 35.6], [hw, 33]], 14), [hw, 41.4], [0, 41.4]])
  const shell = (s: number) => [...range(5).map((i) => at(0, 33.6, s, at(0, 0, 0, ball(1, gold, { y: 1.8 }, [0.75, 1.9, 0.55], [8, 6])).rotateZ((i - 2) * -0.55))), ball(1, gold, { y: 33.4, z: s }, undefined, [10, 8])]
  for (const s of [-1, 1]) {
    g.add(faceSlab(skirt(38), 2, wood, s * 21.6), at(0, 0, 0, faceSlab(skirt(21), 2, wood, 38.4)).rotateY((s * PI) / 2))
    g.add(at(0, 0, 0, ...shell(22.8)).rotateY(s > 0 ? 0 : PI), at(0, 0, 0, ...shell(39.6)).rotateY((s * PI) / 2))
  }
  // 腿：膝部鼓、脚踝收、卷脚；膝上一片金叶
  const leg: V3[] = [[0, 41.6, 3.4], [2.4, 37, 3.8], [3.4, 31, 3.1], [2, 20, 1.9], [0, 9, 1.35], [0.6, 4, 1.5], [2.4, 1.4, 1.9], [3, 0, 1.6]]
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [dx, dz] = [sx * 0.76, sz * 0.65]
    const l = at(sx * 38, 0, sz * 21, bowLeg(leg, dx, dz, wood), ball(1.5, gold, { x: dx * 6.6, y: 34.6, z: dz * 6.6 }, [0.8, 1.9, 0.8], [10, 8]), ball(2, gold, { x: dx * 3, y: 1.5, z: dz * 3 }, [1, 0.74, 1], [12, 8]))
    g.add(l)
  }
  // 十字枨：四根弯档汇到正中的小花瓶座
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cappedTube([[sx * 38, 12, sz * 21], [sx * 28, 12.4, sz * 13], [sx * 16, 15.4, sz * 10], [sx * 6, 16.4, sz * 3], [0, 16, 0]], 1.1, wood, { seg: 24, radial: 8 }))
  g.add(cyl(3.6, 3, 1.6, wood, { y: 15.2 }, 20), lathe([[0.001, 0], [2.2, 0], [2.4, 0.8], [1.1, 2], [2, 4], [1.2, 5.6], [0.6, 6.6], [0.001, 7]], gold, 16).translateY(16.6), ball(1.6, gold, { y: 14.8 }, [1, 0.8, 1], [12, 8]))
  return g
}

// ---------- 包布屏风：三扇，顶上是贝壳形的拱，金线木框里两面都绷着条纹缎子，钉一圈泡钉 ----------

const PV = { w: 46, h: 172 }
function clothScreen(p: string[]) {
  const [wood, cloth, stripe, gold] = p
  const g = new THREE.Group()
  /** 右半边轮廓往里收 k */
  const topY = (x: number) => 156 + 9 * Math.cos((x / 22.6) * PI * 0.5) ** 0.8 + (Math.abs(x) < 9 ? 4.4 * Math.cos((x / 9) * PI * 0.5) ** 2 : 0)
  const out = (k: number): V2[] => {
    const hw = PV.w / 2 - 0.4 - k
    return mirrorHalf([[0, 9 + k], [hw * 0.5, 9 + k], [hw - 1, 9 + k], [hw, 10 + k], ...range(8).map((i): V2 => [hw, 28 + i * 16]), ...range(17).map((i): V2 => { const x = hw * (1 - i / 16); return [x, topY(Math.min(22.5, x * (22.6 / hw) * 0.995)) - k * 1.05] })])
  }
  const panel = () => {
    const q = at(0, 0, 0, faceSlab(out(0), 2.8, wood, 0, [out(3.6)], 0.5), faceSlab(out(3.4), 1.6, cloth, 0, [], 0.1), ...[-1, 1].map((k) => rbox(3.4, 9.6, 2.6, wood, { x: k * 20.6 }, 0.7)))
    for (const s of [-1, 1]) {
      // 缎子上的条纹：一宽两窄，顶端跟着拱走
      q.add(...[-12.4, 0, 12.4].map((x) => faceSlab([[x - 1.7, 13.2], [x + 1.7, 13.2], [x + 1.7, topY(x + 1.7) - 4.8], [x, topY(x) - 4.8], [x - 1.7, topY(x - 1.7) - 4.8]], 0.3, stripe, s * 0.86, [], 0)))
      q.add(bakeMeshes([-15.4, -9.4, -3, 3, 9.4, 15.4].map((x) => box(0.5, topY(x) - 18.4, 0.3, stripe, { x, y: 13.2, z: s * 0.86 })), stripe))
      q.add(cappedTube(out(3.9).filter((_, i) => i !== 0).map(([x, y]): V3 => [x, y, s * 1.3]), 0.4, gold, { seg: 84, radial: 5, closed: true }))
      q.add(...range(5).map((i) => at(0, 163.6, s * 1.4, at(0, 0, 0, ball(1.1, gold, { y: 2.2 }, [0.75, 2.2, 0.5], [8, 6])).rotateZ((i - 2) * -0.5))), ball(1.2, gold, { y: 163.4, z: s * 1.4 }, [1, 1, 0.7], [10, 8]))
    }
    return q
  }
  const a = 0.4
  const run = Math.cos(a) * (PV.w + 0.8)
  const rise = Math.sin(a) * (PV.w + 0.8)
  for (const i of [-1, 0, 1]) {
    const f = panel()
    f.position.x = i * run
    f.rotation.y = i === 0 ? -a : a
    g.add(f)
  }
  for (const s of [-1, 1]) for (const y of [26, 86, 140]) g.add(cyl(0.8, 0.8, 5, gold, { x: (s * run) / 2, y, z: (s * rise) / 2 }, 12), ...[-1, 1].map((k) => at((s * run) / 2, y, (s * rise) / 2, rbox(3.4, 4.2, 3.1, gold, { x: k * 2.2, y: 0.4 }, 0.2)).rotateY(k * s * a)))
  return g
}

// ---------- 花环地毯：波浪花边、正中椭圆花环，四角玫瑰；两头带流苏 ----------

/** 两头的流苏：一簇簇细绳 */
const fringe = (x0: number, d: number, len: number, color: string) => {
  const n = Math.floor(d / 2.6)
  const m = bakeMeshes([-1, 1].flatMap((s) => range(n).map((i) => box(len, 0.7, 1.3, color, { x: s * (x0 + len / 2 - 0.3 - (i % 3) * 0.25), z: -d / 2 + ((i + 0.5) * d) / n }))), color)
  m.castShadow = false
  return noOutline(m)
}
function garlandRug(p: string[]) {
  const [ground, border, rose, leafC] = p
  const g = new THREE.Group()
  g.add(rugSlab(190, 140, 1.8, border), fringe(95, 136, 5, shade(ground, 0.02)))
  g.add(woven(187, 137, `hh-garland-${p.join('')}`, (x, W, H) => {
    const u = W / 187
    x.fillStyle = border
    x.fillRect(0, 0, W, H)
    const [cx, cy] = [W / 2, H / 2]
    // 花边形的地：四边一个个小弧
    const scallop = (hw: number, hd: number, n: number, m: number, k: number) => {
      const pts: V2[] = []
      const side = (ax: number, ay: number, bx: number, by: number, c: number) => {
        for (const i of range(c)) for (const j of range(8)) {
          const t = (i + j / 8) / c
          const b = Math.sin((j / 8) * PI) * k
          const [dx, dy] = [bx - ax, by - ay]
          const l = Math.hypot(dx, dy)
          pts.push([ax + dx * t + (dy / l) * b, ay + dy * t - (dx / l) * b])
        }
      }
      side(-hw, -hd, hw, -hd, n)
      side(hw, -hd, hw, hd, m)
      side(hw, hd, -hw, hd, n)
      side(-hw, hd, -hw, -hd, m)
      x.beginPath()
      pts.forEach(([a, b], i) => (i ? x.lineTo(cx + a * u, cy + b * u) : x.moveTo(cx + a * u, cy + b * u)))
      x.closePath()
    }
    scallop(80, 55, 10, 7, 4)
    x.fillStyle = ground
    x.fill()
    x.strokeStyle = leafC
    x.lineWidth = 1 * u
    scallop(76, 51, 10, 7, 3.4)
    x.stroke()
    const bloom = (a: number, b: number, r: number) => {
      x.fillStyle = rose
      for (const i of range(6)) (x.beginPath(), x.arc(cx + (a + Math.cos((i / 6) * PI * 2) * r * 0.62) * u, cy + (b + Math.sin((i / 6) * PI * 2) * r * 0.62) * u, r * 0.52 * u, 0, PI * 2), x.fill())
      x.fillStyle = shade(rose, 0.14)
      x.beginPath()
      x.arc(cx + a * u, cy + b * u, r * 0.52 * u, 0, PI * 2)
      x.fill()
      x.strokeStyle = shade(rose, -0.16)
      x.lineWidth = 0.7 * u
      x.beginPath()
      x.arc(cx + a * u, cy + b * u, r * 0.28 * u, 0.4, 4.6)
      x.stroke()
    }
    const leafAt = (a: number, b: number, r: number, rot: number) => {
      x.fillStyle = leafC
      x.beginPath()
      x.ellipse(cx + a * u, cy + b * u, r * u, r * 0.42 * u, rot, 0, PI * 2)
      x.fill()
    }
    // 正中：椭圆花环 + 一朵大花
    const [ra, rb] = [40, 27]
    x.strokeStyle = leafC
    x.lineWidth = 1.2 * u
    x.beginPath()
    x.ellipse(cx, cy, ra * u, rb * u, 0, 0, PI * 2)
    x.stroke()
    for (const i of range(44)) {
      const a = (i / 44) * PI * 2
      leafAt(Math.cos(a) * (ra + (i % 2 ? 2.4 : -2.4)), Math.sin(a) * (rb + (i % 2 ? 2.4 : -2.4)), 3, Math.atan2(rb * Math.cos(a), -ra * Math.sin(a)) + (i % 2 ? 0.6 : -0.6))
    }
    for (const i of range(8)) bloom(Math.cos((i / 8) * PI * 2) * ra, Math.sin((i / 8) * PI * 2) * rb, i % 2 ? 3.4 : 4.6)
    for (const i of range(8)) leafAt(Math.cos((i / 8) * PI * 2 + 0.39) * 11, Math.sin((i / 8) * PI * 2 + 0.39) * 11, 4.4, (i / 8) * PI * 2 + 0.39)
    bloom(0, 0, 9)
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      for (const [a, b, r] of [[57, 41, 0.1], [69, 30, 1.2], [62, 27, 1.5], [49, 37, -0.2]]) leafAt(sx * a, sy * b, 5, sx * sy * r)
      bloom(sx * 66, sy * 40, 6.4)
      bloom(sx * 55, sy * 43, 3.6)
      bloom(sx * 69.4, sy * 28.6, 3.4)
    }
    // 毯边上一圈小花
    for (const [n, f] of [[14, (t: number): V2 => [-84 + t * 168, 63]], [9, (t: number): V2 => [88.6, -55 + t * 110]]] as [number, (t: number) => V2][]) for (const i of range(n)) for (const s of [-1, 1]) {
      const [a, b] = f(i / (n - 1))
      x.fillStyle = i % 2 ? rose : ground
      x.beginPath()
      x.arc(cx + s * a * u, cy + s * b * u, 1.5 * u, 0, PI * 2)
      x.fill()
    }
  }, 1.9))
  return g
}

// ---------- 旋木梳妆台：四条旋木腿、面板拼板加横档收头，后沿一道串珠板小搁架，两根旋木柱夹着拱顶镜 ----------

/** 旋木腿：下段车旋、上头接方块；h 为车旋段高，r 为最粗处 */
const turned = (h: number, r: number): V2[] => [[0.001, 0], [r * 0.55, 0], [r * 0.62, h * 0.03], [r * 0.5, h * 0.07], [r * 0.9, h * 0.16], [r * 0.66, h * 0.2], [r * 0.6, h * 0.24], [r * 0.8, h * 0.44], [r, h * 0.68], [r * 0.82, h * 0.8], [r * 0.58, h * 0.84], [r * 0.95, h * 0.88], [r * 0.6, h * 0.92], [r * 0.86, h * 0.96], [r * 0.86, h], [0.001, h]]
/** 串珠板：一条条窄板，缝里各一道圆棱；宽 w 高 h，正面在 z + 0.7 */
function beadboard(w: number, h: number, x: number, y: number, z: number, color: string, pitch = 6) {
  const n = Math.round(w / pitch)
  return at(x, y, z, rbox(w, h, 1, color, {}, 0.2), bakeMeshes(range(n - 1).map((i) => box(0.9, h - 0.4, 0.5, color, { x: -w / 2 + ((i + 1) * w) / n, y: 0.2, z: 0.6 })), shade(color, -0.08)))
}
const FVN = { w: 92, d: 46, top: 75, z: 19 }
const FVN_DR: [number, number][] = [[-36.8, -0.7], [0.7, 36.8]]
function farmVanity(p: string[]) {
  const [paint, wood, iron] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.06)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(lathe(turned(56.4, 3.3), paint, 18).translateX(sx * 40.4).translateZ(sz * 18.4), rbox(6.4, 16.4, 6.4, paint, { x: sx * 40.4, y: 56, z: sz * 18.4 }, 0.6))
  g.add(hollow(82, 15.2, 38, paint, { y: 57 }, 1.6, inner), rbox(1.4, 12.2, 35.6, paint, { y: 58.5, z: 0.8 }, 0.3))
  for (const [x0, x1] of FVN_DR) {
    const cx = (x0 + x1) / 2
    g.add(drawerOf([rbox(x1 - x0 - 0.4, 11.4, 1.4, paint, { x: cx, y: 58.9, z: 19.4 }, 0.5), rbox(x1 - x0 - 5, 7.4, 0.5, shade(paint, -0.05), { x: cx, y: 60.9, z: 20.1 }, 0.2), ...[-9, 9].flatMap((k) => [cylZ(0.6, 1.2, iron, cx + k, 64.6, 20.7, 10), ball(1.3, wood, { x: cx + k, y: 64.6, z: 21.5 }, [1, 1, 0.75], [12, 8])])], x0, x1, 58.6, 11.9, FVN.z - 0.3, 34, inner))
  }
  // 台面：三块拼板 + 两头横档
  for (const i of [-1, 0, 1]) g.add(rbox(80.4, 3, 15.2, i ? wood : shade(wood, -0.04), { y: 72, z: i * 15.33 }, 0.5))
  for (const s of [-1, 1]) g.add(rbox(6, 3, FVN.d, shade(wood, -0.03), { x: s * 43, y: 72 }, 0.6))
  // 后沿：串珠板 + 窄搁架，两头牛腿托着
  g.add(beadboard(84, 14, 0, 74.8, -20.6, paint), rbox(86, 2, 9, wood, { y: 88.4, z: -18.2 }, 0.5), rbox(84, 14, 0.8, shade(paint, -0.05), { y: 74.8, z: -21.4 }, 0.2))
  for (const s of [-1, 1]) g.add(sideSlab([[-20.4, 75], [-19, 75], ...smooth([[-18.6, 79], [-17.4, 82.4], [-14.8, 85], [-14.4, 88.6]], 10), [-20.4, 88.6]], 2, paint, s * 39))
  // 镜子：旋木柱、铁转轴、拱顶镜框，背面拼板
  const zm = -17.4
  for (const s of [-1, 1]) {
    g.add(cyl(2.6, 3, 1.6, wood, { x: s * 25, y: 90.2, z: zm }, 18), lathe([[0.001, 0], [1.7, 0], [1.2, 2], [2, 5], [1.3, 8], [1.6, 16], [1.9, 21], [1.9, 26], [1.4, 30], [1.7, 42], [1.2, 46], [2.1, 49], [1.4, 51], [1.9, 53.4], [0.001, 55.4]], wood, 16).translateX(s * 25).translateY(91).translateZ(zm))
    g.add(cylX(0.7, 3.4, iron, s * 22.6, 114, zm, 12), cylX(1.5, 1, iron, s * 27.2, 114, zm, 16))
  }
  const arch = (hw: number, y0: number, y1: number, rise: number): V2[] => mirrorHalf([[0, y0], [hw, y0], ...range(13).map((i): V2 => { const x = hw * (1 - i / 12); return [x, y1 + rise * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2))] })])
  g.add(faceSlab(arch(21.6, 92, 134, 12), 2.6, paint, zm, [arch(17.8, 95.8, 134, 8.4)], 0.5), looking(arch(18.2, 95.4, 134, 8.8), zm + 0.4), faceSlab(arch(18.4, 95.2, 134, 9), 0.8, wood, zm - 0.6, [], 0.1))
  g.add(...[-1, 1].map((s) => rbox(30, 2.6, 0.7, wood, { y: s > 0 ? 126 : 100, z: zm - 1.2 }, 0.2)))
  return g
}
const FVN_SURFS: SurfaceDef[] = FVN_DR.map(([x0, x1]) => drawerLv(x0, x1, 58.6, 11.9, FVN.z - 0.3, 34))

// ---------- 谷仓门鞋柜：左边一扇交叉斜撑的谷仓门吊在铁轨上，右边三格敞着；打开时门滑到右边 ----------

const BS = { w: 84, d: 37, h: 95, zb: -18, zf: 13, base: 10, sh: [32.4, 54.8] }
function barnShoe(p: string[]) {
  const [paint, wood, iron] = p
  const g = new THREE.Group()
  const inner = shade(paint, -0.05)
  const zc = (BS.zb + BS.zf) / 2
  const D = BS.zf - BS.zb
  // 底座：前面拱形开口，左右各一块落地板
  g.add(faceSlab([[-40, 0], [-33, 0], ...smooth([[-32, 3], [-28, 6], [-20, 6.8], [20, 6.8], [28, 6], [32, 3]], 14), [33, 0], [40, 0], [40, 10.4], [-40, 10.4]], 1.8, paint, BS.zf - 1))
  for (const s of [-1, 1]) g.add(sideSlab([[BS.zb, 0], [BS.zb + 6, 0], [BS.zb + 7.4, 6], [BS.zf - 8.4, 6], [BS.zf - 7, 0], [BS.zf - 0.2, 0], [BS.zf - 0.2, 10.4], [BS.zb, 10.4]], 1.8, paint, s * 39.1))
  g.add(hollow(80, 82, D, paint, { y: BS.base, z: zc }, 1.8, inner), rbox(2, 78.8, D - 2, paint, { y: BS.base + 1.6, z: zc + 0.9 }, 0.3))
  for (const y of BS.sh) for (const s of [-1, 1]) g.add(rbox(37.8, 1.6, D - 2.4, wood, { x: s * 19.8, y: y - 1.6, z: zc + 0.6 }, 0.3))
  // 背面：竖拼板的缝 + 两道横撑；侧面串珠板
  g.add(...[-28, -14, 0, 14, 28].map((x) => rbox(0.8, 78, 0.5, shade(paint, -0.12), { x, y: 12, z: BS.zb - 0.1 }, 0.1)))
  for (const s of [-1, 1]) g.add(beadboard(26, 76, s * 39.9, 13, zc, paint, 5.2).rotateY((s * PI) / 2))
  // 门楣 + 铁轨：轨道用四只垫块架在门楣前面
  g.add(rbox(80, 9, 1, paint, { y: 83, z: BS.zf + 0.4 }, 0.3), rbox(80, 2.4, 0.6, iron, { y: 85.6, z: 15.2 }, 0.2))
  for (const x of [-37, -13, 13, 37]) g.add(cylZ(0.9, 1.6, iron, x, 86.8, 14.4, 12), cylZ(1, 0.4, shade(iron, 0.12), x, 86.8, 15.6, 6))
  for (const s of [-1, 1]) g.add(rbox(1.4, 4.4, 1.2, iron, { x: s * 40.4, y: 84.6, z: 15.2 }, 0.3))
  // 台面：两块厚板
  for (const s of [-1, 1]) g.add(rbox(BS.w, 3, BS.d / 2 - 0.05, s > 0 ? wood : shade(wood, -0.04), { y: BS.h - 3, z: (s * BS.d) / 4 }, 0.6))
  // 谷仓门：五条竖板、四边框、一道交叉斜撑，吊带扣在滚轮上
  const [cx, w, y0, h] = [-20.4, 38.4, 11.6, 70.6]
  const door: THREE.Object3D[] = [
    ...range(5).map((i) => rbox(w / 5 - 0.12, h, 1, i % 2 ? wood : shade(wood, -0.04), { x: cx - w / 2 + (i + 0.5) * (w / 5), y: y0, z: 14.6 }, 0.2)),
    ...[-1, 1].map((s) => rbox(4.4, h, 1, wood, { x: cx + s * (w / 2 - 2.2), y: y0, z: 15.5 }, 0.3)),
    ...[0, h / 2 - 2.2, h - 4.4].map((y) => rbox(w - 8.6, 4.4, 1, wood, { x: cx, y: y0 + y, z: 15.5 }, 0.3)),
  ]
  for (const [a, b] of [[y0 + 4.6, y0 + h / 2 - 2.4], [y0 + h / 2 + 2.4, y0 + h - 4.6]]) {
    const q = faceSlab([[cx - w / 2 + 4.4, a], [cx - w / 2 + 9.4, a], [cx + w / 2 - 4.4, b], [cx + w / 2 - 9.4, b]], 0.8, shade(wood, 0.04), 15.4, [], 0.15)
    door.push(q)
  }
  for (const s of [-1, 1]) {
    const x = cx + s * 12.4
    door.push(rbox(3, 17.4, 0.5, iron, { x, y: 74, z: 16.2 }, 0.15), cylZ(1.9, 0.8, iron, x, 89.8, 15.2, 20), cylZ(0.7, 1.6, shade(iron, 0.12), x, 89.8, 15.8, 10), ...[77, 80.6].map((y) => cylZ(0.6, 0.4, shade(iron, 0.14), x, y, 16.55, 8)))
  }
  door.push(cappedTube([[cx + 17, 41, 16], [cx + 17, 41.6, 17.2], [cx + 17, 52.4, 17.2], [cx + 17, 53, 16]], 0.55, iron, { seg: 16, radial: 8 }))
  g.add(slideDoor(door, 40.8))
  return g
}
const BS_SURFS: SurfaceDef[] = [
  [BS.base + 1.8, 18.6],
  [BS.sh[0], 20.4],
  [BS.sh[1], 27.6],
].flatMap(([y, h]): SurfaceDef[] => [
  { y, h, inside: true, shape: [rectPoly(-37.6, -15.8, -1.6, 12)] },
  { y, h, shape: [rectPoly(1.6, -15.8, 37.6, 12)] },
])

// ---------- 旧窗格穿衣镜：拱顶老窗框改的镜子，窗棂分成八格，架在两只拱脚的旋木立柱之间，背面拼板加斜撑 ----------

function windowMirror(p: string[]) {
  const [paint, wood, iron] = p
  const g = new THREE.Group()
  for (const s of [-1, 1]) {
    const x = s * 24
    g.add(sideSlab([[-21, 0], [-15, 0], ...smooth([[-14, 1.6], [-8, 4], [0, 4.8], [8, 4], [14, 1.6]], 12), [15, 0], [21, 0], [21, 2.4], ...smooth([[19, 5], [10, 8], [4, 10.6], [-4, 10.6], [-10, 8], [-19, 5]], 16), [-21, 2.4]], 4, wood, x, { bevel: 0.6 }))
    g.add(rbox(4.6, 20, 4.6, wood, { x, y: 9.4 }, 0.6), lathe([[0.001, 0], [2, 0], [1.4, 3], [2.2, 8], [1.6, 13], [1.8, 40], [2.1, 56], [1.8, 74], [1.5, 100], [2.2, 105], [1.4, 109], [2.2, 113], [1.7, 116.6], [2.3, 119], [0.001, 122]], wood, 16).translateX(x).translateY(29))
    g.add(cylX(0.8, 4.2, iron, s * 20.8, 92, 0, 12), cylX(1.7, 1, iron, s * 26.4, 92, 0, 16))
  }
  g.add(rbox(44, 5, 2.4, wood, { y: 15 }, 0.5))
  const W = 19.6
  const topY = (x: number, k = 0) => 148 - k + 14 * Math.sqrt(Math.max(0, 1 - (x / (W - k * 0.7)) ** 2)) - k * 0.2
  const o = (k: number): V2[] => { const hw = W - k; return mirrorHalf([[0, 27 + k], [hw, 27 + k], [hw, 148 - k], ...range(12).map((i): V2 => { const x = hw * Math.cos(((i + 1) / 12) * (PI / 2)); return [x, 148 - k + (14 - k * 0.1) * Math.sin(((i + 1) / 12) * (PI / 2))] })]) }
  g.add(faceSlab(o(0), 3.4, paint, 0, [o(4)], 0.5), looking(o(3.6), 0.4), faceSlab(o(3.5), 1, wood, -0.5, [], 0.1))
  // 窗棂：一竖三横，压在镜面前
  g.add(rbox(1.8, topY(0, 4) - 30.4, 1, paint, { y: 30.6, z: 0.95 }, 0.25), ...[60, 90, 120, 146].map((y) => rbox((W - 3.8) * 2, 1.8, 0.9, paint, { y, z: 0.92 }, 0.25)))
  // 背面：两道横撑、一根斜撑、窗扣
  g.add(...[46, 134].map((y) => rbox(33, 4, 0.8, wood, { y, z: -1.25 }, 0.2)), faceSlab([[-15.6, 50.2], [-10.6, 50.2], [15.6, 133.8], [10.6, 133.8]], 0.7, wood, -1.25, [], 0.1))
  g.add(rbox(2.4, 6, 0.5, iron, { x: 17.6, y: 88, z: 1.8 }, 0.2), cylZ(0.8, 1.2, iron, 17.6, 91, 2.2, 10))
  return g
}

// ---------- 尖桩栅栏儿童床：床头床尾是一排高低起伏的尖桩，正中一块刻着心形洞；两侧矮挡板留出上下床的口 ----------

const PK = { w: 104, l: 206, h: 104, x: 47.9, z: 98.9 }
function picketBed(p: string[]) {
  const [paint, cover, wood] = p
  const g = new THREE.Group()
  const picket = (w: number, h: number): V2[] => [[-w / 2, 0], [w / 2, 0], [w / 2, h - w * 0.62], [w * 0.3, h - w * 0.28], [0, h], [-w * 0.3, h - w * 0.28], [-w / 2, h - w * 0.62]]
  const post = (x: number, z: number, h: number) => g.add(rbox(7, h - 8, 7, paint, { x, z }, 1), rbox(8.2, 1.8, 8.2, paint, { x, y: h - 8.8, z }, 0.6), ball(3.6, paint, { x, y: h - 3.6, z }, undefined, [18, 12]))
  const heart = (cy: number, k: number): V2[] => range(28).map((i): V2 => { const a = (i / 28) * PI * 2; return [Math.sin(a) ** 3 * 16 * k, cy + (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * k] })
  for (const [s, hp, lo, hi] of [[-1, PK.h, 78, 98], [1, 74, 50, 66]] as const) {
    for (const sx of [-1, 1]) post(sx * PK.x, s * PK.z, hp)
    const z = s * PK.z
    for (const [i, k] of [-3, -2, -1, 0, 1, 2, 3].entries()) {
      const w = k ? 9.4 : 16.4
      const x = k ? Math.sign(k) * (13.6 + (Math.abs(k) - 1) * 11.6 + 1.4) : 0
      const h = lo + (hi - lo) * Math.cos((x / 46) * (PI / 2)) - 14
      g.add(at(x, 14, z + s * 0.9, faceSlab(picket(w, h), 1.8, i % 2 ? paint : shade(paint, -0.015), 0, k ? [] : [heart(h - 19, 0.32)], 0.35)))
    }
    for (const y of [22, lo - 10]) g.add(rbox(PK.x * 2 - 6, 7, 2.4, paint, { y, z: z - s * 1.1 }, 0.6))
  }
  // 两侧：床沿板；靠床头一段挡板三根小尖桩
  for (const s of [-1, 1]) {
    g.add(rbox(3, 13, PK.z * 2 - 6, paint, { x: s * PK.x, y: 20 }, 0.7))
    for (const i of range(5)) g.add(at(s * (PK.x + 0.1), 22, -90 + i * 13.4, at(0, 0, 0, faceSlab(picket(8.4, 38 - (i === 4 ? 6 : 0)), 1.6, paint, 0, [], 0.3)).rotateY(PI / 2)).translateX(-s * 2.2))
    g.add(rbox(2.2, 4.4, 66, paint, { x: s * (PK.x - 0.2), y: 48, z: -63.6 }, 0.5))
  }
  g.add(...range(9).map((i) => rbox(PK.x * 2 - 2, 2, 8, wood, { y: 26, z: -88 + i * 22 }, 0.3)))
  kidLinen(g, { mw: 87, ml: 190, mh: 14, y: 27.9, z0: -96, cover, seed: 7 })
  return g
}

// ---------- 旋木腿圆茶几：五块厚板拼的圆面、四条胖胖的旋木腿，下面一层圆隔板 ----------

const PC = { r: 43, h: 46, sr: 31, sy: 13.4 }
/** 圆面切成 n 条长板（缝 0.25） */
function roundPlanks(r: number, n: number, t: number, y: number, color: string) {
  return range(n).map((i) => {
    const [z0, z1] = [-r + (i * 2 * r) / n + 0.12, -r + ((i + 1) * 2 * r) / n - 0.12]
    const xs = range(9).map((k) => z0 + ((z1 - z0) * k) / 8)
    const X = (z: number) => Math.sqrt(Math.max(0.4, r * r - z * z))
    return topSlab([...xs.map((z): V2 => [X(z), z]), ...[...xs].reverse().map((z): V2 => [-X(z), z])], t, shade(color, [0, -0.04, 0.025, -0.02, 0.01][i % 5]), y, 0.35)
  })
}
function plankCoffee(p: string[]) {
  const [wood, paint, iron] = p
  const g = new THREE.Group()
  g.add(...roundPlanks(PC.r, 5, 4, PC.h - 4, wood), cyl(PC.r - 2.4, PC.r - 2.4, 1.2, shade(wood, -0.08), { y: PC.h - 4.8 }, 48))
  // 望板：方框 + 四角铁件
  for (const s of [-1, 1]) g.add(rbox(44, 7, 2.2, paint, { y: 34.6, z: s * 21.6 }, 0.5), rbox(2.2, 7, 44, paint, { x: s * 21.6, y: 34.6 }, 0.5))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [sx * 21.6, sz * 21.6]
    g.add(rbox(7.4, 9, 7.4, paint, { x, y: 32.8, z }, 0.7), lathe([[0.001, 0], [2.2, 0], [2.7, 1.4], [2, 3], [3.4, 6], [3.4, 9], [2.4, 10.4], [3.6, 12], [3.6, 14.4], [2.4, 16], [3.9, 20], [4.3, 24], [3.4, 28.6], [2.2, 30], [3.5, 31.6], [3.5, 33], [0.001, 33]], paint, 20).translateX(x).translateZ(z))
  }
  g.add(...roundPlanks(PC.sr, 5, 1.8, PC.sy - 1.8, wood))
  for (const s of [-1, 1]) g.add(rbox(44, 2, 3, paint, { y: PC.sy - 3.6, z: s * 21.6 }, 0.4))
  for (const s of [-1, 1]) g.add(rbox(3, 1.6, 42, paint, { x: s * 13, y: PC.sy - 3.3 }, 0.3))
  for (const s of [-1, 1]) for (const x of [-9, 9]) g.add(cylZ(0.9, 0.5, iron, x, 38, s * 22.8, 12))
  return g
}

// ---------- 谷仓星地毯：两排三列的八角星拼布图案，两头短流苏 ----------

function barnStarRug(p: string[]) {
  const [ground, a, b] = p
  const g = new THREE.Group()
  g.add(rugSlab(190, 140, 1.8, a), fringe(95, 136, 5, ground))
  g.add(woven(187, 137, `hh-star-${p.join('')}`, (x, W, H) => {
    const u = W / 187
    x.fillStyle = a
    x.fillRect(0, 0, W, H)
    x.fillStyle = ground
    x.fillRect(5 * u, 5 * u, W - 10 * u, H - 10 * u)
    const tri = (c: string, ...q: V2[]) => {
      x.fillStyle = c
      x.beginPath()
      q.forEach(([px, py], i) => (i ? x.lineTo(px * u, py * u) : x.moveTo(px * u, py * u)))
      x.closePath()
      x.fill()
    }
    // 边：一圈小三角
    for (const i of range(29)) for (const s of [0, 1]) tri(b, [7 + i * 6, s ? 130 : 7], [12 + i * 6, s ? 130 : 7], [9.5 + i * 6, s ? 125.4 : 11.6])
    for (const i of range(20)) for (const s of [0, 1]) tri(b, [s ? 180 : 7, 10 + i * 6], [s ? 180 : 7, 15 + i * 6], [s ? 175.4 : 11.6, 12.5 + i * 6])
    const L = 50
    for (const i of range(3)) for (const j of range(2)) {
      const [cx, cy] = [93.5 + (i - 1) * 53, 68.5 + (j - 0.5) * 53]
      const [m, n] = (i + j) % 2 ? [b, a] : [a, b]
      x.fillStyle = shade(ground, -0.05)
      x.fillRect((cx - L / 2) * u, (cy - L / 2) * u, L * u, L * u)
      // 八个角：每个角两色各半
      for (const k of range(8)) {
        const t = (k / 8) * PI * 2
        const [R, r] = [k % 2 ? 23.4 : 23.4, 11.6]
        const at2 = (q: number, l: number): V2 => [cx + Math.sin(q) * l, cy - Math.cos(q) * l]
        tri(m, [cx, cy], at2(t - PI / 8, r), at2(t, R))
        tri(n, [cx, cy], at2(t, R), at2(t + PI / 8, r))
      }
    }
  }, 1.9))
  return g
}

// ---------- 素材表 ----------

const WOODS: Pal[] = [
  ['chinese', [CN.rosewood, '#532b1f', CN.brass]],
  ['chinese', ['#a5653f', CN.rosewood, CN.brass]],
  ['chinese', [CN.walnut, '#473026', CN.brass]],
  ['chinese', ['#b98a5a', '#8f6238', '#8c7a4c']],
]
const FRET_PALS: Pal[] = [
  ['chinese', ['#3d4f63', CN.ivory, '#dcd3bf']],
  ['chinese', ['#8c2f28', '#f0dfba', '#d6b27e']],
  ['chinese', [CN.jade, CN.ivory, '#dfe3d2']],
  ['chinese', ['#5a4538', '#d9c19a', '#cdb795']],
]
const CLOUD_PALS: Pal[] = [...WOODS, ['chinese', [CN.lacquer, '#7a2620', CN.brass]]]
const MOON_PALS: Pal[] = [
  ['chinese', ['#a5653f', CN.rosewood, CN.celadon]],
  ['chinese', ['#c99a66', '#a06a3e', '#d98a78']],
  ['chinese', [CN.rosewood, '#532b1f', '#e2c98f']],
  ['japanese', [J.hinoki, J.wood, J.ai]],
]
const JAR_PALS: Pal[] = [
  ['chinese', ['#f1f3f0', '#2f4f8a', CN.rosewood, CN.lacquer]],
  ['chinese', ['#f3efe4', '#a8382c', CN.walnut, '#d9b45a']],
  ['chinese', [CN.celadon, '#5e7f72', '#a5653f', CN.ivory]],
  ['modern', [M.white, M.char, M.walnut, M.gray]],
]

const BOMBE_PALS: Pal[] = [
  ['classic', ['#7a4a30', '#ece5da', CL.gold]],
  ['classic', [CL.ivory, '#d9cfc2', CL.gold]],
  ['classic', [CL.blue, '#f1ece4', CL.gold]],
  ['classic', ['#39332f', '#e6ddd0', CL.gold]],
]
const CABRIOLE_PALS: Pal[] = [
  ['classic', [CL.ivory, '#d8d3cb', CL.gold]],
  ['classic', ['#7a4a30', '#ece5da', CL.gold]],
  ['classic', [CL.sage, '#f1ece4', CL.gold]],
  ['classic', [CL.gold, '#4c5a50', '#e6cf96']],
]
const CLOTH_PALS: Pal[] = [
  ['classic', [CL.ivory, CL.blue, '#c3d0dc', CL.gold]],
  ['classic', ['#7a4a30', CL.wine, '#a3505c', CL.gold]],
  ['classic', [CL.gold, CL.sage, '#d3dac6', '#e6cf96']],
  ['classic', [CL.walnut, CL.cream, '#cda9a0', CL.gold]],
]
const GARLAND_PALS: Pal[] = [
  ['classic', [CL.ivory, CL.blue, '#c98f92', '#8a9a78']],
  ['classic', [CL.cream, CL.wine, '#b8525e', '#7d8a62']],
  ['classic', [CL.ivory, CL.sage, '#d3a08c', '#6f8264']],
  ['classic', ['#e6dccb', CL.navy, CL.gold, '#8392a8']],
]

const FARM_PALS: Pal[] = [
  ['farmhouse', [F.white, F.oak, F.iron]],
  ['farmhouse', [F.sage, F.oak, F.iron]],
  ['farmhouse', [F.navy, '#a97a4c', '#8d8f90']],
  ['farmhouse', [F.butter, '#9c7145', F.iron]],
]
const BARN_PALS: Pal[] = [
  ['farmhouse', [F.white, F.oak, F.iron]],
  ['farmhouse', [F.barn, '#e6dccb', F.iron]],
  ['farmhouse', [F.navy, '#a97a4c', F.iron]],
  ['farmhouse', ['#7d7265', '#b9a78f', F.iron]],
]
const PICKET_PALS: Pal[] = [
  ['farmhouse', [F.white, F.sage, F.oak]],
  ['farmhouse', [F.navy, F.linen, F.oak]],
  ['farmhouse', [F.butter, '#c0705f', F.oak]],
  ['nordic', [N.white, N.blue, N.oak]],
]
const PLANK_PALS: Pal[] = [
  ['farmhouse', [F.oak, F.white, F.iron]],
  ['farmhouse', ['#a97a4c', F.sage, F.iron]],
  ['farmhouse', ['#8b6a4a', '#6f5238', F.iron]],
  ['farmhouse', [F.oak, F.navy, '#8d8f90']],
]
const STAR_PALS: Pal[] = [
  ['farmhouse', [F.linen, F.navy, F.barn]],
  ['farmhouse', [F.white, F.sage, '#c99a4e']],
  ['farmhouse', [F.butter, F.barn, F.iron]],
  ['farmhouse', [F.linen, '#7d7265', F.oak]],
]

export const HERITAGE_HOMES: AssetDef[] = [
  define('hh-moon-vanity', '月镜妆台', 'bedroom', [YV.w, YV.d, 150.5], WOODS, moonVanity, {
    type: 'vanity',
    tags: ['hobby:beauty'],
    mats: ['wood', 'wood', 'metal'],
    surface: YV.top,
    surfaceShape: [rectPoly(-43, -2, 43, 21.6)],
    surfaces: YV_SURFS,
    openable: true,
  }),
  define('hh-screen-mirror', '插屏穿衣镜', 'bedroom', [51.6, 44, 166.4], WOODS, screenMirror, { type: 'floor-mirror', tags: ['mirror', 'hobby:beauty'], mats: ['wood', 'wood', 'metal'] }),
  define('hh-fret-rug', '回纹地毯', 'living', [200, 140, 2], FRET_PALS, fretRug, { type: 'rug', mats: ['fabric', 'fabric', 'fabric'], surface: 1.9 }),
  define('hh-cloud-stand', '云头衣帽架', 'entrance', [47.6, 47.6, YJ.h], CLOUD_PALS, cloudStand, {
    type: 'coat-rack',
    tags: ['multi-ok'],
    mats: ['wood', 'wood', 'metal'],
    surfaces: [
      { y: YJ.y + 1.8, kind: 'hook', h: YJ.y - 44, shape: hookRing([0, PI], YJ.r) },
      { y: YJ.y - 3.2, kind: 'hook', h: YJ.y - 49, shape: hookRing([PI / 2, -PI / 2], YJ.r) },
    ],
  }),
  fronted(0.7, 'hh-lattice-shoe', '直棂鞋柜', 'entrance', [ZL.w, ZL.d, ZL.h], WOODS, latticeShoe, {
    type: 'shoe-storage',
    tags: ['cabinet', 'multi-ok'],
    mats: ['wood', 'wood', 'metal'],
    surface: ZL.h,
    surfaceShape: [rectPoly(-39.6, -17.4, 39.6, 17.4)],
    surfaces: ZL_SURFS,
    openable: true,
  }),
  define('hh-moon-bed', '月洞门儿童床', 'kids', [YD.w, YD.l, YD.h], MOON_PALS, moonBed, { type: 'kid-bed', tags: ['bed', 'for-kids'], mats: ['wood', 'wood', 'fabric'] }),
  define('hh-qinghua-jar', '青花伞缸', 'entrance', [26.4, 26.4, 85.3], JAR_PALS, fitBuild(qinghuaJar), { type: 'umbrella-stand', tags: ['decor'], mats: ['ceramic', 'ceramic', 'wood', 'paper'] }),
  define('hh-bombe-chest', '鼓肚斗柜', 'bedroom', [91.2, 47.9, BO.h], BOMBE_PALS, bombeChest, {
    type: 'dresser',
    tags: ['cabinet'],
    mats: ['wood', 'stone', 'metal'],
    surface: BO.h,
    surfaceShape: [rectPoly(-43, -22.6, 43, 18.6)],
    surfaces: BO_SURFS,
    openable: true,
  }),
  define('hh-cabriole-coffee', '弯腿茶几', 'living', [CT.w, CT.d, CT.h], CABRIOLE_PALS, cabrioleCoffee, { type: 'coffee-table', tags: ['curio-ok'], mats: ['wood', 'stone', 'metal'], surface: CT.h, surfaceShape: [cartouche(CT.w / 2 - 4, CT.d / 2 - 4, 32)] }),
  define('hh-cloth-screen', '包布屏风', 'living', [128.5, 20.5, 169.4], CLOTH_PALS, fitBuild(clothScreen), { type: 'partition', mats: ['wood', 'fabric', 'fabric', 'metal'] }),
  define('hh-garland-rug', '花环地毯', 'living', [199.4, 140, 2], GARLAND_PALS, garlandRug, { type: 'rug', mats: ['fabric', 'fabric', 'fabric', 'fabric'], surface: 1.9 }),
  define('hh-farm-vanity', '旋木梳妆台', 'bedroom', [FVN.w, FVN.d, 146.4], FARM_PALS, farmVanity, {
    type: 'vanity',
    tags: ['hobby:beauty'],
    mats: ['paint', 'wood', 'metal'],
    surface: FVN.top,
    surfaceShape: [rectPoly(-44, -12.8, 44, 21.6)],
    surfaces: FVN_SURFS,
    openable: true,
  }),
  define('hh-barn-shoe', '谷仓门鞋柜', 'entrance', [BS.w, BS.d, BS.h], BARN_PALS, barnShoe, {
    type: 'shoe-storage',
    tags: ['cabinet', 'multi-ok'],
    mats: ['paint', 'wood', 'metal'],
    surface: BS.h,
    surfaceShape: [rectPoly(-40.6, -17.4, 40.6, 17.4)],
    surfaces: BS_SURFS,
    openable: true,
  }),
  define('hh-window-mirror', '旧窗格穿衣镜', 'bedroom', [53.8, 42, 162], FARM_PALS, windowMirror, { type: 'floor-mirror', tags: ['mirror', 'hobby:beauty'], mats: ['paint', 'wood', 'metal'] }),
  define('hh-picket-bed', '尖桩栅栏儿童床', 'kids', [PK.w, PK.l, PK.h], PICKET_PALS, picketBed, { type: 'kid-bed', tags: ['bed', 'for-kids'], mats: ['paint', 'fabric', 'wood'] }),
  define('hh-plank-coffee', '旋木腿圆茶几', 'living', [86, 86, PC.h], PLANK_PALS, plankCoffee, {
    type: 'coffee-table',
    tags: ['curio-ok'],
    mats: ['wood', 'paint', 'metal'],
    surface: PC.h,
    surfaceShape: [ellipsePoly(PC.r - 1.4)],
    surfaces: [{ y: PC.sy, h: 18.8, shape: [rectPoly(-17, -17, 17, 17)] }],
  }),
  define('hh-barnstar-rug', '谷仓星地毯', 'living', [199.4, 140, 2], STAR_PALS, barnStarRug, { type: 'rug', mats: ['fabric', 'fabric', 'fabric'], surface: 1.9 }),
]
