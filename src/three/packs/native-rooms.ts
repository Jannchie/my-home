// 新中式、欧式古典、美式乡村的儿童书桌椅和收纳箱（nr- 前缀）：小孩房和衣帽间以前只能借北欧、现代的款。
// 占地和默认款（kid-desk、kid-chair、closet-ok 的收纳箱）接近，一键布置换得进来。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, rbox, shade, torus } from '../toon'
import { paintMat, paintOn, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { drawerLv, drawerOf, hollow } from '../cabinetKit'
import { PI, UP, at, bakeMeshes, cappedTube, cornerRing, cylX, cylZ, dist, ellipseRing, faceSlab, fitBuild, lathe, mesh, mirrorHalf, noOutline, outlineSlab, range, rod3, sideSlab, smooth, softLoft, taperRod3, tube, turn, type V2, type V3 } from '../geo'
import { bough, dotAt, inCm, leaf, peony, through, type Bloom, type Ctx } from '../brush'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, define, type Pal } from '../packkit'

const metal = <T extends THREE.Object3D>(o: T) => tagMat(o, 'metal')
const cloth = <T extends THREE.Object3D>(o: T) => tagMat(o, 'fabric')
const wooden = <T extends THREE.Object3D>(o: T) => tagMat(o, 'wood')

/** 弯腿：一圈圈圆角方截面 [x, y, z, 半宽] 从下往上蒙起来，中心可以左右前后挪 */
function limb(rings: [number, number, number, number][], color: string, e = 2.8, seg = 14) {
  const pos: number[] = []
  const idx: number[] = []
  for (const [x, y, z, r] of rings)
    for (const i of range(seg)) {
      const a = (i / seg) * PI * 2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      pos.push(x + r * Math.sign(c) * Math.abs(c) ** (2 / e), y, z + r * Math.sign(s) * Math.abs(s) ** (2 / e))
    }
  for (const k of range(rings.length - 1))
    for (const i of range(seg)) {
      const j = (i + 1) % seg
      const [p, q, u, v] = [k * seg + i, k * seg + j, (k + 1) * seg + i, (k + 1) * seg + j]
      idx.push(p, u, q, q, u, v)
    }
  for (const [k, up] of [[0, false], [rings.length - 1, true]] as const) {
    const c = pos.length / 3
    pos.push(rings[k][0], rings[k][1], rings[k][2])
    for (const i of range(seg)) idx.push(c, ...(up ? [k * seg + ((i + 1) % seg), k * seg + i] : [k * seg + i, k * seg + ((i + 1) % seg)]))
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, color)
}

/** 沿曲线走的扁铁轮廓：宽 w，两头平 */
function ribbon(pts: V2[], w: number): V2[] {
  const side = (s: number) =>
    pts.map(([x, y], i): V2 => {
      const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return [x - (s * (b[1] - a[1]) * w) / 2 / l, y + (s * (b[0] - a[0]) * w) / 2 / l]
    })
  return [...side(-1), ...side(1).reverse()]
}

/** 带洞的画：和板子同一个轮廓，贴在 z 处（back 时朝后）；画布盖住轮廓的外接矩形 */
function decal(pts: V2[], holes: V2[][], z: number, key: string, draw: (c: Ctx, w: number, h: number) => void, back = false) {
  const xs = pts.map((q) => q[0])
  const ys = pts.map((q) => q[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const [w, h] = [x1 - x0, y1 - y0]
  const v = (q: V2[]) => q.map(([x, y]) => new THREE.Vector2(x, y))
  const s = new THREE.Shape(v(pts))
  for (const o of holes) s.holes.push(new THREE.Path(v(o)))
  const geo = new THREE.ShapeGeometry(s)
  const [p, uv] = [geo.getAttribute('position'), geo.getAttribute('uv')]
  for (let i = 0; i < p.count; i++) uv.setXY(i, back ? (x1 - p.getX(i)) / w : (p.getX(i) - x0) / w, (p.getY(i) - y0) / h)
  if (back) {
    const ix = geo.index!
    for (let i = 0; i < ix.count; i += 3) {
      const t = ix.getX(i)
      ix.setX(i, ix.getX(i + 1))
      ix.setX(i + 1, t)
    }
    geo.computeVertexNormals()
  }
  const k = Math.min(20, 768 / Math.max(w, h))
  const m = paintOn(geo, paintMat(key, Math.round(w * k), Math.round(h * k), inCm(w, draw)))
  m.position.z = z
  return m
}

// ---------- 竹节：一根带节的竹竿 ----------

/** a → b 的竹竿：每隔 step 一道节，节上鼓一圈、节下收一点 */
function bamboo(a: V3, b: V3, r: number, color: string, step = 9, seg = 14) {
  const L = dist(a, b)
  const n = Math.max(1, Math.round(L / step))
  const pts: V2[] = [[0.001, 0], [r * 0.94, 0], [r, 0.15]]
  for (const i of range(n - 1)) {
    const y = (L * (i + 1)) / n
    pts.push([r * 0.97, y - 0.8], [r * 1.13, y - 0.18], [r * 1.05, y], [r * 1.13, y + 0.18], [r * 0.97, y + 0.7])
  }
  pts.push([r, L - 0.15], [r * 0.94, L], [0.001, L])
  const m = wooden(lathe(pts, color, seg))
  m.position.set(...a)
  m.quaternion.setFromUnitVectors(UP, new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize())
  return m
}

// ---------- 竹节小书桌（新中式）：四根竹节腿，攒框镶板的桌面，两只抽屉，腿间撑着弯竹牙子 ----------

const BD = { w: 88, d: 48, h: 58, lx: 39.6, lz: 19.6 }
const BD_DR: [number, number][] = [[-36.5, -0.8], [0.8, 36.5]]
function bambooDesk(p: string[]) {
  const [wood, panel, brass] = p
  const g = new THREE.Group()
  const inner = shade(wood, 0.07)
  g.add(outlineSlab(cornerRing(BD.w, BD.d, 1.6), 2.6, wood, { axis: 'y', at: 55.4, bevel: 0.6, seg: 2, holes: [cornerRing(76, 36.4, 0.3)] }), rbox(77, 1.7, 37.4, panel, { y: 56.15 }, 0.1))
  const { lx, lz } = BD
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) g.add(bamboo([s * lx, 0, z * lz], [s * lx, 55.8, z * lz], 2, wood, 11))
    // 侧面：上下两根横枨，中间三根细竹
    for (const y of [12, 42.4]) g.add(bamboo([s * lx, y, -lz], [s * lx, y, lz], 1.2, wood, 13, 12))
    for (const z of [-8, 0, 8]) g.add(bamboo([s * lx, 12.6, z], [s * lx, 42, z], 0.75, wood, 10, 10))
    // 前后：抽屉底下一根横枨，两头弯竹牙子
    g.add(bamboo([-lx, 42.4, s * lz], [lx, 42.4, s * lz], 1.2, wood, 13, 12))
    for (const x of [-1, 1]) g.add(wooden(tube([[x * lx, 31, s * lz], [x * 37.2, 33.6, s * lz], [x * 33, 36.6, s * lz], [x * 30.6, 39.6, s * lz], [x * 30, 42.4, s * lz]], 0.85, wood, { seg: 18, radial: 8 })))
  }
  g.add(bamboo([-lx, 12, -lz], [lx, 12, -lz], 1.2, wood, 13, 12))
  g.add(hollow(76, 12, 37, wood, { y: 43.6 }, 1.4, inner), rbox(1.6, 9.4, 35.4, wood, { y: 44.9, z: 0.6 }, 0.2))
  for (const [x0, x1] of BD_DR) {
    const cx = (x0 + x1) / 2
    // 面板四周起一道细线，海棠形铜底托挂环
    const line = outlineSlab(cornerRing(x1 - x0 - 3.2, 6.6, 0.8, cx, 49.6), 0.4, shade(wood, 0.05), { at: 18.75, bevel: 0.1, holes: [cornerRing(x1 - x0 - 4.2, 5.6, 0.6, cx, 49.6)] })
    const plate = ellipseRing(2.1, 2.1, 0, 0, 40).map(([x, y], i): V2 => { const k = 0.84 + 0.16 * Math.abs(Math.sin((i / 40) * PI * 4)) ** 0.7; return [x * k, y * k] })
    const pull = metal(at(cx, 50, 18.85, turn(outlineSlab(plate, 0.4, brass, { bevel: 0.1 }), 0, 0, PI / 4), ball(0.5, brass, { y: 0.7, z: 0.45 }, undefined, [10, 8]), torus(1.2, 0.17, brass, { y: -0.45, z: 0.5 }, PI * 2, [6, 20])))
    g.add(drawerOf([rbox(x1 - x0 - 0.4, 9, 1.4, panel, { x: cx, y: 45.1, z: 17.9 }, 0.3), line, pull], x0, x1, 45, 9.2, 17.2, 31, inner))
  }
  return g
}

// ---------- 竹靠背小椅（新中式 / 和风）：四根竹竿搭架，竹片铺座，节点缠藤 ----------

function bambooChair(p: string[]) {
  const [cane, slat, bind] = p
  const g = new THREE.Group()
  const [x, zf] = [14.6, 13.6]
  /** 后腿往后仰：高 y 处的 z */
  const zb = (y: number) => -12.4 - y * 0.062
  const wrap = (o: V3, dir: 'x' | 'y' | 'z', r: number) => {
    // 三道并排的藤圈，车成一只带棱的箍
    const c = cloth(lathe([[r - 0.1, -0.66], ...[-0.44, 0, 0.44].flatMap((y): V2[] => [[r + 0.12, y - 0.2], [r + 0.24, y], [r + 0.12, y + 0.2]]), [r - 0.1, 0.66]], bind, 14))
    if (dir === 'x') c.rotation.z = PI / 2
    if (dir === 'z') c.rotation.x = PI / 2
    c.position.set(...o)
    return c
  }
  for (const s of [-1, 1]) {
    g.add(bamboo([s * x, 0, zf], [s * x, 30.4, zf], 1.5, cane, 10), bamboo([s * x, 0, zb(0)], [s * x, 61, zb(61)], 1.5, cane, 10.4))
    for (const y of [8, 18]) g.add(bamboo([s * x, y, zb(y)], [s * x, y, zf], 0.95, cane, 9, 10))
    g.add(bamboo([s * x, 27.6, zb(27.6)], [s * x, 27.6, zf], 1.25, cane, 9, 12))
    for (const y of [27.6, 18, 8]) g.add(wrap([s * x, y, zf - 1.9], 'z', y > 20 ? 1.4 : 1.1), wrap([s * x, y, zb(y) + 1.9], 'z', y > 20 ? 1.4 : 1.1))
    for (const y of [57, 39]) g.add(wrap([s * (x - 1.9), y, zb(y)], 'x', y > 50 ? 1.4 : 1.15))
    g.add(wrap([s * (x - 1.9), 27.6, zf], 'x', 1.4))
  }
  for (const [y, z, r] of [[27.6, zf, 1.25], [27.6, zb(27.6), 1.25], [12, zf, 0.95], [12, zb(12), 0.95], [57, zb(57), 1.25], [39, zb(39), 1]]) g.add(bamboo([-x, y, z], [x, y, z], r, cane, 9.4, 12))
  // 座面：竹片并排，两头压在前后横枨上
  g.add(...range(9).map((i) => wooden(rbox(2.75, 0.7, 30.4, i % 2 ? slat : shade(slat, -0.04), { x: (i - 4) * 2.98, y: 28.7, z: -0.3 }, 0.25))))
  // 靠背：五片竖竹片，中间一片宽的
  const lean = Math.atan(0.062)
  for (const i of range(5)) {
    const c = wooden(rbox(i === 2 ? 5.4 : 2.2, 17.6, 0.6, i === 2 ? slat : shade(slat, -0.04), {}, 0.2))
    c.rotation.x = -lean
    c.position.set([-10.4, -6, 0, 6, 10.4][i], 48, zb(48))
    g.add(c)
  }
  return g
}

// ---------- 弯腿小写字台（欧式古典）：白漆描金，三只抽屉，牙板正中一枚贝壳 ----------

const CD = { w: 90, d: 48, h: 58 }
const CD_DR: [number, number][] = [[-37.9, -14.6], [-13.4, 13.4], [14.6, 37.9]]
function cabrioleDesk(p: string[]) {
  const [paint, gold, top] = p
  const g = new THREE.Group()
  const inner = shade(paint, -0.05)
  // 桌面：两层线脚，皮面嵌在框里，压一道金线
  g.add(outlineSlab(cornerRing(CD.w, CD.d, 3), 1.7, paint, { axis: 'y', at: 56.3, bevel: 0.6, seg: 3, holes: [cornerRing(79, 37, 1)] }), outlineSlab(cornerRing(86.6, 44.6, 2.4), 1.2, paint, { axis: 'y', at: 55.2, bevel: 0.4 }))
  g.add(tagMat(rbox(79.6, 1.5, 37.6, top, { y: 56.35 }, 0.1), 'leather'), noOutline(metal(outlineSlab(cornerRing(75, 33, 1), 0.12, gold, { axis: 'y', at: 57.82, bevel: 0.03, holes: [cornerRing(74.2, 32.2, 0.8)] }))))
  // 四条弯腿：肩部朝对角鼓出去，脚尖往外卷
  const [lx, lz] = [39.8, 19]
  const prof: [number, number, number][] = [[1.5, 0, 1.7], [1.6, 0.8, 2.1], [1.1, 2.6, 1.9], [0.2, 5, 1.25], [-0.3, 9, 1.15], [-0.2, 15, 1.4], [0.2, 22, 1.75], [0.8, 29, 2.2], [1.35, 35, 2.75], [1.3, 39, 3], [0.6, 42.4, 2.9], [0.1, 44.4, 2.7]]
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    g.add(limb(prof.map(([o, y, r]) => [a * (lx + o * 0.8), y, b * (lz + o * 0.8), r]), paint))
    g.add(rbox(5.3, 11.6, 5.3, paint, { x: a * lx, y: 43.9, z: b * lz }, 0.5))
    g.add(metal(noOutline(at(a * (lx + 2.7), 37.4, b * (lz + 2.7), ...range(3).map((i) => { const m = ball(0.7, gold, { y: 1 - i * 1.5 }, [0.75 - i * 0.12, 1.3, 0.45], [10, 8]); m.rotation.y = a * b * (PI / 4); return m })))))
  }
  g.add(hollow(78.6, 11.4, 38.4, paint, { y: 44 }, 1.4, inner))
  for (const x of [-14, 14]) g.add(rbox(1.2, 8.8, 36.6, paint, { x, y: 45.3, z: 0.5 }, 0.2))
  // 牙板：前后中间垂一段，侧面两头收
  const apron = (hw: number, drop: number): V2[] => mirrorHalf([[0, 44.6 - drop], ...smooth([[4, 44.4 - drop], [9, 43.6 - drop * 0.4], [hw * 0.55, 43], [hw * 0.8, 42], [hw, 39.6]], 18), [hw, 44.8]])
  for (const s of [-1, 1]) g.add(faceSlab(apron(37.6, 5), 1.3, paint, s * 18.7), turn(at(0, 0, 0, faceSlab(apron(17, 3), 1.3, paint, 0)), 0, PI / 2, 0).translateZ(s * 38.8))
  // 牙板正中的贝壳：九道放射的棱
  g.add(metal(at(0, 40.4, 19.2, ...range(9).map((i) => { const a = ((i - 4) / 4) * 1.25; const m = ball(1, gold, { x: Math.sin(a) * 1.7, y: Math.cos(a) * 1.7 }, [0.38, 1.75, 0.4], [8, 8]); m.rotation.z = -a; return m }), ball(0.75, gold, { z: 0.15 }, [1.2, 0.8, 0.8], [12, 8]))))
  for (const [x0, x1] of CD_DR) {
    const cx = (x0 + x1) / 2
    const w = x1 - x0
    const rim = metal(noOutline(outlineSlab(cornerRing(w - 2.6, 6, [1.4, 1.4, 1.4, 1.4], cx, 49.7), 0.3, gold, { at: 19.55, bevel: 0.08, holes: [cornerRing(w - 3.3, 5.3, 1.1, cx, 49.7)] })))
    const knob = metal(at(cx, 49.7, 19.4, turn(lathe([[0.001, 0], [1.25, 0], [1.3, 0.25], [0.6, 0.5], [0.45, 0.9], [0.95, 1.4], [0.9, 1.9], [0.4, 2.2], [0.001, 2.25]], gold, 18), PI / 2)))
    g.add(drawerOf([rbox(w - 0.4, 8.4, 1.4, paint, { x: cx, y: 45.5, z: 18.75 }, 0.35), rim, knob], x0, x1, 45.4, 8.6, 18.05, 31, inner))
  }
  return g
}

// ---------- 圆背软包小椅（欧式古典）：椭圆靠背、蝴蝶结顶饰、车旋凹槽前腿 ----------

/** 软包的椭圆垫：中间鼓、四颗扣子按下去 */
function tufted(rx: number, ry: number, t: number, color: string, dots: V2[]) {
  const geo = new THREE.SphereGeometry(1, 36, 24, 0, PI * 2, 0, PI / 2).rotateX(PI / 2)
  const p = geo.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i) * rx, p.getY(i) * ry]
    let z = Math.max(0, p.getZ(i)) ** 0.7 * t
    for (const [a, b] of dots) z -= Math.exp(-((x - a) ** 2 + (y - b) ** 2) / 2.4) * t * 0.5
    p.setXYZ(i, x, y, z)
  }
  geo.computeVertexNormals()
  return cloth(mesh(geo, color))
}
function medallionChair(p: string[]) {
  const [paint, fabric, gold] = p
  const g = new THREE.Group()
  // 座：前圆后窄
  const seat = (k: number): V2[] => { const h = smooth([[0, 16.4], [9, 15.8], [15.4, 12.6], [16.4, 6], [15.4, -4], [13.4, -14]], 20).map(([x, z]): V2 => [x * k, z * k]); return [...h, ...h.slice(1).reverse().map(([x, z]): V2 => [-x, z])] }
  g.add(outlineSlab(seat(1), 4.2, paint, { axis: 'y', at: 26.4, bevel: 0.7, seg: 2 }), cloth(outlineSlab(seat(0.94), 3.8, fabric, { axis: 'y', at: 30, bevel: 1.6, seg: 4 })))
  g.add(noOutline(metal(outlineSlab(seat(1.012), 0.4, gold, { axis: 'y', at: 27.6, bevel: 0.1 }))))
  for (const s of [-1, 1]) {
    // 前腿：方块带小花、箍、上粗下细的凹槽柱、小圆脚
    const leg = at(s * 12.6, 0, 11.4, rbox(3.8, 4.6, 3.8, paint, { y: 25.6 }, 0.4))
    leg.add(lathe([[0.001, 0], [0.9, 0], [1.25, 0.8], [1, 1.7], [0.8, 2.2], [1.15, 2.6], [1.1, 3.2], [0.95, 3.6], [1.55, 21.6], [1.9, 22.2], [1.9, 23.2], [1.4, 23.8], [1.9, 24.8], [1.9, 25.8], [0.001, 25.8]], paint, 20))
    leg.add(bakeMeshes(range(8).map((i) => { const a = (i / 8) * PI * 2 + PI / 8; return rod3([Math.cos(a) * 0.98, 4.4, Math.sin(a) * 0.98], [Math.cos(a) * 1.5, 20.6, Math.sin(a) * 1.5], 0.16, paint, 5) }), shade(paint, -0.1)))
    leg.add(metal(torus(1.9, 0.18, gold, { y: 22.7, rx: PI / 2 }, PI * 2, [6, 20])), metal(cylZ(1.05, 0.3, gold, 0, 27.6, 2, 16)), metal(ball(0.45, gold, { y: 27.6, z: 2.15 }, undefined, [8, 6])))
    g.add(leg)
    // 后腿往后撇，接着托靠背的弯梃
    g.add(limb([[s * 12.4, 0, -17.2, 1.35], [s * 12.2, 8, -15.2, 1.45], [s * 12, 18, -13.4, 1.65], [s * 11.8, 26, -12.6, 1.9], [s * 11.6, 30.4, -12.9, 1.75], [s * 10.8, 35, -13.7, 1.35], [s * 9.7, 39, -14.5, 1.2], [s * 9, 42.6, -15, 1.05]], paint))
  }
  // 靠背：椭圆框，两面软包，框上一圈金线
  const b = at(0, 50, -15.6)
  b.rotation.x = -0.13
  b.add(faceSlab(ellipseRing(13.2, 12.8, 0, 0, 56), 2.6, paint, 0, [ellipseRing(10.8, 10.4, 0, 0, 56)], 0.7), noOutline(metal(faceSlab(ellipseRing(11.3, 10.9, 0, 0, 56), 3, gold, 0, [ellipseRing(10.7, 10.3, 0, 0, 56)], 0.15))))
  const dots: V2[] = [[0, 4.4], [-4.6, 0], [4.6, 0], [0, -4.4]]
  const pad = (s: number) => { const o = tufted(10.9, 10.5, s > 0 ? 2.5 : 1.7, fabric, s > 0 ? dots : []); if (s < 0) o.rotation.y = PI; return o }
  b.add(pad(1), pad(-1), ...dots.map(([x, y]) => cloth(ball(0.5, shade(fabric, -0.08), { x, y, z: 1.15 }, [1, 1, 0.6], [10, 8]))))
  // 顶上的蝴蝶结：两只环、两条垂下来的带尾
  for (const s of [-1, 1]) {
    b.add(metal(tube([[0, 13.3, 0.7], [s * 2, 15, 0.9], [s * 4.4, 15.5, 0.7], [s * 5, 14, 0.6], [s * 3, 13.2, 0.9], [0, 13.3, 0.7]], 0.5, gold, { seg: 26, radial: 7 })))
    b.add(metal(cappedTube([[0, 13.2, 1], [s * 1.8, 12.4, 1.5], [s * 3.6, 12.4, 1.4], [s * 5.4, 11.4, 1.35]], 0.38, gold, { seg: 14, radial: 6 })))
  }
  b.add(metal(ball(0.95, gold, { y: 13.4, z: 0.8 }, [1, 1, 0.8], [12, 10])))
  g.add(b)
  return g
}

// ---------- 老式课桌（美式乡村 / 工业）：铸铁花架腿，厚木桌面，笔槽和铜盖墨水瓶，桌面下敞口书洞 ----------

const SD = { w: 86, d: 48, h: 58, x: 37 }
function schoolDesk(p: string[]) {
  const [wood, iron, brass] = p
  const g = new THREE.Group()
  // 桌面：前沿圆边，靠后一道笔槽；底下垫一层托住槽底
  g.add(outlineSlab(cornerRing(SD.w, SD.d, 1.8), 2.4, wood, { axis: 'y', at: 55.6, bevel: 0.7, seg: 3, holes: [cornerRing(38, 2, 0.95, -8, -19.6), ellipseRing(2.5, 2.5, 31, -18.6, 28)] }))
  g.add(rbox(80.4, 1.2, 43, shade(wood, -0.05), { y: 54.6 }, 0.2))
  g.add(...[-7.6, 7.6].map((z) => noOutline(rbox(85.2, 0.1, 0.16, shade(wood, -0.16), { y: 57.93, z }, 0.03))))
  // 墨水瓶：铜圈里一枚带铰链的小盖
  g.add(metal(at(31, 55.8, -18.6, lathe([[0.001, 0], [2.4, 0], [2.4, 2.1], [2.75, 2.2], [2.7, 2.42], [1.9, 2.42], [1.9, 2.5], [1.2, 2.72], [0.001, 2.8]], brass, 28), rbox(1.4, 0.5, 0.7, brass, { y: 2.15, z: -2.3 }, 0.15))))
  // 书洞：底、后、两侧，前面敞着
  g.add(rbox(76, 1.4, 38, wood, { y: 42.4 }, 0.3), rbox(73.4, 11.2, 1.4, wood, { y: 43.6, z: -18.2 }, 0.2))
  for (const s of [-1, 1]) g.add(rbox(1.4, 11.2, 38, wood, { x: s * 37.2, y: 43.6 }, 0.2))
  // 铸铁腿：拱形脚座，两根相背的 S 弯，中间套一只圆环，上托一根横铁
  for (const s of [-1, 1]) {
    const x = s * SD.x
    g.add(metal(sideSlab([[-21.4, 0], [-16, 0], [-13.6, 1.6], [13.6, 1.6], [16, 0], [21.4, 0], [21.8, 1.4], [20.6, 2.8], [15.4, 4], [-15.4, 4], [-20.6, 2.8], [-21.8, 1.4]], 3, iron, x, { bevel: 0.5 })))
    g.add(metal(rbox(2.6, 2.2, 36, iron, { x, y: 40.4 }, 0.4)))
    for (const k of [-1, 1]) {
      const bow = smooth([[14.6, 3.4], [13.8, 9], [8.4, 15], [5, 21.6], [7.4, 28.4], [13, 34.4], [14.6, 40.8]], 30).map(([z, y]): V2 => [k * z, y])
      g.add(metal(sideSlab(ribbon(bow, 2.3), 2, iron, x, { bevel: 0.3 })))
      // 弯背上各一只小卷涡
      const curl: V3[] = range(15).map((i): V3 => { const a = PI * 0.5 + (i / 14) * PI * 2.6; const r = 3.1 - i * 0.15; return [x, 11.6 + Math.sin(a) * r, k * (5.45 - Math.cos(a) * r)] })
      g.add(metal(cappedTube(curl, 0.55, iron, { seg: 34, radial: 7 })), metal(cappedTube([[x, 40.6, k * 4.6], [x, 37, k * 5.4], [x, 33.4, k * 4], [x, 31.4, k * 0.6]], 0.55, iron, { seg: 16, radial: 7 })))
    }
    g.add(metal(torus(4.3, 0.75, iron, { x, y: 21.6, ry: PI / 2 }, PI * 2, [8, 28])), metal(cylX(1.5, 2.6, iron, x, 21.6, 0, 18)), metal(rod3([x, 3.6, 0], [x, 17.6, 0], 0.55, iron, 8)), metal(rod3([x, 25.6, 0], [x, 31.6, 0], 0.55, iron, 8)), metal(rod3([x, 21.6, -4.4], [x, 21.6, 4.4], 0.5, iron, 8)), metal(rod3([x, 17.4, 0], [x, 25.8, 0], 0.5, iron, 8)))
    // 固定桌板的螺栓
    for (const z of [-13, 13]) g.add(metal(cylX(0.8, 0.5, shade(iron, 0.1), s * 38.1, 48.6, z, 6)))
  }
  // 两根拉杆把两边的铁架拴在一起
  for (const [y, z] of [[2.4, -12], [21.6, 0]]) g.add(metal(cylX(0.8, 74, iron, 0, y, z, 12)))
  return g
}

// ---------- 心形靠背小木椅（美式乡村）：榫进座板的四条斜腿，整板靠背挖一颗心，绕着画一圈花 ----------

/** 心形：底尖在 (0, y)，宽约 w */
const heart = (w: number, y: number): V2[] => range(37).map((i): V2 => { const t = i ? 0.42 + ((i - 1) / 35) * (PI * 2 - 0.84) : 0; return [(w / 32) * 16 * Math.sin(t) ** 3, y + (w / 32) * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 17)] })
function heartChair(p: string[]) {
  const [wood, bloom, leafC] = p
  const g = new THREE.Group()
  const board: V2[] = [[-13.6, -15.4], [13.6, -15.4], ...smooth([[14.6, -14], [16.4, 0], [17.4, 12], [16.4, 15.2], [13, 16]], 18), ...smooth([[-13, 16], [-16.4, 15.2], [-17.4, 12], [-16.4, 0], [-14.6, -14]], 18)]
  g.add(outlineSlab(board, 2.8, wood, { axis: 'y', at: 28.4, bevel: 0.8, seg: 3 }))
  // 座板底下两根穿带，腿榫进去
  for (const s of [-1, 1]) {
    g.add(rbox(4.4, 1.8, 26, shade(wood, -0.05), { x: s * 9, y: 26.8 }, 0.4))
    for (const z of [-1, 1]) g.add(taperRod3([s * 9, 28, z * 9.4], [s * 14.4, 0.25, z * 13.8], 1.9, 1.25, wood, 14))
  }
  const o: V2[] = mirrorHalf([[0, 0], [6.6, 0], ...smooth([[6.6, 1], [5.6, 5], [7.4, 9.4], [11.6, 12.6], [13.6, 17.6], [12.4, 22.6], [9.4, 24.6], [8.6, 27.4], [5, 30.2], [0.01, 31.2]], 40).slice(0, -1), [0, 31.2]])
  const hole = heart(8, 13.4)
  const b = at(0, 30.6, -12.8)
  b.rotation.x = -0.17
  b.add(faceSlab(o, 2, wood, 0, [hole], 0.45))
  // 画：两枝花沿着靠背往上合拢，顶上一朵；正反面都画
  const small: V2[] = o.map(([x, y]): V2 => [x * 0.93, 1.1 + (y - 1.1) * 0.955])
  const paint = (c: Ctx, w: number, h: number) => {
    c.fillStyle = wood
    c.fillRect(0, 0, w, h)
    const m = w / 2
    const petal: Bloom = { petal: bloom, deep: shade(bloom, -0.1), line: shade(bloom, -0.2), core: '#f0d38a' }
    for (const s of [-1, 1]) {
      c.strokeStyle = leafC
      c.lineWidth = 0.3
      const X = (x: number) => m + s * x
      through(c, [[X(1), h - 2], [X(3.6), h - 6.6], [X(8), h - 11.6], [X(10), h - 16.6], [X(7.6), h - 21.8], [X(3), h - 25]])
      c.stroke()
      for (const [x, y, a, l] of [[3.2, 5.8, -1.9, 2.6], [5.4, 8.8, -0.2, 2.8], [8.8, 12.8, -2.4, 2.4], [9.8, 18.4, -0.9, 2.2], [8.4, 20.6, -2.6, 2.2], [4.8, 24.2, -1, 2]]) leaf(c, X(x), h - y, s > 0 ? a : PI - a, l, leafC, shade(leafC, 0.12), 0.3)
      for (const [x, y, r] of [[7, 10.6, 1.35], [10, 16.4, 1.7], [6.8, 22.4, 1.3]]) peony(c, X(x), h - y, r, petal, s * 0.3)
      for (const [x, y] of [[4.6, 6.4], [9.4, 13.6], [8.6, 20], [4.2, 23.4]]) dotAt(c, X(x), h - y, 0.3, petal.core)
    }
    peony(c, m, h - 26.4, 1.9, petal)
    peony(c, m, h - 5.4, 1.5, petal)
  }
  for (const s of [1, -1]) b.add(wooden(decal(small, [heart(8.9, 12.95)], s * 1.05, `nr-heart-${p.join('')}`, paint, s < 0)))
  g.add(b)
  // 靠背的两只榫头穿过座板，底下插木楔
  for (const s of [-1, 1]) g.add(rbox(2.6, 3.4, 1.8, wood, { x: s * 4.2, y: 25.8, z: -12.6 }, 0.3), rbox(1, 0.9, 4, shade(wood, -0.1), { x: s * 4.2, y: 26.9, z: -12.6 }, 0.2))
  return g
}

// ---------- 描金漆衣箱（新中式）：朱漆箱身描金折枝牡丹，圆铜面叶，箱角包铜，两侧提环 ----------

function giltTrunk(p: string[]) {
  const [lacquer, gold, brass] = p
  const g = new THREE.Group()
  const [w, d, h, lid] = [40, 28, 24.4, 17.6]
  g.add(rbox(w + 0.8, 1.6, d + 0.8, shade(lacquer, -0.08), {}, 0.5), rbox(w, lid - 1.4, d, lacquer, { y: 1.2 }, 0.7), rbox(w - 1, 1, d - 1, shade(lacquer, -0.18), { y: lid - 0.5 }, 0.1), rbox(w + 0.5, h - lid - 0.2, d + 0.5, lacquer, { y: lid + 0.2 }, 0.9))
  const line: Bloom = { petal: lacquer, deep: shade(lacquer, 0.05), line: gold, core: gold }
  /** 双线框，折枝牡丹：主枝从左下往右上，一大两小三朵 */
  const spray = (c: Ctx, W: number, H: number, k: number) => {
    c.fillStyle = lacquer
    c.fillRect(0, 0, W, H)
    c.strokeStyle = gold
    for (const [i, t] of [[0.6, 0.22], [1.15, 0.09]]) (c.lineWidth = t, c.strokeRect(i, i, W - i * 2, H - i * 2))
    const X = (x: number) => W / 2 + x * k
    const Y = (y: number) => H / 2 + y * k
    bough(c, [[X(-11), Y(3.6)], [X(-6), Y(1.8)], [X(-1), Y(2.4)], [X(5), Y(0)], [X(11), Y(-2.8)]], 0.42 * k, 0.16 * k, gold)
    bough(c, [[X(-6), Y(1.8)], [X(-7.6), Y(-1.4)], [X(-10), Y(-3.2)]], 0.26 * k, 0.12 * k, gold)
    for (const [x, y, a, l] of [[-10.4, 3.4, 2.7, 3], [-8, 2.6, 0.9, 3], [-7, -0.4, -2.6, 2.8], [-3.6, 1.8, 1.2, 3.2], [-2.4, 2.2, -1, 3.4], [3.6, 0.8, 0.9, 3.4], [6.4, -0.6, -1.7, 3], [8, -1.4, 0.7, 3.2], [11, -2.8, -0.5, 2.8], [-10, -3.2, -2.9, 2.4]]) leaf(c, X(x), Y(y), a, l * k, gold, lacquer, 0.32)
    for (const [x, y, r, a] of [[1.4, 0.2, 3.5, 0.2], [-8.6, -2.6, 2.1, 0.8], [8.6, -2.4, 2.3, 1.7]]) peony(c, X(x), Y(y), r * k, line, a)
    for (const [x, y] of [[-12, 4.2], [12.4, -3.4], [-11.4, -4.2]]) dotAt(c, X(x), Y(y), 0.45 * k, gold)
  }
  const art = (W: number, H: number, key: string, k: number, o: THREE.Object3D) => { const m = decal([[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]], [], 0, `nr-trunk-${key}-${p.join('')}`, (c, a, b) => spray(c, a, b, k)); m.userData.mat = 'plastic'; o.add(m); return o }
  const [bh, top] = [lid - 4, h + 0.06]
  for (const s of [1, -1]) {
    g.add(turn(art(w - 4, bh, 'front', 1, at(0, 2.4, s * (d / 2 + 0.06))), 0, s > 0 ? 0 : PI, 0))
    g.add(turn(art(d - 4, bh, 'side', 0.78, at(s * (w / 2 + 0.06), 2.4, 0)), 0, (s * PI) / 2, 0))
  }
  g.add(turn(art(w - 4, d - 4, 'top', 1.25, at(0, top, d / 2 - 2)), -PI / 2, 0, 0))
  // 圆面叶：上半在盖上、下半在箱上，中间拍子和锁
  const zf = d / 2 + 0.42
  g.add(metal(faceSlab(ellipseRing(4.2, 4.2, 0, lid, 44), 0.5, brass, zf, [], 0.12)), noOutline(metal(torus(3.6, 0.12, shade(brass, -0.16), { y: lid, z: zf + 0.24 }, PI * 2, [5, 40]))), noOutline(box(8.2, 0.12, 0.1, shade(brass, -0.3), { y: lid - 0.06, z: zf + 0.22 })))
  g.add(metal(faceSlab(mirrorHalf([[0, lid - 2.6], ...smooth([[0.9, lid - 2.5], [1.5, lid - 1], [1.1, lid + 0.6], [1.5, lid + 2], [0.8, lid + 2.8]], 12), [0, lid + 3]]), 0.4, brass, zf + 0.42, [], 0.1)), metal(cylX(0.36, 3, brass, 0, lid - 1.2, zf + 0.8, 10)), metal(ball(0.45, brass, { x: 1.6, y: lid - 1.2, z: zf + 0.8 }, undefined, [8, 6])))
  // 箱角包铜
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = a * (w / 2 + 0.25)
    const z = b * (d / 2 + 0.25)
    g.add(metal(rbox(3.4, 2.6, 0.5, brass, { x: x - a * 1.6, y: h - 2.7, z }, 0.15)), metal(rbox(0.5, 2.6, 3.4, brass, { x, y: h - 2.7, z: z - b * 1.6 }, 0.15)))
    g.add(metal(rbox(3.2, 2.4, 0.5, brass, { x: a * (w / 2 + 0.05) - a * 1.5, y: 1.7, z: b * (d / 2 + 0.05) }, 0.15)), metal(rbox(0.5, 2.4, 3.2, brass, { x: a * (w / 2 + 0.05), y: 1.7, z: b * (d / 2 + 0.05) - b * 1.5 }, 0.15)))
  }
  // 两侧提环：铜底托 + 弓形环，垂着贴在箱身上
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.2)
    for (const z of [-3.2, 3.2]) g.add(metal(cylX(0.95, 0.5, brass, x, 13, z, 18)), metal(ball(0.5, brass, { x: x + s * 0.35, y: 13, z }, undefined, [10, 8])))
    g.add(metal(tube([[x + s * 0.4, 13, -3.2], [x + s * 0.5, 11, -3.5], [x + s * 0.5, 9.6, -2], [x + s * 0.5, 9.3, 0], [x + s * 0.5, 9.6, 2], [x + s * 0.5, 11, 3.5], [x + s * 0.4, 13, 3.2]], 0.32, brass, { seg: 30, radial: 8 })))
  }
  // 后面两副合页
  for (const x of [-11, 11]) g.add(metal(rbox(3.4, 4.6, 0.4, brass, { x, y: lid - 2.4, z: -d / 2 - 0.35 }, 0.1)), metal(cylX(0.4, 3.4, brass, x, lid, -d / 2 - 0.6, 10)))
  return g
}

// ---------- 条纹帽盒（欧式古典）：圆筒纸盒糊条纹墙纸，盖沿包缎带，顶上一只蝴蝶结 ----------

function hatBox(p: string[]) {
  const [ground, stripe, bow] = p
  const g = new THREE.Group()
  const [r, h, n] = [17.4, 21.6, 48]
  g.add(tagMat(lathe([[0.001, 0], [r - 0.2, 0], [r, 0.2], [r, 17], [0.001, 17]], ground, n), 'paper'))
  // 桶身：宽条纹墙纸，条纹之间爬蔷薇藤
  const wallPaint = (c: Ctx, w: number, H: number) => {
    c.fillStyle = ground
    c.fillRect(0, 0, w, H)
    const k = 8
    const s = w / k
    const bl: Bloom = { petal: bow, deep: shade(bow, -0.1), line: shade(bow, -0.2), core: ground }
    for (const i of range(k)) {
      // 宽条正中留一道底色细线，两边各压一道深线
      c.fillStyle = stripe
      c.fillRect(i * s, 0, s * 0.44, H)
      c.fillStyle = shade(stripe, -0.12)
      for (const x of [0.03, 0.4]) c.fillRect((i + x) * s, 0, s * 0.012, H)
      c.fillStyle = ground
      for (const x of [0.2, 0.232]) c.fillRect((i + x) * s, 0, s * 0.01, H)
      // 留白的条里爬一根蔷薇藤：藤左右摆，花开在弯处，隔一条错开半个弯
      const cx = (i + 0.72) * s
      const ph = i % 2 ? PI : 0
      const X = (y: number) => cx + Math.sin((y / H) * PI * 2 + ph) * 1.7
      bough(c, range(9).map((j): V2 => [X((j / 8) * H), (j / 8) * H]), 0.26, 0.26, '#7f9474')
      for (const j of range(9)) { const y = ((j + 0.5) / 9) * H; const q = j % 2 ? 1 : -1; leaf(c, X(y), y, q > 0 ? -0.6 : PI + 0.6, 1.9, '#8fa386', '#6f8468', 0.32) }
      for (const [t, r] of [[0.25, 1.75], [0.75, 1.45]]) peony(c, X(t * H), t * H, r, bl, i + t)
      for (const t of [0.04, 0.5, 0.96]) dotAt(c, X(t * H) + 0.9, t * H, 0.42, bow)
    }
  }
  const skin = paintOn(new THREE.CylinderGeometry(r + 0.06, r + 0.06, 16.4, n, 1, true).translate(0, 8.6, 0), paintMat(`nr-hatbox-${p.join('')}`, 1536, Math.round((1536 * 16.4) / (PI * 2 * r)), inCm(PI * 2 * r, wallPaint), { loop: true }))
  g.add(tagMat(skin, 'paper'), tagMat(noOutline(lathe([[r + 0.02, 0.2], [r + 0.16, 0.3], [r + 0.16, 1.1], [r + 0.02, 1.2]], bow, n)), 'fabric'))
  // 盖：比桶身大一圈，沿口包缎带
  g.add(tagMat(lathe([[0.001, 16.4], [r + 0.25, 16.4], [r + 0.25, 16.2], [r + 0.75, 16.2], [r + 0.8, h - 0.4], [r + 0.5, h], [0.001, h]], ground, n), 'paper'), cloth(lathe([[r + 0.72, 17], [r + 0.98, 17.1], [r + 1, 20.4], [r + 0.74, 20.5]], bow, n)))
  // 盖顶的十字缎带和蝴蝶结
  for (const a of [0.6, 0.6 + PI / 2]) g.add(cloth(rbox((r + 0.78) * 2, 0.24, 2.6, bow, { y: h - 0.06, ry: a }, 0.1)))
  const loop = (s: number, ry: number) => {
    // 一只带环：扁带子沿水滴形走一圈
    const path = smooth([[0.3, 0.5], [2.4, 2.5], [5.2, 3.6], [7.2, 2.6], [6.6, 0.9], [3.6, 0.5], [0.3, 0.35]], 34)
    const o = cloth(outlineSlab(ribbon(path.map(([x, y]): V2 => [s * x, y]), 0.28), 2.9, bow, { bevel: 0.06 }))
    return turn(at(0, h + 0.1, 0, o), 0, ry, 0)
  }
  const tail = (s: number, ry: number) => turn(at(0, h + 0.1, 0, cloth(outlineSlab(ribbon(smooth([[0.4, 0.5], [3, 1.1], [6, 0.35], [9.6, 0.5]], 16).map(([x, y]): V2 => [s * x, y]), 0.24), 2.4, shade(bow, -0.04), { bevel: 0.05 }))), 0, ry, 0)
  g.add(loop(1, 0.05), loop(-1, 0.05), tail(1, 1.15), tail(-1, -0.95), cloth(rbox(2, 1.9, 3, shade(bow, -0.03), { y: h + 0.15, ry: 0.05 }, 0.7)))
  return g
}

// ---------- 衬布铁丝筐（美式乡村 / 工业）：粗铁丝编的储物筐，衬一层亚麻布，正面挂搪瓷号牌 ----------

function wireBin(p: string[]) {
  const [iron, linen, tag] = p
  const g = new THREE.Group()
  const [W, D, H] = [39, 28, 23]
  const wire = shade(iron, 0.06)
  /** 高 y 处的半宽、半深：上大下小 */
  const e = (y: number): V2 => [W / 2 - 2.2 + (y / H) * 2.2, D / 2 - 2.2 + (y / H) * 2.2]
  const hoop = (y: number, r: number) => { const [a, b] = e(y); const c = 2.4; const q = cornerRing(a * 2, b * 2, c, 0, 0, 5); return metal(tube(q.map(([x, z]): V3 => [x, y, z]), r, iron, { closed: true, seg: 88, radial: 6 })) }
  g.add(hoop(0.45, 0.45), hoop(8, 0.26), hoop(15.4, 0.26), hoop(H - 0.6, 0.6))
  const bars: THREE.Mesh[] = []
  const [[ax, az], [bx, bz]] = [e(0.45), e(H - 0.6)]
  for (const i of range(11)) for (const s of [-1, 1]) { const t = (i - 5) / 5.6; bars.push(rod3([t * ax, 0.45, s * az], [t * bx, H - 0.6, s * bz], 0.2, iron, 6)) }
  for (const i of range(7)) for (const s of [-1, 1]) { const t = (i - 3) / 3.7; bars.push(rod3([s * ax, 0.45, t * az], [s * bx, H - 0.6, t * bz], 0.2, iron, 6)) }
  for (const i of range(11)) bars.push(rod3([((i - 5) / 5.6) * ax, 0.4, -az], [((i - 5) / 5.6) * ax, 0.4, az], 0.18, iron, 5))
  g.add(metal(bakeMeshes(bars, wire)))
  // 亚麻衬布：贴着铁丝里面，翻过筐沿垂下来
  const ring = (y: number, off: number): [number, number, number, number] => [e(y)[0] + off, e(y)[1] + off, y, 9]
  const over = (y: number, off: number): [number, number, number, number] => [e(H)[0] + off, e(H)[1] + off, y, 9]
  const liner = softLoft([ring(1, -0.45), ring(12, -0.45), ring(18.6, -0.45), [e(19)[0] + 0.7, e(19)[1] + 0.7, 18.7, 9], [e(19)[0] + 1, e(19)[1] + 1, 19, 9], over(H - 0.3, 1.1), over(H + 0.4, 0.8), over(H + 0.4, -0.5), over(H - 1, -0.9), ring(12, -0.8)], linen, { bottom: true, seg: 56 })
  g.add(cloth(liner))
  // 里面叠好的毯子和毛衣：填满到筐沿下
  g.add(cloth(rbox(W - 4.6, 15, D - 4.8, shade(linen, -0.05), { y: 1.4 }, 1.6)))
  for (const [y, w, t, c, x] of [[16, 16, 2.6, tag, -8.2], [18.5, 15.6, 2.5, shade(tag, 0.14), -8.4], [16, 15.4, 3.1, shade(linen, -0.1), 8.6], [19, 15, 2.2, linen, 8.4]] as [number, number, number, string, number][]) g.add(cloth(rbox(w, t, D - 6, c, { x, y }, 1.1)))
  // 两头的提手：铁丝弯钩套木握
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 0.2)
    g.add(metal(tube([[x, H - 0.8, -5.2], [x + s * 0.9, H + 1, -5], [x + s * 1.1, H + 2.4, -4], [x + s * 1.1, H + 2.6, 0], [x + s * 1.1, H + 2.4, 4], [x + s * 0.9, H + 1, 5], [x, H - 0.8, 5.2]], 0.3, iron, { seg: 34, radial: 7 })), wooden(cylZ(0.8, 6, '#a5764a', x + s * 1.1, H + 2.6, 0, 14)))
  }
  // 搪瓷号牌
  g.add(tagMat(rbox(8.4, 4.6, 0.4, '#f5f1e6', { y: 9.2, z: D / 2 - 0.45, rx: 0.095 }, 0.18), 'ceramic'))
  const plate = decal(cornerRing(8, 4.2, 0.6, 0, 2.1), [], 0, `nr-wirebin-${p.join('')}`, (c, w, h) => {
    c.fillStyle = '#f5f1e6'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = tag
    c.lineWidth = 0.22
    c.strokeRect(0.35, 0.35, w - 0.7, h - 0.7)
    c.fillStyle = tag
    c.font = '700 2.9px Georgia, serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('12', w / 2, h / 2 + 0.1)
  })
  plate.userData.mat = 'ceramic'
  g.add(turn(at(0, 9.4, D / 2 - 0.4, plate), 0.095, 0, 0))
  g.add(...[-3.6, 3.6].map((x) => metal(cylZ(0.24, 1.2, iron, x, 11.5, D / 2 - 0.55, 8))))
  return g
}

// ---------- 配色 ----------

const BAMBOO_PALS: Pal[] = [
  ['chinese', ['#b98a58', '#d6b382', CN.brass]],
  ['chinese', [CN.rosewood, '#8a4f33', '#c9a35a']],
  ['chinese', ['#4a3a34', '#7a5a46', CN.brass]],
  ['japanese', [J.hinoki, '#e6cfa4', '#6b6258']],
]
const CANE_PALS: Pal[] = [
  ['chinese', ['#c79a5c', '#dcb980', '#7a4a30']],
  ['chinese', ['#8a5a38', '#b5814f', '#4a3228']],
  ['chinese', ['#a9a765', '#c9c48a', '#7a5a3a']],
  ['japanese', ['#d3b27a', '#e6cfa0', '#4b5a6a']],
]
const CABRIOLE_PALS: Pal[] = [
  ['classic', [CL.ivory, CL.gold, '#6f8478']],
  ['classic', ['#c3cfd6', CL.gold, '#4f5f78']],
  ['classic', [CL.walnut, '#c9a35a', '#6e2e36']],
  ['classic', ['#e9d3d0', CL.gold, '#a5727a']],
]
const MEDALLION_PALS: Pal[] = [
  ['classic', [CL.ivory, '#8fa79a', CL.gold]],
  ['classic', ['#c3cfd6', '#eee6d8', CL.gold]],
  ['classic', [CL.walnut, '#8a3a44', '#c9a35a']],
  ['classic', ['#f1e8dc', '#d9a5a8', CL.gold]],
]
const SCHOOL_PALS: Pal[] = [
  ['farmhouse', [F.oak, F.iron, '#b98f4e']],
  ['farmhouse', ['#8f6544', '#4f6154', '#b98f4e']],
  ['industrial', [I.walnut, I.iron, '#a9803f']],
  ['retro', ['#c68a52', '#3f4a4c', '#c9a050']],
]
const HEART_PALS: Pal[] = [
  ['farmhouse', ['#c79a68', '#b3493f', '#5f7a56']],
  ['farmhouse', ['#a9bcae', '#f3ead8', '#5a7560']],
  ['farmhouse', ['#eee6d6', '#5a7aa0', '#7f9474']],
  ['farmhouse', ['#9e4238', '#f0dcb8', '#d9b25e']],
]
const TRUNK_PALS: Pal[] = [
  ['chinese', ['#9a2f28', '#d9b25e', CN.brass]],
  ['chinese', ['#2f2725', '#cda455', CN.brass]],
  ['chinese', ['#5a3326', '#d6ae62', '#b98f4e']],
]
const HATBOX_PALS: Pal[] = [
  ['classic', ['#f4eddf', '#b9c8d0', '#c98a90']],
  ['classic', ['#f3ead8', '#c3cdb4', '#8a5a6a']],
  ['classic', ['#f1e6d2', '#d9b9a8', '#6f8478']],
  ['retro', ['#f3e6c8', '#d9a24e', '#3f7a78']],
]
const WIRE_PALS: Pal[] = [
  ['farmhouse', [F.iron, '#e9dfcb', '#4f6680']],
  ['farmhouse', ['#7a7f80', '#efe8d8', '#8f4a3c']],
  ['industrial', [I.iron, '#cfc4ae', '#5a5048']],
  ['industrial', ['#8a8f92', '#b9b2a2', '#a5603c']],
]

const KID_DESK = { type: 'desk', tags: ['desk', 'for-kids', 'high-ok', 'multi-ok', 'table'] } as const
const KID_CHAIR = { type: 'chair', tags: ['chair', 'for-kids', 'multi-ok', 'seat'] } as const
const CLOSET_BOX = { type: 'storage-box', tags: ['high-ok', 'multi-ok', 'storage-box', 'closet-ok'] } as const
const list = <T extends { tags: readonly string[] }>(o: T) => ({ ...o, tags: [...o.tags] }) as unknown as Partial<AssetDef>

const BD_SURFS: SurfaceDef[] = BD_DR.map(([a, b]) => drawerLv(a, b, 45, 9.2, 17.2, 31))
const CD_SURFS: SurfaceDef[] = CD_DR.map(([a, b]) => drawerLv(a, b, 45.4, 8.6, 18.05, 31))
const SD_SURFS: SurfaceDef[] = [{ y: 43.8, h: 10.6, shape: [rectPoly(-36, -17, 36, 18.4)] }]

export const NATIVE_ROOMS: AssetDef[] = [
  define('nr-kid-desk-bamboo', '竹节小书桌', 'kids', [BD.w, BD.d, BD.h], BAMBOO_PALS, bambooDesk, { ...list(KID_DESK), openable: true, mats: ['wood', 'wood', 'metal'], surface: BD.h, surfaces: BD_SURFS }),
  define('nr-kid-chair-bamboo', '竹靠背小椅', 'kids', [32.6, 33, 61.2], CANE_PALS, fitBuild(bambooChair), { ...list(KID_CHAIR), mats: ['wood', 'wood', 'fabric'] }),
  define('nr-kid-desk-cabriole', '弯腿小写字台', 'kids', [CD.w, CD.d, CD.h], CABRIOLE_PALS, cabrioleDesk, { ...list(KID_DESK), openable: true, mats: ['paint', 'metal', 'leather'], surface: CD.h, surfaces: CD_SURFS }),
  define('nr-kid-chair-medallion', '圆背软包小椅', 'kids', [33.4, 35.2, 66], MEDALLION_PALS, fitBuild(medallionChair), { ...list(KID_CHAIR), mats: ['paint', 'fabric', 'metal'] }),
  define('nr-kid-desk-school', '老式课桌', 'kids', [86, 48, 58.6], SCHOOL_PALS, schoolDesk, { ...list(KID_DESK), mats: ['wood', 'metal', 'metal'], surface: SD.h, surfaces: SD_SURFS }),
  define('nr-kid-chair-heart', '心形靠背小木椅', 'kids', [35, 35, 61.5], HEART_PALS, fitBuild(heartChair), { ...list(KID_CHAIR), mats: ['wood', 'paint', 'paint'] }),
  define('nr-box-trunk', '描金漆衣箱', 'storage', [42.2, 30.8, 24.6], TRUNK_PALS, fitBuild(giltTrunk), { prop: true, ...list(CLOSET_BOX), mats: ['plastic', 'metal', 'metal'] }),
  define('nr-box-hat', '条纹帽盒', 'storage', [36.8, 36.8, 26], HATBOX_PALS, fitBuild(hatBox), { prop: true, ...list(CLOSET_BOX), mats: ['paper', 'paper', 'fabric'] }),
  define('nr-box-wire', '衬布铁丝筐', 'storage', [43.2, 30.2, 26.4], WIRE_PALS, fitBuild(wireBin), { prop: true, ...list(CLOSET_BOX), mats: ['metal', 'fabric', 'fabric'] }),
]
