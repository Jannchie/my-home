// 新中式、欧式古典、美式乡村的桌面小件（nt- 前缀）：香水、果盘、钥匙盘、杯子、茶具、台镜、笔记本、纸巾盒这些
// 换风格时会按类型换款的东西。三边都不超过同类型的默认款，原地就换得进来（decorate.ts samePropSlot）。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, markMirror, puck, rbox, shade, torus } from '../toon'
import { C, paintMat, paintOn, paintPanel, type AssetDef } from '../kit'
import { PI, at, bakeMeshes, cappedTube, cornerRing, cylX, cylZ, ellipseRing, faceSlab, fitBuild, lathe, mesh, mirrorHalf, noOutline, outlineSlab, poleNormals, range, rod3, smooth, tube, turn, type V2, type V3 } from '../geo'
import { bough, dotAt, inCm, leaf, peony, plum, through, type Bloom } from '../brush'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, N, PROP, define, type Pal } from '../packkit'

const metal = <T extends THREE.Object3D>(o: T) => tagMat(o, 'metal')
const china = <T extends THREE.Object3D>(o: T) => tagMat(o, 'ceramic')
const cloth = <T extends THREE.Object3D>(o: T) => tagMat(o, 'fabric')
const wooden = <T extends THREE.Object3D>(o: T) => tagMat(o, 'wood')
const glassy = <T extends THREE.Object3D>(o: T) => tagMat(o, 'glass')
const green = <T extends THREE.Object3D>(o: T) => tagMat(o, 'plant')
const LEAF = '#6f8f5a'

/**
 * 花瓣口的车削体：轮廓点 [半径, 高, 瓣深, 瓣尖抬高]，绕一圈分 n 瓣，瓣间往里收 瓣深 × 半径、瓣尖抬高。
 * 轮廓从外底往上、翻过口沿、再沿内壁下来，整件是闭合的
 */
function petalLathe(pts: [number, number, number?, number?][], n: number, color: string, seg = n * 8, sharp = 0.7, phase = 0) {
  const pos: number[] = []
  const idx: number[] = []
  for (const [r, y, amp = 0, up = 0] of pts)
    for (const i of range(seg)) {
      const a = (i / seg) * PI * 2
      const k = Math.abs(Math.cos((a * n) / 2 + phase)) ** sharp
      const q = r * (1 - amp * (1 - k))
      pos.push(Math.cos(a) * q, y + up * k, Math.sin(a) * q)
    }
  for (const j of range(pts.length - 1))
    for (const i of range(seg)) {
      const o = (i + 1) % seg
      const [p, q, u, v] = [j * seg + i, j * seg + o, (j + 1) * seg + i, (j + 1) * seg + o]
      idx.push(p, u, q, q, u, v)
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(poleNormals(geo), color)
}

/** 粗细渐变的弯管（壶嘴、梨柄）：走在 xy 平面里的点 [x, y, 半径]，两头封口 */
function horn(pts: [number, number, number][], color: string, seg = 18, radial = 12) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y, r]) => new THREE.Vector3(x, y, r)), false, 'centripetal')
  const P = c.getPoints(seg)
  const pos: number[] = []
  const idx: number[] = []
  P.forEach((q, i) => {
    const [a, b] = [P[Math.max(0, i - 1)], P[Math.min(seg, i + 1)]]
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const [nx, ny] = [-(b.y - a.y) / l, (b.x - a.x) / l]
    for (const k of range(radial)) {
      const t = (k / radial) * PI * 2
      pos.push(q.x + nx * Math.cos(t) * q.z, q.y + ny * Math.cos(t) * q.z, Math.sin(t) * q.z)
    }
  })
  for (const i of range(seg))
    for (const k of range(radial)) {
      const o = (k + 1) % radial
      const [p, q, u, v] = [i * radial + k, i * radial + o, (i + 1) * radial + k, (i + 1) * radial + o]
      idx.push(p, q, u, q, v, u)
    }
  for (const [i, end] of [[0, false], [seg, true]] as const) {
    const m = pos.length / 3
    pos.push(P[i].x, P[i].y, 0)
    for (const k of range(radial)) { const [p, q] = [i * radial + k, i * radial + ((k + 1) % radial)]; idx.push(m, ...(end ? [p, q] : [q, p])) }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, color)
}

/** 贴在车削面上的一圈画：轮廓从下到上，按弧长铺，loop 首尾相接 */
function wrapArt(outer: V2[], key: string, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, seg: number, lift = 0.05) {
  const len = [0]
  for (let i = 1; i < outer.length; i++) len.push(len[i - 1] + Math.hypot(outer[i][0] - outer[i - 1][0], outer[i][1] - outer[i - 1][1]))
  const H = len[len.length - 1]
  const W = Math.max(...outer.map((q) => q[0])) * PI * 2
  const geo = new THREE.LatheGeometry(outer.map(([r, y]) => new THREE.Vector2(r + lift, y)), seg)
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setY(i, len[i % outer.length] / H)
  const m = paintOn(geo, paintMat(key, 1024, Math.round((1024 * H) / W), inCm(W, draw), { loop: true }))
  m.userData.skin = true
  return china(m)
}

/** 小画片：比 paintPanel 细，近看也清楚；画面居中 */
function badge(w: number, h: number, key: string, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, round = false) {
  const geo = round ? new THREE.CircleGeometry(0.5, 40).scale(w, h, 1) : new THREE.PlaneGeometry(w, h)
  return paintOn(geo, paintMat(key, 256, Math.round((256 * h) / w), inCm(w, draw)))
}

// ---------- 鼻烟壶香水瓶（新中式）：扁圆壶身、两面画折枝梅，兽面衔环，铜圈托珊瑚塞，坐在小木座上 ----------

function snuffPerfume(p: string[]) {
  const [glaze, flower, stopper] = p
  const g = new THREE.Group()
  const brass = '#c9a25a'
  g.add(wooden(outlineSlab(ellipseRing(2.1, 1.5, 0, 0, 28), 0.8, '#5a3b2a', { axis: 'y', bevel: 0.25, seg: 2 })))
  g.add(china(outlineSlab(ellipseRing(1.5, 1, 0, 0, 24), 0.7, glaze, { axis: 'y', at: 0.6, bevel: 0.1 })))
  const drum = lathe([[0.001, -1.35], [1.66, -1.35], ...smooth([[1.7, -1.34], [2.2, -1.08], [2.5, -0.5], [2.55, 0], [2.5, 0.5], [2.2, 1.08], [1.7, 1.34]], 14), [1.66, 1.35], [0.001, 1.35]], glaze, 40)
  drum.rotation.x = PI / 2
  g.add(at(0, 3.6, 0, china(drum)))
  const b: Bloom = { petal: flower, deep: shade(flower, -0.12), line: shade(flower, -0.25), core: '#e8c45a' }
  for (const s of [1, -1]) {
    const art = badge(3.12, 3.12, `nt-snuff-${p.join('')}`, (c, w, h) => {
      c.fillStyle = glaze
      c.fillRect(0, 0, w, h)
      bough(c, [[0.3, 2.5], [0.9, 2], [1.4, 1.75], [2, 1.1], [2.75, 0.85]], 0.17, 0.06, '#4f3a32')
      bough(c, [[0.9, 2], [1, 1.35], [0.85, 0.75]], 0.1, 0.05, '#4f3a32')
      bough(c, [[1.4, 1.75], [2, 2], [2.5, 1.95]], 0.09, 0.05, '#4f3a32')
      for (const [x, y, r, a] of [[1.35, 1.72, 0.42, 0], [2.05, 1.05, 0.38, 0.8], [0.98, 1.2, 0.33, 1.7], [2.2, 2, 0.3, 0.4]]) plum(c, x, y, r, b, a)
      for (const [x, y] of [[0.84, 0.72], [2.75, 0.84], [2.55, 1.92], [1.6, 1.3]]) dotAt(c, x, y, 0.11, flower)
    }, true)
    const o = turn(at(0, 3.6, s * 1.39, china(art)), 0, s > 0 ? 0 : PI, 0)
    g.add(o, metal(torus(1.6, 0.07, brass, { y: 3.6, z: s * 1.36 }, PI * 2, [6, 32])))
    // 肩上的兽面衔环
    g.add(metal(ball(0.42, brass, { x: s * 2.4, y: 4.5 }, [0.7, 1, 1], [10, 8])), metal(torus(0.42, 0.09, brass, { x: s * 2.72, y: 4.05, ry: PI / 2 }, PI * 2, [6, 16])))
  }
  g.add(china(cyl(0.72, 0.85, 1.1, glaze, { y: 5.8 }, 20)), metal(cyl(0.95, 0.95, 0.3, brass, { y: 6.8 }, 20)))
  g.add(tagMat(lathe([[0.001, 7.05], ...smooth([[0.92, 7.05], [1, 7.4], [0.86, 7.95], [0.5, 8.3], [0.001, 8.42]], 14)], stopper, 24), 'stone'), metal(ball(0.24, brass, { y: 8.5 }, undefined, [8, 6])))
  return g
}

// ---------- 珐琅香水瓶（欧式古典）：蛋形珐琅身箍金筋，正反各一枚玫瑰瓷牌，冠形高塞 ----------

function enamelFlacon(p: string[]) {
  const [enamel, rose, gold] = p
  const g = new THREE.Group()
  const egg: V2[] = smooth([[0.9, 1.15], [1.6, 1.7], [2.05, 2.9], [1.95, 4.1], [1.35, 5.3], [0.75, 6.05]], 16)
  g.add(metal(lathe([[0.001, 0], [1.55, 0], [1.6, 0.25], [1.2, 0.45], [0.62, 0.7], [0.55, 0.95], [1.05, 1.25], [0.001, 1.3]], gold, 28)), china(lathe([[0.001, 1.1], ...egg, [0.001, 6.1]], enamel, 32)))
  for (const i of range(6)) {
    const a = ((i + 0.5) / 6) * PI * 2
    g.add(metal(noOutline(tube(egg.filter((_, k) => k % 2 === 0).map(([r, y]): V3 => [Math.sin(a) * (r + 0.02), y, Math.cos(a) * (r + 0.02)]), 0.1, gold, { seg: 16, radial: 5 }))))
  }
  const b: Bloom = { petal: rose, deep: shade(rose, -0.12), line: shade(rose, -0.24), core: '#f0d27a' }
  for (const s of [1, -1]) {
    const m = at(0, 3.2, s * 1.98)
    if (s < 0) m.rotation.y = PI
    m.add(metal(faceSlab(ellipseRing(1, 1.22, 0, 0, 30), 0.34, gold, 0, [], 0.1)))
    const art = badge(1.6, 2, `nt-flacon-${p.join('')}`, (c, w, h) => {
      c.fillStyle = '#fbf6ec'
      c.fillRect(0, 0, w, h)
      for (const k of [-2.6, -0.5, 1.2, 2.2]) leaf(c, 0.8 + Math.cos(k) * 0.3, 1 + Math.sin(k) * 0.34, k, 0.44, '#7f9a70', '#5f7a56', 0.36)
      peony(c, 0.8, 0.98, 0.44, b)
    }, true)
    art.position.set(0, 0, 0.21)
    m.add(china(art))
    g.add(m)
  }
  // 颈圈、塞子：底座、细腰、金球、小冠
  g.add(metal(lathe([[0.001, 5.9], [0.85, 5.9], [0.95, 6.15], [0.62, 6.45], [0.62, 6.8], [1, 7], [1, 7.25], [0.001, 7.3]], gold, 24)))
  g.add(china(lathe([[0.001, 7.2], ...smooth([[0.6, 7.25], [0.95, 7.85], [0.75, 8.5], [0.4, 8.9]], 14), [0.001, 8.95]], enamel, 24)))
  g.add(metal(lathe([[0.35, 8.85], [0.62, 9], [0.62, 9.2], [0.001, 9.25]], gold, 18)), metal(bakeMeshes(range(5).map((i) => { const a = (i / 5) * PI * 2; return ball(0.17, gold, { x: Math.cos(a) * 0.52, y: 9.42, z: Math.sin(a) * 0.52 }, [1, 1.5, 1], [6, 6]) }), gold)), metal(ball(0.36, gold, { y: 9.6 }, undefined, [12, 8])), metal(ball(0.15, gold, { y: 10.05 }, undefined, [8, 6])))
  return g
}

// ---------- 药剂瓶香水（美式乡村 / 工业）：方肩棕玻璃瓶、磨砂塞，贴薰衣草植物标签，瓶颈系麻绳 ----------

function apothecaryPerfume(p: string[]) {
  const [glass, label, ink] = p
  const g = new THREE.Group()
  g.add(glassy(rbox(5, 6, 3.6, glass, {}, 0.7)), glassy(lathe([[0.001, 5.6], [1.7, 5.6], [1.5, 6.2], [0.85, 6.7], [0.8, 7.5], [1.15, 7.65], [1.15, 7.95], [0.001, 8]], glass, 24)))
  g.add(tagMat(lathe([[0.001, 7.9], [0.7, 7.9], [0.62, 8.3], ...smooth([[0.8, 8.35], [1.25, 8.6], [1.35, 9.1], [1.1, 9.6], [0.5, 9.85], [0.001, 9.9]], 14)], shade(glass, 0.16), 24), 'frosted'))
  for (const s of [1, -1]) {
    const art = badge(3.7, 4.2, `nt-apothecary-${p.join('')}`, (c, w, h) => {
      c.fillStyle = label
      c.fillRect(0, 0, w, h)
      c.strokeStyle = ink
      c.lineWidth = 0.05
      c.strokeRect(0.17, 0.17, w - 0.34, h - 0.34)
      c.lineWidth = 0.02
      c.strokeRect(0.26, 0.26, w - 0.52, h - 0.52)
      // 三枝薰衣草扎成一束
      for (const [dx, top, k] of [[-0.55, 0.9, -0.22], [0, 0.55, 0], [0.55, 0.9, 0.22]]) {
        c.strokeStyle = '#6f8a62'
        c.lineWidth = 0.05
        through(c, [[w / 2, 2.75], [w / 2 + dx * 0.5, 1.9], [w / 2 + dx, top]])
        c.stroke()
        for (const j of range(6)) for (const q of [-1, 1]) { const y = top + j * 0.17; leaf(c, w / 2 + dx - k * j * 0.12, y, q > 0 ? -0.6 : PI + 0.6, 0.24, '#8a78b4', '#6a5a96', 0.45) }
      }
      c.fillStyle = ink
      c.font = 'italic 600 0.62px Georgia, serif'
      c.textAlign = 'center'
      c.fillText('Lavande', w / 2, 3.4)
      c.fillRect(w / 2 - 0.7, 3.62, 1.4, 0.03)
    })
    g.add(turn(at(0, 0.85, s * 1.9, tagMat(rbox(3.9, 4.4, 0.12, label, { y: -0.1, z: -0.06 }, 0.04), 'paper'), at(0, 2.1, 0.03, tagMat(art, 'paper'))), 0, s > 0 ? 0 : PI, 0))
  }
  const twine = '#b99a6a'
  for (const y of [6.95, 7.2]) g.add(cloth(torus(0.92, 0.13, twine, { y, rx: PI / 2 }, PI * 2, [6, 20])))
  for (const s of [-1, 1]) g.add(cloth(tube([[0, 7, 0.95], [s * 0.7, 7.4, 1.25], [s * 1.25, 7.1, 1.35], [s * 0.8, 6.8, 1.3], [0, 7, 0.95]], 0.09, twine, { seg: 18, radial: 5 })), cloth(cappedTube([[0, 7, 1], [s * 0.4, 6.4, 1.6], [s * 0.7, 5.85, 1.95]], 0.09, twine, { seg: 10, radial: 5 })))
  return g
}

// ---------- 镂空瓷果篮（欧式古典）：奶油釉瓷篮，篮壁是交错的拱环，花口描金，装着梨和葡萄 ----------

function piercedBasket(p: string[]) {
  const [ground, gold, grape] = p
  const g = new THREE.Group()
  g.add(china(lathe([[0.001, 0.5], [5.4, 0.5], [5.6, 0], [6.3, 0], [6.4, 0.5], [5.9, 1.1], [6.6, 1.7], [7.7, 2.8], [8, 3.3], [7.6, 3.4], [6.4, 2.3], [0.001, 2]], ground, 40)), metal(torus(6.36, 0.12, gold, { y: 0.42, rx: PI / 2 }, PI * 2, [6, 48])))
  // 拱环：每环跨两格，前后错开编成网
  const n = 22
  const on = (a: number, y: number, k: number): V3 => { const r = 7.75 + (y - 3.1) * 0.62 + k; return [Math.cos(a) * r, y, Math.sin(a) * r] }
  const arches = range(n).map((i) => {
    const [a, d] = [(i / n) * PI * 2, (PI * 2) / n]
    return tube([on(a - d, 3, 0), on(a - d * 0.95, 4.6, 0.1), on(a - d * 0.6, 6.5, 0.12), on(a, 7.5, 0), on(a + d * 0.6, 6.5, -0.12), on(a + d * 0.95, 4.6, -0.1), on(a + d, 3, 0)], 0.27, ground, { seg: 13, radial: 5 })
  })
  g.add(china(bakeMeshes(arches, ground)))
  // 口沿：十一瓣花边，外沿一道金
  const rim = (r: number, y: number, t: number, c: string) => tube(range(88).map((i): V3 => { const a = (i / 88) * PI * 2; const k = Math.abs(Math.cos(a * 5.5)) ** 0.7; return [Math.cos(a) * (r + k * 0.5), y + k * 0.35, Math.sin(a) * (r + k * 0.5)] }), t, c, { closed: true, seg: 99, radial: 5 })
  g.add(china(rim(10.65, 7.55, 0.42, ground)), metal(noOutline(rim(10.85, 7.88, 0.17, gold))))
  // 梨
  const pear = (x: number, y: number, z: number, rx: number, ry: number, rz: number, c: string) => {
    const o = at(x, y, z, green(lathe([[0.001, -2.9], ...smooth([[0.7, -2.95], [2.2, -2.3], [2.85, -0.8], [2.6, 0.7], [1.75, 2.1], [1.25, 3.1], [0.75, 3.7]], 15), [0.001, 3.75]], c, 18)), wooden(cappedTube([[0, 3.6, 0], [0.08, 4.2, 0], [0.4, 4.8, 0.1]], 0.15, '#6a4a32', { seg: 8, radial: 5 })))
    return turn(o, rx, ry, rz)
  }
  g.add(pear(-3.4, 5.3, -2.7, 0.25, 0.3, 0.55, '#d9c25a'), pear(2.8, 5.3, -3.6, -0.2, 0.5, -0.4, '#c9b04e'), pear(-1.3, 4.75, 2.7, 1.15, 0.5, 0.2, '#dcae4e'))
  // 一串葡萄搭在前右边，两片叶子
  const spots: V3[] = [[3.4, 4.2, 1.4], [5.4, 4.6, 0], [6, 4.8, 2.4], [4.4, 4.7, 3.8], [2.4, 4.6, 0], [3.8, 6, 0.4], [5.6, 6.3, 1.2], [4.8, 6.4, 2.8], [3.2, 6.2, 2.4], [6.8, 6.5, -0.4], [7, 6.7, 2.3], [5.6, 6.6, 4.4], [2.6, 6.4, 1], [4.5, 7.7, 1.4], [6.2, 7.9, 1.2], [5.6, 7.9, 3], [3.6, 7.6, 2.6], [7.4, 8.1, 1.1], [5.2, 9.1, 2.1], [4, 8.8, 1.8]]
  g.add(green(bakeMeshes(spots.map(([x, y, z], i) => ball(1.05 + (i % 3) * 0.06, grape, { x, y, z }, undefined, [9, 7])), grape)))
  g.add(wooden(cappedTube([[4.6, 8.8, 1.8], [3.8, 10.2, 1], [2.4, 10.8, 0.6]], 0.17, '#6a4a32', { seg: 10, radial: 6 })))
  for (const [x, y, z, rx, ry, rz] of [[2.6, 9.4, 2.9, 0.35, 0.7, 0.1], [2.25, 10.45, -0.55, -0.3, 2.4, 0.2]]) {
    const vine: V2[] = [[0, -0.4], [1.4, -1], [1.7, 0.1], [2.8, 0.2], [1.9, 1.4], [2.2, 2.4], [1, 2.2], [0, 3.6], [-1, 2.2], [-2.2, 2.4], [-1.9, 1.4], [-2.8, 0.2], [-1.7, 0.1], [-1.4, -1]]
    g.add(turn(at(x, y, z, tagMat(outlineSlab(smooth([...vine, vine[0]].map(([a, b]): V2 => [a * 0.8, b * 0.8]), 34).slice(1), 0.16, LEAF, { axis: 'y', bevel: 0.04 }), 'plant')), rx, ry, rz))
  }
  return g
}

// ---------- 搪瓷滤盆（美式乡村）：白搪瓷盆压彩边，盆壁打成花形的滤孔，两只提耳，装着苹果 ----------

function enamelColander(p: string[]) {
  const [enamel, rimC, apple] = p
  const g = new THREE.Group()
  const wall = smooth([[5.2, 1.1], [7.4, 1.7], [9, 3.3], [9.9, 5.4], [10.2, 7.3]], 9)
  g.add(china(lathe([[0.001, 0.75], [4.8, 0.75], [4.9, 0], [5.3, 0], [5.5, 0.9], ...wall, [9.9, 7.35], ...wall.map(([r, y]): V2 => [r - 0.32, y + 0.28]).reverse().slice(1), [0.001, 1.15]], enamel, 44)))
  g.add(china(torus(10.2, 0.34, rimC, { y: 7.35, rx: PI / 2 }, PI * 2, [8, 48])), china(torus(5.12, 0.24, rimC, { y: 0.24, rx: PI / 2 }, PI * 2, [6, 40])))
  // 滤孔：八朵六瓣的孔花，之间各一竖排；穿透盆壁，里外都看得到
  const hole = (a: number, t: number, r: number) => {
    const i = Math.max(1, Math.min(wall.length - 1, Math.ceil(t * (wall.length - 1))))
    const [q, w] = [wall[i - 1], wall[i]]
    const k = t * (wall.length - 1) - (i - 1)
    const [R, y] = [q[0] + (w[0] - q[0]) * k - 0.16, q[1] + (w[1] - q[1]) * k + 0.14]
    const l = Math.hypot(w[0] - q[0], w[1] - q[1])
    const [nr, ny] = [(w[1] - q[1]) / l, -(w[0] - q[0]) / l]
    const o = (s: number): V3 => [Math.cos(a) * (R + nr * s), y + ny * s, Math.sin(a) * (R + nr * s)]
    return rod3(o(-0.27), o(0.27), r, '#4a4644', 6)
  }
  const holes = range(8).flatMap((i) => {
    const a = ((i + 0.5) / 8) * PI * 2
    return [hole(a, 0.56, 0.32), ...range(6).map((j) => { const b = (j / 6) * PI * 2; return hole(a + Math.cos(b) * 0.135, 0.56 + Math.sin(b) * 0.145, 0.32) }), ...[0.3, 0.5, 0.7].map((t) => hole(a + PI / 8, t, 0.26))]
  })
  g.add(noOutline(tagMat(bakeMeshes(holes, '#4a4644'), 'metal')))
  for (const s of [-1, 1]) g.add(china(cappedTube([[s * 9.9, 6.2, -2.7], [s * 11.3, 6.7, -2.7], [s * 11.65, 6.9, -1.6], [s * 11.65, 6.9, 1.6], [s * 11.3, 6.7, 2.7], [s * 9.9, 6.2, 2.7]], 0.36, rimC, { seg: 24, radial: 7 })))
  // 苹果：一圈五只，中间摞一只
  const fruit = (x: number, y: number, z: number, r: number, c: string, rx: number, rz: number, leafy: boolean) => {
    const k = r / 3
    const o = at(x, y, z, green(lathe(smooth([[0.001, -2.3], [0.7, -2.65], [1.7, -2.5], [2.7, -1.3], [3, 0.3], [2.6, 1.8], [1.6, 2.6], [0.8, 2.5], [0.3, 1.9], [0.001, 1.8]], 16).map(([a, b]): V2 => [a * k, b * k]), c, 19)), wooden(cappedTube([[0, 1.8 * k, 0], [0.05, 2.7 * k, 0], [0.3, 3.2 * k, 0]], 0.13, '#5f4430', { seg: 6, radial: 5 })))
    if (leafy) o.add(tagMat(turn(ball(1, LEAF, { x: 0.95, y: 2.62 * k, z: 0.2 }, [0.95, 0.09, 0.45], [12, 6]), 0, 0.4, 0.15), 'plant'))
    return turn(o, rx, 0, rz)
  }
  for (const i of range(5)) { const a = (i / 5) * PI * 2 + 0.3; g.add(fruit(Math.cos(a) * 4.95, 4.42, Math.sin(a) * 4.95, 3, i === 2 ? '#c9b850' : i % 2 ? shade(apple, 0.06) : apple, Math.sin(a) * 0.35, -Math.cos(a) * 0.35, i % 2 === 0)) }
  g.add(fruit(0.1, 7.42, 0, 2.8, apple, 0.12, -0.16, true))
  return g
}

// ---------- 贝壳银盘（欧式古典）：扇贝形的银碟，放射的棱一直走到花边口，搁着戒指、珍珠和一把小钥匙 ----------

function shellDish(p: string[]) {
  const [silver, gold, gem] = p
  const g = new THREE.Group()
  // 椭圆的扇贝：铰在后面，十三道棱从铰部放射到花边口；中间浅、四周翘
  const A = 13
  const [na, nr] = [A * 6, 12]
  const [RX, RZ, HZ] = [8.5, 5.75, -4.9]
  const span = PI - 0.42
  const at3 = (u: number, t: number): V3 => {
    const th = u * span
    const rib = Math.abs(Math.cos(((u + 1) / 2) * A * PI))
    const k = 1 + 0.05 * rib * t * t
    const [x, z] = [Math.sin(th) * RX * k * t, HZ + (Math.cos(th) * RZ * k - HZ) * t]
    return [x, 0.5 + 1.3 * ((x / RX) ** 2 + (z / RZ) ** 2) ** 1.8 + rib * 0.16 * t, z]
  }
  const pos: number[] = []
  const idx: number[] = []
  const id = (side: number, i: number, j: number) => side * (na + 1) * (nr + 1) + i * (nr + 1) + j
  for (const side of [0, 1]) for (const i of range(na + 1)) for (const j of range(nr + 1)) { const [x, y, z] = at3((i / na) * 2 - 1, 0.06 + (j / nr) * 0.94); pos.push(x, y - side * 0.26, z) }
  for (const i of range(na)) for (const j of range(nr)) {
    const [a, b, c, d] = [id(0, i, j), id(0, i + 1, j), id(0, i, j + 1), id(0, i + 1, j + 1)]
    idx.push(a, c, b, b, c, d)
    const [e, f, h, k] = [id(1, i, j), id(1, i + 1, j), id(1, i, j + 1), id(1, i + 1, j + 1)]
    idx.push(e, f, h, f, k, h)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  g.add(metal(mesh(geo, silver)))
  // 棱间的沟：正反面各压一条深线
  const groove = (i: number, dy: number) => tube(range(9).map((j): V3 => { const [x, y, z] = at3(((i + 0.5) / A) * 2 - 1, 0.17 + j * 0.1); return [x, y + dy, z] }), 0.075, silver, { seg: 12, radial: 4 })
  g.add(metal(noOutline(bakeMeshes(range(A).flatMap((i) => [groove(i, 0), groove(i, -0.26)]), shade(silver, -0.16)))))
  // 一整圈卷边盖住上下两层的口；铰部一只圆座、一颗珠、两只小卷耳；底下一圈椭圆足
  const edge: V3[] = [...range(na + 1).map((i) => at3((i / na) * 2 - 1, 1)), ...range(4).map((j) => at3(1, 0.8 - j * 0.2)), ...range(4).map((j) => at3(-1, 0.2 + j * 0.2))].map(([x, y, z]): V3 => [x, y - 0.13, z])
  g.add(metal(tube(edge, 0.22, gold, { closed: true, seg: 180, radial: 6 })))
  g.add(metal(puck(1.25, 0.9, silver, { y: 0.8, z: -4.7 })), metal(ball(0.5, gold, { y: 1.75, z: -4.7 }, undefined, [12, 8])))
  for (const s of [-1, 1]) g.add(metal(cappedTube([[s * 0.4, 1.5, -4.8], [s * 1.6, 1.75, -5.4], [s * 2.6, 1.8, -5.1], [s * 2.5, 1.6, -4.4]], 0.28, gold, { seg: 14, radial: 6 })))
  g.add(metal(outlineSlab(ellipseRing(4.6, 2.9, 0, 0, 36), 0.4, silver, { axis: 'y', bevel: 0.08, holes: [ellipseRing(4, 2.3, 0, 0, 36)] })))
  // 小钥匙：三叶头
  const key = at(-2.9, 0.84, -0.6, metal(bakeMeshes([...[0, 1, 2].map((i) => torus(0.52, 0.15, gold, { x: Math.cos((i - 1) * 1.7 + PI) * 0.7 - 0.1, z: Math.sin((i - 1) * 1.7 + PI) * 0.7, rx: PI / 2 }, PI * 2, [6, 14])), rod3([0.4, 0, 0], [4.2, 0, 0], 0.17, gold, 8), rbox(0.5, 0.24, 1, gold, { x: 3.7, y: -0.12, z: 0.55 }, 0.06), rbox(0.35, 0.24, 0.7, gold, { x: 3, y: -0.12, z: 0.4 }, 0.06)], gold)))
  key.rotation.y = 0.12
  // 戒指平放、宝石朝上斜；两粒珍珠
  const ring = at(2.6, 0.92, 1.9, metal(torus(0.85, 0.13, gold, { rx: PI / 2 }, PI * 2, [8, 24])), metal(cylZ(0.34, 0.3, gold, 0, 0.05, 0.95, 12)), glassy(ball(0.42, gem, { y: 0.08, z: 1.2 }, [1, 1, 0.7], [8, 6])))
  g.add(key, ring, ...[[-1, 2.6], [-1.9, 2.3]].map(([x, z]) => tagMat(ball(0.46, '#f6efe4', { x, y: 1.1, z }, undefined, [14, 10]), 'ceramic')))
  return g
}

// ---------- 手凿木盘（美式乡村）：挖出来的小面盆，内壁留着一圈圈凿痕，两头留出把手，放着老钥匙和铜板 ----------

function hewnTray(p: string[]) {
  const [wood, iron, strap] = p
  const g = new THREE.Group()
  // 凿痕：内壁一圈浅浅的瓣
  const bowl = petalLathe([[0.001, 0.02], [4.1, 0], [4.7, 0.3], [5.7, 1.7], [5.85, 2.1], [5.72, 2.3], [5.45, 2.2], [4.7, 1.15], [3.9, 0.72], [2.2, 0.62], [0.001, 0.62]], 1, wood, 64, 1)
  const cuts = wrapArt([[5.42, 2.14], [4.7, 1.15], [3.9, 0.72], [2.6, 0.64]], `nt-hewn-${wood}`, (c, w, h) => {
    c.fillStyle = wood
    c.fillRect(0, 0, w, h)
    // 一刀一刀的月牙凿痕，三排，长短、深浅错着来
    for (const j of range(3)) for (const i of range(26)) {
      const [x, y, r] = [((i + (j % 2) * 0.5 + Math.sin(i * 7 + j) * 0.12) / 26) * w, h * (0.2 + j * 0.3) + Math.cos(i * 5 + j * 3) * 0.1, 0.5 + 0.1 * Math.sin(i * 3 + j)]
      c.strokeStyle = shade(wood, i % 3 ? -0.07 : -0.11)
      c.lineWidth = 0.09
      c.beginPath()
      c.arc(x, y - 0.25, r, PI * 0.18, PI * 0.82)
      c.stroke()
    }
  }, 64, -0.05)
  tagMat(cuts, 'wood')
  for (const o of [bowl, cuts]) o.scale.x = 1.4
  g.add(wooden(bowl), cuts)
  for (const s of [-1, 1]) g.add(wooden(outlineSlab([[s * 7.7, -1.7], [s * 8.6, -1.5], [s * 9.15, -0.8], [s * 9.15, 0.8], [s * 8.6, 1.5], [s * 7.7, 1.7]] as V2[], 0.75, wood, { axis: 'y', at: 1.45, bevel: 0.25, seg: 2 })))
  // 一大一小两把铁钥匙穿在皮绳上
  const oldKey = (L: number, x: number, z: number, ry: number, y: number) => turn(at(x, y, z, metal(bakeMeshes([torus(0.95, 0.2, iron, { rx: PI / 2 }, PI * 2, [7, 20]), rod3([0.9, 0, 0], [L, 0, 0], 0.2, iron, 8), ball(0.33, iron, { x: 1.25 }, [0.7, 1, 1], [8, 6]), rbox(0.5, 0.26, 1.15, iron, { x: L - 0.5, y: -0.13, z: 0.6 }, 0.06), rbox(0.4, 0.26, 0.7, iron, { x: L - 1.3, y: -0.13, z: 0.4 }, 0.06)], iron))), 0, ry, 0)
  g.add(oldKey(5.4, -3.4, 0.9, 0.18, 0.9), oldKey(4.3, -3.1, 0.5, -0.42, 1.22))
  g.add(tagMat(tube([[-3.9, 0.95, 0.9], [-4.7, 1.35, 0.2], [-4.4, 1.5, -1], [-3.2, 1.35, -0.7], [-2.6, 1.5, 0.4], [-3.4, 1.15, 0.8], [-3.9, 0.95, 0.9]], 0.13, strap, { seg: 28, radial: 6 }), 'leather'), tagMat(turn(at(-3.4, 1, -2, rbox(3, 0.3, 1.5, strap, { x: 1.2 }, 0.1), noOutline(rbox(2.5, 0.06, 0.08, shade(strap, 0.2), { x: 1.2, y: 0.28, z: 0.5 }, 0.02)), noOutline(rbox(2.5, 0.06, 0.08, shade(strap, 0.2), { x: 1.2, y: 0.28, z: -0.5 }, 0.02))), 0, 0.12, 0), 'leather'))
  for (const [x, y, z, c] of [[2.9, 0.68, -1.1, '#b5703f'], [3.6, 0.7, 0.9, '#b9bec4'], [3.4, 0.9, -0.1, '#b5703f']] as [number, number, number, string][]) g.add(metal(at(x, y, z, cyl(0.95, 0.95, 0.18, c, {}, 22), noOutline(cyl(0.66, 0.66, 0.04, shade(c, 0.07), { y: 0.17 }, 18)))))
  return g
}

// ---------- 浮雕碧玉瓷马克杯（欧式古典）：素色哑光瓷胎，白色浮雕的花绶、瓮和莨苕叶 ----------

function reliefMug(p: string[]) {
  const [ground, relief, inner] = p
  const g = new THREE.Group()
  const outer: V2[] = [[3.6, 0.55], [3.72, 1], [3.9, 4.6], [3.98, 8.4]]
  g.add(china(lathe([[0.001, 0.35], [3.1, 0.35], [3.2, 0], [3.65, 0], [3.7, 0.4], ...outer, [4, 8.7], [3.86, 8.9], [3.68, 8.8]], ground, 48)), china(lathe([[3.72, 8.84], [3.62, 8.4], [3.45, 1.2], [3, 0.8], [0.001, 0.75]], inner, 48)))
  g.add(wrapArt(outer, `nt-relief-${p.join('')}`, (c, w, h) => {
    c.fillStyle = ground
    c.fillRect(0, 0, w, h)
    const [dim, lite] = [shade(relief, -0.13), relief]
    // 口沿下：两道弦线夹一排卵形
    c.fillStyle = lite
    for (const y of [0.35, 1.05]) c.fillRect(0, y, w, 0.09)
    const eggs = 44
    for (const i of range(eggs)) { c.beginPath(); c.ellipse(((i + 0.5) / eggs) * w, 0.74, 0.17, 0.21, 0, 0, PI * 2); c.fill() }
    // 近足：一圈莨苕叶，长短相间
    const nl = 20
    for (const i of range(nl)) {
      const x = ((i + 0.5) / nl) * w
      leaf(c, x + w / nl / 2, h, -PI / 2, 1.05, dim, ground, 0.36)
      leaf(c, x, h, -PI / 2, 1.6, lite, dim, 0.34)
    }
    c.fillStyle = lite
    c.fillRect(0, h - 0.12, w, 0.12)
    // 四段花绶：蝴蝶结吊着，叶子越到中间越大；绶带底下一只瓮，结下垂一串铃花
    const n = 4
    const S = w / n
    for (const i of range(n)) {
      const x0 = (i + 0.125) * S
      const mx = x0 + S / 2
      const sag = (t: number): V2 => [x0 + 0.35 + t * (S - 0.7), 1.95 + Math.sin(t * PI) * 1.25]
      for (const j of range(17)) {
        const t = j / 16
        const [x, y] = sag(t)
        const l = 0.42 + Math.sin(t * PI) * 0.3
        const d = Math.atan2(Math.cos(t * PI) * 1.25 * PI, S - 0.7) + (t < 0.5 ? 0 : PI)
        for (const q of [-0.6, 0.6]) leaf(c, x, y, d + q, l, j % 2 ? lite : dim, ground, 0.36)
      }
      peony(c, mx, 3.15, 0.5, { petal: lite, deep: dim, line: ground, core: dim })
      for (const q of [-1, 1]) {
        leaf(c, x0, 1.8, q > 0 ? -0.35 : PI + 0.35, 0.72, lite, dim, 0.42)
        c.strokeStyle = lite
        c.lineWidth = 0.09
        through(c, [[x0, 1.85], [x0 + q * 0.22, 2.3], [x0 + q * 0.12, 2.75], [x0 + q * 0.36, 3.1]])
        c.stroke()
      }
      dotAt(c, x0, 1.82, 0.17, dim)
      for (const j of range(4)) { const y = 3.2 + j * 0.62; const l = 0.62 - j * 0.07; for (const q of [-1, 1]) leaf(c, x0, y, PI / 2 + q * 0.5, l, lite, dim, 0.32) }
      dotAt(c, x0, 5.75, 0.13, lite)
      // 瓮
      c.fillStyle = lite
      c.beginPath()
      c.moveTo(mx - 0.5, 4.5)
      c.bezierCurveTo(mx - 1, 4.8, mx - 0.75, 5.7, mx - 0.18, 5.95)
      c.lineTo(mx - 0.45, 6.25)
      c.lineTo(mx + 0.45, 6.25)
      c.lineTo(mx + 0.18, 5.95)
      c.bezierCurveTo(mx + 0.75, 5.7, mx + 1, 4.8, mx + 0.5, 4.5)
      c.closePath()
      c.fill()
      c.fillRect(mx - 0.68, 4.34, 1.36, 0.17)
      c.strokeStyle = lite
      c.lineWidth = 0.11
      for (const q of [-1, 1]) (c.beginPath(), c.arc(mx + q * 0.82, 4.85, 0.24, 0, PI * 2), c.stroke())
      c.fillStyle = dim
      for (const k of [-0.32, 0, 0.32]) (c.beginPath(), c.ellipse(mx + k, 5.3, 0.08, 0.38, k * -0.9, 0, PI * 2), c.fill())
      for (const [a, l] of [[-0.6, 0.62], [-1.1, 0.7], [-1.57, 0.78], [-2.04, 0.7], [-2.54, 0.62]]) leaf(c, mx, 4.34, a, l, lite, dim, 0.3)
      // 瓮两侧往外卷的草叶
      for (const q of [-1, 1]) for (const [x, y, a, l] of [[1.05, 6, 0.25, 0.75], [1.6, 5.85, -0.5, 0.6], [1.1, 5.7, -0.9, 0.55]]) if (S / 2 > 2.4) leaf(c, mx + q * x, y, q > 0 ? a : PI - a, l, lite, dim, 0.3)
    }
  }, 48, 0.04))
  // 把手：耳形，上端压一片白叶
  g.add(china(cappedTube([[3.7, 7.3, 0], [5, 7.9, 0], [6.7, 7.5, 0], [7.4, 6, 0], [6.9, 4.2, 0], [5.4, 2.9, 0], [3.75, 2.5, 0]], 0.46, ground, { seg: 30, radial: 10 })))
  const thumb = ball(1, relief, { x: 6.55, y: 7.98 }, [0.85, 0.22, 0.42], [12, 8])
  thumb.rotation.z = -0.5
  g.add(china(thumb))
  return g
}

// ---------- 荷瓣杯碟（新中式）：青瓷荷花瓣杯，荷叶托碟，把手是一截莲茎带花苞 ----------

function lotusCup(p: string[]) {
  const [glaze, leafC, stem] = p
  const g = new THREE.Group()
  // 荷叶碟：十道叶脉、起伏的叶边
  const plate: [number, number, number?, number?][] = [[0.001, 0.35], [2.7, 0.35], [2.8, 0], [3.2, 0], [3.3, 0.35], [4.8, 0.62, 0.01], [5.9, 1, 0.05, 0.15], [6.45, 1.25, 0.09, 0.35], [6.4, 1.42, 0.09, 0.35], [5.8, 1.22, 0.05, 0.15], [4.6, 0.86, 0.01], [3, 0.66], [0.001, 0.64]]
  g.add(china(petalLathe(plate, 10, leafC, 100, 0.85)))
  g.add(china(noOutline(bakeMeshes(range(10).map((i) => { const a = (i / 10) * PI * 2; const q = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r]; return tube([q(2.8, 0.67), q(4.6, 0.89), q(5.8, 1.38), q(6.2, 1.62)], 0.07, leafC, { seg: 8, radial: 5 }) }), shade(leafC, -0.09)))))
  // 杯：外层八瓣到口沿，下半再包一层错开的短瓣
  g.add(china(petalLathe([[0.001, 0.75], [1.7, 0.75], [1.9, 1], [1.7, 1.35], [2.6, 1.8, 0.03], [3.5, 2.9, 0.07], [3.95, 4.4, 0.08, 0.1], [4.15, 5.55, 0.09, 0.45], [4.02, 5.6, 0.09, 0.45], [3.75, 4.4, 0.08, 0.1], [3.2, 2.9, 0.06], [2.2, 1.95], [0.001, 1.8]], 8, glaze, 96, 0.75)))
  g.add(china(petalLathe([[1.6, 1.3], [2.7, 1.72, 0.04], [3.72, 2.8, 0.09, 0.2], [4.08, 3.5, 0.14, 0.7], [3.95, 3.52, 0.14, 0.7], [3.4, 2.75, 0.1, 0.2], [1.6, 1.6]], 8, shade(glaze, 0.03), 96, 0.75, PI / 2)))
  g.add(tagMat(cyl(3.62, 3.55, 0.12, '#9c5a2c', { y: 4.6 }, 40), 'glass'))
  // 莲茎把手，拐弯处一只花苞
  g.add(china(cappedTube([[3.6, 4.7, 0], [4.7, 5.2, 0], [5.9, 4.8, 0], [6.1, 3.7, 0], [5.3, 2.7, 0], [3.4, 2.4, 0]], 0.3, stem, { seg: 26, radial: 8 })))
  const bud = at(5.5, 5.05, 0, china(lathe(smooth([[0.001, 0], [0.42, 0.25], [0.5, 0.65], [0.28, 1.15], [0.001, 1.4]], 12), glaze, 14)))
  bud.rotation.z = -0.5
  g.add(bud)
  return g
}

// ---------- 银茶具（欧式古典）：双耳椭圆银托盘，瓜棱银壶、奶盅、糖罐，两只描金瓷杯 ----------

function silverTea(p: string[]) {
  const [silver, ebony, cupC] = p
  const g = new THREE.Group()
  const gold = '#cfa85a'
  // 托盘：盘面、两道起边，两端卷耳
  g.add(metal(outlineSlab(ellipseRing(12.6, 9.5, 0, 0, 48), 0.5, silver, { axis: 'y', at: 0.35, bevel: 0.15 })))
  const lip = (k: number, y: number, r: number, c: string) => metal(tube(range(48).map((i): V3 => { const a = (i / 48) * PI * 2; return [Math.cos(a) * (12.6 + k), y, Math.sin(a) * (9.5 + k)] }), r, c, { closed: true, seg: 54, radial: 5 }))
  g.add(lip(0, 0.8, 0.45, silver), lip(0.42, 1.28, 0.3, silver))
  for (const s of [-1, 1]) g.add(metal(cappedTube([[s * 11.6, 1.25, -4.3], [s * 13.3, 1.8, -3.9], [s * 14.5, 2.3, -2.4], [s * 14.7, 2.5, 0], [s * 14.5, 2.3, 2.4], [s * 13.3, 1.8, 3.9], [s * 11.6, 1.25, 4.3]], 0.34, silver, { seg: 20, radial: 6 })), ...[-3.6, 3.6].map((z) => metal(ball(0.5, silver, { x: s * 13.5, y: 1.85, z }, undefined, [8, 6]))))
  for (const [x, z] of [[-8, -5.4], [8, -5.4], [-8, 5.4], [8, 5.4]]) g.add(metal(puck(0.8, 0.5, silver, { x, z })))
  // 壶：瓜棱身，弯嘴，乌木把
  const pot = at(-1.4, 0.85, -3)
  pot.add(metal(petalLathe([[0.001, 0.1], [2.2, 0], [2.3, 0.3], [1.7, 0.7], [2.6, 1.3, 0.04], [4, 2.8, 0.07], [4.35, 4.4, 0.07], [3.9, 6, 0.06], [2.8, 7.2, 0.03], [2.4, 7.6], [2.6, 7.9], [2.2, 8.1], [0.001, 8.1]], 10, silver, 50, 0.8)))
  pot.add(metal(petalLathe([[2.45, 7.95], [2.35, 8.2, 0.03], [1.6, 8.9, 0.05], [0.7, 9.35], [0.001, 9.4]], 10, silver, 40, 0.8)), tagMat(lathe([[0.001, 9.3], [0.4, 9.3], [0.3, 9.7], [0.7, 10.2], [0.6, 10.8], [0.2, 11.15], [0.001, 11.2]], ebony, 16), 'wood'))
  pot.add(metal(horn([[3.3, 3, 1.15], [5, 3.6, 0.95], [5.9, 5.2, 0.68], [6.4, 6.9, 0.5], [7.5, 7.9, 0.42]], silver)), wooden(cappedTube([[-3.9, 6.6, 0], [-5.4, 7.6, 0], [-7, 7, 0], [-7.4, 5.2, 0], [-6.4, 3.4, 0], [-3.9, 2.9, 0]], 0.42, ebony, { seg: 18, radial: 7 })), ...[[-4, 6.65], [-3.95, 2.92]].map(([x, y]) => metal(ball(0.62, silver, { x, y }, undefined, [12, 8]))))
  // 糖罐（带盖）、奶盅
  const sugar = at(8.5, 0.85, -2.4, metal(petalLathe([[0.001, 0.05], [1.3, 0], [1.35, 0.25], [1, 0.5], [2.1, 1.4, 0.06], [2.4, 2.4, 0.07], [2.1, 3.4, 0.05], [1.8, 3.8], [2, 4], [1.2, 4.5, 0.04], [0.4, 4.85], [0.001, 4.85]], 10, silver, 40, 0.8)), tagMat(ball(0.42, ebony, { y: 5.15 }, [1, 1.1, 1], [12, 8]), 'wood'))
  for (const s of [-1, 1]) sugar.add(metal(cappedTube([[0, 3.3, s * 2], [0, 3.9, s * 2.7], [0, 3, s * 3.1], [0, 2, s * 2.3]], 0.18, silver, { seg: 10, radial: 5 })))
  const creamer = at(6.9, 0.85, 3.6, metal(petalLathe([[0.001, 0.05], [1.1, 0], [1.15, 0.25], [0.8, 0.5], [1.7, 1.3, 0.06], [1.95, 2.3, 0.07], [1.5, 3.5, 0.04], [1.65, 4.3], [1.5, 4.3], [1.3, 3.5], [1.3, 3.2]], 10, silver, 40, 0.8)), tagMat(cyl(1.32, 1.32, 0.1, '#fbf6ea', { y: 3.5 }, 20), 'ceramic'), metal(horn([[1.1, 3.5, 0.5], [1.7, 4, 0.42], [2.2, 4.45, 0.25]], silver, 8, 8)), metal(cappedTube([[-1.4, 3.9, 0], [-2.4, 4.5, 0], [-2.9, 3.4, 0], [-2.3, 2, 0], [-1.6, 1.7, 0]], 0.2, silver, { seg: 13, radial: 5 })))
  creamer.rotation.y = 0.5
  // 瓷杯碟
  const teacup = (x: number, z: number, ry: number) => turn(at(x, 0.85, z, china(lathe([[0.001, 0.25], [1.6, 0.2], [1.7, 0], [1.95, 0], [2.6, 0.35], [3.15, 0.75], [3.1, 0.88], [2.4, 0.55], [0.001, 0.45]], cupC, 18)), metal(noOutline(torus(3.12, 0.07, gold, { y: 0.83, rx: PI / 2 }, PI * 2, [4, 18]))),
    china(lathe([[0.001, 0.6], [0.95, 0.45], [1.05, 0.7], [1.6, 1.3], [1.95, 2.3], [2.2, 2.9], [2.1, 2.92], [1.8, 2.3], [1.4, 1.4], [0.001, 1.1]], cupC, 18)), metal(noOutline(torus(2.15, 0.07, gold, { y: 2.91, rx: PI / 2 }, PI * 2, [4, 18]))), noOutline(tagMat(cyl(1.8, 1.78, 0.08, '#a5602c', { y: 2.36 }, 18), 'glass')), china(cappedTube([[1.95, 2.5, 0], [2.8, 2.75, 0], [2.9, 2, 0], [1.75, 1.5, 0]], 0.15, cupC, { seg: 10, radial: 5 }))), 0, ry, 0)
  g.add(pot, sugar, creamer, teacup(-6, 4.4, 0.7), teacup(1, 5.3, -0.5))
  return g
}

// ---------- 毛线壶套茶具（美式乡村）：棕釉圆壶套着罗纹针织壶套、顶上一只毛球，两只条纹杯，枫木板上几块饼干 ----------

function cosyTea(p: string[]) {
  const [knit, stripe, brown] = p
  const g = new THREE.Group()
  g.add(wooden(outlineSlab(cornerRing(29, 20.6, 4), 1.4, '#c79a68', { axis: 'y', bevel: 0.4, seg: 2 })))
  const pot = at(-5.4, 1.4, -2)
  pot.add(china(lathe([[0.001, 0], [2.9, 0], [3.1, 0.4], [4.3, 1.8], [4.6, 3.6], [4.1, 5.8], [2.6, 7.2], [0.001, 7.4]], brown, 24)))
  pot.add(china(horn([[3.8, 2.7, 1.05], [5.4, 3.3, 0.85], [6.2, 4.6, 0.66], [6.7, 6, 0.55], [7.4, 6.9, 0.5]], brown)), china(cappedTube([[-4, 5.9, 0], [-5.6, 6.6, 0], [-7.1, 5.6, 0], [-7, 3.6, 0], [-5.6, 2.2, 0], [-4, 2, 0]], 0.52, brown, { seg: 28, radial: 9 })))
  // 壶套：四段颜色的罗纹，收口处束一圈，顶上毛球
  const rib = (pts: V2[], c: string) => cloth(petalLathe(pts.map(([r, y]): [number, number, number] => [r, y, 0.055]), 22, c, 88, 1.2))
  const body = smooth([[4.35, 0.75], [4.95, 1.9], [5.2, 3.6], [4.85, 5.4], [3.7, 7.1], [2.2, 8.15], [1.35, 8.5]], 16)
  const band = (a: number, b: number, c: string) => { return rib(body.slice(a, b + 1), c) }
  pot.add(rib([[4, 0.9], [4.1, 0.45], [4.5, 0.4], [4.62, 0.75], [4.35, 0.95]], stripe), band(0, 6, knit), band(6, 8, stripe), band(8, 10, knit), band(10, 11, stripe), band(11, 16, knit))
  pot.add(cloth(rib([[1.2, 8.4], [1.7, 8.55], [1.7, 8.95], [1.1, 9.1], [0.001, 9.1]], stripe)))
  // 毛球：一团长短不一的毛簇
  const tufts = range(38).map((i) => { const y = 1 - ((i + 0.5) / 38) * 2; const r = Math.sqrt(1 - y * y); const a = i * 2.39996; return rod3([0, 9.75, 0], [Math.cos(a) * r * 1.2, 9.75 + y * 1.1, Math.sin(a) * r * 1.2], 0.22, stripe, 4) })
  pot.add(cloth(ball(0.98, stripe, { y: 9.75 }, undefined, [12, 9])), cloth(noOutline(bakeMeshes(tufts, shade(stripe, 0.05)))))
  // 条纹杯：横的宽彩带，圆把；彩带取壶套两色里深的那个，浅色在白瓷上看不出来
  const lum = (c: string) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).l
  const hoop = lum(knit) < lum(stripe) ? knit : stripe
  const mug = (x: number, z: number, ry: number) => {
    const o = at(x, 1.4, z, china(lathe([[0.001, 0.25], [2.2, 0.25], [2.3, 0], [2.6, 0], [2.8, 0.4], [2.85, 5.6], [2.7, 5.75], [2.55, 5.6], [2.5, 0.8], [0.001, 0.6]], '#f6f1e6', 24)), noOutline(tagMat(cyl(2.52, 2.52, 0.1, '#8f4f28', { y: 4.7 }, 24), 'glass')))
    for (const y of [0.9, 2.15, 3.4]) o.add(noOutline(china(lathe([[2.8, y], [2.9, y + 0.04], [2.92, y + 0.72], [2.82, y + 0.76]], hoop, 24))))
    o.add(china(cappedTube([[2.75, 4.7, 0], [4, 4.9, 0], [4.7, 3.9, 0], [4.5, 2.4, 0], [3.7, 1.5, 0], [2.7, 1.4, 0]], 0.32, '#f6f1e6', { seg: 22, radial: 8 })))
    return turn(o, 0, ry, 0)
  }
  g.add(pot, mug(9.4, -4.2, 0.9), mug(5.6, 4.9, -0.35))
  // 饼干：叠着三块、旁边斜靠一块，嵌巧克力粒
  const cookie = (x: number, y: number, z: number, rx: number, k: number) => turn(at(x, y, z, tagMat(puck(1.8, 0.7, '#d2a061'), 'pile'), ...range(6).map((i) => { const a = i * 1.05 + k; const r = i % 2 ? 1.1 : 0.5; return noOutline(ball(0.2, '#5a3a28', { x: Math.cos(a) * r, y: 0.68, z: Math.sin(a) * r }, [1, 0.6, 1], [7, 5])) })), rx, 0, 0)
  g.add(cookie(-2.6, 1.4, 7, 0, 0), cookie(-2.4, 2.08, 6.9, 0, 1), cookie(-2.7, 2.76, 7.1, 0, 2), cookie(-6.5, 1.4, 7, 0, 0.6))
  return g
}

// ---------- 圆镜台（新中式）：小抽屉镜箱，云头托着一轮可以取下的圆镜，镜背铸花 ----------

function moonMirror(p: string[]) {
  const [wood, brass, tassel] = p
  const g = new THREE.Group()
  // 镜箱：托泥、箱身、面板，两只抽屉
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(wooden(rbox(2.6, 1.2, 2, wood, { x: a * 7.9, z: b * 4.1 }, 0.35)))
  g.add(wooden(rbox(19, 0.7, 11, wood, { y: 0.9 }, 0.25)), wooden(rbox(18, 4.4, 10, wood, { y: 1.4 }, 0.3)), wooden(rbox(19.4, 0.8, 11.4, wood, { y: 5.6 }, 0.35)))
  for (const s of [-1, 1]) g.add(wooden(rbox(8.2, 3.2, 0.5, shade(wood, 0.06), { x: s * 4.35, y: 2, z: 4.95 }, 0.15)), metal(cylZ(0.75, 0.2, brass, s * 4.35, 3.8, 5.25, 20)), metal(torus(0.62, 0.11, brass, { x: s * 4.35, y: 3.35, z: 5.45 }, PI * 2, [6, 18])))
  // 镜托：中间一根小柱，上面一道月牙承着镜子，两头翻成云头；背后两根斜撑
  const f = at(0, 6.3, -0.6)
  f.rotation.x = -0.17
  const [cy, r] = [10.9, 8.2]
  const arc = (R: number, a0: number, a1: number, n: number) => range(n + 1).map((i): V2 => { const a = a0 + ((a1 - a0) * i) / n; return [Math.cos(a) * R, cy + Math.sin(a) * R] })
  f.add(wooden(faceSlab([...arc(r + 1.5, PI * 1.13, PI * 1.87, 30), ...arc(r - 0.15, PI * 1.13, PI * 1.87, 30).reverse()], 1.8, wood, 0, [], 0.35)))
  const cloud: V2[] = mirrorHalf([[0, -0.2], [1.6, -0.2], ...smooth([[1.7, 0.5], [3, 0.3], [4.2, 1], [3.9, 2.2], [2.7, 2.3], [2.4, 3]], 16), [0, 3.1]])
  f.add(wooden(faceSlab(cloud, 1.7, wood, 0, [], 0.35)), ...[-1, 1].map((s) => wooden(cylZ(1.15, 2, wood, s * 8.85, cy - 3.1, 0, 20))), ...[-1, 1].flatMap((s) => [-1, 1].map((k) => metal(cylZ(0.45, 0.2, brass, s * 8.85, cy - 3.1, k * 1.05, 14)))))
  for (const s of [-1, 1]) g.add(wooden(rod3([s * 3.8, 6.2, -4.7], [s * 3.8, 12.2, -2.1], 0.42, wood, 10)))
  // 镜：木圈铜里，镜面；背面铸一圈花瓣、镜钮系穗
  const m = at(0, cy, 0)
  m.add(wooden(faceSlab(ellipseRing(r, r, 0, 0, 60), 1.3, wood, 0, [ellipseRing(r - 1.1, r - 1.1, 0, 0, 60)], 0.35)), metal(faceSlab(ellipseRing(r - 1, r - 1, 0, 0, 60), 0.7, brass, -0.05, [], 0.1)))
  m.add(metal(faceSlab(ellipseRing(r - 1, r - 1, 0, 0, 60), 0.9, brass, 0.08, [ellipseRing(r - 1.4, r - 1.4, 0, 0, 60)], 0.1)), markMirror(noOutline(faceSlab(ellipseRing(r - 1.35, r - 1.35, 0, 0, 60), 0.2, C.glass, 0.4, [], 0.04))))
  m.add(metal(torus(5.4, 0.2, shade(brass, -0.05), { z: -0.42 }, PI * 2, [6, 48])), metal(bakeMeshes(range(12).map((i) => { const a = (i / 12) * PI * 2; const q = ball(1, brass, { x: Math.cos(a) * 3.7, y: Math.sin(a) * 3.7, z: -0.42 }, [1.3, 0.55, 0.22], [10, 6]); q.rotation.z = a; return q }), shade(brass, -0.05))), metal(ball(1, brass, { z: -0.5 }, [1, 1, 0.8], [14, 10])))
  m.add(cloth(cappedTube([[0, -0.2, -1.2], [0.3, -1.6, -1.35], [0.1, -3.2, -1.1]], 0.14, tassel, { seg: 12, radial: 6 })), cloth(ball(0.4, tassel, { x: 0.1, y: -3.3, z: -1.1 }, undefined, [10, 8])), cloth(lathe([[0.001, -5.9], [0.52, -5.8], [0.34, -3.6], [0.001, -3.4]], tassel, 12).translateX(0.1).translateZ(-1.1)))
  f.add(m)
  g.add(f)
  return g
}

// ---------- 椭圆摆镜（欧式古典）：弓形小抽屉座，两根车旋立柱夹着椭圆镜，镜框金珠、顶上蝴蝶结 ----------

function swingMirror(p: string[]) {
  const [wood, gold, inlay] = p
  const g = new THREE.Group()
  // 座：正面微微鼓出的弓形
  const bow = (w: number, z0: number, z1: number, k: number): V2[] => [[-w / 2, z0], [w / 2, z0], ...range(17).map((i): V2 => { const t = 1 - i / 8; return [(w / 2) * t, z1 + (1 - t * t) * k] })]
  g.add(wooden(outlineSlab(bow(21, -5.2, 4, 1.5), 0.8, wood, { axis: 'y', at: 1, bevel: 0.25, seg: 2 })), wooden(outlineSlab(bow(19.8, -4.7, 3.4, 1.5), 4, wood, { axis: 'y', at: 1.6, bevel: 0.15 })), wooden(outlineSlab(bow(21.6, -5.5, 4.2, 1.5), 0.9, wood, { axis: 'y', at: 5.4, bevel: 0.35, seg: 3 })))
  for (const s of [-1, 1]) for (const z of [-3.8, 3.4]) g.add(metal(ball(0.78, gold, { x: s * 9, y: 0.75, z }, [1, 0.95, 1], [14, 10])))
  // 抽屉：同一条弧面，镶一道浅线，两粒铜钮
  const face = (w: number, h: number, y: number, off: number, c: string) => { const q = range(17).map((i): V2 => { const t = (1 - i / 8) * (w / 19.8); return [9.9 * t, 3.4 + (1 - t * t) * 1.5 + off] }); return outlineSlab([...q, ...q.map(([x, z]): V2 => [x, z - 0.5]).reverse()], h, c, { axis: 'y', at: y, bevel: 0.1 }) }
  g.add(wooden(face(17.4, 3, 2.1, 0.16, wood)), noOutline(wooden(face(16.4, 0.18, 4.55, 0.24, inlay))), noOutline(wooden(face(16.4, 0.18, 2.45, 0.24, inlay))))
  for (const s of [-1, 1]) g.add(metal(cylZ(0.62, 0.2, gold, s * 5, 3.6, 4.85, 18)), metal(ball(0.42, gold, { x: s * 5, y: 3.6, z: 5.2 }, undefined, [12, 8])))
  // 立柱
  for (const s of [-1, 1]) {
    const o = at(s * 9.4, 6.2, -1.2)
    o.add(wooden(lathe([[0.001, 0], [1.1, 0], [1.15, 0.5], [0.7, 0.9], [0.95, 1.5], [0.6, 2.1], [0.75, 5], [0.55, 8.4], [0.85, 8.9], [0.85, 9.4], [0.95, 10], [0.95, 11.4], [0.75, 12], [0.55, 12.6], [0.6, 14.6], [0.85, 15], [0.001, 15.1]], wood, 18)))
    o.add(metal(lathe([[0.001, 15], [0.6, 15.05], [0.4, 15.5], [0.8, 16.2], [0.55, 17], [0.15, 17.7], [0.001, 17.8]], gold, 16)), metal(ball(0.55, gold, { x: s * 1.05, y: 10.7 }, undefined, [12, 8])), metal(cylX(0.28, 2.4, gold, -s * 0.9, 10.7, 0, 10)))
    g.add(o)
  }
  const m = at(0, 16.9, -1.2)
  m.rotation.x = -0.12
  const [rx, ry] = [7.6, 9]
  m.add(wooden(faceSlab(ellipseRing(rx, ry, 0, 0, 60), 1.2, wood, 0, [ellipseRing(rx - 1.2, ry - 1.2, 0, 0, 60)], 0.35)), wooden(faceSlab(ellipseRing(rx - 1.1, ry - 1.1, 0, 0, 60), 0.6, shade(wood, -0.05), -0.1, [], 0.1)))
  m.add(metal(noOutline(bakeMeshes(range(46).map((i) => { const a = (i / 46) * PI * 2; return ball(0.3, gold, { x: Math.cos(a) * (rx - 1.05), y: Math.sin(a) * (ry - 1.05), z: 0.5 }, undefined, [7, 5]) }), gold))), markMirror(noOutline(faceSlab(ellipseRing(rx - 1.05, ry - 1.05, 0, 0, 60), 0.2, C.glass, 0.32, [], 0.04))))
  for (const s of [-1, 1]) m.add(metal(tube([[0, 9.2, 0.4], [s * 1.2, 10.2, 0.6], [s * 2.6, 10.3, 0.5], [s * 2.7, 9.4, 0.5], [s * 1.5, 9.1, 0.6], [0, 9.2, 0.4]], 0.3, gold, { seg: 20, radial: 6 })), metal(cappedTube([[0, 9.1, 0.7], [s * 1.2, 8.5, 0.9], [s * 2.6, 8.7, 0.85], [s * 3.6, 8, 0.8]], 0.24, gold, { seg: 12, radial: 6 })))
  m.add(metal(ball(0.6, gold, { y: 9.25, z: 0.55 }, undefined, [10, 8])))
  g.add(m)
  return g
}

// ---------- 圆键笔记本：木纹壳包铜角，打字机式的圆键帽，皮面掌托 ----------

function typewriterLaptop(p: string[]) {
  const [wood, brass, key] = p
  const g = new THREE.Group()
  const zc = 1.9
  const [W, D] = [32.6, 22.4]
  g.add(...[-13.6, 13.6].flatMap((x) => [-8.6, 8.6].map((z) => cyl(0.7, 0.7, 0.3, '#2f2c2a', { x, z: z + zc }, 12))))
  g.add(wooden(rbox(W, 1.5, D, wood, { y: 0.2, z: zc }, 0.6)))
  g.add(metal(outlineSlab(cornerRing(29.6, 11.4, 0.9, 0, zc - 3.6), 0.3, brass, { axis: 'y', at: 1.6, bevel: 0.08, holes: [cornerRing(29, 10.8, 0.7, 0, zc - 3.6)] })), tagMat(rbox(29.1, 0.24, 10.9, shade(key, -0.02), { y: 1.55, z: zc - 3.6 }, 0.08), 'leather'))
  // 圆键：铜圈里一枚略凹的键帽，每排错开半格
  const rows: [number, number, number][] = [[12, -7.6, 0], [12, -5.2, 0.5], [11, -2.8, 0.2]]
  const pads = rows.flatMap(([n, z, o]) => range(n).map((i): V2 => [(i - (n - 1) / 2) * 2.32 + o * 0.6, z + zc]))
  g.add(metal(bakeMeshes(pads.map(([x, z]) => lathe([[0.86, 1.7], [0.98, 1.75], [0.98, 2.2], [0.88, 2.32], [0.76, 2.24]], brass, 14).translateX(x).translateZ(z)), brass)), noOutline(tagMat(bakeMeshes(pads.map(([x, z]) => cyl(0.8, 0.8, 0.5, key, { x, y: 1.7, z }, 14)), key), 'plastic')))
  g.add(...[[-11.2, 3.4], [11.2, 3.4]].map(([x, w]) => at(x, 0, zc - 0.4, metal(rbox(w, 0.5, 1.7, brass, { y: 1.65 }, 0.2)), tagMat(rbox(w - 0.4, 0.5, 1.3, key, { y: 1.8 }, 0.15), 'plastic'))), at(0, 0, zc - 0.4, metal(rbox(13, 0.5, 1.7, brass, { y: 1.65 }, 0.2)), tagMat(rbox(12.6, 0.5, 1.3, key, { y: 1.8 }, 0.15), 'plastic')))
  // 键帽上的字：一点浅色短划
  g.add(noOutline(tagMat(bakeMeshes(pads.map(([x, z], i) => box(i % 3 ? 0.34 : 0.14, 0.06, i % 2 ? 0.14 : 0.42, '#e9dcc0', { x, y: 2.17, z })), '#e9dcc0'), 'plastic')))
  // 触控板
  g.add(metal(outlineSlab(cornerRing(9.4, 5.6, 0.6, 0, zc + 6.6), 0.24, brass, { axis: 'y', at: 1.6, bevel: 0.06 })), tagMat(rbox(9, 0.2, 5.2, shade(wood, 0.08), { y: 1.7, z: zc + 6.6 }, 0.06), 'leather'))
  // 屏幕
  const lid = at(0, 1.2, zc - 10.9)
  lid.rotation.x = -0.2
  lid.add(wooden(rbox(W, 21.4, 1, wood, {}, 0.45)), tagMat(rbox(30.6, 19.2, 0.3, '#2b2725', { y: 1.2, z: 0.45 }, 0.1), 'plastic'))
  lid.add(paintPanel(29, 17.6, `nt-laptop-${key}`, inCm(29, (c, w, h) => {
    c.fillStyle = '#e9efe9'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#b9cbd0'
    c.fillRect(0, 0, w, 1.3)
    ;['#d9806f', '#e2b867', '#8fb48a'].forEach((q, i) => dotAt(c, 1 + i * 0.95, 0.65, 0.28, q))
    // 正在写的稿纸：一页居中，标题、正文行、一幅小插图
    c.fillStyle = '#fffdf6'
    c.fillRect(7.6, 2.3, 13.8, h - 2.3)
    c.fillStyle = '#4a4440'
    c.fillRect(11.1, 3.7, 6.8, 0.62)
    c.fillStyle = '#9a928a'
    for (const i of range(13)) if (i < 4 || i > 9) c.fillRect(9.1, 5.3 + i * 0.86, i === 3 || i === 12 ? 6.4 : 10.8, 0.3)
    c.fillStyle = '#cfdccb'
    c.fillRect(9.1, 9, 10.8, 4.4)
    c.fillStyle = '#e2b867'
    dotAt(c, 17.4, 10.2, 0.6, '#e2b867')
    c.fillStyle = '#7f9a86'
    c.beginPath()
    c.moveTo(9.1, 13.4)
    c.lineTo(12.4, 10.4)
    c.lineTo(14.6, 12.2)
    c.lineTo(16.6, 10.9)
    c.lineTo(19.9, 13.4)
    c.fill()
    c.fillStyle = '#d4dfdb'
    c.fillRect(1.2, 2.3, 5, 9)
    c.fillStyle = '#8fa39c'
    for (const i of range(6)) c.fillRect(1.8, 3.1 + i * 1.3, i % 2 ? 2.8 : 3.6, 0.34)
  }), { y: 2, z: 0.68, hd: 700 }, 0.35))
  lid.add(noOutline(cylZ(0.18, 0.1, '#6a625c', 0, 20.1, 0.62, 10)))
  // 屏背：一圈嵌线和正中的圆铜牌；四角、转轴包铜
  lid.add(noOutline(metal(faceSlab(cornerRing(28.6, 17.4, 1.2, 0, 10.7), 0.16, shade(brass, -0.12), -0.52, [cornerRing(28.1, 16.9, 1, 0, 10.7)], 0.04))), metal(cylZ(1.7, 0.2, brass, 0, 10.7, -0.52, 28)), noOutline(metal(torus(1.2, 0.1, shade(brass, -0.16), { y: 10.7, z: -0.64 }, PI * 2, [5, 24]))))
  for (const s of [-1, 1]) lid.add(metal(rbox(2.6, 2.6, 1.24, brass, { x: s * (W / 2 - 1.2), y: 18.92 }, 0.4)), metal(cylX(0.62, 4.6, brass, s * 10.4, 0.1, 0.1, 14)))
  g.add(lid)
  for (const s of [-1, 1]) g.add(metal(rbox(2.6, 1.72, 2.6, brass, { x: s * (W / 2 - 1.2), y: 0.1, z: zc + D / 2 - 1.2 }, 0.4)))
  return g
}

// ---------- 花窗纸巾盒（新中式）：木框四面嵌步步锦花格，盒面海棠口，抽出一张纸 ----------

function latticeTissue(p: string[]) {
  const [wood, lining, brass] = p
  const g = new THREE.Group()
  const [w, d, h] = [23.6, 12, 8.6]
  g.add(wooden(rbox(w, 1, d, wood, {}, 0.35)), tagMat(rbox(w - 1.7, h - 1.4, d - 1.7, lining, { y: 0.7 }, 0.1), 'fabric'))
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(wooden(rbox(1.4, h - 0.8, 1.4, wood, { x: a * (w / 2 - 0.75), y: 0.4, z: b * (d / 2 - 0.75) }, 0.3)))
  // 花格：外框、内框，横竖短棂把两圈框连起来，一步步往里收
  const lattice = (W: number, H: number, cols: number) => {
    const t = 0.36
    const bar = (x0: number, y0: number, x1: number, y1: number) => box(Math.abs(x1 - x0) + t, Math.abs(y1 - y0) + t, 0.5, wood, { x: (x0 + x1) / 2, y: Math.min(y0, y1) - t / 2 })
    const frame = (i: number, j: number) => [bar(-W / 2 + i, j, W / 2 - i, j), bar(-W / 2 + i, H - j, W / 2 - i, H - j), bar(-W / 2 + i, j, -W / 2 + i, H - j), bar(W / 2 - i, j, W / 2 - i, H - j)]
    const [i1, j1, i2, j2] = [1.3, 1.15, 3.1, 2.25]
    const parts = [...frame(0, 0), ...frame(i1, j1), ...frame(i2, j2)]
    for (const s of [-1, 1]) for (const k of range(cols)) {
      const x = ((k + 0.5) / cols - 0.5) * (W - i1 * 2)
      const top = s > 0
      parts.push(bar(x, top ? H - j1 : 0, x, top ? H : j1))
      const x2 = ((k + 1) / cols - 0.5) * (W - i2 * 2)
      if (k < cols - 1) parts.push(bar(x2, top ? H - j2 : j1, x2, top ? H - j1 : j2))
    }
    for (const s of [-1, 1]) parts.push(bar(s * (W / 2 - i1), H / 2, s * (W / 2), H / 2), bar(s * (W / 2 - i2), H * 0.42, s * (W / 2 - i1), H * 0.42), bar(s * (W / 2 - i2), H * 0.58, s * (W / 2 - i1), H * 0.58))
    return wooden(bakeMeshes(parts, wood))
  }
  for (const s of [1, -1]) g.add(turn(at(0, 1.25, s * (d / 2 - 0.6), lattice(w - 2.9, h - 2.7, 5)), 0, s > 0 ? 0 : PI, 0), turn(at(s * (w / 2 - 0.6), 1.25, 0, lattice(d - 2.9, h - 2.7, 2)), 0, (s * PI) / 2, 0))
  // 盒面：海棠形开口，口沿包铜
  const begonia4 = (rx: number, ry: number): V2[] => range(56).map((i): V2 => { const a = (i / 56) * PI * 2; const k = 0.84 + 0.16 * Math.abs(Math.sin(a * 2)) ** 0.65; return [Math.cos(a) * rx * k, Math.sin(a) * ry * k] })
  g.add(wooden(outlineSlab(cornerRing(w + 0.6, d + 0.4, 0.8), 1, wood, { axis: 'y', at: h - 1, bevel: 0.3, seg: 2, holes: [begonia4(6.6, 2.7)] })), metal(outlineSlab(begonia4(6.9, 3), 0.3, brass, { axis: 'y', at: h - 0.15, bevel: 0.08, holes: [begonia4(6.3, 2.4)] })), noOutline(tagMat(rbox(13.4, 0.2, 5.6, '#ece6da', { y: h - 1.4 }, 0.05), 'paper')))
  // 纸：从口里抽出来，往上散开、边上起褶
  const sheet = petalLathe([[1.5, h - 1.3, 0.1], [1.2, h + 0.4, 0.22], [1.7, h + 1.7, 0.3, 0.3], [2.6, h + 2.9, 0.32, 1], [2.5, h + 2.98, 0.32, 1], [1.45, h + 1.7, 0.3, 0.3], [0.8, h + 0.7, 0.2], [0.001, h + 0.3]], 5, '#fbf8f0', 80, 1.3)
  sheet.scale.set(1.9, 1, 0.95)
  g.add(tagMat(sheet, 'paper'))
  return g
}

// ---------- 配色 ----------

const SNUFF_PALS: Pal[] = [
  ['chinese', ['#f1efe4', '#c8443c', '#c8503f']],
  ['chinese', [CN.celadon, '#f6efe2', '#c98a3e']],
  ['chinese', ['#8c2f2c', '#f3e6cf', '#6f9a80']],
  ['japanese', ['#4a5a6a', '#e9a9b4', '#d9c9a0']],
]
const FLACON_PALS: Pal[] = [
  ['classic', ['#7f9bb8', '#d4687c', CL.gold]],
  ['classic', ['#8a2e3a', '#d98a8c', '#d2ab5a']],
  ['classic', ['#8fae9a', '#d4687c', CL.gold]],
  ['classic', ['#2f3f60', '#e0a0a4', '#d2ab5a']],
]
const APOTH_PALS: Pal[] = [
  ['farmhouse', ['#8a4f24', '#f3ead4', '#4a3a30']],
  ['farmhouse', ['#6f94a0', '#f6f0e0', '#3f4a50']],
  ['industrial', ['#5a3a24', '#d9c9a8', '#2f2a28']],
  ['retro', ['#5f7a4a', '#f3e6c8', '#6a3a2a']],
]
const BASKET_PALS: Pal[] = [
  ['classic', ['#f6eedc', CL.gold, '#6a3a5a']],
  ['classic', ['#e6ecee', '#c9a35a', '#8a9f4e']],
  ['classic', ['#f3e0dc', CL.gold, '#4a3f6a']],
]
const COLANDER_PALS: Pal[] = [
  ['farmhouse', ['#f7f3e8', '#33507a', '#b83a34']],
  ['farmhouse', ['#f7f3e8', '#a5403a', '#8fa850']],
  ['farmhouse', ['#a9bcb4', '#4a5a58', '#b83a34']],
  ['nordic', [N.white, '#5a6068', '#b8483c']],
]
const SHELL_PALS: Pal[] = [
  ['classic', ['#dfe2e4', '#d2ab5a', '#3f6fa0']],
  ['classic', ['#e9d3a0', '#c9a35a', '#a5344a']],
  ['classic', ['#f3ece0', '#d2ab5a', '#4f8a6a']],
]
const HEWN_PALS: Pal[] = [
  ['farmhouse', [F.oak, '#4a4644', '#7a4a30']],
  ['farmhouse', ['#8a6446', '#5a5450', '#a5603c']],
  ['nordic', [N.oakL, '#6a6e72', '#9a6f4a']],
]
const RELIEF_PALS: Pal[] = [
  ['classic', ['#7d9bbd', '#f6f4ec', '#f3f0e6']],
  ['classic', ['#94aa8c', '#f6f4ec', '#f3f0e6']],
  ['classic', ['#33363c', '#efe9dc', '#efe9dc']],
  ['classic', ['#c79a9e', '#fbf6f0', '#f6f0e8']],
]
const LOTUS_PALS: Pal[] = [
  ['chinese', [CN.celadon, '#7fa48f', '#6f8f76']],
  ['chinese', ['#f3e0dc', '#8fae92', '#7a9a7c']],
  ['chinese', ['#f3f1e8', '#5f7f8c', '#4f6f7c']],
]
const SILVER_PALS: Pal[] = [
  ['classic', ['#dcdfe2', '#3f2f28', '#fbf6ec']],
  ['classic', ['#e2c892', '#4a3428', '#f3efe2']],
  ['classic', ['#dcdfe2', '#5f3a2c', '#c3d2d8']],
]
const COSY_PALS: Pal[] = [
  ['farmhouse', ['#efe6d2', '#4f6f94', '#5f3524']],
  ['farmhouse', ['#a5483f', '#f3ead4', '#5f3524']],
  ['farmhouse', ['#8fa386', '#f1e6cc', '#6a4028']],
  ['nordic', ['#d9d4c8', '#5f7484', '#4a4a4c']],
]
const MOON_PALS: Pal[] = [
  ['chinese', [CN.rosewood, CN.brass, '#b3392f']],
  ['chinese', ['#a5673f', CN.brass, '#3f6f64']],
  ['chinese', ['#3a2f2b', '#c9a35a', '#b3392f']],
  ['japanese', [J.wood, '#b99a5c', J.ai]],
]
const SWING_PALS: Pal[] = [
  ['classic', [CL.walnut, '#d2ab5a', '#e6cf9f']],
  ['classic', ['#f1e9da', CL.gold, '#c8a96a']],
  ['classic', ['#6a3528', '#d2ab5a', '#c98f5a']],
]
const LAPTOP_PALS: Pal[] = [
  ['farmhouse', [F.oak, '#b98f4e', '#3f3a36']],
  ['classic', [CL.walnut, CL.gold, '#4a2f34']],
  ['industrial', [I.walnut, '#a57a45', '#2f2e2e']],
  ['japanese', [J.hinoki, '#a99468', '#4a4844']],
  ['chinese', [CN.rosewood, CN.brass, '#2f2826']],
]
const TISSUE_PALS: Pal[] = [
  ['chinese', [CN.rosewood, '#e6d3ae', CN.brass]],
  ['chinese', ['#b07a4a', '#8fae9a', CN.brass]],
  ['chinese', ['#3a2f2b', '#a8433a', '#c9a35a']],
  ['japanese', [J.wood, J.washi, '#8a7a5c']],
]

const CUP: AssetDef['tags'] = ['cup', 'kitchen-shelf-ok', 'kitchenware']
const FRUIT: Partial<AssetDef> = { ...PROP, type: 'fruit-bowl', tags: ['kitchenware', 'own-colors'] }
const TEA: Partial<AssetDef> = { ...PROP, type: 'tea-set', tags: ['curio-ok', 'hobby:tea', 'kitchen-shelf-ok', 'kitchenware'] }
const SCENT: Partial<AssetDef> = { ...PROP, type: 'perfume', tags: ['cosmetics', 'multi-ok'] }
const VANITY: Partial<AssetDef> = { ...PROP, type: 'mirror', tags: ['cosmetics', 'makeup-mirror'] }

export const NATIVE_TABLE: AssetDef[] = [
  define('nt-perfume-snuff', '鼻烟壶香水瓶', 'toiletry', [5.7, 3.1, 8.8], SNUFF_PALS, fitBuild(snuffPerfume), { ...SCENT, mats: ['ceramic', 'ceramic', 'stone'] }),
  define('nt-perfume-enamel', '珐琅香水瓶', 'toiletry', [4.4, 4.4, 10.3], FLACON_PALS, fitBuild(enamelFlacon), { ...SCENT, mats: ['ceramic', 'ceramic', 'metal'] }),
  define('nt-perfume-apothecary', '药剂瓶香水', 'toiletry', [5, 4.2, 9.9], APOTH_PALS, fitBuild(apothecaryPerfume), { ...SCENT, mats: ['glass', 'paper', 'paper'] }),
  define('nt-fruit-pierced', '镂空瓷果篮', 'kitchenware', [23, 23, 11], BASKET_PALS, fitBuild(piercedBasket), { ...FRUIT, mats: ['ceramic', 'metal', 'plant'] }),
  define('nt-fruit-colander', '搪瓷滤盆苹果', 'kitchenware', [24.3, 21.1, 10.4], COLANDER_PALS, fitBuild(enamelColander), { ...FRUIT, mats: ['ceramic', 'ceramic', 'plant'] }),
  define('nt-tray-shell', '贝壳银盘', 'tabletop', [18.2, 12.2, 2.4], SHELL_PALS, fitBuild(shellDish), { ...PROP, type: 'key-tray', mats: ['metal', 'metal', 'glass'] }),
  define('nt-tray-hewn', '手凿木盘', 'tabletop', [18.4, 11.8, 2.4], HEWN_PALS, fitBuild(hewnTray), { ...PROP, type: 'key-tray', mats: ['wood', 'metal', 'leather'] }),
  define('nt-mug-relief', '浮雕碧玉瓷马克杯', 'kitchenware', [12, 8, 9], RELIEF_PALS, fitBuild(reliefMug), { ...PROP, type: 'mug', tags: CUP, mats: ['ceramic', 'ceramic', 'ceramic'] }),
  define('nt-cup-lotus', '荷瓣杯碟', 'kitchenware', [13, 13, 6.4], LOTUS_PALS, fitBuild(lotusCup), { ...PROP, type: 'coffee-cup', tags: ['cup', 'hobby:coffee', 'kitchen-shelf-ok', 'kitchenware'], mats: ['ceramic', 'ceramic', 'ceramic'] }),
  define('nt-tea-silver', '银茶具', 'kitchenware', [30.2, 20.5, 12.1], SILVER_PALS, fitBuild(silverTea), { ...TEA, mats: ['metal', 'wood', 'ceramic'] }),
  define('nt-tea-cosy', '毛线壶套茶具', 'kitchenware', [29, 20.6, 12.3], COSY_PALS, fitBuild(cosyTea), { ...TEA, mats: ['fabric', 'fabric', 'ceramic'] }),
  define('nt-mirror-moon', '圆镜台', 'toiletry', [20.2, 11.4, 25.2], MOON_PALS, fitBuild(moonMirror), { ...VANITY, mats: ['wood', 'metal', 'fabric'] }),
  define('nt-mirror-swing', '椭圆摆镜', 'toiletry', [22, 11.4, 27.6], SWING_PALS, fitBuild(swingMirror), { ...VANITY, mats: ['wood', 'metal', 'wood'] }),
  define('nt-laptop-roundkey', '圆键笔记本电脑', 'tabletop', [32.7, 27, 22.6], LAPTOP_PALS, fitBuild(typewriterLaptop), { ...PROP, type: 'laptop', tags: ['open-laptop'], mats: ['wood', 'metal', 'plastic'] }),
  define('nt-tissue-lattice', '花窗纸巾盒', 'tabletop', [24.2, 12.4, 12.6], TISSUE_PALS, fitBuild(latticeTissue), { ...PROP, type: 'personal-care', tags: ['multi-ok', 'toilet-shelf-ok'], mats: ['wood', 'fabric', 'metal'] }),
]
