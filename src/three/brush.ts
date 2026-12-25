// 贴图上的花鸟笔法：牡丹、菊、梅、叶、枝、松、鹤、金鱼、青海波、金云。
// 屏风、和服、瓷盘、团扇这类「整面都是画」的素材共用；每个函数在画布的当前坐标系里画，大小用同一单位给（一般先按 cm 缩放）。
import { PI, type V2 } from './geo'

export type Ctx = CanvasRenderingContext2D
export type Draw = (g: Ctx, W: number, H: number) => void

/** 一朵花的用色：花瓣、花瓣根部的深色、勾线、花心 */
export interface Bloom {
  petal: string
  deep: string
  line: string
  core: string
}

/** 按 cm 作画：w 是画面实际宽度，画的时候直接用 cm 坐标 */
export const inCm =
  (w: number, draw: (g: Ctx, w: number, h: number) => void): Draw =>
  (g, W, H) => {
    g.save()
    g.scale(W / w, W / w)
    g.lineCap = 'round'
    g.lineJoin = 'round'
    draw(g, w, (H * w) / W)
    g.restore()
  }

/** 两色混合（画布按 sRGB 直接混） */
export function mixHex(a: string, b: string, t: number) {
  const p = (c: string, k: number) => Number.parseInt(c.slice(1 + k * 2, 3 + k * 2), 16)
  return `#${[0, 1, 2].map((k) => Math.round(p(a, k) + (p(b, k) - p(a, k)) * t).toString(16).padStart(2, '0')).join('')}`
}

export function dotAt(g: Ctx, x: number, y: number, r: number, color: string) {
  g.fillStyle = color
  g.beginPath()
  g.arc(x, y, r, 0, PI * 2)
  g.fill()
}

function turned(g: Ctx, x: number, y: number, a: number, draw: () => void) {
  g.save()
  g.translate(x, y)
  g.rotate(a)
  draw()
  g.restore()
}

/** 过各点中点的平滑曲线 */
export function through(g: Ctx, pts: V2[]) {
  g.beginPath()
  g.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
  const e = pts[pts.length - 1]
  g.lineTo(e[0], e[1])
}

/** 牡丹：三层带缺口的圆瓣，外浅里深，露出一点花心 */
export function peony(g: Ctx, x: number, y: number, R: number, c: Bloom, a = 0) {
  g.lineWidth = R * 0.045
  g.strokeStyle = c.line
  const ring = (n: number, r: number, w: number, off: number) => {
    for (let k = 0; k < n; k++)
      turned(g, x, y, a + off + (k / n) * PI * 2, () => {
        const p = () => {
          g.beginPath()
          g.moveTo(0, 0)
          g.bezierCurveTo(-w * 1.1, -r * 0.35, -w * 1.15, -r * 0.95, -w * 0.42, -r)
          g.quadraticCurveTo(-w * 0.2, -r * 0.86, 0, -r * 0.93)
          g.quadraticCurveTo(w * 0.2, -r * 0.86, w * 0.42, -r)
          g.bezierCurveTo(w * 1.15, -r * 0.95, w * 1.1, -r * 0.35, 0, 0)
        }
        p()
        g.fillStyle = c.petal
        g.fill()
        g.stroke()
        // 瓣根的深色
        g.beginPath()
        g.moveTo(0, 0)
        g.quadraticCurveTo(-w * 0.8, -r * 0.5, 0, -r * 0.72)
        g.quadraticCurveTo(w * 0.8, -r * 0.5, 0, 0)
        g.fillStyle = c.deep
        g.fill()
      })
  }
  ring(8, R, R * 0.42, 0)
  ring(6, R * 0.7, R * 0.36, 0.4)
  ring(5, R * 0.43, R * 0.24, 0.1)
  for (let k = 0; k < 6; k++) dotAt(g, x + Math.cos(k * 1.047) * R * 0.1, y + Math.sin(k * 1.047) * R * 0.1, R * 0.055, c.core)
}

/** 菊：两层细长的瓣 */
export function kiku(g: Ctx, x: number, y: number, R: number, c: Bloom, n = 16) {
  g.lineWidth = R * 0.04
  g.strokeStyle = c.line
  for (const [r, off, fill] of [[1, 0, c.petal], [0.66, PI / n, c.deep]] as const)
    for (let k = 0; k < n; k++)
      turned(g, x, y, off + (k / n) * PI * 2, () => {
        const w = ((R * r * PI) / n) * 0.95
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(-w, -R * r * 0.82)
        g.arc(0, -R * r * 0.82, w, PI, 0)
        g.closePath()
        g.fillStyle = fill
        g.fill()
        g.stroke()
      })
  dotAt(g, x, y, R * 0.2, c.core)
}

/** 梅 / 樱：五片圆瓣加花蕊；notch 为真时瓣尖有缺口（樱） */
export function plum(g: Ctx, x: number, y: number, R: number, c: Bloom, a = 0, notch = false) {
  g.lineWidth = R * 0.05
  for (let k = 0; k < 5; k++)
    turned(g, x, y, a + (k / 5) * PI * 2, () => {
      g.beginPath()
      g.moveTo(0, 0)
      g.bezierCurveTo(-R * 0.75, -R * 0.35, -R * 0.5, -R * 1.02, notch ? -R * 0.12 : 0, -R)
      if (notch) {
        g.lineTo(0, -R * 0.84)
        g.lineTo(R * 0.12, -R)
      }
      g.bezierCurveTo(R * 0.5, -R * 1.02, R * 0.75, -R * 0.35, 0, 0)
      g.fillStyle = c.petal
      g.fill()
      g.strokeStyle = c.line
      g.stroke()
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(0, -R * 0.5)
      g.strokeStyle = c.deep
      g.stroke()
      dotAt(g, 0, -R * 0.52, R * 0.06, c.core)
    })
  dotAt(g, x, y, R * 0.16, c.core)
}

/** 尖叶：根在 (x, y)，朝 a（画布角）长 len，带中脉 */
export function leaf(g: Ctx, x: number, y: number, a: number, len: number, fill: string, vein: string, k = 0.3) {
  turned(g, x, y, a, () => {
    g.beginPath()
    g.moveTo(0, 0)
    g.bezierCurveTo(len * 0.25, -len * k, len * 0.7, -len * k * 0.8, len, 0)
    g.bezierCurveTo(len * 0.7, len * k * 0.8, len * 0.25, len * k, 0, 0)
    g.fillStyle = fill
    g.fill()
    g.strokeStyle = vein
    g.lineWidth = len * 0.045
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(len * 0.86, 0)
    for (const t of [0.3, 0.5, 0.7])
      for (const s of [-1, 1]) {
        g.moveTo(len * t, 0)
        g.lineTo(len * (t + 0.13), s * len * k * 0.45)
      }
    g.stroke()
  })
}

/** 由粗到细的枝干 */
export function bough(g: Ctx, pts: V2[], w0: number, w1: number, color: string) {
  // 细分成短段，逐段收细
  const P: V2[] = []
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]
    for (let j = 0; j < 8; j++) {
      const t = j / 8
      const f = (k: 0 | 1) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t)
      P.push([f(0), f(1)])
    }
  }
  P.push(pts[pts.length - 1])
  g.strokeStyle = color
  for (let i = 1; i < P.length; i++) {
    g.lineWidth = w0 + ((w1 - w0) * i) / P.length
    g.beginPath()
    g.moveTo(P[i - 1][0], P[i - 1][1])
    g.lineTo(P[i][0], P[i][1])
    g.stroke()
  }
}

/** 一团松针：上圆下平的扇面，边上起伏，放射的针脚 */
export function pinePad(g: Ctx, x: number, y: number, R: number, dark: string, light: string) {
  for (const [dx, r] of [[-0.62, 0.62], [0.62, 0.62], [0, 0.85]] as const) {
    const cx = x + dx * R
    const rr = r * R
    g.beginPath()
    g.moveTo(cx - rr, y)
    for (let k = 0; k <= 12; k++) {
      const a = PI + (k / 12) * PI
      const q = rr * (k % 2 ? 0.94 : 0.82)
      g.lineTo(cx + Math.cos(a) * q, y + Math.sin(a) * q * 0.72)
    }
    g.quadraticCurveTo(cx, y + rr * 0.22, cx - rr, y)
    g.fillStyle = dark
    g.fill()
    g.strokeStyle = light
    g.lineWidth = R * 0.03
    g.beginPath()
    for (let k = 1; k < 12; k++) {
      const a = PI + (k / 12) * PI
      g.moveTo(cx + Math.cos(a) * rr * 0.2, y + Math.sin(a) * rr * 0.14)
      g.lineTo(cx + Math.cos(a) * rr * 0.78, y + Math.sin(a) * rr * 0.56)
    }
    g.stroke()
  }
}

/** 展翅的鹤：头朝 dir（±1），翼展约 2s */
export function crane(g: Ctx, x: number, y: number, s: number, dir: 1 | -1, white = '#fbf8f0', ink = '#2b2a2e', crown = '#c8382c') {
  g.save()
  g.translate(x, y)
  g.scale(dir * s, s)
  g.lineWidth = 0.03
  g.strokeStyle = ink
  const wing = (up: number, tilt: number) => {
    // 黑色飞羽在后，白羽盖在上面
    for (let k = 0; k < 7; k++)
      turned(g, 0, 0, tilt + (k - 3) * 0.13 * up, () => {
        g.beginPath()
        g.ellipse(0, -0.62 * up, 0.075, 0.4, 0, 0, PI * 2)
        g.fillStyle = ink
        g.fill()
      })
    turned(g, 0, 0, tilt, () => {
      g.beginPath()
      g.moveTo(-0.16, 0)
      g.bezierCurveTo(-0.42, -0.3 * up, -0.4, -0.62 * up, -0.1, -0.76 * up)
      g.bezierCurveTo(0.25, -0.66 * up, 0.38, -0.3 * up, 0.18, 0)
      g.closePath()
      g.fillStyle = white
      g.fill()
      g.stroke()
    })
  }
  wing(1, -0.45)
  // 腿、尾
  g.beginPath()
  g.moveTo(-0.3, 0.04)
  g.lineTo(-0.95, 0.2)
  g.moveTo(-0.3, 0)
  g.lineTo(-0.95, 0.12)
  g.stroke()
  turned(g, -0.34, 0.03, 0.2, () => {
    g.beginPath()
    g.ellipse(-0.06, 0, 0.2, 0.09, 0, 0, PI * 2)
    g.fillStyle = ink
    g.fill()
  })
  g.beginPath()
  g.ellipse(0, 0, 0.36, 0.15, -0.08, 0, PI * 2)
  g.fillStyle = white
  g.fill()
  g.stroke()
  // 颈（黑）、头、喙
  g.beginPath()
  g.moveTo(0.28, -0.03)
  g.quadraticCurveTo(0.55, -0.02, 0.72, -0.2)
  g.lineWidth = 0.085
  g.stroke()
  dotAt(g, 0.75, -0.22, 0.065, white)
  dotAt(g, 0.75, -0.26, 0.045, crown)
  g.beginPath()
  g.moveTo(0.8, -0.23)
  g.lineTo(0.98, -0.27)
  g.lineWidth = 0.035
  g.stroke()
  g.restore()
}

/** 俯看的金鱼：头朝 a，全长约 L；三片薄尾散开 */
export function goldfish(g: Ctx, x: number, y: number, L: number, a: number, body: string, fin: string, line: string) {
  turned(g, x, y, a, () => {
    g.lineWidth = L * 0.014
    g.strokeStyle = line
    const veil = (t: number, len: number, w: number) =>
      turned(g, -L * 0.16, 0, t, () => {
        g.beginPath()
        g.moveTo(0, 0)
        g.bezierCurveTo(-len * 0.35, -w * 0.5, -len * 0.7, -w * 1.2, -len, -w * 0.9)
        g.quadraticCurveTo(-len * 0.84, -w * 0.4, -len * 0.98, 0)
        g.quadraticCurveTo(-len * 0.84, w * 0.45, -len * 0.92, w * 0.9)
        g.bezierCurveTo(-len * 0.6, w, -len * 0.3, w * 0.4, 0, 0)
        g.fillStyle = fin
        g.fill()
        g.stroke()
        g.beginPath()
        for (const k of [-0.55, -0.2, 0.2, 0.55]) {
          g.moveTo(-len * 0.12, 0)
          g.quadraticCurveTo(-len * 0.5, k * w * 0.7, -len * 0.84, k * w * 1.1)
        }
        g.stroke()
      })
    veil(0.5, L * 0.46, L * 0.12)
    veil(-0.5, L * 0.46, L * 0.12)
    veil(0, L * 0.54, L * 0.12)
    for (const s of [-1, 1])
      turned(g, L * 0.14, s * L * 0.1, s * 2, () => {
        g.beginPath()
        g.ellipse(L * 0.09, 0, L * 0.11, L * 0.045, 0, 0, PI * 2)
        g.fillStyle = fin
        g.fill()
        g.stroke()
      })
    g.beginPath()
    g.moveTo(L * 0.4, 0)
    g.bezierCurveTo(L * 0.36, -L * 0.14, L * 0.08, -L * 0.19, -L * 0.2, 0)
    g.bezierCurveTo(L * 0.08, L * 0.19, L * 0.36, L * 0.14, L * 0.4, 0)
    g.fillStyle = body
    g.fill()
    g.stroke()
    g.beginPath()
    for (const t of [0.18, 0.08, -0.02]) g.arc(L * t, 0, L * 0.08, -0.9, 0.9)
    g.stroke()
    for (const s of [-1, 1]) dotAt(g, L * 0.3, s * L * 0.085, L * 0.028, line)
  })
}

/** 青海波：一层层叠着的同心半圆，铺满 (x, y, w, h) */
export function seigaiha(g: Ctx, x: number, y: number, w: number, h: number, r: number, colors: string[]) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  for (let j = 0; j * r * 0.5 <= h + r; j++)
    for (let i = -1; i * 2 * r <= w + 2 * r; i++) colors.forEach((c, k) => dotAt(g, x + (i * 2 + (j % 2)) * r, y + r + j * r * 0.5, r * (1 - k / colors.length), c))
  g.restore()
}

/** 槍霞：横向的圆头云带，上下错开几条连成一片 */
export function haze(g: Ctx, x: number, y: number, w: number, h: number, color: string) {
  g.fillStyle = color
  for (const [dx, k, dy] of [[0, 1, 0], [-0.22, 0.7, 0.8], [0.26, 0.62, -0.8], [0.1, 0.5, 1.6]] as const) {
    const ww = w * k
    g.beginPath()
    g.roundRect(x + dx * w - ww / 2, y + dy * h - h / 2, ww, h, h / 2)
    g.fill()
  }
}

/**
 * 花枝：沿 pts 长出的枝，花和叶按给定位置（枝上的比例 t、偏离 [dx, dy]、大小 r）排开
 */
export function flowerBough(g: Ctx, pts: V2[], w: number, wood: string, leafC: [string, string], bloom: (x: number, y: number, r: number, i: number) => void, at: [t: number, dx: number, dy: number, r: number][]) {
  bough(g, pts, w, w * 0.25, wood)
  const on = (t: number): V2 => {
    const k = Math.min(pts.length - 1.001, t * (pts.length - 1))
    const i = Math.floor(k)
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * (k - i), pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (k - i)]
  }
  for (const [t, dx, dy, r] of at) {
    const [x, y] = on(t)
    bough(g, [[x, y], [x + dx * 0.5, y + dy * 0.35], [x + dx, y + dy]], w * 0.35, w * 0.2, wood)
    const a = Math.atan2(dy, dx)
    for (const s of [-1, 1]) leaf(g, x + dx, y + dy, a + s * 1.15, r * 1.9, leafC[0], leafC[1])
    leaf(g, x + dx * 0.4, y + dy * 0.4, a + 2.2, r * 1.4, leafC[0], leafC[1])
  }
  at.forEach(([t, dx, dy, r], i) => {
    const [x, y] = on(t)
    bloom(x + dx, y + dy, r, i)
  })
}
