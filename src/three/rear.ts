// 电器背面的接口板：音响、主机、仪器从背后看不能是一块光板。
// 整块背板是一张画（paintPanel，两个三角面），正面朝 -z，贴在机身背面外 0.05；接口用形体认得出的画法：莲花口、HDMI / USB 口、电源插座、散热孔、接线柱。

import * as THREE from 'three'
import { shade } from './toon'
import { paintPanel } from './kit'

/** av 播放器 / 功放；console 游戏主机；gear 仪器 / 焊台 / 吉他音箱；speaker 音箱的接线盒；battery 收音机、闹钟的电池仓盖；
 * fridge 冰箱 / 酒柜（散热盘管 + 压缩机仓百叶）；washer 洗衣机（圆形检修盖 + 冷热水进水口 + 排水管）；dryer 干衣机（排气口 + 进风百叶） */
export type RearKind = 'av' | 'console' | 'gear' | 'speaker' | 'battery' | 'fridge' | 'washer' | 'dryer'

const HOLE = '#15161a'
const METAL = '#b9bec6'

/** 画布画法（u = 1cm 的像素数，坐标以 cm 计，原点左上） */
function painter(g: CanvasRenderingContext2D, u: number) {
  const rect = (x: number, y: number, w: number, h: number, c: string, r = 0.15) => {
    g.fillStyle = c
    g.beginPath()
    g.roundRect(x * u, y * u, w * u, h * u, r * u)
    g.fill()
  }
  const dot = (x: number, y: number, r: number, c: string) => {
    g.fillStyle = c
    g.beginPath()
    g.arc(x * u, y * u, r * u, 0, Math.PI * 2)
    g.fill()
  }
  /** 莲花口 / 接线柱：外圈 + 芯 */
  const jack = (x: number, y: number, r: number, c: string) => (dot(x, y, r, METAL), dot(x, y, r * 0.74, c), dot(x, y, r * 0.32, HOLE))
  /** 扁口（HDMI、USB、网口）：金属边 + 黑口 */
  const slot = (x: number, y: number, w: number, h: number) => (rect(x, y, w, h, METAL, h * 0.25), rect(x + h * 0.16, y + h * 0.16, w - h * 0.32, h * 0.68, HOLE, h * 0.15))
  /** 电源插座：黑框 + 两个插脚孔 */
  const inlet = (x: number, y: number, w: number, h: number) => {
    rect(x, y, w, h, HOLE, h * 0.25)
    for (const k of [0.33, 0.67]) rect(x + w * k - w * 0.05, y + h * 0.28, w * 0.1, h * 0.44, METAL, 0)
  }
  /** 散热缝：竖条 */
  const vents = (x: number, y: number, w: number, h: number, c: string) => {
    const p = Math.max(0.55, w / 24)
    for (let i = 0; (i + 0.5) * p < w; i++) rect(x + i * p, y, p * 0.45, h, c, p * 0.2)
  }
  return { rect, dot, jack, slot, inlet, vents }
}

/** 背板：宽 w × 高 h，底边中点 (x, y)，z 是机身背面；body 是机身色（背板比机身暗一档，深色机身亮一档） */
export function rearPanel(w: number, h: number, kind: RearKind, body: string, z: number, y: number, x = 0): THREE.Mesh {
  const dark = new THREE.Color(body).getHSL({ h: 0, s: 0, l: 0 }).l < 0.3
  const plate = shade(body, dark ? 0.1 : -0.12)
  const line = shade(body, dark ? -0.1 : -0.35)
  return paintPanel(w, h, `rear-${kind}-${body}`, (g, W) => {
    const u = W / w
    const { rect, dot, jack, slot, inlet, vents } = painter(g, u)
    rect(0, 0, w, h, line, 0)
    rect(0.12, 0.12, w - 0.24, h - 0.24, plate, 0.3)
    // 接口的基准大小：跟着板高走，太矮的板缩小、高的板不无限放大
    const s = Math.min(1.5, h * 0.2, w * 0.1)
    if (kind === 'av') {
      inlet(w * 0.06, h - s * 2.6, s * 2.2, s * 1.6)
      slot(w * 0.24, h - s * 2.3, s * 2, s)
      slot(w * 0.24 + s * 2.6, h - s * 2.3, s * 2, s)
      const cols = ['#d8453c', '#f1ede2', '#e8c23c']
      const n = Math.max(2, Math.floor((w * 0.42) / (s * 1.7)))
      for (let i = 0; i < n; i++) for (const r of [0, 1]) jack(w * 0.95 - s * 0.7 - i * s * 1.7, h - s * 1.3 - r * s * 1.7, s * 0.62, cols[r === 0 ? 0 : 1 + (i % 4 === 0 ? 1 : 0)])
      if (h > s * 4.2) vents(w * 0.08, h * 0.1, w * 0.84, h - s * 4.4, line)
    } else if (kind === 'console') {
      if (h > w) {
        // 竖放的塔：上面散热孔，接口在下半截
        vents(w * 0.14, h * 0.07, w * 0.72, h * 0.5, line)
        slot(w * 0.16, h * 0.66, w * 0.3, w * 0.12)
        slot(w * 0.54, h * 0.66, w * 0.3, w * 0.12)
        slot(w * 0.16, h * 0.76, w * 0.22, w * 0.2)
        inlet(w * 0.5, h * 0.8, w * 0.34, w * 0.2)
      } else {
        vents(w * 0.06, h * 0.16, w * 0.3, h * 0.68, line)
        // 接口不超过各自那一格的宽度（方盒子主机的背板没那么扁）
        const c = Math.min(h, w * 0.2)
        inlet(w * 0.42, h * 0.5 - c * 0.21, c * 0.6, c * 0.42)
        slot(w * 0.57, h * 0.5 - c * 0.12, c * 0.5, c * 0.24)
        slot(w * 0.7, h * 0.5 - c * 0.12, c * 0.5, c * 0.24)
        slot(w * 0.83, h * 0.5 - c * 0.18, c * 0.42, c * 0.36)
      }
    } else if (kind === 'gear') {
      const r = Math.min(h * 0.32, w * 0.2)
      const [cx, cy] = [w * 0.27, h * 0.45]
      dot(cx, cy, r, line)
      for (let i = 1; i < 4; i++) {
        g.strokeStyle = plate
        g.lineWidth = r * 0.09 * u
        g.beginPath()
        g.arc(cx * u, cy * u, r * u * (i / 4), 0, Math.PI * 2)
        g.stroke()
      }
      dot(cx, cy, r * 0.14, plate)
      inlet(w * 0.68, h * 0.62, Math.min(w * 0.22, 4), Math.min(h * 0.24, 2.8))
      rect(w * 0.56, h * 0.16, w * 0.34, h * 0.26, '#e9e6dc', 0.1)
      for (const k of [0.23, 0.29, 0.35]) rect(w * 0.59, h * k, w * (k > 0.3 ? 0.16 : 0.26), h * 0.02, HOLE, 0)
    } else if (kind === 'speaker') {
      rect(w * 0.1, h * 0.1, w * 0.8, h * 0.8, HOLE, w * 0.12)
      jack(w * 0.32, h * 0.5, Math.min(w, h) * 0.17, '#d8453c')
      jack(w * 0.68, h * 0.5, Math.min(w, h) * 0.17, '#33353b')
    } else if (kind === 'fridge') {
      // 上面一片来回弯的散热盘管，下面压缩机仓的百叶盖和电源线入口
      const low = Math.min(h * 0.24, 26)
      const top = h - low
      const [x0, x1] = [w * 0.12, w * 0.88]
      const n = Math.max(5, Math.round((top * 0.86) / 7))
      const p = (top * 0.86) / n
      g.lineJoin = 'round'
      g.lineCap = 'round'
      for (const [lw, c] of [[1.1, line], [0.5, METAL]] as const) {
        g.strokeStyle = c
        g.lineWidth = lw * u
        g.beginPath()
        g.moveTo(x0 * u, top * 0.06 * u)
        for (let i = 0; i <= n; i++) {
          const y = top * 0.06 + i * p
          const [a, b] = i % 2 ? [x1, x0] : [x0, x1]
          g.lineTo(a * u, y * u)
          g.lineTo(b * u, y * u)
        }
        g.stroke()
      }
      for (let i = 1; i < 8; i++) rect(x0 + ((x1 - x0) * i) / 8 - 0.15, top * 0.045, 0.3, top * 0.89, METAL, 0.1)
      rect(w * 0.06, top, w * 0.88, low - w * 0.05, line, 0.8)
      vents(w * 0.12, top + low * 0.16, w * 0.52, low * 0.5, HOLE)
      inlet(w * 0.72, top + low * 0.24, Math.min(6, w * 0.16), Math.min(4, low * 0.3))
    } else if (kind === 'washer' || kind === 'dryer') {
      const r = Math.min(w * 0.3, h * 0.27)
      const [cx, cy] = [w / 2, h * 0.52]
      // 圆形检修盖：压出来的两圈筋 + 一圈螺丝
      dot(cx, cy, r, line)
      dot(cx, cy, r - 0.5, plate)
      dot(cx, cy, r * 0.62, line)
      dot(cx, cy, r * 0.62 - 0.4, plate)
      for (let i = 0; i < 8; i++) dot(cx + Math.cos((i + 0.5) * Math.PI / 4) * r * 0.82, cy + Math.sin((i + 0.5) * Math.PI / 4) * r * 0.82, 0.5, METAL)
      if (kind === 'washer') {
        // 上沿冷、热水进水口；右下排水管接头
        jack(w * 0.14, h * 0.09, 1.7, '#3f7fd0')
        jack(w * 0.14 + 5.5, h * 0.09, 1.7, '#d8453c')
        jack(w * 0.86, h * 0.88, 2.2, '#8a8f98')
      } else {
        jack(w * 0.2, h * 0.88, Math.min(4.5, w * 0.08), '#8a8f98')
        vents(w * 0.42, h * 0.84, w * 0.42, h * 0.09, line)
      }
      inlet(w * 0.72, h * 0.06, 5, 3.2)
    } else {
      // 电池仓盖：一圈缝 + 卡扣，边上一个电源孔
      rect(w * 0.06, h * 0.2, w * 0.62, h * 0.62, line, 0.3)
      rect(w * 0.06 + 0.12, h * 0.2 + 0.12, w * 0.62 - 0.24, h * 0.62 - 0.24, plate, 0.25)
      rect(w * 0.31, h * 0.7, w * 0.12, h * 0.05, line, 0.1)
      jack(w * 0.84, h * 0.5, Math.min(w * 0.06, h * 0.12), '#33353b')
    }
  }, { x, y, z: z - 0.05, ry: Math.PI })
}
