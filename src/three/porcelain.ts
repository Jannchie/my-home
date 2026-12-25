// 青花：沿瓶身画满一圈的手绘纹样（贴图），按器形从口到足分层。
// 层次照元明青花的常见布局：口沿回纹 / 海水、颈部蕉叶（中梗留白）、肩部如意云肩或卷草、腹部缠枝莲、近底变形莲瓣，层与层之间用双弦纹隔开。
// 三种深浅模仿分水：线是浓料，花叶是中间色，花瓣根部是淡水；花瓣外缘留一道白边。
import * as THREE from 'three'
import { cached, gradientMap, useAnisotropy } from './toon'
import { PI, type V2 } from './geo'
import { leaf as greenLeaf, peony, type Ctx } from './brush'

export type Motif = 'fret' | 'wave' | 'plantain' | 'ruyi' | 'curl' | 'lotus' | 'petals' | 'petals-down' | 'rose'

/** 一层纹样：器身上从 y0 到 y1（cm），绕一圈重复 n 次；lotus（缠枝莲）的藤蔓一上一下交替，n 要是偶数 */
export interface Zone {
  kind: Motif
  y0: number
  y1: number
  n: number
}

interface Ink {
  ground: string
  line: string
  mid: string
  pale: string
}

/** 同一种料的浓淡：只调明度，鲜艳的料再提一点饱和度（直接和瓷胎的暖白混色会发灰，不像钴料）；青瓷、墨色这类素的保持原样 */
function tone(color: string, l: number) {
  const q = { h: 0, s: 0, l: 0 }
  new THREE.Color(color).getHSL(q, THREE.SRGBColorSpace)
  const s = q.s > 0.35 ? Math.max(q.s, 0.6) : q.s
  return `#${new THREE.Color().setHSL(q.h, s, Math.min(0.9, Math.max(0.1, q.l + l)), THREE.SRGBColorSpace).getHexString()}`
}

function poly(c: Ctx, pts: V2[]) {
  c.beginPath()
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
}

/** 尖头花瓣：根在原点，朝 a 方向（0 = 向上）长 len、半宽 w。白边 + 中间色 + 根部淡水 + 浓线 */
function petal(c: Ctx, a: number, len: number, w: number, ink: Ink, lw: number) {
  const shape = (k: number) => {
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(-w * 1.25 * k, -len * 0.3, -w * 1.15 * k, -len * 0.78 * k, 0, -len * k)
    c.bezierCurveTo(w * 1.15 * k, -len * 0.78 * k, w * 1.25 * k, -len * 0.3, 0, 0)
  }
  c.save()
  c.rotate(a)
  shape(1)
  c.fillStyle = ink.ground
  c.fill()
  c.lineWidth = lw
  c.strokeStyle = ink.line
  c.stroke()
  shape(0.8)
  c.fillStyle = ink.mid
  c.fill()
  shape(0.5)
  c.fillStyle = ink.pale
  c.fill()
  c.restore()
}

/** 缠枝莲的花头：外层大瓣铺开，内层小瓣抱着花心 */
function bloom(c: Ctx, x: number, y: number, R: number, ink: Ink) {
  const lw = R * 0.055
  c.save()
  c.translate(x, y)
  for (const i of [4, -4, 3, -3, 2, -2, 1, -1, 0]) petal(c, i * 0.66, R * (1 - Math.abs(i) * 0.035), R * 0.29, ink, lw)
  for (const i of [2, -2, 1, -1, 0]) petal(c, i * 0.62, R * 0.62, R * 0.2, ink, lw)
  c.beginPath()
  c.ellipse(0, 0, R * 0.25, R * 0.21, 0, 0, PI * 2)
  c.fillStyle = ink.ground
  c.fill()
  c.lineWidth = lw
  c.strokeStyle = ink.line
  c.stroke()
  c.fillStyle = ink.line
  for (let i = 0; i < 6; i++) {
    c.beginPath()
    c.arc(Math.cos((i * PI) / 3) * R * 0.13, Math.sin((i * PI) / 3) * R * 0.11, R * 0.035, 0, PI * 2)
    c.fill()
  }
  c.restore()
}

/** 弯尖的小叶：根在 (x, y)，朝 a 方向（画布角）长 len；bend ±1 决定叶尖往哪边勾 */
function leaf(c: Ctx, x: number, y: number, a: number, len: number, bend: number, ink: Ink) {
  const w = len * 0.34
  const tip = len * 0.3 * bend
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(len * 0.2, -w, len * 0.65, -w * 0.9, len, tip)
  c.bezierCurveTo(len * 0.7, w * 0.95, len * 0.25, w * 1.05, 0, 0)
  c.fillStyle = ink.mid
  c.fill()
  c.lineWidth = len * 0.07
  c.strokeStyle = ink.line
  c.stroke()
  c.beginPath()
  c.moveTo(len * 0.1, 0)
  c.quadraticCurveTo(len * 0.5, 0, len * 0.82, tip * 0.7)
  c.lineWidth = len * 0.05
  c.stroke()
  c.restore()
}

/** 往里收的卷须：从 (x, y) 沿 a 方向出去，绕 turn 圈（正负决定方向） */
function curl(c: Ctx, x: number, y: number, a: number, r: number, turn: number, lw: number) {
  const pts: V2[] = []
  const s = Math.sign(turn)
  const cx = x - Math.sin(a) * r * s
  const cy = y + Math.cos(a) * r * s
  const a0 = Math.atan2(y - cy, x - cx)
  for (let i = 0; i <= 28; i++) {
    const t = i / 28
    const k = r * (1 - t * 0.78)
    pts.push([cx + Math.cos(a0 + turn * t * PI * 2) * k, cy + Math.sin(a0 + turn * t * PI * 2) * k])
  }
  poly(c, pts)
  c.lineWidth = lw
  c.stroke()
}

/** 画一层：原点在这一层的左上角，单位 cm；W 是一圈的长度，h 是层高，n 是重复数。左右各多画一格，接缝处才接得上 */
const DRAW: Record<Motif, (c: Ctx, W: number, h: number, n: number, ink: Ink) => void> = {
  // 回纹
  fret(c, W, h, n, ink) {
    const w = W / n
    c.lineWidth = Math.min(w, h) * 0.1
    c.strokeStyle = ink.line
    c.lineJoin = 'miter'
    for (let i = 0; i < n; i++) {
      const p = (u: number, v: number): V2 => [(i + u) * w, h * v]
      poly(c, [p(0, 0.88), p(0.84, 0.88), p(0.84, 0.14), p(0.16, 0.14), p(0.16, 0.66), p(0.62, 0.66), p(0.62, 0.38), p(0.38, 0.38)])
      c.stroke()
    }
    c.lineJoin = 'round'
  },
  // 海水：一层层叠着的半圆浪
  wave(c, W, h, n, ink) {
    const w = W / n
    for (const row of [0, 1]) {
      for (let i = -1; i <= n; i++) {
        const x = (i + 0.5 + row * 0.5) * w
        for (const [k, f] of [[1, ink.ground], [0.68, ink.mid], [0.34, ink.ground]] as const) {
          c.beginPath()
          c.ellipse(x, h * (0.62 + row * 0.38), w * 0.5 * k, h * 0.58 * k, 0, PI, PI * 2)
          c.fillStyle = f
          c.fill()
          c.lineWidth = h * 0.05
          c.strokeStyle = ink.line
          c.stroke()
        }
      }
    }
  },
  // 蕉叶：后排露出叶尖，前排整片；中梗留白，两边排着叶脉
  plantain(c, W, h, n, ink) {
    const w = W / n
    const blade = (x: number, k: number, hw: number) => {
      const top = h * (1 - k)
      const shape = (g: number) => {
        c.beginPath()
        c.moveTo(x - hw * g, h)
        c.bezierCurveTo(x - hw * 1.12 * g, h - h * k * 0.5, x - hw * 0.55 * g, top + h * k * 0.18, x, top + (1 - g) * h * 0.25)
        c.bezierCurveTo(x + hw * 0.55 * g, top + h * k * 0.18, x + hw * 1.12 * g, h - h * k * 0.5, x + hw * g, h)
        c.closePath()
      }
      shape(1)
      c.fillStyle = ink.ground
      c.fill()
      c.lineWidth = w * 0.045
      c.strokeStyle = ink.line
      c.stroke()
      shape(0.78)
      c.fillStyle = ink.mid
      c.fill()
      c.save()
      c.clip()
      c.lineWidth = w * 0.04
      for (let j = 0; j < 12; j++) {
        const y = top + h * k * (0.16 + j * 0.085)
        poly(c, [[x - hw, y - hw * 0.7], [x, y], [x + hw, y - hw * 0.7]])
        c.stroke()
      }
      c.restore()
      poly(c, [[x, h], [x, top + h * k * 0.16]])
      c.lineWidth = w * 0.13
      c.strokeStyle = ink.ground
      c.stroke()
    }
    for (let i = -1; i <= n; i++) blade((i + 1) * w, 0.8, w * 0.34)
    for (let i = -1; i <= n; i++) blade((i + 0.5) * w, 0.98, w * 0.4)
  },
  // 如意云肩：一圈垂下来的如意头，一层蓝一层白往里套，间隙吊一颗小珠
  ruyi(c, W, h, n, ink) {
    const w = W / n
    const head = (x: number, k: number, fill: string) => {
      const W2 = w * 0.47 * k
      const H = h * 0.9 * k
      c.beginPath()
      c.moveTo(x - W2 * 0.8, 0)
      c.bezierCurveTo(x - W2 * 1.25, H * 0.3, x - W2 * 1.05, H * 0.72, x - W2 * 0.56, H * 0.68)
      c.bezierCurveTo(x - W2 * 0.42, H * 0.9, x - W2 * 0.12, H * 0.86, x, H)
      c.bezierCurveTo(x + W2 * 0.12, H * 0.86, x + W2 * 0.42, H * 0.9, x + W2 * 0.56, H * 0.68)
      c.bezierCurveTo(x + W2 * 1.05, H * 0.72, x + W2 * 1.25, H * 0.3, x + W2 * 0.8, 0)
      c.closePath()
      c.fillStyle = fill
      c.fill()
    }
    for (let i = -1; i <= n; i++) {
      const x = (i + 0.5) * w
      head(x, 1, ink.line)
      head(x, 0.88, ink.ground)
      head(x, 0.76, ink.mid)
      head(x, 0.5, ink.ground)
      head(x, 0.36, ink.line)
      c.beginPath()
      c.arc(x + w / 2, h * 0.8, Math.min(w, h) * 0.07, 0, PI * 2)
      c.fillStyle = ink.line
      c.fill()
    }
  },
  // 卷草：一条波浪藤，每个弯里回卷一圈，弯外带一片小叶
  curl(c, W, h, n, ink) {
    const w = W / n
    const pts: V2[] = []
    for (let i = -8; i <= n * 16 + 8; i++) pts.push([(i / 16) * w, h * (0.5 - 0.3 * Math.sin((i / 16) * PI * 2))])
    c.strokeStyle = ink.line
    poly(c, pts)
    c.lineWidth = h * 0.09
    c.stroke()
    for (let i = -1; i <= n; i++) {
      for (const s of [1, -1]) {
        const x = (i + (s > 0 ? 0 : 0.5)) * w
        c.strokeStyle = ink.line
        curl(c, x + w * 0.02, h * 0.5, s > 0 ? -0.6 : 0.6, h * 0.17, s * 1.15, h * 0.075)
        leaf(c, x + w * 0.3, h * (0.5 - s * 0.24), s > 0 ? 0.9 : -0.9, h * 0.34, -s, ink)
        leaf(c, x + w * 0.1, h * (0.5 - s * 0.2), s > 0 ? -2 : 2, h * 0.26, s, ink)
      }
    }
  },
  // 缠枝莲：主藤在花头上下交替绕过，从藤上分出小枝回抱花头，藤两侧长满勾尖小叶
  lotus(c, W, h, n, ink) {
    const w = W / n
    const A = h * 0.43
    const R = Math.min(h * 0.39, w * 0.4)
    const vy = (x: number) => h / 2 + A * Math.cos((x / w - 0.5) * PI)
    const slope = (x: number) => Math.atan2(vy(x + 0.01) - vy(x - 0.01), 0.02)
    const pts: V2[] = []
    for (let i = -12; i <= n * 24 + 12; i++) pts.push([(i / 24) * w, vy((i / 24) * w)])
    c.strokeStyle = ink.line
    c.lineWidth = R * 0.11
    poly(c, pts)
    c.stroke()
    const L = R * 0.6
    for (let i = -1; i <= n; i++) {
      // 这朵花下方（s = 1）还是上方（s = -1）有主藤
      const s = (((i % 2) + 2) % 2 === 0 ? 1 : -1) as 1 | -1
      const x = (i + 0.5) * w
      const free = h / 2 - s * h * 0.4
      // 对面空着的一侧：两根小枝从主藤分出，沿花头外圈回抱，末端回卷
      for (const d of [-1, 1]) {
        const ex = x + d * w * 0.2
        c.strokeStyle = ink.line
        c.lineWidth = R * 0.08
        c.beginPath()
        c.moveTo(x + d * w * 0.5, h / 2)
        c.quadraticCurveTo(x + d * w * 0.46, h / 2 - s * h * 0.36, ex, free)
        c.stroke()
        curl(c, ex, free, d > 0 ? PI + s * 0.15 : -s * 0.15, R * 0.2, d * s * -1.1, R * 0.07)
        leaf(c, x + d * w * 0.4, h / 2 - s * h * 0.27, d > 0 ? -s * 0.7 : PI + s * 0.7, L * 0.8, d * s, ink)
        leaf(c, x + d * w * 0.45, h / 2 - s * h * 0.12, d > 0 ? PI + s * 0.5 : -s * 0.5, L * 0.7, -d * s, ink)
        leaf(c, x + d * w * 0.33, free + s * h * 0.05, d > 0 ? -s * 0.35 : PI + s * 0.35, L * 0.85, d * s, ink)
        leaf(c, ex, free, d > 0 ? PI + s * 0.9 : -s * 0.9, L * 0.62, -d * s, ink)
      }
      // 主藤两侧的叶
      for (const [u, side, k] of [[-0.46, -1, 0.85], [-0.4, 1, 0.9], [-0.3, -1, 1], [-0.22, 1, 0.8], [-0.08, 1, 0.7], [0.08, 1, 0.7], [0.22, 1, 0.8], [0.3, -1, 1], [0.4, 1, 0.9], [0.46, -1, 0.85]] as const) {
        const lx = x + u * w
        const outward = -s * side
        const dir = u < 0 ? PI : 0
        leaf(c, lx, vy(lx), slope(lx) + dir + (u < 0 ? -1 : 1) * outward * -0.85, L * k, outward * (u < 0 ? -1 : 1), ink)
      }
      bloom(c, x, h / 2 + R * 0.12, R, ink)
    }
  },
  // 玫瑰花环：大小两朵花交替，绿叶和小花蕾串在细藤上（西式茶具）
  rose(c, W, h, n, ink) {
    const w = W / n
    const green = ['#7fa06a', '#56774a'] as const
    c.strokeStyle = green[1]
    c.lineWidth = h * 0.03
    const vine: V2[] = []
    for (let i = -8; i <= n * 16 + 8; i++) vine.push([(i / 16) * w, h * (0.5 + 0.2 * Math.sin((i / 16) * PI * 2))])
    poly(c, vine)
    c.stroke()
    const col = { petal: ink.pale, deep: ink.mid, line: ink.line, core: '#e9b84a' }
    for (let i = -1; i <= n; i++) {
      const x = (i + 0.5) * w
      for (const a of [0.35, -0.35, PI - 0.35, PI + 0.35]) greenLeaf(c, x, h * 0.5, a, h * 0.52, green[0], green[1])
      for (const s of [-1, 1]) greenLeaf(c, x + w * 0.5, h * 0.5, (s * PI) / 2 + 0.4, h * 0.3, green[0], green[1])
      peony(c, x, h * 0.5, h * 0.34, col)
      peony(c, x + w * 0.5, h * 0.5, h * 0.17, col, 0.4)
    }
  },
  petals: (c, W, h, n, ink) => petals(c, W, h, n, ink),
  'petals-down'(c, W, h, n, ink) {
    c.save()
    c.translate(0, h)
    c.scale(1, -1)
    petals(c, W, h, n, ink)
    c.restore()
  },
}

/** 变形莲瓣：方肩圆角的瓣，一瓣挨一瓣互不借线；外粗内细两道框，框里一朵垂云 */
function petals(c: Ctx, W: number, h: number, n: number, ink: Ink) {
  const w = W / n
  for (let i = -1; i <= n; i++) {
    const x = (i + 0.5) * w
    const frame = (k: number) => {
      const a = w * 0.46 * k
      const t = h * (0.04 + (1 - k) * 0.28)
      c.beginPath()
      c.moveTo(x - a, h)
      c.lineTo(x - a, t + h * 0.26)
      c.bezierCurveTo(x - a, t + h * 0.08, x - a * 0.35, t + h * 0.12, x, t)
      c.bezierCurveTo(x + a * 0.35, t + h * 0.12, x + a, t + h * 0.08, x + a, t + h * 0.26)
      c.lineTo(x + a, h)
    }
    frame(1)
    c.fillStyle = ink.mid
    c.fill()
    c.lineWidth = w * 0.05
    c.strokeStyle = ink.line
    c.stroke()
    frame(0.7)
    c.fillStyle = ink.ground
    c.fill()
    c.lineWidth = w * 0.035
    c.stroke()
    c.beginPath()
    c.ellipse(x, h * 0.72, w * 0.11, h * 0.15, 0, 0, PI * 2)
    c.fillStyle = ink.mid
    c.fill()
    c.stroke()
    c.beginPath()
    c.arc(x, h * 0.44, w * 0.07, 0, PI * 2)
    c.fillStyle = ink.line
    c.fill()
  }
}

const mats = new Map<string, THREE.MeshToonMaterial>()

/**
 * 给车削的器身套上一圈青花。outer 是外轮廓 [半径, 高]（从下到上，和器身的车削点一致，段数 seg 也要一致，两层的折面才对得上），
 * 只取 span 这一段；纹样画在比器身大 0.08 的薄壳上。rings 是单独的弦纹高度，每层纹样的上下边自带一道。
 */
export function qinghua(outer: V2[], span: V2, ground: string, blue: string, zones: Zone[], seg: number, rings: number[] = []) {
  const at = (y: number): V2 => {
    const i = Math.max(1, outer.findIndex((q, k) => k > 0 && q[1] >= y))
    const [a, b] = [outer[i - 1], outer[i]]
    return [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1), y]
  }
  const pts = [at(span[0]), ...outer.filter(([, y]) => y > span[0] + 0.01 && y < span[1] - 0.01), at(span[1])]
  const len = [0]
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = len[len.length - 1]
  /** 高度 y 沿轮廓的位置（从下往上，cm） */
  const s = (y: number) => {
    const i = Math.max(1, pts.findIndex((q, k) => k > 0 && q[1] >= y - 1e-6))
    return len[i - 1] + ((len[i] - len[i - 1]) * (y - pts[i - 1][1])) / (pts[i][1] - pts[i - 1][1] || 1)
  }
  const key = JSON.stringify([pts.map((q) => q.map((v) => +v.toFixed(2))), ground, blue, zones, rings, seg])
  let mat = mats.get(key)
  if (!mat) {
    const rMax = Math.max(...pts.map((q) => q[0]))
    const px = Math.min(28, 1536 / (PI * 2 * rMax))
    const cv = document.createElement('canvas')
    cv.width = Math.round(PI * 2 * rMax * px)
    cv.height = Math.round(total * px)
    const c = cv.getContext('2d')!
    const ink: Ink = { ground, line: tone(blue, -0.08), mid: tone(blue, 0.09), pale: tone(blue, 0.32) }
    c.fillStyle = ground
    c.fillRect(0, 0, cv.width, cv.height)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    const ring = (y: number, w: number) => {
      c.fillStyle = ink.line
      c.fillRect(0, (total - s(y) - w / 2) * px, cv.width, w * px)
    }
    for (const z of zones) {
      const top = total - s(z.y1)
      const h = s(z.y1) - s(z.y0)
      // 横向按这一层中间的周长还原比例：细颈上的纹样才不会被压扁
      const W = PI * 2 * at((z.y0 + z.y1) / 2)[0]
      c.save()
      c.beginPath()
      c.rect(0, top * px, cv.width, h * px)
      c.clip()
      c.translate(0, top * px)
      c.scale(cv.width / W, px)
      DRAW[z.kind](c, W, h, z.n, ink)
      c.restore()
      for (const y of [z.y0, z.y1]) ring(y, 0.16)
    }
    for (const y of rings) ring(y, 0.3)
    const tex = new THREE.CanvasTexture(cv)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = THREE.RepeatWrapping
    useAnisotropy(tex)
    mat = new THREE.MeshToonMaterial({ map: tex, color: '#ffffff', gradientMap: gradientMap() })
    mats.set(key, mat)
  }
  const geo = cached(`qinghua|${key}`, () => {
    const shell = pts.map(([r, y], i) => {
      const a = pts[Math.max(0, i - 1)]
      const b = pts[Math.min(pts.length - 1, i + 1)]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      return new THREE.Vector2(r + ((b[1] - a[1]) / l) * 0.08, y - ((b[0] - a[0]) / l) * 0.08)
    })
    const g = new THREE.LatheGeometry(shell, seg)
    // 竖向按弧长铺贴图（默认按点的序号，疏密不匀会拉伸）
    const uv = g.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setY(i, len[i % pts.length] / total)
    return g
  })
  const m = new THREE.Mesh(geo, mat)
  m.receiveShadow = true
  m.userData.noOutline = true
  return m
}
