// 购物袋素材包（id 前缀 bag-）：环保袋 / 帆布托特 / 纸袋 / レジ袋 / 保冷袋 / 网兜 / 大号编织袋，
// 以及能贴在门上的挂钩（门顶挂钩、磁吸挂钩）和「挂钩上已经挂好袋子」的组合。
//
// 约定补充：
//   - 落地形态（open / standing / folded / lying / closed）原点在底面中心，build 末尾统一 grounded() 落地居中。
//   - 挂起形态（hanging）原点 = 挂点：提手的内顶在 y = -0.5（搭在挂钩横臂顶上），提手搭在原点前方 z ≈ 1.85，
//     袋身在原点下方、z ≥ 0.3。和浴室挂钩（bath-extra 的 hookLevel）、洞洞板、挂杆的挂点带吸附约定一致。
//   - 挂钩 / 组合是贴附物（stick）：背面在 z = 0、上下居中，可以贴在门扇、冰箱、墙的竖直面上。
//     挂钩的 hook 层 y 也按「原点 = 模型上下中心」来写（surface.ts 的 levels 用 f.z + l.y，stick 的 f.z 就是贴附点中心高度）。
//   - 多钩挂钩的挂点带做成一块「梳子形」多边形：各钩之间用极细的连接条连起来，顶点关于 x = 0 对称，
//     这样 snapToHook 算出来的朝向是正前方（顶点平均在 x = 0），而鼠标只有落在某个钩子上才算命中。

import * as THREE from 'three'
import { ball, capsule, cyl, rbox, shade, torus, tray } from '../toon'
import { C, paintPanel, rng, type AssetDef, type FormTag, type Poly } from '../kit'
import { G, P, PI, cappedTube, cylZFrom, mesh, noOutlineDeep, softLoft, type LoftRing, type TubeOpts, type V3 } from '../geo'
import { I, J, M, N, PROP, R, definer, type Build, type Pal } from '../packkit'

/** 本包默认是桌面摆件（prop: true） */
const asset = definer(PROP)

/** 本包弯管的默认参数（段数、截面段数、球帽 / 外包 Group 的约定） */
const TUBE: TubeOpts = { seg: { per: 8, min: 16 } }

// ---------- 定义 ----------

// ---------- 小工具 ----------

const box = new THREE.Box3()
function measure(o: THREE.Object3D) {
  o.updateMatrixWorld(true)
  return box.setFromObject(o, true).clone()
}

/** 落地居中：最低点 y = 0，xz 包围盒居中 */
function grounded(g: THREE.Object3D) {
  const b = measure(g)
  g.position.x -= (b.min.x + b.max.x) / 2
  g.position.y -= b.min.y
  g.position.z -= (b.min.z + b.max.z) / 2
  return G(g)
}

/** 贴附物：背面 z = 0、上下居中、x 居中 */
function stuck(g: THREE.Object3D) {
  const b = measure(g)
  g.position.x -= (b.min.x + b.max.x) / 2
  g.position.y -= (b.min.y + b.max.y) / 2
  g.position.z -= b.min.z
  return G(g)
}

// ---------- 印花（paintPanel） ----------

type Print = 'plain' | 'stripe' | 'flower'

function drawStripe(bg: string, fg: string) {
  return (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    g.fillStyle = fg
    const n = 6
    for (let i = 0; i < n; i++) g.fillRect(0, ((i + 0.25) / n) * H, W, H / n / 2)
  }
}

function drawFlower(bg: string, petal: string, center: string) {
  return (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    const r = rng(7)
    const s = Math.min(W, H) * 0.045
    for (let i = 0; i < 22; i++) {
      const x = r() * W
      const y = r() * H
      g.fillStyle = petal
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * PI * 2
        g.beginPath()
        g.arc(x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.85, 0, PI * 2)
        g.fill()
      }
      g.fillStyle = center
      g.beginPath()
      g.arc(x, y, s * 0.6, 0, PI * 2)
      g.fill()
    }
  }
}

/** 托特包的图案：一只简笔猫 + 两条装饰线（不写字） */
function drawCat(bg: string, ink: string) {
  return (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    g.fillStyle = ink
    const cx = W / 2
    const cy = H * 0.42
    const r = Math.min(W, H) * 0.24
    g.beginPath()
    g.arc(cx, cy, r, 0, PI * 2)
    g.fill()
    for (const s of [-1, 1]) {
      g.beginPath()
      g.moveTo(cx + s * r * 0.95, cy - r * 0.2)
      g.lineTo(cx + s * r * 0.85, cy - r * 1.35)
      g.lineTo(cx + s * r * 0.25, cy - r * 0.9)
      g.closePath()
      g.fill()
    }
    g.fillStyle = bg
    for (const s of [-1, 1]) {
      g.beginPath()
      g.arc(cx + s * r * 0.4, cy - r * 0.05, r * 0.13, 0, PI * 2)
      g.fill()
    }
    g.fillStyle = ink
    g.fillRect(W * 0.2, H * 0.78, W * 0.6, H * 0.035)
    g.fillRect(W * 0.32, H * 0.86, W * 0.36, H * 0.035)
  }
}

/** 纸袋的店标：圆环 + 一道横线（不写字） */
function drawBadge(bg: string, ink: string) {
  return (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    g.strokeStyle = ink
    g.lineWidth = Math.max(2, W * 0.04)
    g.beginPath()
    g.arc(W / 2, H * 0.45, Math.min(W, H) * 0.25, 0, PI * 2)
    g.stroke()
    g.fillStyle = ink
    g.beginPath()
    g.arc(W / 2, H * 0.45, Math.min(W, H) * 0.08, 0, PI * 2)
    g.fill()
    g.fillRect(W * 0.25, H * 0.82, W * 0.5, H * 0.04)
  }
}

/** 正面印花面板：w × h，底边在 y，贴在 z 面前 0.3 */
function printPanel(print: Print, p: string[], w: number, h: number, y: number, z: number, x = 0) {
  const [main, acc, pr] = p
  const draw = print === 'stripe' ? drawStripe(main, pr) : drawFlower(main, pr, acc)
  return paintPanel(w, h, `bag-${print}-${main}-${acc}-${pr}`, draw, { x, y, z: z + 0.3 })
}

// ---------- 袋里的东西 ----------

/** 长葱：白段 + 绿段 + 两片叶子；竖直建好，tilt 往 x 方向歪 */
function negi(len: number, tilt: number, at: V3) {
  const g = new THREE.Group()
  g.add(cyl(1.2, 1.25, len * 0.45, '#f4f1e4', {}, 12))
  g.add(cyl(1.25, 1.2, len * 0.4, '#6fb85a', { y: len * 0.45 }, 12))
  for (const s of [-1, 1]) g.add(cyl(0.5, 1.0, len * 0.22, '#4f9e5b', { x: s * 0.9, y: len * 0.82, rz: -s * 0.35 }, 8))
  return P(G(g), at[0], at[1], at[2], 0, 0, tilt)
}

/** 法棍 */
function baguette(len: number, tilt: number, at: V3) {
  const g = new THREE.Group()
  g.add(capsule(2.4, len - 4.8, '#d9a35b'))
  for (let i = 0; i < 3; i++) g.add(rbox(3.2, 0.6, 1.2, '#f2d29a', { y: len * (0.3 + i * 0.2), z: 1.9, rz: 0.5 }, 0.25))
  return P(G(g), at[0], at[1], at[2], 0, 0, tilt)
}

/** 牛奶盒 */
function carton(at: V3, band = '#7fb0d6') {
  const g = new THREE.Group()
  g.add(rbox(7, 14, 7, '#fbfaf6', {}, 0.5))
  g.add(rbox(7.6, 4, 7.6, band, { y: 3 }, 0.5))
  g.add(rbox(7, 2.4, 1.2, '#fbfaf6', { y: 13.6 }, 0.3))
  return P(G(g), ...at)
}

/** 圆白菜 / 生菜 */
function cabbage(r: number, at: V3) {
  return P(G(ball(r, '#a8d88a', {}, [1, 0.9, 1]), ball(r * 1.04, '#7fbf5a', { y: -r * 0.2 }, [1, 0.6, 1])), ...at)
}

/** 面包（吐司条） */
function loaf(at: V3) {
  return P(G(rbox(12, 7, 8, '#e3ad6a', {}, 2.4), rbox(11, 1.2, 7, '#f6dcae', { y: 6.3 }, 0.5)), ...at)
}

const apple = (at: V3) => G(ball(3.4, '#e5533d', { x: at[0], y: at[1], z: at[2] }), cyl(0.2, 0.2, 1.4, '#6e4f37', { x: at[0], y: at[1] + 2.9, z: at[2] }, 6))
const orange = (at: V3) => ball(3.6, '#f39a2b', { x: at[0], y: at[1], z: at[2] })
const onion = (at: V3) => G(ball(3.6, '#c98a3a', { x: at[0], y: at[1], z: at[2] }, [1, 0.9, 1]), cyl(0.3, 0.9, 1.8, '#a8683a', { x: at[0], y: at[1] + 2.7, z: at[2] }, 8))

/** PET 瓶 */
function petBottle(at: V3, label = '#7fc8a9') {
  const g = new THREE.Group()
  g.add(cyl(3, 3, 15, '#d6eef9', {}, 16))
  g.add(cyl(1.4, 3, 3, '#d6eef9', { y: 15 }, 16))
  g.add(cyl(1.5, 1.5, 1.8, '#ffffff', { y: 18 }, 12))
  g.add(cyl(3.3, 3.3, 5, label, { y: 5 }, 16))
  return P(G(g), ...at)
}

/** 饭团：三角柱（尖朝上）+ 海苔 */
function onigiri(at: V3, rz = 0) {
  const tri = cyl(4.2, 4.2, 3, '#fbfaf6', {}, 3)
  tri.position.y = 0
  tri.rotation.x = -PI / 2
  const nori = rbox(3.2, 3.6, 3.3, '#2d3a2e', { y: -4.3 }, 0.3)
  return P(G(tri, nori), at[0], at[1], at[2], 0, 0, rz)
}

// ---------- 提手 ----------

/** 立着的袋子上的一只提手：从 (±a, y0) 拱到 y0 + h，在 z 平面里 */
function loop(a: number, y0: number, h: number, z: number, r: number, color: string) {
  return cappedTube([
      [-a, y0, z],
      [-a * 0.85, y0 + h * 0.65, z],
      [0, y0 + h, z],
      [a * 0.85, y0 + h * 0.65, z],
      [a, y0, z],
    ], r, color, TUBE)
}

/** 挂起时的提手内顶 y、搭在钩上的 z（前后两只提手错开一点，免得重合） */
const HANG_TOP = -0.5
const HANG_Z = 1.85

/** 挂起的一只提手：两端在袋口 (±a, yTop, z)，中间搭在挂点上。yTop 给到袋顶以下 1cm：提手两端缝进袋身里（袋顶是圆角，停在袋顶上方的话两头都悬着） */
function hangLoop(a: number, yTop: number, z: number, r: number, color: string, dz: number) {
  const apex = HANG_TOP + r
  const zc = HANG_Z + dz
  return cappedTube([
      [-a, yTop, z],
      [-a * 0.45, (yTop + apex) / 2 - 1, (z + zc) / 2],
      [0, apex, zc],
      [a * 0.45, (yTop + apex) / 2 - 1, (z + zc) / 2],
      [a, yTop, z],
    ], r, color, TUBE)
}

/** 前后两只挂起的提手 */
function hangHandles(a: number, yTop: number, zFront: number, zBack: number, r: number, color: string) {
  return G(hangLoop(a, yTop, zFront, r, color, 0.3), hangLoop(a, yTop, zBack, r, color, -0.3))
}

// =====================================================================
// 环保袋（尼龙折叠款，エコバッグ）
// =====================================================================

const ECO_PALS: Pal[] = [
  ['cute', [C.pink, '#ffffff', C.lemon]],
  ['nordic', [N.sage, N.white, N.mustard]],
  ['modern', [M.char, M.light, M.gray]],
  ['japanese', [J.ai, J.washi, J.shu]],
  ['retro', [R.mustard, R.teal, R.cream]],
]

/** 装着东西立在地上 */
function ecoOpen(print: Print): Build {
  return (p) => {
    const [main, acc] = p
    const W = 34
    const H = 28
    const D = 14
    const g = new THREE.Group()
    g.add(rbox(W, H, D, main, {}, 4))
    // 袋口：深一点的内衬，比顶面高出一点
    g.add(rbox(W - 7, 1, D - 6, shade(main, -0.1), { y: H - 0.6 }, 0.4))
    g.add(negi(36, -0.28, [-7, H - 12, 0]))
    g.add(carton([4, H - 9, -1]))
    g.add(apple([10.5, H + 1.2, 1.5]))
    for (const s of [-1, 1]) g.add(loop(9, H - 1.5, 17, s * (D / 2 - 1.6), 0.9, acc))
    if (print === 'plain') g.add(rbox(4, 2.4, 0.6, acc, { x: -W / 2 + 7, y: H - 7, z: D / 2 + 0.1 }, 0.2))
    else g.add(printPanel(print, p, W - 9, H - 9, 4.5, D / 2))
    return grounded(g)
  }
}

/** 挂起：空袋子扁扁地垂着 */
function ecoHangingBody(print: Print, W = 32): Build {
  return (p) => {
    const [main, acc] = p
    const H = 30
    const D = 3.6
    const top = -20
    const g = new THREE.Group()
    g.add(rbox(W, H, D, main, { y: top - H, z: 0.3 + D / 2 }, 1.4))
    g.add(hangHandles(W * 0.25, top - 1, 0.3 + D - 0.5, 0.8, 0.45, acc))
    if (print === 'plain') g.add(rbox(4, 2.4, 0.6, acc, { x: -W / 2 + 6, y: top - 6, z: 0.3 + D + 0.1 }, 0.2))
    else g.add(printPanel(print, p, W - 4, H - 4, top - H + 2, 0.3 + D))
    return g
  }
}

/** 叠成小包：带按扣的小方包 */
function ecoFolded(print: Print): Build {
  return (p) => {
    const [main, acc, pr] = p
    const g = new THREE.Group()
    g.add(rbox(13, 4, 10, main, {}, 1.8))
    g.add(rbox(3, 4.4, 10.4, acc, { x: 3.6 }, 0.6))
    g.add(ball(0.7, pr, { x: 3.6, y: 4.4, z: 3 }))
    if (print !== 'plain') {
      const draw = print === 'stripe' ? drawStripe(main, pr) : drawFlower(main, pr, acc)
      g.add(paintPanel(5, 6, `bag-fold-${print}-${main}-${acc}-${pr}`, draw, { x: -2.8, y: 4.3, z: 3, rx: -PI / 2 }))
    }
    return grounded(g)
  }
}

const PRINT_LABEL: Record<Print, string> = { plain: '纯色', stripe: '条纹', flower: '小碎花' }

const ECO: AssetDef[] = (['plain', 'stripe', 'flower'] as Print[]).flatMap((pr) => {
  const ex = { sizeLabel: PRINT_LABEL[pr] }
  return [
    asset(`bag-eco-${pr}-open`, '环保袋', 'kitchenware', [34, 14.4, 52.4], ECO_PALS, ecoOpen(pr), { ...ex, form: 'open' as FormTag, formLabel: '装满东西' }),
    asset(`bag-eco-${pr}-folded`, '环保袋', 'kitchenware', [13, 10.4, 5.1], ECO_PALS, ecoFolded(pr), { ...ex, form: 'folded' as FormTag, formLabel: '叠成小包' }),
    asset(`bag-eco-${pr}-hanging`, '环保袋', 'kitchenware', [32, 4, 50.4], ECO_PALS, ecoHangingBody(pr), { ...ex, form: 'hanging' as FormTag }),
  ]
})

// =====================================================================
// 帆布托特包
// =====================================================================

const TOTE_PALS: Pal[] = [
  ['nordic', [N.linen, N.oak, N.blue]],
  ['cute', [C.cream, '#f4a9c0', C.red]],
  ['modern', [M.white, M.black, M.black]],
  ['japanese', [J.washi, J.ai, J.ai]],
  ['industrial', ['#8c8c5a', I.walnut, R.cream]],
]

function totePrint(p: string[], w: number, h: number, at: { x?: number; y: number; z: number; rx?: number }) {
  const [main, , ink] = p
  return paintPanel(w, h, `bag-tote-${main}-${ink}`, drawCat(main, ink), at)
}

function toteOpen(p: string[]) {
  const [main, handle] = p
  const W = 36
  const H = 34
  const D = 11
  const g = new THREE.Group()
  g.add(rbox(W, H, D, main, {}, 2.5))
  g.add(rbox(W + 0.6, 4, D + 0.6, shade(main, -0.12), {}, 1.2))
  g.add(rbox(W - 5, 1, D - 4, shade(main, -0.3), { y: H - 0.6 }, 0.4))
  g.add(negi(40, 0.22, [8, H - 14, 0]))
  g.add(baguette(38, -0.32, [-6, H - 16, -1]))
  for (const s of [-1, 1]) g.add(loop(8, H - 2, 24, s * (D / 2 - 1.2), 0.9, handle))
  g.add(totePrint(p, 22, 18, { y: 8, z: D / 2 + 0.3 }))
  return grounded(g)
}

function toteHanging(p: string[]) {
  const [main, handle] = p
  const W = 36
  const H = 36
  const D = 3
  const top = -24
  const g = new THREE.Group()
  g.add(rbox(W, H, D, main, { y: top - H, z: 0.3 + D / 2 }, 1.2))
  g.add(hangHandles(8, top - 1, 0.3 + D - 0.4, 0.9, 0.5, handle))
  g.add(totePrint(p, 22, 18, { y: top - H + 8, z: 0.3 + D + 0.3 }))
  return g
}

/** 空着平放在地上：提手顺着摊在前面 */
function toteLying(p: string[]) {
  const [main, handle] = p
  const g = new THREE.Group()
  g.add(rbox(36, 2.6, 36, main, {}, 1.1))
  g.add(
    cappedTube([
        [-8, 3.4, -15],
        [-7.5, 2.4, -19],
        [-6, 0.9, -26],
        [0, 0.9, -34],
        [6, 0.9, -26],
        [7.5, 2.4, -19],
        [8, 3.4, -15],
      ], 0.9, handle, TUBE),
  )
  g.add(totePrint(p, 22, 18, { y: 2.9, z: 12, rx: -PI / 2 }))
  return grounded(g)
}

const TOTE: AssetDef[] = [
  asset('bag-tote-open', '帆布托特包', 'kitchenware', [36.6, 11.6, 60.9], TOTE_PALS, toteOpen, { form: 'open', formLabel: '装着东西' }),
  asset('bag-tote-lying', '帆布托特包', 'kitchenware', [36, 52.9, 4.4], TOTE_PALS, toteLying, { form: 'lying', formLabel: '空着平放' }),
  asset('bag-tote-hanging', '帆布托特包', 'kitchenware', [36, 3.3, 60.5], TOTE_PALS, toteHanging, { form: 'hanging' }),
]

// =====================================================================
// 纸质购物袋
// =====================================================================

const KRAFT_PALS: Pal[] = [
  ['nordic', ['#c9a06a', '#a8783f', '#7a5236']],
  ['retro', ['#b98a52', '#8c5a2e', R.red]],
  ['japanese', [J.hinoki, J.dark, J.shu]],
]
const SHOP_PALS: Pal[] = [
  ['modern', [M.white, M.char, M.char]],
  ['cute', [C.sakura, '#ffffff', C.red]],
  ['nordic', [N.linen, N.oak, N.sage]],
  ['japanese', [J.washi, J.sumi, J.shu]],
  ['industrial', [I.iron, I.rust, R.cream]],
]

/** 超市纸袋（带扭绳提手），装着法棍、葱、生菜 */
function paperGrocery(p: string[]) {
  const [kraft, handle] = p
  const W = 28
  const H = 32
  const D = 17
  const t = 0.5
  const g = new THREE.Group()
  g.add(tray(W, H, D, t, kraft))
  // 袋口往外翻的一圈
  const rim = shade(kraft, -0.08)
  for (const s of [-1, 1]) {
    // 翻边贴着袋壁（嵌进 0.1；以前离袋壁 0.05）
    g.add(rbox(W + 0.8, 3, 0.5, rim, { y: H - 3, z: s * (D / 2 + 0.15) }, 0.2))
    g.add(rbox(0.5, 3, D, rim, { x: s * (W / 2 + 0.15), y: H - 3 }, 0.2))
  }
  // 袋子下半截垫着的其它东西（一个纸包）：法棍、葱、生菜都压在它上面，不是悬在空袋子里
  g.add(rbox(W - 2, H - 10.5, D - 2, shade(kraft, 0.1), { y: t }, 1.5))
  g.add(baguette(44, 0.12, [-6, 6, -2]))
  g.add(negi(42, -0.16, [7, 4, 2.5]))
  g.add(cabbage(7, [3, H - 4, -1.5]))
  for (const s of [-1, 1]) g.add(loop(6, H - 2, 9, s * (D / 2 - 1), 0.45, handle))
  return grounded(g)
}

/** 叠平收着的纸袋（三只叠在一起） */
function paperFolded(p: string[]) {
  const [kraft] = p
  const g = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    const c = i === 1 ? shade(kraft, -0.05) : kraft
    const s = P(G(rbox(28, 0.7, 34, c, {}, 0.3), rbox(28.2, 0.3, 3, shade(kraft, -0.12), { y: 0.55, z: 12 }, 0.1)), (i - 1) * 0.8, i * 0.75, 0, 0, (i - 1) * 0.05, 0)
    g.add(s)
  }
  return grounded(g)
}

/** 精品店小纸袋：绳提手 + 店标，袋口露出薄纸 */
function paperShop(p: string[]) {
  const [main, rope, ink] = p
  const W = 26
  const H = 30
  const D = 10
  const g = new THREE.Group()
  g.add(tray(W, H, D, 0.4, main))
  // 薄纸塞满袋口：前后撑到袋壁（两边的两团各嵌进一侧袋壁 0.2；以前三团纸悬在袋口中间，离前后袋壁各 1cm）
  for (const x of [-6, 0, 6]) g.add(ball(3.6, '#ffffff', { x, y: H - 0.5, z: (x / 6) * 0.8 }, [1.1, 0.75, (D / 2 - 0.4 - 0.8 + 0.2) / 3.6]))
  for (const s of [-1, 1]) g.add(loop(5, H - 2.5, 12, s * (D / 2 - 0.8), 0.35, rope))
  g.add(paintPanel(18, 14, `bag-shop-${main}-${ink}`, drawBadge(main, ink), { y: 8, z: D / 2 + 0.3 }))
  return grounded(g)
}

const PAPER: AssetDef[] = [
  asset('bag-paper-grocery', '纸质购物袋', 'kitchenware', [31.4, 18.1, 49.7], KRAFT_PALS, paperGrocery, { sizeLabel: '超市大号', form: 'open', formLabel: '装着法棍蔬菜' }),
  asset('bag-paper-folded', '纸质购物袋', 'kitchenware', [31.2, 35.3, 2.4], KRAFT_PALS, paperFolded, { sizeLabel: '超市大号', form: 'folded', formLabel: '叠平收着' }),
  asset('bag-paper-shop', '纸质购物袋', 'kitchenware', [26, 10.3, 39.8], SHOP_PALS, paperShop, { sizeLabel: '精品小号', form: 'standing' }),
]

// =====================================================================
// レジ袋（超市塑料袋）：大号 / 便利店小号
// =====================================================================

const REGI_PALS: Pal[] = [
  ['modern', ['#f6f7f4', '#b9c4cc']],
  ['retro', ['#f8f0cf', R.mustard]],
  ['nordic', ['#e6f0f6', '#7fb0d6']],
  ['cute', ['#fbe3ea', '#f4a9c0']],
]

/** 薄薄一条提手：沿 pts 走，宽度方向是 x；ws 是起点、中点、终点的宽 */
function strap(pts: V3[], ws: [number, number, number], t: number, color: string) {
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)))
  const n = 20
  const pos: number[] = []
  const idx: number[] = []
  const side = new THREE.Vector3(1, 0, 0)
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const c = curve.getPoint(u)
    const tan = curve.getTangent(u)
    const x = side.clone().addScaledVector(tan, -side.dot(tan)).normalize()
    const nor = tan.clone().cross(x).normalize()
    const k = u < 0.5 ? u * 2 : 2 - u * 2
    const w = (u < 0.5 ? ws[0] : ws[2]) * (1 - k) ** 1.6 + ws[1] * (1 - (1 - k) ** 1.6)
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const v = c.clone().addScaledVector(x, (a * w) / 2).addScaledVector(nor, (b * t) / 2)
      pos.push(v.x, v.y, v.z)
    }
  }
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 4; k++) {
      const [p, q] = [i * 4 + k, i * 4 + ((k + 1) % 4)]
      idx.push(p, q, p + 4, q, q + 4, p + 4)
    }
  idx.push(0, 2, 1, 0, 3, 2, n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  const flat = geo.toNonIndexed()
  flat.computeVertexNormals()
  return mesh(flat, color)
}

/** 立着的背心袋：方底鼓肚的软袋身、敞开的袋口，左右各一条从前片翻到后片的宽提手；w × d × h 是袋身（不含提手） */
function regiBody(p: string[], w: number, d: number, h: number) {
  const [main, acc] = p
  const g = new THREE.Group()
  const W = w / 2
  const D = d / 2
  const at = (k: number): LoftRing => {
    const bulge = Math.sin(Math.min(1, k * 1.25) * PI)
    return [W * (0.88 + 0.12 * bulge), D * (0.84 + 0.16 * bulge), h * k, 3.4 - 0.8 * k]
  }
  const rim = at(1)
  g.add(
    softLoft(
      [[W * 0.76, D * 0.7, 0, 3.4], [W * 0.86, D * 0.82, h * 0.03, 3.4], at(0.1), at(0.25), at(0.4), at(0.55), at(0.7), at(0.85), rim,
        [rim[0] - 0.35, rim[1] - 0.35, h, rim[3]], [rim[0] - 0.6, rim[1] - 0.6, h - 2.4, rim[3]]],
      main,
      { bottom: true },
    ),
  )
  // 袋里：袋口往下一点的暗面，东西从里面冒出来
  g.add(softLoft([[rim[0] - 0.5, rim[1] - 0.5, h - 2.2, rim[3]]], shade(main, -0.14), { top: true }))
  // 两道彩色条（店里的配色，不写字）：贴着袋身一圈
  for (const [a, b] of [[0.3, 0.42], [0.46, 0.49]]) {
    const out = (k: number): LoftRing => [at(k)[0] + 0.12, at(k)[1] + 0.12, h * k, at(k)[3]]
    g.add(noOutlineDeep(softLoft([out(a), out((a + b) / 2), out(b)], acc)))
  }
  const top = h * 1.42
  const ear = shade(main, -0.04)
  for (const s of [-1, 1]) {
    // 根部收在袋口内侧、宽度不超过袋口的圆角，不会从袋身外面翘出来
    const x = s * rim[0] * 0.52
    const zr = rim[1] * 0.75
    g.add(strap([[x, h - 1.4, zr], [x * 1.02, h + (top - h) * 0.55, zr * 0.84], [x * 1.05, top, 0], [x * 1.02, h + (top - h) * 0.55, -zr * 0.84], [x, h - 1.4, -zr]], [rim[0] * 0.5, rim[0] * 0.3, rim[0] * 0.5], 0.3, ear))
  }
  return g
}

function regiOpen(p: string[]) {
  const g = regiBody(p, 30, 17, 29)
  g.add(negi(36, 0.2, [4.5, 14, -3]))
  g.add(carton([-6.5, 21, -1], '#e5533d'))
  g.add(loaf([3, 25, 2]))
  return grounded(g)
}

function konbiniOpen(p: string[]) {
  const g = regiBody(p, 19, 11.5, 17)
  g.add(petBottle([-3.4, 4.5, 0]))
  g.add(onigiri([3.8, 18, 0.5], 0.2))
  return grounded(g)
}

/** 挂起：袋中袋（塑料袋里塞满塑料袋），两条提手收拢搭在挂点上；r 为袋身半宽 */
function regiHanging(r: number): Build {
  return (p) => {
    const [main, acc] = p
    const zc = 0.3 + r * 0.6
    const h = r * 2.1
    const y0 = -r * 3.4
    const g = new THREE.Group()
    // 袋身：底下坠得圆鼓，往上收向提手
    const at = (k: number): LoftRing => {
      const f = 0.62 + 0.38 * Math.sin(Math.min(1, 0.22 + k * 0.95) * PI) ** 0.7
      return [r * f, r * 0.6 * f, y0 + h * k, 2.8 - 0.5 * k]
    }
    const rim = at(0.92)
    const body = new THREE.Group()
    body.add(
      softLoft(
        [[r * 0.5, r * 0.3, y0, 2.6], [r * 0.7, r * 0.43, y0 + h * 0.03, 2.7], at(0.12), at(0.25), at(0.4), at(0.55), at(0.7), at(0.82), rim,
          [rim[0] - 0.3, rim[1] - 0.3, rim[2], rim[3]], [rim[0] - 0.5, rim[1] - 0.5, rim[2] - 1.6, rim[3]]],
        main,
        { bottom: true },
      ),
      softLoft([[rim[0] - 0.4, rim[1] - 0.4, rim[2] - 1.5, rim[3]]], shade(main, -0.14), { top: true }),
    )
    for (const [a, b] of [[0.34, 0.46], [0.5, 0.53]]) {
      const out = (k: number): LoftRing => [at(k)[0] + 0.12, at(k)[1] + 0.12, at(k)[2], at(k)[3]]
      body.add(noOutlineDeep(softLoft([out(a), out((a + b) / 2), out(b)], acc)))
    }
    // 袋口塞着的塑料袋团
    for (const s of [-1, 1]) body.add(ball(r * 0.27, shade(main, s < 0 ? -0.03 : -0.08), { x: s * r * 0.24, y: rim[2] + r * 0.02, z: 0 }, [1.1, 0.8, 0.95]))
    g.add(P(body, 0, 0, zc))
    const yTop = rim[2] - 1
    const zr = rim[1] * 0.75
    for (const s of [-1, 1]) {
      const x = s * rim[0] * 0.5
      g.add(
        strap([
            [x, yTop, zc - zr],
            [x * 0.62, (yTop + HANG_TOP) / 2, (zc - zr + HANG_Z) / 2 - 0.2],
            [s * 0.3, HANG_TOP + 0.25, HANG_Z + s * 0.45],
            [x * 0.62, (yTop + HANG_TOP) / 2, (zc + zr + HANG_Z) / 2 + 0.4],
            [x, yTop, zc + zr],
          ], [rim[0] * 0.5, 1.2, rim[0] * 0.5], 0.3, shade(main, -0.04)),
      )
    }
    return g
  }
}

/** 叠成三角形收着（三个） */
function regiFolded(p: string[]) {
  const [main, acc] = p
  const g = new THREE.Group()
  const tri = (c: string, x: number, y: number, z: number, ry: number) => P(cyl(6, 6, 1.4, c, {}, 3), x, y, z, 0, ry, 0)
  g.add(tri(main, -3.5, 0, 0, 0))
  g.add(tri(shade(main, -0.04), -2.5, 1.45, 0.5, 0.6))
  g.add(tri(main, 6.5, 0, 1, PI / 3))
  // 封口胶带贴在上面那只的顶面（tri 用 P 摆，y 是中心：顶面在 1.45 + 0.7；原来写成 2.85 悬在上方 0.7cm）
  g.add(rbox(1.4, 0.3, 4, acc, { x: -2.6, y: 2.1, z: 0.5, ry: 0.6 }, 0.1))
  return grounded(g)
}

const REGI: AssetDef[] = [
  asset('bag-regi-open', 'レジ袋（塑料袋）', 'kitchenware', [30.2, 17.2, 51], REGI_PALS, regiOpen, { sizeLabel: '大号', form: 'open', formLabel: '装着东西' }),
  asset('bag-regi-folded', 'レジ袋（塑料袋）', 'kitchenware', [20.4, 11, 3.8], REGI_PALS, regiFolded, { sizeLabel: '大号', form: 'folded', formLabel: '叠成三角' }),
  asset('bag-regi-hanging', 'レジ袋（塑料袋）', 'kitchenware', [24.2, 14.6, 40.7], REGI_PALS, regiHanging(12), { sizeLabel: '大号', form: 'hanging', formLabel: '袋中袋挂起' }),
  asset('bag-konbini-open', 'レジ袋（塑料袋）', 'kitchenware', [19.3, 11.7, 24.3], REGI_PALS, konbiniOpen, { sizeLabel: '便利店小号', form: 'open', formLabel: '装着饭团饮料' }),
  asset('bag-konbini-hanging', 'レジ袋（塑料袋）', 'kitchenware', [16.2, 9.8, 27.1], REGI_PALS, regiHanging(8), { sizeLabel: '便利店小号', form: 'hanging' }),
]

// =====================================================================
// 保冷袋
// =====================================================================

const COOL_PALS: Pal[] = [
  ['modern', ['#3d4a5c', M.silver, M.black]],
  ['cute', [C.mint, '#f4f4f2', C.red]],
  ['nordic', [N.gray, N.white, N.mustard]],
  ['retro', [R.red, R.cream, R.teal]],
]

function coolerClosed(p: string[]) {
  const [main, acc, trim] = p
  const W = 30
  const H = 22
  const D = 20
  const g = new THREE.Group()
  g.add(rbox(W, H, D, main, {}, 3))
  g.add(rbox(W + 0.6, 1.6, D + 0.6, acc, { y: H - 3.6 }, 0.8))
  g.add(rbox(24, 0.5, 1.2, trim, { y: H - 0.2 }, 0.2))
  g.add(rbox(1.2, 0.5, 3, M.silver, { x: 12, y: H + 0.1, z: 1 }, 0.2))
  // 前袋用 dim：默认的藏青色用 shade 减明度会变成纯黑（袋子正面像开了个黑洞）
  g.add(rbox(20, 10, 1.2, shade(main, -0.08), { y: 4, z: D / 2 - 0.2 }, 0.5))
  for (const s of [-1, 1]) g.add(loop(7, H - 1, 10, s * (D / 2 - 3), 0.8, trim))
  return grounded(g)
}

function coolerFolded(p: string[]) {
  const [main, acc, trim] = p
  const g = new THREE.Group()
  g.add(rbox(28, 3, 18, main, {}, 1.2))
  g.add(rbox(28.4, 1, 18.4, acc, { y: 1 }, 0.4))
  g.add(rbox(4, 3.4, 6, trim, { x: 9, z: 6.4 }, 0.6))
  g.add(ball(0.8, M.silver, { x: 9, y: 3.4, z: 8 }))
  return grounded(g)
}

function coolerHanging(p: string[]) {
  const [main, acc, trim] = p
  const D = 7
  const top = -16
  const g = new THREE.Group()
  g.add(rbox(28, 22, D, main, { y: top - 22, z: 0.6 + D / 2 }, 2.5))
  g.add(rbox(28.6, 1.6, D + 0.6, acc, { y: top - 3.6, z: 0.6 + D / 2 }, 0.6))
  g.add(hangHandles(7, top - 1.2, 0.6 + D - 1, 1.4, 0.5, trim))
  return g
}

const COOLER: AssetDef[] = [
  asset('bag-cooler-closed', '保冷袋', 'kitchenware', [30.6, 20.7, 31.8], COOL_PALS, coolerClosed, { form: 'closed', formLabel: '拉好拉链' }),
  asset('bag-cooler-folded', '保冷袋', 'kitchenware', [28.4, 18.6, 4.2], COOL_PALS, coolerFolded, { form: 'folded' }),
  asset('bag-cooler-hanging', '保冷袋', 'kitchenware', [28.6, 7.6, 38.5], COOL_PALS, coolerHanging, { form: 'hanging' }),
]

// =====================================================================
// 网兜
// =====================================================================

const NET_PALS: Pal[] = [
  ['retro', ['#e05a4a', R.caramel]],
  ['nordic', [N.linen, N.oak]],
  ['japanese', [J.ai, J.wood]],
  ['cute', [C.mint, C.pink]],
]

/** 网：椭球上的经线 + 两圈纬线 */
function netOver(rx: number, ry: number, rz: number, cy: number, cz: number, color: string, th0: number, th1: number, full = 1) {
  const g = new THREE.Group()
  // 下半截可以比椭球更鼓（full < 1）：装满时网兜贴着最外面的橘子，不会让它们从网线之间戳出去
  const cosAt = (th: number) => (th < 0 ? Math.cos(th) ** full : Math.cos(th))
  const n = 8
  for (let i = 0; i < n; i++) {
    const ph = (i / n) * PI * 2
    const pts: V3[] = []
    for (let k = 0; k <= 8; k++) {
      const th = th0 + ((th1 - th0) * k) / 8
      pts.push([rx * cosAt(th) * Math.cos(ph), cy + ry * Math.sin(th), cz + rz * cosAt(th) * Math.sin(ph)])
    }
    // 网线只有 0.22 粗：截面 5 段、沿线 24 段足够；两头收在网兜的上下口，不要球帽（16 个球帽就是 2800 面）
    g.add(cappedTube(pts, 0.22, color, { ...TUBE, seg: 24, radial: 5, caps: false }))
  }
  // 纬线；装满时上下口再各收一圈，经线的头不散着
  for (const th of full < 1 ? [th0, -0.35, 0.35, th1] : [-0.35, 0.35]) {
    const t = torus(1, 0.2 / Math.max(rx, rz), color, { y: cy + ry * Math.sin(th), z: cz, rx: PI / 2 })
    t.scale.set(rx * cosAt(th), rz * cosAt(th), 1)
    g.add(t)
  }
  return g
}

function netOpen(p: string[]) {
  const [cord, handle] = p
  const g = new THREE.Group()
  const cy = 10
  const pos: V3[] = [
    // 橘子一颗压一颗（相邻两颗的球心距 ≤ 6.9，球径 7.2）：以前上面五颗和下面的差一两毫米，都是悬着的
    [-4.2, 3.6, -3.4],
    [4.2, 3.6, -3.4],
    [-4.2, 3.6, 3.4],
    [4.2, 3.6, 3.4],
    [-5.5, 9.5, 0],
    [5.5, 9.5, 0],
    [0, 9.5, 4.2],
    [0, 9.5, -4.2],
    [0, 14.9, 0],
  ]
  for (const q of pos) g.add(orange(q))
  g.add(netOver(10.6, 10, 9.4, cy, 0, cord, -1.25, 1.35, 0.4))
  for (const s of [-1, 1]) g.add(loop(4, 19.5, 13, s * 2, 0.5, handle))
  return grounded(g)
}

function netHanging(p: string[]) {
  const [cord, handle] = p
  const g = new THREE.Group()
  const cy = -27
  const cz = 7.8
  const pos: V3[] = [
    [0, -37, cz],
    [-3.4, -32, cz - 2],
    [3.4, -32, cz + 1.5],
    [-2.6, -26, cz + 2.4],
    [3, -26, cz - 2],
    [0, -20.5, cz],
  ]
  for (const q of pos) g.add(onion(q))
  g.add(netOver(7.6, 13, 7, cy, cz, cord, -1.45, 1.4))
  g.add(ball(1.2, cord, { y: -14.4, z: cz }))
  g.add(
    cappedTube([
        [-0.5, -14.4, cz],
        [-2, -7, (cz + HANG_Z) / 2 + 0.5],
        [0, HANG_TOP + 0.5, HANG_Z],
        [2, -7, (cz + HANG_Z) / 2 + 0.5],
        [0.5, -14.4, cz],
      ], 0.5, handle, TUBE),
  )
  return g
}

const NET: AssetDef[] = [
  asset('bag-net-open', '网兜', 'kitchenware', [21.7, 19.3, 33], NET_PALS, netOpen, { form: 'open', formLabel: '装着橘子' }),
  asset('bag-net-hanging', '网兜', 'kitchenware', [15.6, 14.4, 40.7], NET_PALS, netHanging, { form: 'hanging', formLabel: '挂着洋葱' }),
]

// =====================================================================
// 大号编织购物袋（蓝色那种；配色可换）
// =====================================================================

const BIG_PALS: Pal[] = [
  ['retro', ['#2f5fae', '#f2c230']],
  ['industrial', [I.iron, I.rust]],
  ['cute', [C.pink, '#ffffff']],
  ['nordic', [N.sage, N.white]],
]

function bigOpen(p: string[]) {
  const [main, strap] = p
  const W = 55
  const H = 33
  const D = 34
  const g = new THREE.Group()
  g.add(tray(W, H, D, 0.8, main))
  // 毛毯叠成一大摞、从袋底一直码到袋口（原来只有袋口那 8cm 厚的一片，悬在空袋子里）
  g.add(rbox(W - 4, H + 1.2, D - 4, R.cream, { y: 0.8 }, 2.5))
  g.add(rbox(44, 3, 24, '#e8d2a6', { y: H + 1.6 }, 1.2))
  for (const s of [-1, 1]) {
    // 织带缝在袋面上（0.4 厚，嵌进袋壁 0.1；以前浮在袋面前 0.15）
    for (const x of [-12, 12]) g.add(rbox(4, H, 0.4, strap, { x, z: s * (D / 2 + 0.1) }, 0.15))
    g.add(loop(12, H - 0.5, 12, s * (D / 2 + 0.6), 0.9, strap))
  }
  return grounded(g)
}

function bigFolded(p: string[]) {
  const [main, strap] = p
  const g = new THREE.Group()
  g.add(rbox(30, 4, 20, main, {}, 1))
  g.add(rbox(4, 4.6, 20.6, strap, { x: 6 }, 0.5))
  return grounded(g)
}

function bigHanging(p: string[]) {
  const [main, strap] = p
  const D = 5
  const top = -14
  const g = new THREE.Group()
  g.add(rbox(55, 34, D, main, { y: top - 34, z: 0.3 + D / 2 }, 1.2))
  for (const x of [-12, 12]) g.add(rbox(4, 34, 0.4, strap, { x, y: top - 34, z: 0.3 + D + 0.1 }, 0.15))
  g.add(hangHandles(12, top - 1, 0.3 + D - 0.4, 0.9, 0.5, strap))
  return g
}

const BIG: AssetDef[] = [
  asset('bag-big-open', '大号编织购物袋', 'storage', [55, 37, 45.4], BIG_PALS, bigOpen, { form: 'open', formLabel: '装着毛毯' }),
  asset('bag-big-folded', '大号编织购物袋', 'storage', [30, 20.6, 4.6], BIG_PALS, bigFolded, { form: 'folded' }),
  asset('bag-big-hanging', '大号编织购物袋', 'storage', [55, 5.6, 48.5], BIG_PALS, bigHanging, { form: 'hanging' }),
]

// =====================================================================
// 挂钩（贴附物）：磁吸挂钩、门顶挂钩
// =====================================================================

/** J 钩的横臂：从 z0 伸出到 zEnd 再上翘；袋子提手搭在 REST_Z 处，横臂顶 = y + HOOK_R */
const HOOK_R = 0.36
const REST_Z = 3.0
function jArm(x: number, y: number, z0: number, color: string) {
  return cappedTube([
      [x, y, z0],
      [x, y, 2.2],
      [x, y + 0.08, 3.2],
      [x, y + 0.9, 3.95],
      [x, y + 2.1, 4.15],
    ], HOOK_R, color, TUBE)
}

/** 磁吸挂钩（原始坐标：磁铁座背面 z = 0，横臂在 y = 0） */
function magnetNatural(p: string[]) {
  const [main, metal] = p
  const g = new THREE.Group()
  g.add(cylZFrom(2.4, 1.3, main, 0, 0, 0, 24))
  g.add(cylZFrom(1.6, 0.4, shade(main, -0.1), 0, 0, 1.2, 20))
  g.add(jArm(0, 0, 1.0, metal))
  return { g, hooks: [{ x: 0, y: 0 }] }
}

/** 门顶挂钩（原始坐标：顶 y = 0，背面 z = 0）：门顶上的翻边 + 竖条 + 横条 + 一排 J 钩 */
const DOOR_ARM_Y = -30.4
function doorNatural(xs: number[]) {
  return (p: string[]) => {
    const [metal, pad] = p
    const W = (Math.max(...xs) - Math.min(...xs)) + 6
    const g = new THREE.Group()
    // 翻过门顶的那一截只露出一个小折边（背面不伸出 z = 0）
    g.add(rbox(2.6, 0.6, 1.4, metal, { y: -0.6, z: 0.7 }, 0.2))
    g.add(rbox(2.6, 30, 0.5, metal, { y: -30, z: 0.25 }, 0.2))
    g.add(rbox(2.2, 3, 0.3, pad, { y: -5, z: 0.65 }, 0.1))
    g.add(rbox(W, 2.2, 0.6, metal, { y: DOOR_ARM_Y - 1.1, z: 0.3 }, 0.25))
    for (const x of xs) g.add(jArm(x, DOOR_ARM_Y, 0.5, metal))
    return { g, hooks: xs.map((x) => ({ x, y: DOOR_ARM_Y })) }
  }
}

type Natural = (p: string[]) => { g: THREE.Group; hooks: { x: number; y: number }[] }

/** 原始坐标 → 贴附物坐标的平移量（几何和配色无关，按默认配色量一次） */
function stickShift(nat: Natural, pal: string[]) {
  const { g } = nat(pal)
  const b = measure(g)
  return { dx: -(b.min.x + b.max.x) / 2, dy: -(b.min.y + b.max.y) / 2, dz: -b.min.z, size: b.getSize(new THREE.Vector3()) }
}

/**
 * 梳子形挂点带：各钩 x ± 1.2、z ∈ [REST_Z - 1.85, REST_Z + 1.15]（同浴室挂钩：挂起物原点在带的内沿，提手搭在原点前 1.85），
 * 钩与钩之间在内沿用 0.05 宽的细条连起来；顶点关于 x = 0 对称。
 */
function combPoly(xs: number[], dz: number): Poly {
  const b = 1.2
  const z0 = REST_Z - 1.85 + dz
  const z1 = z0 + 3
  const e = z0 + 0.05
  const s = [...xs].sort((a, c) => a - c)
  const pts: Poly = [
    [s[0] - b, z1],
    [s[0] - b, z0],
    [s[s.length - 1] + b, z0],
  ]
  for (let i = s.length - 1; i >= 0; i--) {
    pts.push([s[i] + b, z1], [s[i] - b, z1])
    if (i > 0) pts.push([s[i] - b, e], [s[i - 1] + b, e])
  }
  // 最后一个点和起点重合（单钩时），去掉，保证顶点关于 x = 0 对称
  const last = pts[pts.length - 1]
  if (last[0] === pts[0][0] && last[1] === pts[0][1]) pts.pop()
  return pts.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100])
}

function hookAsset(id: string, name: string, nat: Natural, pals: Pal[], extra: Partial<AssetDef>): AssetDef {
  const sh = stickShift(nat, pals[0][1])
  const { hooks } = nat(pals[0][1])
  const xs = hooks.map((h) => h.x + sh.dx)
  const r1 = (n: number) => Math.round(n * 10) / 10
  return asset(id, name, 'entrance', [r1(sh.size.x), r1(sh.size.z), r1(sh.size.y)], pals, (p) => P(G(nat(p).g), sh.dx, sh.dy, sh.dz), {
    stick: true,
    // 挂点：横臂顶 + 0.5（挂起物提手内顶在 -0.5）
    surfaces: [{ y: Math.round((hooks[0].y + sh.dy + HOOK_R + 0.5) * 100) / 100, kind: 'hook', h: 120, shape: [combPoly(xs, sh.dz)] }],
    ...extra,
  })
}

const MAGNET_PALS: Pal[] = [
  ['modern', [M.white, M.silver]],
  ['modern', [M.black, M.char]],
  ['nordic', [N.oak, M.silver]],
  ['cute', [C.pink, '#ffffff']],
]
const DOOR_PALS: Pal[] = [
  ['modern', [M.silver, M.gray]],
  ['industrial', [I.iron, I.steel]],
  ['nordic', [N.white, N.gray]],
  ['retro', ['#c9a24a', R.caramel]],
]

const DOOR2_XS = [-9, 9]
const DOOR3_XS = [-10, 0, 10]

const HOOKS: AssetDef[] = [
  hookAsset('bag-mag-hook', '磁吸挂钩', magnetNatural, MAGNET_PALS, {}),
  hookAsset('bag-door-hook-2', '门顶挂钩', doorNatural(DOOR2_XS), DOOR_PALS, { sizeLabel: '双钩' }),
  hookAsset('bag-door-hook-3', '门顶挂钩', doorNatural(DOOR3_XS), DOOR_PALS, { sizeLabel: '三钩' }),
]

// =====================================================================
// 组合：挂钩上已经挂好袋子（贴附物，一放就能贴到门上）
// =====================================================================

/** 折叠长伞：伞柄弯钩搭在挂点上（挂起约定），伞身往下垂 */
function umbrellaHanging(canopy: string, handle: string) {
  const g = new THREE.Group()
  const r = 2.2
  const t = 0.45
  const cy = HANG_TOP - r
  const zc = HANG_Z
  g.add(P(torus(r, t, handle, {}, PI), 0, cy, zc, 0, PI / 2, 0))
  const zf = zc + r
  g.add(cyl(t, t, 8, handle, { y: cy - 8, z: zf }, 10))
  g.add(cyl(1.0, 1.0, 1.2, M.silver, { y: cy - 9, z: zf }, 12))
  g.add(cyl(2.8, 0.9, 50, canopy, { y: cy - 59, z: zf }, 16))
  g.add(cyl(3.0, 3.0, 2.4, shade(canopy, -0.15), { y: cy - 24, z: zf }, 16))
  g.add(cyl(0.35, 0.25, 6, M.silver, { y: cy - 65, z: zf }, 8))
  return g
}

/** 把挂起物挂到原始坐标里的某个钩上：挂起物原点 = (钩 x, 横臂顶 + 0.5, REST_Z - 1.85)，dz 往前错开 */
function hangOnHook(o: THREE.Object3D, h: { x: number; y: number }, dz = 0) {
  return P(G(o), h.x, h.y + HOOK_R + 0.5, REST_Z - 1.85 + dz)
}

const COMBO_PALS_MAGNET_ECO: Pal[] = [
  ['modern', [M.white, M.silver, M.char, M.light, M.gray]],
  ['cute', [C.pink, '#ffffff', C.sakura, '#ffffff', C.pink]],
  ['nordic', [N.oak, M.silver, N.sage, N.white, N.mustard]],
  ['japanese', [M.black, M.char, J.ai, J.washi, J.shu]],
  ['retro', [M.white, M.silver, R.mustard, R.teal, R.cream]],
]
const COMBO_PALS_MAGNET_REGI: Pal[] = [
  ['modern', [M.white, M.silver, '#f6f7f4', '#b9c4cc']],
  ['retro', [M.black, M.char, '#f8f0cf', R.mustard]],
  ['nordic', [N.oak, M.silver, '#e6f0f6', '#7fb0d6']],
  ['cute', [C.pink, '#ffffff', '#fbe3ea', '#f4a9c0']],
]
const COMBO_PALS_DOOR_NET: Pal[] = [
  ['modern', [M.silver, M.gray, M.char, M.light, M.gray, M.light, M.char]],
  ['nordic', [N.white, N.gray, N.sage, N.white, N.mustard, N.linen, N.oak]],
  ['retro', ['#c9a24a', R.caramel, R.teal, R.cream, R.orange, '#e05a4a', R.caramel]],
  ['industrial', [I.iron, I.steel, '#8c8c5a', I.walnut, R.cream, J.ai, I.walnut]],
]
const COMBO_PALS_DOOR_UMB: Pal[] = [
  ['modern', [M.silver, M.gray, M.char, M.light, M.gray, M.black, M.char]],
  ['japanese', [M.silver, M.gray, J.ai, J.washi, J.shu, J.shu, J.dark]],
  ['cute', [N.white, N.gray, C.pink, '#ffffff', C.lemon, C.sky, C.woodD]],
  ['nordic', [N.white, N.gray, N.sage, N.white, N.mustard, N.blue, N.oak]],
]

const COMBO_W = 26

function comboMagnetEco(p: string[]) {
  const { g, hooks } = magnetNatural(p.slice(0, 2))
  g.add(hangOnHook(ecoHangingBody('stripe', COMBO_W + 4)(p.slice(2, 5)), hooks[0]))
  return stuck(g)
}

function comboMagnetRegi(p: string[]) {
  const { g, hooks } = magnetNatural(p.slice(0, 2))
  g.add(hangOnHook(regiHanging(11)(p.slice(2, 4)), hooks[0]))
  return stuck(g)
}

function comboDoorNet(p: string[]) {
  const { g, hooks } = doorNatural(DOOR2_XS)(p.slice(0, 2))
  g.add(hangOnHook(ecoHangingBody('flower', COMBO_W)(p.slice(2, 5)), hooks[0]))
  // 网兜挂在右钩，提手滑到钩尖上翘处（往前错开 1.2）：网兜就落在环保袋前面不穿进去；
  // 原来错开 3.5，提手整个在钩尖前面、悬空没挂住
  g.add(hangOnHook(netHanging(p.slice(5, 7)), hooks[1], 1.2))
  return stuck(g)
}

function comboDoorUmbrella(p: string[]) {
  const { g, hooks } = doorNatural(DOOR2_XS)(p.slice(0, 2))
  g.add(hangOnHook(ecoHangingBody('plain', COMBO_W)(p.slice(2, 5)), hooks[0]))
  g.add(hangOnHook(umbrellaHanging(p[5], p[6]), hooks[1]))
  return stuck(g)
}

const COMBOS: AssetDef[] = [
  asset('bag-set-mag-eco', '挂钩 + 购物袋', 'entrance', [30, 5.3, 51.6], COMBO_PALS_MAGNET_ECO, comboMagnetEco, { stick: true, sizeLabel: '磁吸挂钩 · 环保袋' }),
  asset('bag-set-mag-regi', '挂钩 + 购物袋', 'entrance', [22.2, 14.8, 39.1], COMBO_PALS_MAGNET_REGI, comboMagnetRegi, { stick: true, sizeLabel: '磁吸挂钩 · 袋中袋' }),
  asset('bag-set-door-net', '挂钩 + 购物袋', 'entrance', [38.8, 17.4, 79.5], COMBO_PALS_DOOR_NET, comboDoorNet, { stick: true, sizeLabel: '门顶挂钩 · 环保袋 + 网兜' }),
  asset('bag-set-door-umbrella', '挂钩 + 购物袋', 'entrance', [34, 8.2, 97.2], COMBO_PALS_DOOR_UMB, comboDoorUmbrella, { stick: true, sizeLabel: '门顶挂钩 · 环保袋 + 雨伞' }),
]

export const SHOPPING_BAGS: AssetDef[] = [...ECO, ...TOTE, ...PAPER, ...REGI, ...COOLER, ...NET, ...BIG, ...HOOKS, ...COMBOS]
