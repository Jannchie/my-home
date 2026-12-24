// 桌面和生活小物（do- 前缀，全是摆件）：三联翻转沙漏、黄铜望远镜、旋转木马八音盒、地球仪台灯、折纸台灯、首饰托盘、
// 拨盘计时器、木片恐龙骨架、扩香石、桌上小书架、伽利略温度计、黄铜天平。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, capsule, cup, cyl, leaf, puck, rbox, shade, torus, tray } from '../toon'
import { C, rng, type AssetDef } from '../kit'
import { PI, cappedTube, cylX, cylZ, fitBuild, ghostOutlined, lathe, lit, mesh, noOutline, rod3, sideSlab, taperRod3, type V2, type V3 } from '../geo'
import { CL, CN, I, J, M, N, PROP, R, define, type Pal } from '../packkit'

const BRASS = '#c9a25a'
const LAMP = '#fff2b8'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 挪到位的小组合 */
function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  g.add(...parts)
  g.position.set(x, y, z)
  return g
}

// ---------- 三联翻转沙漏：两根立柱架着一只能整个翻过来的框，框里并排三只不同颜色的沙漏 ----------

const TT = { cy: 13.4, hh: 5.8, dx: 5.6 }
/** 沙漏内廓：离细颈 v 处的半径 */
const ttR = (v: number) => {
  const u = Math.min(1, Math.abs(v) / 3.6)
  return 0.32 + 1.95 * u * u * (3 - 2 * u)
}
function turningSandtimer(p: string[]) {
  const [wood, metal, ...sands] = p
  const g = new THREE.Group()
  g.add(rbox(25, 1.6, 9, wood, {}, 0.6))
  for (const s of [-1, 1]) {
    g.add(sideSlab([[-3, 1.4], [3, 1.4], [1.7, TT.cy], [1.2, TT.cy + 1.5], [0, TT.cy + 2], [-1.2, TT.cy + 1.5], [-1.7, TT.cy]], 1.2, wood, s * 11, { bevel: 0.2 }))
    g.add(cylX(0.45, 3.4, metal, s * 10.6, TT.cy, 0, 12), cylX(1, 0.9, metal, s * 12, TT.cy, 0, 18))
  }
  // 翻转框
  for (const s of [-1, 1]) g.add(rbox(18.6, 1.1, 6, wood, { y: TT.cy + s * (TT.hh + 0.55) - 0.55 }, 0.4), rbox(0.9, TT.hh * 2 + 0.6, 4, wood, { x: s * 9, y: TT.cy - TT.hh - 0.3 }, 0.3))
  const steps = (a: number, b: number, n: number) => range(n + 1).map((i) => a + ((b - a) * i) / n)
  range(3).forEach((i) => {
    const glass: V2[] = steps(-TT.hh, TT.hh, 20).map((v) => [ttR(v), v])
    const h = 1.8 + i * 0.7
    const upper: V2[] = [[0, 0.1], ...steps(0.1, h, 6).map((v): V2 => [ttR(v) * 0.92, v]), [0, h - 0.4]]
    const b = -TT.hh + 0.1
    const lower: V2[] = [[0, b], [ttR(b) * 0.92, b], [ttR(b) * 0.92, b + 1.3], [ttR(b) * 0.5, b + 2.2], [0, b + 2.9]]
    const c = sands[i % sands.length]
    g.add(
      at((i - 1) * TT.dx, TT.cy, 0,
        ghostOutlined(noOutline(lathe([[0, -TT.hh], ...glass, [0, TT.hh]], C.glass, 24)), C.glass, 0.3),
        lathe(upper, c, 18), lathe(lower, c, 18), cyl(0.09, 0.09, -b - 2.7, c, { y: b + 2.8 }, 6),
        ...[-1, 1].map((s) => cyl(2.55, 2.55, 0.5, metal, { y: s * (TT.hh - 0.2) - 0.25 }, 20))),
    )
  })
  return g
}

// ---------- 桌面黄铜望远镜：三节镜筒架在木三脚架上，略微仰头 ----------

function brassTelescope(p: string[]) {
  const [brass, wood, wrap] = p
  const g = new THREE.Group()
  const hy = 21
  for (const i of range(3)) {
    const a = PI / 2 + (i / 3) * PI * 2 + PI
    const [cx, cz] = [Math.cos(a), Math.sin(a)]
    g.add(taperRod3([cx * 1.6, hy - 1.4, cz * 1.6], [cx * 10.6, 0.7, cz * 10.6], 0.75, 0.5, wood, 10))
    g.add(ball(0.75, brass, { x: cx * 10.7, y: 0.75, z: cz * 10.7 }))
    g.add(rod3([0, 9.6, 0], [cx * 6, 10, cz * 6], 0.22, brass, 8))
  }
  g.add(cyl(0.9, 0.9, 1, brass, { y: 9.1 }, 14), cyl(2.5, 2.1, 2, brass, { y: hy - 2.2 }, 20), cyl(1, 1.3, 2.6, brass, { y: hy - 0.4 }, 14))
  // 叉架 + 横轴
  for (const s of [-1, 1]) g.add(rbox(0.6, 5, 1.8, brass, { x: s * 2.9, y: hy + 2 }, 0.3))
  g.add(rbox(6.4, 0.8, 2, brass, { y: hy + 1.8 }, 0.3), cylX(0.5, 8, brass, 0, hy + 5.6, 0, 12))
  for (const s of [-1, 1]) g.add(cylX(1, 0.8, brass, s * 4, hy + 5.6, 0, 16))
  // 镜筒：沿 +z，物镜朝前
  const t = new THREE.Group()
  const tubeC = (r: number, len: number, c: string, z0: number) => cylZ(r, len, c, 0, 0, z0 + len / 2, 28)
  t.add(tubeC(2.2, 15.4, wrap, -5))
  t.add(tubeC(2.5, 1.2, brass, 9.8), tubeC(2.5, 1, brass, -5.4), tubeC(2.35, 1.2, brass, 1))
  t.add(tubeC(1.75, 7.5, brass, -12), tubeC(1.95, 0.8, brass, -12.2), tubeC(1.35, 5.5, brass, -17), tubeC(1.7, 1.4, wood, -18))
  const hood = lathe([[2.3, 0], [2.75, 0.4], [2.75, 5], [2.45, 5], [2.45, 1.2], [0, 1.2]], brass, 28)
  hood.rotation.x = PI / 2
  hood.position.z = 10.6
  t.add(hood, noOutline(cylZ(2.42, 0.4, '#9fc4d8', 0, 0, 12, 28)), noOutline(cylZ(1, 0.3, '#3d4650', 0, 0, -18, 16)))
  // 调焦旋钮
  t.add(cylX(0.35, 5, brass, 0, -1.7, -7, 10), ...[-1, 1].map((s) => cylX(0.8, 0.7, brass, s * 2.5, -1.7, -7, 14)))
  t.position.set(0, hy + 5.6, 0)
  t.rotation.x = -0.24
  g.add(t)
  return g
}

// ---------- 旋转木马八音盒：圆鼓底座带摇柄，六匹木马穿在铜杆上，条纹伞顶 ----------

/** 小木马（头朝 +x）：背高约 0，铜杆从身子中间穿过 */
function ponyParts(body: string, mane: string, saddle: string) {
  const g = new THREE.Group()
  g.add(ball(1.15, body, {}, [1.45, 0.85, 0.72], [12, 8]))
  g.add(taperRod3([1.1, 0.2, 0], [2, 1.9, 0], 0.62, 0.45, body, 8))
  g.add(ball(0.55, body, { x: 2.35, y: 1.95 }, [1.45, 0.85, 0.75], [10, 8]))
  g.add(cappedTube([[0.85, 0.95, 0], [1.4, 1.75, 0], [1.95, 2.45, 0]], 0.27, mane, { seg: 4, radial: 5 }))
  g.add(cappedTube([[-1.5, 0.3, 0], [-2.05, 0, 0], [-2.1, -1, 0]], 0.26, mane, { seg: 4, radial: 5 }))
  g.add(ball(0.75, saddle, { y: 0.52 }, [1.1, 0.7, 1.05], [8, 6]))
  for (const s of [-1, 1]) {
    g.add(taperRod3([0.95, -0.4, s * 0.45], [1.75, -1.35, s * 0.45], 0.3, 0.2, body, 6), rod3([1.75, -1.35, s * 0.45], [1.35, -2.1, s * 0.45], 0.2, body, 6))
    g.add(taperRod3([-1, -0.4, s * 0.45], [-1.75, -1.3, s * 0.45], 0.32, 0.2, body, 6), rod3([-1.75, -1.3, s * 0.45], [-2.05, -2.1, s * 0.45], 0.2, body, 6))
  }
  return g
}
function carouselBox(p: string[]) {
  const [main, stripe, pony] = p
  const g = new THREE.Group()
  g.add(lathe([[0, 0], [9.6, 0], [9.8, 0.5], [9, 1.3], [8.7, 1.6], [8.7, 4.6], [9, 4.9], [9.6, 5.4], [9.6, 6], [9.3, 6.2], [0, 6.2]], main, 40))
  g.add(torus(8.8, 0.25, BRASS, { y: 3.1 }, PI * 2, [6, 40]).rotateX(PI / 2))
  for (const i of range(8)) {
    const a = ((i + 0.5) / 8) * PI * 2
    g.add(ball(0.6, stripe, { x: Math.cos(a) * 8.7, y: 3.1, z: Math.sin(a) * 8.7 }))
  }
  // 摇柄
  g.add(cylX(0.35, 3, BRASS, 10, 3.1, 0, 10), rbox(0.5, 3, 0.8, BRASS, { x: 11.4, y: 2.8 }, 0.2), cylX(0.55, 1.8, main, 12.4, 5.3, 0, 12))
  // 中柱
  g.add(lathe([[2.6, 6.1], [2.6, 6.8], [1.9, 7.2], [1.9, 16.4], [2.6, 17], [2.6, 17.6]], stripe, 24))
  for (const y of [9, 12, 15]) g.add(torus(1.95, 0.16, BRASS, { y }, PI * 2, [6, 24]).rotateX(PI / 2))
  // 木马：一高一低
  for (const i of range(6)) {
    const a = (i / 6) * PI * 2
    const [x, z] = [Math.cos(a) * 6.3, Math.sin(a) * 6.3]
    g.add(cyl(0.2, 0.2, 11.6, BRASS, { x, y: 6, z }, 8))
    const h = ponyParts(i % 2 ? pony : shade(pony, -0.08), i % 2 ? main : stripe, i % 2 ? stripe : main)
    h.position.set(x, i % 2 ? 12.4 : 10.4, z)
    h.rotation.y = -a - PI / 2
    g.add(h)
  }
  // 伞顶：十二瓣条纹 + 一圈垂边
  g.add(cyl(9, 9, 0.5, shade(stripe, -0.05), { y: 17.4 }, 40))
  for (const i of range(12)) {
    const c = i % 2 ? main : stripe
    const w = (PI * 2) / 12
    g.add(lathe([[9.4, 17.3], [9.7, 17.3], [9.7, 19], [6, 20.7], [2.8, 22.8], [0.01, 24.8]], c, 4, [i * w, w]))
    const a = (i + 0.5) * w
    g.add(ball(1, c, { x: Math.sin(a) * 9.45, y: 17.4, z: Math.cos(a) * 9.45 }, [1, 0.9, 0.35], [10, 8]).rotateY(a))
  }
  g.add(cyl(0.5, 0.9, 1, BRASS, { y: 24.2 }, 14), ball(0.9, BRASS, { y: 25.9 }))
  return g
}

// ---------- 地球仪台灯：球体透出暖光，大陆贴在球面上，斜轴黄铜弓架 ----------

/** 各大陆的大致轮廓（经度, 纬度），画成从中心往外的扇面，凹进去的地方略有出入 */
const LANDS: [number, number][][] = [
  [[-165, 62], [-140, 70], [-110, 72], [-85, 70], [-62, 58], [-56, 50], [-70, 43], [-80, 30], [-83, 25], [-96, 27], [-90, 18], [-80, 9], [-95, 15], [-108, 24], [-122, 36], [-126, 48], [-148, 59]],
  [[-78, 8], [-60, 8], [-50, 0], [-36, -7], [-40, -21], [-55, -34], [-66, -46], [-70, -54], [-74, -45], [-71, -20], [-80, -5]],
  [[-50, 61], [-22, 71], [-20, 81], [-45, 83], [-68, 77], [-54, 68]],
  [[-16, 15], [-8, 32], [10, 37], [32, 31], [43, 12], [51, 11], [40, -10], [33, -27], [20, -34], [12, -17], [9, 3], [-8, 5]],
  [[-9, 37], [-9, 43], [0, 49], [10, 55], [6, 60], [22, 70], [42, 67], [55, 60], [48, 46], [35, 45], [25, 37], [14, 40], [3, 42]],
  [[42, 66], [70, 72], [105, 77], [140, 72], [178, 67], [160, 60], [142, 52], [130, 42], [121, 32], [118, 23], [107, 11], [98, 17], [88, 22], [78, 8], [71, 21], [58, 25], [45, 13], [36, 32], [48, 46]],
  [[114, -22], [130, -12], [137, -13], [142, -11], [153, -27], [146, -39], [134, -33], [116, -34]],
  [[100, 4], [118, 5], [134, -2], [150, -9], [128, -8], [106, -7]],
]
function landPatch(poly: [number, number][], r: number, color: string, k: number) {
  const n = poly.length * 3
  // 每条边三等分，绕中心一圈圈往里收
  const edge = range(n).map((i): [number, number] => {
    const a = poly[Math.floor(i / 3)]
    const b = poly[(Math.floor(i / 3) + 1) % poly.length]
    const t = (i % 3) / 3
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  })
  const cx = edge.reduce((s, q) => s + q[0], 0) / n
  const cy = edge.reduce((s, q) => s + q[1], 0) / n
  const pos: number[] = []
  const put = (lon: number, lat: number, rr: number) => {
    const [a, b] = [(lon * PI) / 180, (lat * PI) / 180]
    pos.push(Math.cos(b) * Math.sin(a) * rr, Math.sin(b) * rr, Math.cos(b) * Math.cos(a) * rr)
  }
  const ks = [1, 0.97, 0.72, 0.45, 0.2]
  ks.forEach((s, i) => edge.forEach(([x, y]) => put(cx + (x - cx) * s, cy + (y - cy) * s, i ? r + 0.12 : r - 0.1)))
  put(cx, cy, r + 0.12)
  const idx: number[] = []
  const tri = (a: number, b: number, c: number) => idx.push(a, b, c)
  for (let i = 0; i + 1 < ks.length; i++)
    for (let j = 0; j < n; j++) {
      const [a, b] = [i * n + j, i * n + ((j + 1) % n)]
      tri(a, b + n, b)
      tri(a, a + n, b + n)
    }
  for (let j = 0; j < n; j++) tri((ks.length - 1) * n + j, ks.length * n, (ks.length - 1) * n + ((j + 1) % n))
  // 朝外：逐个三角按球心方向摆正
  const v = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [v(idx[i]), v(idx[i + 1]), v(idx[i + 2])]
    if (b.clone().sub(a).cross(c.clone().sub(a)).dot(a) < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return lit(noOutline(mesh(geo, color)), color, k)
}
function globeLamp(p: string[]) {
  const [sea, land, wood] = p
  const g = new THREE.Group()
  const r = 9.4
  const cy = 16.4
  const tilt = 0.41
  g.add(lathe([[0, 0], [7.4, 0], [7.6, 0.5], [7.4, 1.3], [5, 1.9], [2, 2.3], [1.3, 3], [1.1, 4.8], [0, 4.8]], wood, 32))
  g.add(torus(5, 0.2, BRASS, { y: 1.9 }, PI * 2, [6, 32]).rotateX(PI / 2))
  // 弓架在球的 -x 侧，从南极绕到北极
  const arm = new THREE.Group()
  arm.add(torus(r + 1.4, 0.45, BRASS, {}, PI, [8, 36]).rotateZ(PI / 2))
  for (const s of [-1, 1]) arm.add(cyl(0.35, 0.35, 2.4, BRASS, { y: s * (r + 0.9) - 1.2 }, 10), ball(0.75, BRASS, { y: s * (r + 1.7) }))
  const earth = new THREE.Group()
  earth.add(lit(noOutline(ball(r, sea, {}, undefined, [36, 24])), sea, 0.55), ...LANDS.map((q) => landPatch(q, r, land, 0.4)))
  earth.rotation.y = -0.5
  arm.add(earth)
  arm.position.y = cy
  arm.rotation.z = -tilt
  g.add(arm)
  // 立柱顶到弓架最低处
  g.add(cyl(0.6, 0.8, cy - r - 1.4 - 4.2, BRASS, { y: 4.5 }, 14))
  // 拉线开关
  g.add(cyl(0.7, 0.8, 0.8, BRASS, { x: 4.4, y: 1.6, z: 3.4 }, 14))
  return g
}

// ---------- 折纸台灯：菱形折痕的纸罩（上下错半格的三角面），木底座、木顶圈 ----------

function origamiLamp(p: string[]) {
  const [paper, wood] = p
  const g = new THREE.Group()
  const n = 11
  const rows = 8
  const [y0, y1] = [4, 26]
  const pt = (i: number, j: number): V3 => {
    const v = i / rows
    const r = 5.2 + 5.4 * Math.sin(PI * (0.14 + v * 0.74)) ** 0.8
    const a = ((j + (i % 2 ? 0.5 : 0)) / n) * PI * 2
    return [Math.cos(a) * r, y0 + (y1 - y0) * v, Math.sin(a) * r]
  }
  const pos: number[] = []
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < n; j++) {
      const o = i % 2
      const [a, b, c, d] = [pt(i, j), pt(i, j + 1), pt(i + 1, j), pt(i + 1, j + 1)]
      // 错半格：两种三角交替
      pos.push(...(o ? [a, d, b, a, c, d] : [a, c, b, b, c, d]).flat())
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.computeVertexNormals()
  const sh = lit(noOutline(mesh(geo, paper)), paper, 0.16)
  // 自己透光：不接自己折出来的影子
  sh.receiveShadow = false
  g.add(sh)
  // 折边：斜着的山折压一条细边，平面着色的明暗差之外也看得出菱形
  const fold = shade(paper, -0.1)
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < n; j++) for (const k of i % 2 ? [0, 1] : [0, -1]) g.add(noOutline(rod3(pt(i, j), pt(i + 1, j + k), 0.09, fold, 4)))
  g.add(lit(noOutline(ball(3.2, LAMP, { y: 13 })), LAMP, 0.9))
  g.add(cyl(0.6, 0.6, 9, wood, { y: 2.4 }, 12))
  g.add(puck(8.4, 2.6, wood), cyl(7.4, 7.4, 2, shade(wood, -0.06), { y: 2.5 }, 32), cyl(7.4, 7.4, 1.2, wood, { y: 25.4 }, 32))
  g.add(cyl(1, 1, 0.7, BRASS, { y: 26.5 }, 16), ball(0.9, BRASS, { y: 27.7 }))
  // 触摸开关 + 出线
  g.add(cyl(1, 1, 0.5, BRASS, { y: 1.1, z: 8.2 }, 16).rotateX(PI / 2))
  g.add(cappedTube([[0, 1, -8.2], [0, 0.6, -10], [2, 0.35, -11.6]], 0.3, shade(wood, -0.1), { seg: 12, radial: 6 }))
  return g
}

// ---------- 分层首饰托盘：三层绒布浅盘错开转在一根铜柱上，盘里放着戒指、珍珠项链、耳钉、手镯 ----------

function jewelryTiers(p: string[]) {
  const [wood, velvet] = p
  const g = new THREE.Group()
  const px = -8.6
  g.add(rbox(25, 1.4, 16, wood, {}, 0.6), cyl(0.7, 0.7, 19.6, BRASS, { x: px, y: 1.2, z: -4.4 }, 16), ball(1.1, BRASS, { x: px, y: 21.3, z: -4.4 }))
  const T: [number, number, number, number][] = [
    [1.3, 22, 13, 0],
    [8.4, 19, 11, -0.16],
    [15, 15, 9, 0.2],
  ]
  // 每层：转轴在盘的左后角
  T.forEach(([y, w, d, ry], i) => {
    const t = new THREE.Group()
    const [cx, cz] = [w / 2 - 1.8, d / 2 - 1.8]
    const parts = at(cx, 0, cz, tray(w, 2.4, d, 0.7, wood, {}), rbox(w - 1.6, 0.8, d - 1.6, velvet, { y: 0.6 }, 0.3))
    t.add(parts, cyl(1.3, 1.3, 2.7, BRASS, { y: -0.1 }, 18))
    if (i === 0) {
      // 两条戒指枕 + 戒指，旁边一只手镯
      for (const k of [0, 1]) {
        parts.add(rbox(11, 1.8, 2.4, shade(velvet, 0.08), { x: 3.6, y: 1.2, z: -1.6 + k * 4 }, 0.9))
        for (const j of range(4)) {
          parts.add(torus(1, 0.17, (j + k) % 2 ? BRASS : '#d5d9de', { x: j * 2.6 - 0.3, y: 2.8, z: -1.6 + k * 4 }, PI * 2, [6, 18]).rotateY(PI / 2))
          parts.add(ball(0.35, ['#d8574f', '#4f8fc0', '#5aa67c', '#e8e4f4'][(j + k * 2) % 4], { x: j * 2.6 - 0.3, y: 3.95, z: -1.6 + k * 4 }))
        }
      }
      parts.add(torus(2.7, 0.35, BRASS, { x: -5.6, y: 1.7, z: 2.2 }, PI * 2, [8, 28]).rotateX(PI / 2))
    } else if (i === 1) {
      // 珍珠项链盘成一圈
      for (const j of range(26)) {
        const a = (j / 26) * PI * 2
        parts.add(ball(0.46, '#f4efe4', { x: 1.6 + Math.cos(a) * (4.4 + 0.5 * Math.sin(a * 3)), y: 1.8, z: Math.sin(a) * 2.9 }))
      }
      parts.add(ball(0.75, '#4f8fc0', { x: 1.6, y: 1.9, z: 1.4 }))
    } else {
      for (const j of range(6)) parts.add(cyl(0.12, 0.12, 0.7, BRASS, { x: -2 + (j % 3) * 3, y: 1.3, z: j < 3 ? -1.4 : 1.6 }, 6), ball(0.55, j % 2 ? BRASS : '#e7a9b6', { x: -2 + (j % 3) * 3, y: 2.2, z: j < 3 ? -1.4 : 1.6 }))
    }
    t.position.set(px, y, -4.4)
    t.rotation.y = ry
    g.add(t)
  })
  return g
}

// ---------- 拨盘计时器：竖立的圆饼，白盘面上一圈刻度，剩余时间是一片扇形，中间大旋钮 ----------

function dialTimer(p: string[]) {
  const [body, wedge, face] = p
  const g = new THREE.Group()
  const cy = 6.2
  const cz = lathe([[0, -2.4], [4.7, -2.4], [4.8, -2.38], [5.5, -1.75], [5.58, -1.6], [5.6, -1.5], [5.6, 1.5], [5.58, 1.6], [5.25, 2.15], [5.15, 2.2], [4.95, 2.2], [4.9, 2.15], [4.9, 1.75], [4.85, 1.7], [0, 1.7]], body, 48)
  cz.rotation.x = PI / 2
  cz.position.y = cy
  g.add(cz, cylZ(4.85, 0.3, face, 0, cy, 1.75, 40))
  // 剩余 25 分钟的扇形（从 12 点逆时针）
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.absarc(0, 0, 3.5, PI / 2, PI / 2 + (25 / 60) * PI * 2, false)
  s.closePath()
  const fan = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false, curveSegments: 24 }), wedge)
  fan.position.set(0, cy, 1.8)
  g.add(fan)
  const ink = '#4a4a4e'
  for (const i of range(60)) {
    const a = (i / 60) * PI * 2
    const big = i % 5 === 0
    const m = noOutline(box(big ? 0.2 : 0.1, big ? 0.8 : 0.4, 0.2, ink, { y: big ? 3.75 : 4.1, z: 1.9 }))
    const h = new THREE.Group()
    h.add(m)
    h.position.y = cy
    h.rotation.z = a
    g.add(h)
  }
  // 旋钮
  g.add(cylZ(1.5, 1.5, body, 0, cy, 2.7, 24))
  const grip = new THREE.Group()
  grip.add(rbox(0.8, 3, 1.1, shade(body, 0.08), { y: -1.5, z: 3.5 }, 0.35), rbox(0.24, 1, 0.3, face, { y: 0.4, z: 3.95 }, 0))
  grip.position.y = cy
  grip.rotation.z = (25 / 60) * PI * 2
  g.add(grip)
  // 底脚、背后的电池盖和蜂鸣孔
  g.add(rbox(6.4, 1.5, 4.4, shade(body, -0.06), {}, 0.6))
  g.add(cylZ(2.6, 0.5, shade(body, -0.08), 0, cy, -2.45, 28), rbox(2.4, 0.4, 0.4, shade(body, -0.2), { y: cy - 0.2, z: -2.75 }, 0.1))
  return g
}

// ---------- 木片拼装恐龙骨架：腕龙，一片脊骨轮廓插上肋骨片、腿片，立在小木台上 ----------

/** 一条弯骨的轮廓：中线 + 各点半宽 → 闭合轮廓 */
function ribbon(mid: V2[], w: number[]): V2[] {
  const c = new THREE.CatmullRomCurve3(mid.map(([a, b]) => new THREE.Vector3(a, b, 0)), false, 'centripetal')
  const n = mid.length * 4
  const l: V2[] = []
  const r: V2[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const q = c.getPoint(t)
    const d = c.getTangent(t)
    const f = t * (w.length - 1)
    const k = Math.min(w.length - 2, Math.floor(f))
    const h = w[k] + (w[k + 1] - w[k]) * (f - k)
    l.push([q.x - d.y * h, q.y + d.x * h])
    r.push([q.x + d.y * h, q.y - d.x * h])
  }
  return [...l, ...r.reverse()]
}
function woodDino(p: string[]) {
  const [wood, base] = p
  const g = new THREE.Group()
  const dark = shade(wood, -0.07)
  const t = 0.6
  /** 竖着、沿 x 方向的木片（[x, y] 轮廓） */
  const long = (pts: V2[], z: number, c: string) => {
    const h = new THREE.Group()
    h.add(sideSlab(pts.map(([x, y]): V2 => [-x, y]), t, c, z, { bevel: 0.06 }))
    h.rotation.y = -PI / 2
    h.scale.x = -1
    return h
  }
  // 朝 +x：头、颈、背、尾一整片
  g.add(long(ribbon([[14.6, 24.6], [12.6, 23.2], [10.4, 18.6], [7.4, 14.4], [2.5, 13.4], [-3, 12.4], [-8, 10], [-13, 6.6], [-19, 5]], [0.7, 0.8, 0.9, 1.3, 1.5, 1.4, 1, 0.6, 0.25]), 0, wood))
  // 头：下颌张开一点
  g.add(long([[12, 22.8], [13, 25.7], [14.2, 26.2], [15.4, 25.4], [17.4, 24.4], [17.3, 23.6], [15.2, 23.7], [17, 22.7], [16.6, 22.2], [14, 22.6]], 0, wood))
  // 颈椎、尾椎的横片
  const cross = (x: number, y: number, h: number, w: number, rot: number) => {
    const m = rbox(t, h, w, dark, { y: -h / 2 }, 0.15)
    const q = at(x, y, 0, m)
    q.rotation.z = rot
    g.add(q)
  }
  for (const [x, y, r] of [[12.1, 22, -0.35], [11.2, 20, -0.4], [10, 17.8, -0.5], [8.6, 15.8, -0.65]]) cross(x, y, 2.6, 2.4, r)
  for (const [x, y, h, w, r] of [[-7, 10.6, 2.8, 2.8, 0.4], [-9.6, 9, 2.4, 2.3, 0.5], [-12, 7.3, 1.9, 1.8, 0.5], [-14.4, 6.1, 1.5, 1.4, 0.3]]) cross(x, y, h, w, r)
  // 肋骨：两头细的弧形，套在脊骨上
  for (const i of range(6)) {
    const x = 5 - i * 1.9
    const k = [0.82, 0.98, 1.05, 1.03, 0.92, 0.74][i]
    const top = 14.1 - i * 0.3
    const arc = (r: number, dy: number): V2[] => range(17).map((j): V2 => {
      const a = -0.55 + (j / 16) * (PI + 1.1)
      return [Math.cos(a) * r * k * 0.86, top - 3.3 * k + dy + Math.sin(a) * r * k]
    })
    g.add(sideSlab([...arc(3.9, 0), ...arc(3, -0.05).reverse()], t, i % 2 ? dark : wood, x, { bevel: 0.06 }))
  }
  // 腿片：前腿高、后腿稍弯；肩 / 胯各一片横板插在脊骨上
  g.add(rbox(1.6, 1.1, 8.6, dark, { x: 6.2, y: 12.4 }, 0.2), rbox(1.6, 1.1, 7.6, dark, { x: -5.4, y: 10.6 }, 0.2))
  for (const s of [-1, 1]) {
    g.add(long(ribbon([[6.2, 13.6], [6.8, 9.6], [6, 6], [6.3, 2.2]], [1, 1, 0.65, 0.75]), s * 3.8, wood))
    g.add(long(ribbon([[-5.4, 11.8], [-4.6, 8.4], [-6.4, 5], [-6, 2.2]], [1.2, 1.1, 0.7, 0.8]), s * 3.3, wood))
    g.add(rbox(2.6, 0.9, 1.7, dark, { x: 6.7, y: 1.5, z: s * 3.8 }, 0.2), rbox(2.6, 0.9, 1.7, dark, { x: -5.6, y: 1.5, z: s * 3.3 }, 0.2))
  }
  g.add(rbox(22, 1.6, 11.5, base, {}, 0.6), rbox(6, 0.8, 0.3, BRASS, { y: 0.4, z: 5.75 }, 0.1))
  return g
}

// ---------- 扩香石：小陶盘里几块凿面的矿石，滴上精油慢慢散味；旁边一瓶滴管精油 ----------

/** 凿面石块：二十面体细分一次，顶点随机推拉，平面着色 */
function chunk(r: number, color: string, seed: number, sq: V3) {
  const geo = new THREE.IcosahedronGeometry(1, 1)
  const p = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    // 同一个顶点在各个面里推拉相同
    const n = Math.sin(x * 12.7 + y * 31.1 + z * 7.7 + seed) * 43758.5
    const k = r * (0.84 + 0.24 * (n - Math.floor(n)))
    p.setXYZ(i, x * k * sq[0], Math.max(-0.62 * r, y * k) * sq[1], z * k * sq[2])
  }
  geo.computeVertexNormals()
  return mesh(geo, color)
}
function aromaStone(p: string[]) {
  const [dish, stone, crystal] = p
  const g = new THREE.Group()
  g.add(lathe([[0, 0], [5.6, 0], [6.6, 0.4], [8.2, 1.8], [8.1, 2.1], [7.7, 2], [6.2, 0.9], [0, 0.8]], dish, 40).translateX(-1.4))
  const put = (m: THREE.Mesh, x: number, y: number, z: number, ry: number) => {
    m.position.set(x, y, z)
    m.rotation.y = ry
    g.add(m)
  }
  put(chunk(3, stone, 1, [1.15, 1, 1]), -3.4, 2.5, -1.2, 0.3)
  put(chunk(2.3, shade(stone, 0.06), 5, [1, 1.1, 1]), 1.2, 2.2, -1.8, 1.4)
  put(chunk(1.9, crystal, 9, [1.2, 0.9, 1]), -0.6, 1.7, 2.4, 0.8)
  put(chunk(1.3, stone, 13, [1, 1, 1.1]), 2.8, 1.5, 1.4, 2)
  put(chunk(1.2, shade(crystal, 0.08), 21, [1, 1, 1]), -4.8, 1.5, 2.6, 2.6)
  // 紫水晶似的尖柱
  for (const [x, z, h, rz] of [[-1.2, -2.2, 5.4, 0.12], [-0.4, -3, 4, -0.2], [-2, -3.1, 4.2, 0.3]]) {
    const c = lathe([[0, 0], [0.75, 0], [0.8, h * 0.72], [0, h]], crystal, 6)
    c.position.set(x, 2, z)
    c.rotation.z = rz
    g.add(c)
  }
  // 精油瓶
  const amber = '#9a5a2a'
  g.add(at(8.6, 0, 1.4, lathe([[0, 0], [1.6, 0], [1.75, 0.2], [1.75, 4.2], [1.4, 4.9], [0.8, 5.2], [0.8, 5.8], [0, 5.8]], amber, 24), cyl(1.79, 1.79, 2.2, '#f1ece2', { y: 1.2 }, 24), cyl(1.05, 1.05, 1.2, '#3b3a3c', { y: 5.5 }, 18), capsule(0.6, 1.4, '#3b3a3c', { y: 6.4 }, [4, 12])))
  return g
}

// ---------- 桌上小书架：两层斜口小架子，几本立着的书、一摞横放的书，顶上一盆垂叶绿植 ----------

/** 一本书（立着，书脊朝 +z，底在 y） */
function smallBook(w: number, h: number, d: number, color: string) {
  const g = new THREE.Group()
  for (const s of [-1, 1]) g.add(box(0.25, h, d, color, { x: s * (w / 2 - 0.125) }))
  g.add(box(w, h, 0.4, color, { z: d / 2 - 0.2 }), box(w - 0.3, h - 0.6, d - 0.7, '#f3ecdc', { y: 0.3, z: -0.1 }))
  g.add(box(w + 0.1, 0.5, 0.3, shade(color, 0.16), { y: h * 0.72, z: d / 2 - 0.05 }))
  return g
}
const DESK_LEAF = '#6fa06a'
function miniBookshelf(p: string[]) {
  const [wood, pot, ...books] = p
  const g = new THREE.Group()
  for (const s of [-1, 1]) g.add(sideSlab([[-8, 0], [8, 0], [8, 3.5], [3.6, 17], [2, 27.4], [-8, 27.4]], 1.2, wood, s * 17.4, { bevel: 0.25 }))
  g.add(rbox(34, 1.2, 15.4, wood, { y: 1, z: 0 }, 0.3), rbox(34, 1.2, 10.8, wood, { y: 16, z: -2.1 }, 0.3), rbox(34, 25.4, 0.8, shade(wood, -0.05), { y: 1.2, z: -7.5 }, 0.2))
  const r = rng(17)
  let x = -16.6
  range(8).forEach((i) => {
    const w = 1.5 + r() * 1.5
    const h = 10.4 + r() * 3
    g.add(at(x + w / 2, 2.15, -1.6 + r() * 0.6, smallBook(w - 0.08, h, 10.4, books[i % books.length])))
    x += w
  })
  // 下层右边：横放两本
  range(2).forEach((i) => {
    const b = smallBook(1.7 + i * 0.3, 12 - i * 1.4, 9, books[(i + 2) % books.length])
    b.rotation.z = PI / 2
    b.position.set(16.2 - i * 0.6, 2.15 + (i ? 1.7 + 1 : 0.85), -1.4)
    g.add(b)
  })
  // 上层：左边几本矮书，右边一盆垂叶
  let x2 = -16.6
  range(5).forEach((i) => {
    const w = 1.4 + r() * 1.3
    g.add(at(x2 + w / 2, 17.15, -2.6, smallBook(w - 0.08, 9.4 + r() * 2.4, 8.4, books[(i + 1) % books.length])))
    x2 += w
  })
  const [px, pz] = [9.4, -2.4]
  g.add(at(px, 17.1, pz, cup(3.6, 2.7, 5.6, 0.5, pot), cyl(2.9, 2.9, 0.6, '#5d4634', { y: 4.4 }, 20)))
  range(9).forEach((i) => {
    const a = (i / 9) * PI * 2 + 0.3
    // 往后的枝条短、往上长，别戳穿背板
    const back = Math.sin(a) < -0.2
    const reach = back ? 2.2 : 4.6 + (i % 3) * 0.6
    const end = back ? 28.4 : 18.6 + (i % 3) * 2.4
    const [cx, cz] = [Math.cos(a), Math.sin(a) * (back ? 0.7 : 1)]
    const pts: V3[] = [[px + cx, 21.6, pz + cz], [px + cx * reach * 0.6, 25.6, pz + cz * reach * 0.6], [px + cx * reach, end, pz + cz * reach]]
    g.add(cappedTube(pts, 0.14, shade(DESK_LEAF, -0.1), { seg: 8, radial: 5 }))
    const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)))
    for (const [j, k] of [0.4, 0.6, 0.8, 1].entries()) {
      const q = c.getPoint(k)
      const l = leaf(2.6, shade(DESK_LEAF, (j % 2) * 0.07), { x: q.x, y: q.y, z: q.z }, [8, 6])
      l.rotation.set(0.4, -a + PI / 2 + (j % 2 ? 0.5 : -0.5), 0)
      g.add(l)
    }
  })
  return g
}

// ---------- 伽利略温度计：玻璃管里六只彩色玻璃球，各坠一块铜牌，随温度浮沉 ----------

function galileo(p: string[]) {
  const [wood, ...c] = p
  const g = new THREE.Group()
  g.add(puck(5.4, 2, wood), cyl(3.4, 4.2, 1, wood, { y: 1.8 }, 32))
  g.add(ghostOutlined(noOutline(lathe([[0, 2.6], [2.7, 2.6], [2.9, 3], [2.9, 30], [2.5, 31.4], [1, 32.4], [0, 32.6]], '#cfe6f0', 32)), '#cfe6f0', 0.4))
  // 沉在底下三只，浮在上面三只
  const ys = [5.9, 9.6, 13.3, 21.2, 24.8, 28.4]
  ys.forEach((y, i) => {
    const x = i % 2 ? 0.55 : -0.55
    const z = i % 3 ? 0.25 : -0.3
    g.add(ball(1.55, c[i % c.length], { x, y, z }, undefined, [18, 14]), cyl(0.12, 0.12, 0.6, BRASS, { x, y: y - 2, z }, 6), cyl(0.62, 0.62, 0.2, BRASS, { y: -0.1 }, 16).translateX(x).translateY(y - 2.4).translateZ(z).rotateX(PI / 2))
  })
  g.add(ball(0.8, BRASS, { y: 33.1 }), cyl(1.3, 1.5, 0.8, BRASS, { y: 32 }, 20))
  return g
}

// ---------- 黄铜天平：木台、立柱、横梁略微倾斜，两只吊盘；一边放砝码，一边放一颗果子 ----------

function balanceScale(p: string[]) {
  const [brass, wood, item] = p
  const g = new THREE.Group()
  g.add(rbox(26, 2.2, 13, wood, {}, 0.7), lathe([[0, 2], [3.6, 2], [3.6, 2.6], [1.6, 3.2], [0.9, 4.4], [0.75, 14], [1.1, 14.6], [1.1, 15.4], [0.7, 16], [0.6, 26.4], [1, 27], [1, 28], [0.5, 29], [0.9, 29.8], [0, 30.6]], brass, 24))
  // 刻度牌 + 指针
  const arc = torus(4.2, 0.22, brass, { y: 21.2, z: 0.9 }, PI * 0.5, [6, 18])
  arc.rotation.z = -PI * 0.75
  g.add(arc, rbox(0.3, 0.3, 1.2, brass, { y: 16.9, z: 0.5 }, 0.1))
  const tilt = 0.09
  const by = 27.5
  const L = 12
  const beam = new THREE.Group()
  beam.add(rod3([-L, 0, 0.0], [L, 0, 0], 0.4, brass, 12), cappedTube([[-L * 0.8, 0, 0], [-L * 0.4, 1.3, 0], [0, 0.6, 0], [L * 0.4, 1.3, 0], [L * 0.8, 0, 0]], 0.25, brass, { seg: 24, radial: 8 }))
  beam.add(cylZ(0.8, 2.6, brass, 0, 0, 0.2, 16), taperRod3([0, 0, 1.2], [0, -10.2, 1.2], 0.25, 0.1, brass, 8))
  for (const s of [-1, 1]) beam.add(ball(0.65, brass, { x: s * L }))
  beam.position.y = by
  beam.rotation.z = tilt
  g.add(beam)
  for (const s of [-1, 1]) {
    const x = s * L * Math.cos(tilt)
    const y = by + s * L * Math.sin(tilt)
    const py = y - 16
    const pan = new THREE.Group()
    pan.add(torus(0.55, 0.14, brass, { y: y - 1.1 }, PI * 2, [6, 14]))
    for (const i of range(3)) {
      const a = (i / 3) * PI * 2 + PI / 2
      pan.add(rod3([0, y - 1.6, 0], [Math.cos(a) * 4.6, py + 1.4, Math.sin(a) * 4.6], 0.1, brass, 6), ball(0.28, brass, { x: Math.cos(a) * 4.65, y: py + 1.4, z: Math.sin(a) * 4.65 }))
    }
    pan.add(ball(0.32, brass, { y: y - 1.65 }), lathe([[0, py], [2.4, py + 0.1], [4.2, py + 0.7], [4.9, py + 1.4], [4.8, py + 1.6], [4.6, py + 1.5], [4, py + 1], [2.3, py + 0.45], [0, py + 0.35]], brass, 28))
    pan.position.x = x
    g.add(pan)
    const wt = (r: number, h: number, wx: number, wz: number, wy: number) => g.add(at(wx, wy, wz, cyl(r, r, h, brass, {}, 16), cyl(r * 0.4, r * 0.4, 0.5, brass, { y: h - 0.05 }, 10), ball(r * 0.55, brass, { y: h + 0.75 })))
    if (s < 0) {
      // 低的一头：砝码
      wt(1.2, 1.9, x - 1, -0.4, py + 0.34)
      wt(0.85, 1.3, x + 1.4, 0.6, py + 0.34)
    } else {
      g.add(ball(2, item, { x, y: py + 2.2, z: 0 }, [1, 0.94, 1], [20, 14]), cyl(0.14, 0.18, 1.1, '#6b4a33', { x, y: py + 3.9 }, 6))
      const l = leaf(1.9, DESK_LEAF, { x: x + 0.7, y: py + 4.6, z: 0.2 }, [8, 6])
      l.rotation.set(0.2, PI / 2, 0.3)
      g.add(l)
    }
  }
  // 台面上备用的小砝码
  range(3).forEach((i) => g.add(at(-2.2 + i * 2.2, 2.1, 5, cyl(0.85 - i * 0.18, 0.85 - i * 0.18, 1.4 - i * 0.25, brass, {}, 14), ball(0.42 - i * 0.06, brass, { y: 1.7 - i * 0.28 }))))
  return g
}

// ---------- 配色 ----------

const TT_PALS: Pal[] = [
  ['nordic', [N.oak, BRASS, N.sage, N.blue, '#e0a987']],
  ['modern', [M.walnut, M.silver, M.light, '#8a8f98', '#c9693f']],
  ['cute', [C.white, BRASS, C.sakura, C.mint, C.lemon]],
  ['japanese', [J.hinoki, J.sumi, J.ai, '#c8574a', '#d9b25a']],
]
const BT_PALS: Pal[] = [
  ['classic', [BRASS, '#6b4630', '#5a3a2c']],
  ['industrial', ['#b08a4c', I.iron, I.leather]],
  ['nordic', ['#d3b06c', N.oak, N.white]],
  ['retro', ['#c08a52', R.caramel, R.teal]],
]
const CB_PALS: Pal[] = [
  ['cute', [C.sakura, C.white, '#fffaf0']],
  ['classic', [CL.wine, CL.cream, CL.ivory]],
  ['retro', [R.teal, R.cream, '#f4e6cf']],
  ['nordic', [N.blue, N.white, '#f2ead9']],
]
const GL_PALS: Pal[] = [
  ['nordic', ['#a9cfe0', '#8db07a', N.oak]],
  ['classic', ['#e8cf9c', '#b07a45', CL.walnut]],
  ['modern', ['#eef0f0', '#a9b1b8', M.char]],
  ['cute', ['#a8def0', '#ffd08a', C.white]],
]
const OL_PALS: Pal[] = [
  ['japanese', ['#fbeecb', J.hinoki]],
  ['nordic', ['#fdf3df', N.oak]],
  ['modern', ['#f6e4c4', M.walnut]],
  ['cute', ['#ffd9d2', C.white]],
  ['chinese', ['#f0a070', CN.rosewood]],
]
const JT_PALS: Pal[] = [
  ['nordic', [N.oak, N.sage]],
  ['modern', [M.walnut, '#5d6470']],
  ['classic', [CL.ivory, CL.wine]],
  ['cute', [C.white, C.sakura]],
]
const DT_PALS: Pal[] = [
  ['modern', [M.light, '#d9503f', '#fbfbf8']],
  ['nordic', [N.sage, '#e08e5a', '#fbf7ee']],
  ['retro', [R.mustard, R.teal, '#fbf3df']],
  ['cute', [C.sakura, '#6fb8c8', '#fffdf6']],
]
const WD_PALS: Pal[] = [
  ['nordic', ['#e2bf8c', N.oak]],
  ['modern', ['#d4ab74', M.walnut]],
  ['japanese', ['#ecd3a4', J.wood]],
  ['cute', ['#a9d3bf', C.white]],
]
const AS_PALS: Pal[] = [
  ['nordic', [N.white, '#efe6d8', '#a99bcf']],
  ['modern', [M.char, '#d8d9da', '#8fb3bf']],
  ['japanese', ['#8a8f86', '#ece4d2', '#8cab82']],
  ['cute', [C.white, '#f8d7da', '#e59aae']],
]
const MS_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, N.blue, N.sage, '#d99a6c', '#e8d9b8']],
  ['modern', [M.walnut, M.light, '#4d5560', '#b9bdc2', '#c9693f', '#e6e1d8']],
  ['retro', [R.caramel, R.teal, R.mustard, '#a8432f', '#3f6f6a', R.cream]],
  ['cute', [C.white, C.sakura, C.sky, C.mint, C.lemon, '#e8a0b4']],
]
const GT_PALS: Pal[] = [
  ['nordic', [N.oak, '#e2674f', '#f0b545', '#6fae72', '#4f8fc0', '#8a6fb8', '#e78fa6']],
  ['modern', [M.char, '#3f7fb5', '#7fb6d6', '#e8eef2', '#8a93a0', '#2f5a86']],
  ['classic', [CL.walnut, '#a8323f', '#c9973f', '#3f7a5a', '#35558a', '#7a4a7f']],
]
const BS_PALS: Pal[] = [
  ['classic', [BRASS, '#6b4630', '#c8443a']],
  ['chinese', ['#c08f45', CN.rosewood, '#e0a03a']],
  ['industrial', ['#a98a55', I.iron, '#8fae5a']],
  ['nordic', ['#d3b06c', N.oak, '#d9634f']],
]

// ---------- 定义 ----------

export const DAILY_OBJECTS: AssetDef[] = [
  define('do-turning-sandtimer', '三联翻转沙漏', 'deco', [25, 9, 20.3], TT_PALS, fitBuild(turningSandtimer), { ...PROP, type: 'decor', tags: ['high-ok', 'spot-shelf'], mats: ['wood', 'metal', 'stone', 'stone', 'stone'] }),
  define('do-brass-telescope', '桌面黄铜望远镜', 'deco', [20.2, 33.8, 33.1], BT_PALS, fitBuild(brassTelescope), { ...PROP, type: 'science-kit', tags: ['decor', 'spot-shelf'], mats: ['metal', 'wood', 'leather'] }),
  define('do-carousel-box', '旋转木马八音盒', 'deco', [23.2, 19.6, 26.8], CB_PALS, fitBuild(carouselBox), { ...PROP, type: 'decor', tags: ['high-ok', 'spot-shelf'], mats: ['paint', 'paint', 'paint'] }),
  define('do-globe-lamp', '地球仪台灯', 'lighting', [20.8, 18.8, 27.8], GL_PALS, fitBuild(globeLamp), { ...PROP, type: 'table-lamp', tags: ['lamp', 'light'], mats: ['frosted', 'frosted', 'wood'] }),
  define('do-origami-lamp', '折纸台灯', 'lighting', [20.6, 22.6, 28.6], OL_PALS, fitBuild(origamiLamp), { ...PROP, type: 'table-lamp', tags: ['lamp', 'light'], mats: ['paper', 'wood'] }),
  define('do-jewelry-tiers', '分层首饰托盘', 'bedroom', [25, 16.8, 22.4], JT_PALS, fitBuild(jewelryTiers), { ...PROP, type: 'decor', mats: ['wood', 'fabric'] }),
  define('do-dial-timer', '拨盘计时器', 'tabletop', [11.2, 7.1, 11.8], DT_PALS, fitBuild(dialTimer), { ...PROP, type: 'sundries', mats: ['plastic', 'plastic', 'plastic'] }),
  define('do-wood-dino', '木片恐龙骨架', 'deco', [36.6, 11.6, 26.2], WD_PALS, fitBuild(woodDino), { ...PROP, type: 'model', tags: ['decor', 'spot-shelf'], mats: ['wood', 'wood'] }),
  define('do-aroma-stone', '扩香石', 'deco', [20, 16.4, 9], AS_PALS, fitBuild(aromaStone), { ...PROP, type: 'decor', tags: ['spot-shelf'], mats: ['ceramic', 'stone', 'stone'] }),
  define('do-mini-bookshelf', '桌上小书架（带绿植）', 'tabletop', [36, 16, 29], MS_PALS, fitBuild(miniBookshelf), { ...PROP, type: 'decor', tags: ['leafy', 'spot-shelf'], mats: ['wood', 'ceramic', 'paper', 'paper', 'paper', 'paper'] }),
  define('do-galileo', '伽利略温度计', 'deco', [10.8, 10.8, 34], GT_PALS, fitBuild(galileo), { ...PROP, type: 'science-kit', tags: ['decor', 'high-ok', 'spot-shelf'], mats: ['wood', 'glass', 'glass', 'glass', 'glass', 'glass', 'glass'] }),
  define('do-balance-scale', '黄铜天平', 'deco', [34, 13, 30.6], BS_PALS, fitBuild(balanceScale), { ...PROP, type: 'science-kit', tags: ['decor', 'spot-shelf'], mats: ['metal', 'wood', 'paint'] }),
]
