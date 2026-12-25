// 新中式、欧式古典、美式乡村的日用小件（np- 前缀）：书、杯子、花瓶、果盘、玩偶、刀架、马桶刷这些每套房子都摆，
// 这几种风格却一直借用别的风格的款。尺寸和标签照原款，挑款时换得进来。约定见 kit.ts 开头。

import * as THREE from 'three'
import { ball, box, cyl, puck, rbox, shade, torus } from '../toon'
import { paintPanel, paintPlate, type AssetDef } from '../kit'
import { PI, at, bakeMeshes, cappedTube, cornerRing, cylZ, ellipseRing, fitBuild, lathe, noOutline, outlineSlab, range, rod3, smooth, softLoft, tube, turn, type V2, type V3 } from '../geo'
import { bough, dotAt, inCm, leaf, peony, plum, type Bloom } from '../brush'
import { qinghua } from '../porcelain'
import { tagMat } from '../mats'
import { CL, CN, F, J, N, PROP, define, type Pal } from '../packkit'

const metal = <T extends THREE.Object3D>(o: T) => tagMat(o, 'metal')
const china = <T extends THREE.Object3D>(o: T) => tagMat(o, 'ceramic')
const cloth = <T extends THREE.Object3D>(o: T) => tagMat(o, 'fabric')
const green = <T extends THREE.Object3D>(o: T) => tagMat(o, 'plant')
const UP_Z = new THREE.Vector3(0, 0, 1)
/** 把朝 +z 做好的零件立到 (x, y, z)，正面转向 dir */
function facing(o: THREE.Object3D, [x, y, z]: V3, dir: V3) {
  const g = at(x, y, z, o)
  g.quaternion.setFromUnitVectors(UP_Z, new THREE.Vector3(...dir).normalize())
  return g
}

// ---------- 函套线装书：蓝布函套包着一套，上面叠两册，白线四眼订，封面贴签条 ----------

/** 一册线装书：平放，书脊在 +x；书长沿 z，底在 y = 0 */
function threadBook(w: number, d: number, t: number, cover: string, slip: string) {
  const g = new THREE.Group()
  g.add(tagMat(rbox(w - 0.3, t - 0.2, d - 0.3, '#efe4c8', { y: 0.1 }, 0.1), 'paper'))
  for (const y of [0, t - 0.22]) g.add(cloth(rbox(w, 0.22, d, cover, { y }, 0.08)))
  // 订线：平行书脊一道，四个眼各绕过书脊一圈
  const xs = w / 2 - 1.5
  const line = '#f4efe2'
  g.add(noOutline(cloth(box(0.16, 0.12, d - 0.1, line, { x: xs, y: t - 0.04 }))))
  for (const z of [-0.47, -0.17, 0.17, 0.47]) g.add(noOutline(cloth(box(1.56, 0.12, 0.16, line, { x: xs + 0.78, y: t - 0.04, z: z * (d - 0.6) }))), noOutline(cloth(box(0.12, t + 0.06, 0.16, line, { x: w / 2 + 0.02, y: 0.02, z: z * (d - 0.6) }))))
  // 签条：封面左上角一长条，两行墨笔
  g.add(noOutline(tagMat(box(2.6, 0.1, d * 0.62, slip, { x: -w / 2 + 2.2, y: t - 0.04, z: -d * 0.14 }), 'paper')))
  for (const i of range(4)) g.add(noOutline(tagMat(bakeMeshes([box(1.1, 0.08, 0.22, '#3a3230', {}), box(0.22, 0.08, 1, '#3a3230', { x: i % 2 ? 0.2 : -0.15 }), box(0.7, 0.08, 0.2, '#3a3230', { x: 0.1, z: 0.42 })], '#3a3230').translateX(-w / 2 + 2.2).translateY(t + 0.02).translateZ(-d * 0.14 + (i - 1.5) * d * 0.14), 'paper')))
  return g
}
function hanBooks(p: string[]) {
  const [caseC, coverC, slip] = p
  const g = new THREE.Group()
  // 函套：四面布壳，天头地脚露出里面四册的书口
  const [w, d, h] = [17, 23.6, 6]
  g.add(cloth(rbox(w, 0.5, d, caseC, {}, 0.2)), cloth(rbox(w, 0.5, d, caseC, { y: h - 0.5 }, 0.2)))
  for (const s of [-1, 1]) g.add(cloth(rbox(0.5, h - 0.2, d, caseC, { x: s * (w / 2 - 0.25), y: 0.1 }, 0.2)))
  for (const i of range(4)) g.add(tagMat(rbox(w - 1, 1.18, d - 0.5, i % 2 ? '#efe4c8' : '#e7d9b8', { y: 0.45 + i * 1.27 }, 0.12), 'paper'))
  for (const i of range(3)) g.add(cloth(box(w - 1, 0.12, d - 0.44, coverC, { y: 1.6 + i * 1.27 })))
  // 函套的翻盖边、两枚骨签别扣
  g.add(cloth(rbox(0.3, 4.4, d - 0.1, shade(caseC, -0.05), { x: -w / 2 - 0.12, y: 1.4 }, 0.1)))
  for (const z of [-6.4, 6.4]) g.add(cloth(rbox(0.3, 0.8, 1.5, shade(caseC, -0.12), { x: -w / 2 - 0.32, y: 3.4, z }, 0.1)), rbox(0.36, 2.7, 0.56, '#f3ead2', { x: -w / 2 - 0.46, y: 2.4, z }, 0.15))
  g.add(at(0.5, h, 0.3, turn(threadBook(15.4, 22, 1.3, coverC, slip), 0, 0.08, 0)), at(-0.3, h + 1.3, -0.2, turn(threadBook(15.2, 21.6, 1.2, shade(coverC, 0.05), slip), 0, -0.13, 0)))
  // 压着一柄竹书签
  g.add(tagMat(rbox(1.5, 0.2, 13, '#c9a468', { x: 1.6, y: h + 2.52, z: 2, ry: 0.5 }, 0.08), 'wood'), cloth(cappedTube([[4.6, h + 2.7, 7.4], [5.4, h + 2.75, 8.6], [5.2, h + 2.7, 9.8]], 0.12, '#b3392f', { seg: 8, radial: 5 })), cloth(rbox(0.5, 0.3, 1.7, '#b3392f', { x: 5.1, y: h + 2.52, z: 10 }, 0.12)))
  const out = turn(g, 0, PI / 2, 0)
  return at(0, 0, 0, out)
}

// ---------- 皮面烫金书：五本立着，圆背竹节、烫金签，两头各一只大理石卷涡书挡 ----------

function giltRow(p: string[]) {
  const [a, b, c, gold, stone] = p
  const g = new THREE.Group()
  /** 一本立着的书：书脊朝 +z，厚 t、高 h、深 d */
  const book = (t: number, h: number, d: number, col: string, tag: string) => {
    const o = new THREE.Group()
    const zf = d / 2
    // 书脊的圆弧：半宽 t/2，鼓出 0.9
    const arc = (k: number, n = 7): V2[] => range(n + 1).map((i): V2 => { const q = (i / n) * PI; return [Math.cos(q) * (t / 2 + k), zf - 1 + Math.sin(q) * (0.95 + k)] })
    const skin: V2[] = [[t / 2, -zf], ...arc(0), [-t / 2, -zf], [-t / 2 + 0.32, -zf], ...arc(-0.32).reverse(), [t / 2 - 0.32, -zf]]
    o.add(tagMat(outlineSlab(skin, h, col, { axis: 'y', bevel: 0.1 }), 'leather'), tagMat(rbox(t - 0.5, h - 0.7, d - 1.5, '#ecdfc0', { y: 0.35, z: -0.2 }, 0.1), 'paper'))
    const wrap = (y: number, hh: number, k: number, cc: string, m: 'leather' | 'metal') => noOutline(tagMat(outlineSlab([...arc(k), [-t / 2 + 0.05, zf - 1.6], [t / 2 - 0.05, zf - 1.6]], hh, cc, { axis: 'y', at: y, bevel: 0.05 }), m))
    for (const k of [0.14, 0.32, 0.68, 0.86]) o.add(wrap(h * k - 0.25, 0.5, 0.2, shade(col, 0.03), 'leather'), wrap(h * k - 0.55, 0.14, 0.07, gold, 'metal'), wrap(h * k + 0.41, 0.14, 0.07, gold, 'metal'))
    o.add(wrap(h * 0.52, h * 0.1, 0.08, tag, 'leather'), wrap(h * 0.55, 0.18, 0.13, gold, 'metal'), wrap(h * 0.585, 0.18, 0.13, gold, 'metal'), wrap(0.5, 0.2, 0.07, gold, 'metal'), wrap(h - 0.7, 0.2, 0.07, gold, 'metal'))
    // 书脊中段一朵小金花
    o.add(noOutline(metal(at(0, h * 0.42, zf + 0.02, ...range(4).map((i) => ball(0.24, gold, { x: Math.cos((i * PI) / 2) * 0.3, y: Math.sin((i * PI) / 2) * 0.3 }, [1, 1, 0.4], [6, 4]))))))
    return o
  }
  const spec: [number, number, number, string, string][] = [[3.2, 20, 14.4, a, c], [2.6, 18.6, 13.6, b, a], [3.4, 21, 15, c, b], [2.4, 18, 13.4, a, c], [3, 19.4, 14, b, a]]
  let x = -spec.reduce((s, q) => s + q[0], 0) / 2
  const x0 = x
  for (const [t, h, d, col, tag] of spec) {
    // 书脊大致取齐，深浅各差一点
    g.add(at(x + t / 2, 0, (15 - d) / 2, book(t - 0.06, h, d, col, tag)))
    x += t
  }
  for (const s of [-1, 1]) {
    const e = s < 0 ? x0 : x
    const out: V2[] = [[0, 0], [5.4, 0], [5.4, 1.4], ...smooth([[4.8, 1.9], [4.4, 3.4], [3.2, 6], [2.6, 9], [3.3, 11.4], [3.4, 13.4], [2, 14.8], [0, 14.9]], 20)]
    g.add(tagMat(outlineSlab(s < 0 ? out.map(([u, v]): V2 => [e - u, v]).reverse() : out.map(([u, v]): V2 => [e + u, v]), 9, stone, { bevel: 0.35, seg: 2 }), 'stone'))
    for (const k of [-1, 1]) g.add(metal(cylZ(0.95, 0.4, gold, e + s * 1.75, 13.1, k * 4.55, 20)), metal(torus(1.6, 0.16, gold, { x: e + s * 1.75, y: 13.1, z: k * 4.5 }, PI * 2, [6, 24])))
  }
  return g
}

// ---------- 青花盖杯：直筒带把的茶杯，圆弧盖、珠钮，腹部一圈缠枝莲 ----------

function lidMug(p: string[]) {
  const [ground, blue] = p
  const g = new THREE.Group()
  const outer: V2[] = [[3.1, 0], [3.2, 0.5], [3.75, 1], [4.05, 2], [4.1, 3.4], [4.1, 9.2]]
  g.add(china(lathe([[0.001, 0.4], [2.7, 0.4], [2.8, 0], ...outer, [4.0, 9.4], [3.8, 9.3], [3.75, 2.4], [3.1, 1.1], [0.001, 1]], ground, 40)))
  g.add(qinghua(outer, [0.9, 9.1], ground, blue, [{ kind: 'petals', y0: 1.05, y1: 2.8, n: 12 }, { kind: 'lotus', y0: 2.95, y1: 7.6, n: 4 }, { kind: 'fret', y0: 7.75, y1: 8.8, n: 18 }], 40))
  // 盖：盖沿盖过杯口，弧面上一圈卷草
  const lid: V2[] = [[4.45, 9.3], [4.45, 9.7], [4, 10.3], [3, 11], [1.6, 11.45], [0.9, 11.55]]
  g.add(china(lathe([[3.5, 9.2], [4.3, 9.2], ...lid, [0.001, 11.6]], ground, 40)), qinghua(lid, [9.75, 11.4], ground, blue, [{ kind: 'petals-down', y0: 9.8, y1: 11.35, n: 14 }], 40))
  g.add(china(lathe([[0.001, 11.4], ...smooth([[0.75, 11.4], [0.55, 11.9], [0.95, 12.4], [1, 12.9], [0.6, 13.4], [0.001, 13.5]], 16)], blue, 22)))
  g.add(china(cappedTube([[3.95, 7.7, 0], [5.4, 8, 0], [6.9, 7.2, 0], [7.2, 5.4, 0], [6.4, 3.7, 0], [5, 3, 0], [3.95, 2.9, 0]], 0.5, ground, { seg: 28, radial: 10 })))
  return g
}

// ---------- 描金玫瑰茶杯：撇口高足杯，花形托碟，杯腹一圈玫瑰，口沿、足圈、把手描金 ----------

function roseCup(p: string[]) {
  const [ground, rose, gold] = p
  const g = new THREE.Group()
  // 托碟
  g.add(china(lathe([[0.001, 0.5], [3.4, 0.5], [3.5, 0], [4, 0], [4.1, 0.5], [5.6, 0.9], [7.1, 1.75], [7.2, 1.95], [7.05, 2.05], [5.4, 1.3], [3.6, 0.95], [0.001, 0.95]], ground, 48)), metal(torus(7.12, 0.12, gold, { y: 1.96, rx: PI / 2 }, PI * 2, [6, 48])))
  const bloomC: Bloom = { petal: rose, deep: shade(rose, -0.12), line: shade(rose, -0.22), core: '#f0d27a' }
  g.add(paintPlate([[7, 2.1], [5.4, 1.37], [3.6, 1.02], [0.02, 1.02]], `np-rosecup-${p.join('')}`, inCm(14, (c, w, h) => {
    c.fillStyle = ground
    c.fillRect(0, 0, w, h)
    const m = w / 2
    c.strokeStyle = gold
    for (const [r, t] of [[6.5, 0.1], [3.2, 0.14]]) (c.lineWidth = t, c.beginPath(), c.arc(m, m, r, 0, PI * 2), c.stroke())
    for (const i of range(4)) {
      const a = (i / 4) * PI * 2 + PI / 4
      const q = (da: number, r: number): V2 => [m + Math.cos(a + da) * r, m + Math.sin(a + da) * r]
      for (const s of [-1, 1]) {
        leaf(c, ...q(s * 0.16, 4.9), a + s * 1.5, 1.7, '#7fa070', '#4f6b48', 0.32)
        peony(c, ...q(s * 0.36, 4.85), 0.5, bloomC, s)
        dotAt(c, ...q(s * 0.56, 4.85), 0.13, gold)
      }
      peony(c, ...q(0, 4.85), 1.02, bloomC, a)
    }
  }), 384, 48))
  // 杯
  const outer: V2[] = [[2.1, 1.1], [1.6, 1.7], [1.7, 2.1], [2.9, 2.7], [3.7, 3.7], [4, 5], [4.15, 6.1], [4.6, 7]]
  g.add(china(lathe([[0.001, 1.05], [2.1, 1.05], ...outer, [4.5, 7.12], [4.35, 7], [3.9, 6.1], [3.7, 4.8], [3.2, 3.6], [2.2, 2.8], [0.001, 2.7]], ground, 44)))
  g.add(qinghua(outer, [2.6, 6.7], ground, rose, [{ kind: 'rose', y0: 3, y1: 6, n: 5 }], 44))
  g.add(...([[4.55, 7.06, 0.12], [2.08, 1.16, 0.13], [1.68, 1.9, 0.13]] as const).map(([r, y, t]) => metal(torus(r, t, gold, { y, rx: PI / 2 }, PI * 2, [6, 40]))))
  g.add(tagMat(cyl(4, 3.9, 0.15, '#a4603a', { y: 6.05 }, 36), 'glass'))
  g.add(metal(cappedTube([[4.05, 6.1, 0], [5, 6.9, 0], [6.1, 6.6, 0], [6.3, 5.4, 0], [5.5, 4.2, 0], [4.7, 3.7, 0], [3.7, 3.8, 0]], 0.28, gold, { seg: 28, radial: 8 })), metal(ball(0.36, gold, { x: 5.95, y: 7 }, undefined, [10, 8])))
  return g
}

// ---------- 胆瓶红梅：细颈垂腹的素釉瓶，插一枝折枝红梅 ----------

function plumVase(p: string[]) {
  const [glaze, petal, twig] = p
  const g = new THREE.Group()
  g.add(china(lathe([[0.001, 0.4], [2.5, 0.4], [2.6, 0], [3.1, 0], ...smooth([[3.2, 0.5], [4.7, 2.2], [5.2, 4.6], [4.6, 7.4], [2.9, 10.2], [1.75, 13], [1.4, 16], [1.45, 19], [1.8, 20.2]], 34), [1.7, 20.36], [1.5, 20.2], [1.15, 19], [1.1, 14], [0.001, 13.6]], glaze, 40)))
  // 主枝一折一折往上，旁枝朝两边
  const main: V3[] = [[0.2, 13.8, 0], [-0.4, 20.4, 0.2], [-1.6, 25, 0.6], [0.6, 30, -0.4], [-0.6, 35.6, 0.6], [2.2, 40.4, 0], [2.8, 44, 0.4]]
  const twigs: V3[][] = [[[-1.6, 25, 0.6], [-4.4, 28, 1.6], [-5.4, 32, 1.4], [-6.7, 35, 2]], [[0.6, 30, -0.4], [4, 31.6, -1.6], [5.4, 34.6, -1.2], [7.2, 36, -2]], [[-0.4, 21.6, 0.2], [2.6, 24.6, 1.8], [5.8, 25.4, 3]], [[-0.6, 35.6, 0.6], [-3, 38.4, -1.4], [-3.6, 41.4, -2]]]
  const bent = (pts: V3[], r0: number, r1: number) => pts.slice(1).flatMap((q, i) => { const n = pts.length - 1; const [ra, rb] = [r0 + ((r1 - r0) * i) / n, r0 + ((r1 - r0) * (i + 1)) / n]; return [softRod(pts[i], q, ra, rb, twig), tagMat(ball(rb * 1.12, twig, { x: q[0], y: q[1], z: q[2] }, undefined, [7, 5]), 'wood')] })
  g.add(...bent(main, 0.62, 0.22), ...twigs.flatMap((t) => bent(t, 0.36, 0.14)))
  const bloom = (r: number) => {
    const f = new THREE.Group()
    f.add(green(taper([0, 0, -0.6], [0, 0, r * 0.5], 0.18, 0.3, shade(twig, 0.05))))
    f.add(green(bakeMeshes(range(5).map((i) => { const a = (i / 5) * PI * 2; return ball(r * 0.5, petal, { x: Math.sin(a) * r * 0.5, y: Math.cos(a) * r * 0.5, z: r * 0.22 }, [1, 1, 0.42], [7, 4]) }), petal)), green(ball(r * 0.24, '#f3d77c', { z: r * 0.42 }, [1, 1, 0.6], [7, 4])))
    return f
  }
  const put: [V3, V3, number][] = [
    [[-1.7, 25.2, 1.2], [-0.4, 0.2, 1], 1.5], [[0.9, 29.8, 0.1], [0.5, 0.1, 1], 1.35], [[-0.9, 35.6, 1], [-0.3, 0.3, 1], 1.6], [[2.4, 40.4, 0.4], [0.5, 0.3, 0.8], 1.4], [[2.8, 44.2, 0.5], [0.1, 1, 0.4], 1.1],
    [[-4.6, 28.2, 1.9], [-0.6, 0.3, 0.8], 1.4], [[-5.6, 32.2, 1.3], [-1, 0.3, -0.2], 1.3], [[-6.7, 35.2, 2], [-0.6, 0.8, 0.3], 1.15],
    [[4, 31.8, -1.9], [0.2, 0.3, -1], 1.4], [[5.6, 34.8, -1], [0.4, 0.4, 0.8], 1.45], [[7.1, 36.2, -2], [0.8, 0.6, -0.2], 1.1],
    [[2.8, 24.8, 2.1], [0.2, 0.2, 1], 1.3], [[5.7, 25.6, 3], [0.8, 0.5, 0.4], 1.15], [[-3, 38.4, -1.7], [-0.3, 0.2, -1], 1.4], [[-3.6, 41.6, -2], [-0.4, 0.9, -0.3], 1.1], [[-0.2, 32.8, -0.4], [0.1, 0.1, -1], 1.35], [[-0.6, 22.6, -0.1], [-0.3, 0.1, -1], 1.2],
  ]
  for (const [q, d, r] of put) g.add(facing(bloom(r), q, d))
  // 花苞
  for (const q of [[-2.4, 25.8, 0.9], [-6.05, 33.5, 1.8], [2.2, 30.8, -1], [6.03, 35.1, -1.48], [1, 38.4, 0.4], [4.2, 25, 2.6], [-2, 37, -0.5], [2.6, 42.4, 0.1]] as V3[]) g.add(green(ball(0.52, shade(petal, -0.06), { x: q[0], y: q[1], z: q[2] }, [1, 1.15, 1], [8, 6])))
  return g
}
const softRod = (a: V3, b: V3, ra: number, rb: number, c: string) => tagMat(taper(a, b, ra, rb, c), 'wood')
/** 一头粗一头细的短枝 */
function taper(a: V3, b: V3, ra: number, rb: number, c: string) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const m = cyl(rb, ra, d.length(), c, {}, 7)
  const g = at(...a, m)
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
  return g
}

// ---------- 搪瓷壶野花：翻嘴搪瓷壶，深色包边，插着雏菊、薰衣草和麦穗 ----------

function enamelJug(p: string[]) {
  const [body, trim, petal] = p
  const g = new THREE.Group()
  const prof: V2[] = [[0.001, 0.2], [4.3, 0.2], [4.4, 0], [4.7, 0.2], ...smooth([[4.8, 0.8], [5, 4], [4.6, 8], [3.9, 11.4], [3.8, 13], [4.4, 15.4]], 14), [4.2, 15.5], [3.6, 13], [3.7, 11.4], [4.4, 8], [4.7, 4], [4.5, 0.9], [0.001, 0.7]]
  // 壶嘴：口沿朝 +x 那一段往外、往上翻
  const lip = (x: number, y: number, z: number): V3 => {
    const r = Math.hypot(x, z)
    if (y < 11 || r < 0.1) return [x, y, z]
    const k = Math.max(0, x / r) ** 6 * ((y - 11) / 4.4) ** 1.6
    return [x + k * 2.1, y + k * 0.9, z * (1 - k * 0.35)]
  }
  const jug = lathe(prof, body, 34)
  const pos = jug.geometry.getAttribute('position')
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...lip(pos.getX(i), pos.getY(i), pos.getZ(i)))
  jug.geometry.computeVertexNormals()
  g.add(china(jug), china(tube(range(36).map((i): V3 => { const a = (i / 36) * PI * 2; return lip(Math.cos(a) * 4.32, 15.45, Math.sin(a) * 4.32) }), 0.24, trim, { seg: 48, radial: 5, closed: true })), china(torus(4.62, 0.2, trim, { y: 0.3, rx: PI / 2 }, PI * 2, [6, 40])))
  g.add(china(cappedTube([[-3.85, 13.4, 0], [-5.6, 14, 0], [-7.3, 12.8, 0], [-7.6, 9.8, 0], [-6.4, 6.6, 0], [-4.7, 5.2, 0]], 0.42, trim, { seg: 24, radial: 8, capSeg: [8, 6] })))
  const stalk = (x: number, z: number, X: number, Y: number, Z: number, c = '#6f8f5a') => green(tube([[x * 0.8, 0.6, z * 0.8], [x * 1.1, 15.6, z * 1.1], [(x * 1.1 + X) / 2 + X * 0.12, (15.6 + Y) / 2, (z * 1.1 + Z) / 2 + Z * 0.12], [X, Y, Z]], 0.17, c, { seg: 10, radial: 4 }))
  // 雏菊
  const daisy = (r: number) => at(0, 0, 0, green(bakeMeshes(range(10).map((i) => { const a = (i / 10) * PI * 2; const m = ball(r * 0.5, petal, { x: Math.sin(a) * r * 0.6, y: Math.cos(a) * r * 0.6 }, [0.4, 0.95, 0.2], [6, 4]); m.rotation.z = -a; return m }), petal)), green(ball(r * 0.34, '#e8b23f', { z: 0.12 }, [1, 1, 0.6], [9, 5])))
  for (const [x, z, X, Y, Z, r] of [[0.6, 1.4, 1.4, 25.4, 4.6, 2.3], [-1.6, 0.6, -4.6, 26.6, 3, 2.1], [1.4, -1, 4.8, 28, -1.6, 2.2], [-0.8, -1.6, -2.2, 29.6, -3.4, 2.1], [0.2, 0.2, 0.2, 31.8, 0.8, 2.2], [1.8, 0.8, 6, 22.6, 2.4, 1.9], [-1.8, -0.8, -6, 23, -2, 1.9]]) {
    g.add(stalk(x, z, X, Y, Z), facing(daisy(r), [X, Y, Z], [X * 0.22, 0.55, Z * 0.22 + 0.12]))
  }
  // 薰衣草：一节节小花；麦穗：对生的籽
  for (const [x, z, X, Y, Z] of [[1, 0, 3.4, 31, 3], [-1, 1, -2.4, 32.6, 2.6], [0.4, -1.4, 2, 33.4, -2.8], [-1.6, -0.2, -5.4, 30, 0.4]]) {
    const d = new THREE.Vector3(X - x * 1.1, Y - 15.6, Z - z * 1.1).normalize()
    g.add(stalk(x, z, X, Y, Z, '#7d9468'), green(bakeMeshes(range(6).flatMap((i) => range(3).map((k) => { const a = (k / 3) * PI * 2 + i; const t = 0.4 - i * 0.7; const q = 0.42 * (0.55 + i * 0.09); return ball(0.42, '#8f7fb8', { x: X + d.x * t + Math.cos(a) * q, y: Y + d.y * t, z: Z + d.z * t + Math.sin(a) * q }, [1, 1.1, 1], [6, 4]) })), '#8f7fb8')))
  }
  for (const [x, z, X, Y, Z] of [[1.6, -0.4, 6.2, 27, 0.8], [-1.2, 1.2, -5.6, 27.4, -3.4], [0, 1.6, -1, 28, 5.4]]) {
    const d = new THREE.Vector3(X - x * 1.1, Y - 15.6, Z - z * 1.1).normalize()
    g.add(stalk(x, z, X, Y, Z, '#c2a25e'), green(bakeMeshes(range(6).flatMap((i) => [-1, 1].map((s) => ball(0.42, '#d6b264', { x: X + d.x * (0.6 - i * 0.7) + s * 0.34, y: Y + d.y * (0.6 - i * 0.7), z: Z + d.z * (0.6 - i * 0.7) }, [0.8, 1.35, 0.8], [6, 4]))), '#d6b264')))
  }
  // 壶口里垫的苔藓，花茎和叶子都插在上面；一圈叶子遮住茎的根部
  g.add(green(cyl(3.65, 3.6, 0.9, '#5f7a4c', { y: 13.5 }, 28)))
  for (const i of range(9)) {
    const a = (i / 9) * PI * 2 + 0.2
    const l = outlineSlab([[0, 0], ...smooth([[0.7, 1.2], [0.95, 2.8], [0.5, 4.4], [0, 5.4]], 8), ...smooth([[0, 5.4], [-0.5, 4.4], [-0.95, 2.8], [-0.7, 1.2]], 8).slice(1)], 0.16, i % 2 ? '#7c9b62' : '#668752', { bevel: 0.04 })
    const o = at(Math.sin(a) * 1.8, 14.2, Math.cos(a) * 1.8, turn(green(l), 0.75, 0, 0))
    o.rotation.y = a
    g.add(o)
  }
  return g
}

// ---------- 布老虎：黄布缝的胖身子、大脑袋，补花的圆眼、王字、獠牙，屁股上翘一条尾巴 ----------

function clothTiger(p: string[]) {
  const [body, red, teal] = p
  const g = new THREE.Group()
  const ink = '#3b2c2a'
  const cream = '#f6ecd6'
  type E = { c: V3; r: V3 }
  const torso: E = { c: [0, 11.4, -1.8], r: [9.6, 7.8, 9.6] }
  const head: E = { c: [0, 17.4, 7], r: [12.8, 9.8, 7.8] }
  const blob = (e: E, col: string) => cloth(ball(10, col, { x: e.c[0], y: e.c[1], z: e.c[2] }, [e.r[0] / 10, e.r[1] / 10, e.r[2] / 10], [28, 18]))
  g.add(blob(torso, body), blob(head, body))
  /** 补花：贴在椭球面上朝外；从正前方（axis 'z'）按 (u, v) 找到面上的点，axis 'x' / 'y' 同理 */
  const on = (e: E, axis: 0 | 1 | 2, sign: number, u: number, v: number, part: THREE.Object3D, lift = 0) => {
    const [i, j] = ([[2, 1], [0, 2], [0, 1]] as const)[axis]
    const q: V3 = [0, 0, 0]
    q[i] = u
    q[j] = v
    q[axis] = sign * Math.sqrt(Math.max(0, 1 - (u / e.r[i]) ** 2 - (v / e.r[j]) ** 2)) * e.r[axis]
    const n: V3 = [q[0] / e.r[0] ** 2, q[1] / e.r[1] ** 2, q[2] / e.r[2] ** 2]
    const l = Math.hypot(...n)
    return facing(part, [e.c[0] + q[0] + (n[0] / l) * lift, e.c[1] + q[1] + (n[1] / l) * lift, e.c[2] + q[2] + (n[2] / l) * lift], n)
  }
  const disc = (r: number, col: string, sx = 1, sy = 1, t = 0.5) => cloth(ball(r, col, {}, [sx, sy, t / r], r > 1.9 || (r > 1 && sx === sy) ? [16, 6] : [11, 5]))
  // 腿：四只圆墩，脚掌一圈红布
  for (const sx of [-1, 1]) for (const z of [4.8, -7.6]) {
    g.add(cloth(softLoft([[3, 3.3, 0, 2.2], [3.6, 4, 0.7, 2.2], [3.7, 4, 3, 2.2], [3.5, 3.8, 9.6, 2.2]], body, { bottom: true, top: true, seg: 20 })).translateX(sx * 5.6).translateZ(z), cloth(softLoft([[3.66, 4.06, 0.9, 2.2], [3.86, 4.2, 1.3, 2.2], [3.86, 4.2, 2.5, 2.2], [3.66, 3.98, 2.9, 2.2]], red, { seg: 20 })).translateX(sx * 5.6).translateZ(z))
    if (z > 0) for (const k of [-1.2, 0, 1.2]) g.add(cloth(rbox(0.35, 1.9, 0.4, ink, { x: sx * 5.6 + k, y: 0.6, z: z + 4 - Math.abs(k) * 0.14 }, 0.12)))
  }
  // 眼：绿、白、黑三层圆补花；眉毛
  for (const s of [-1, 1]) {
    g.add(on(head, 2, 1, s * 4.9, 1.2, at(0, 0, 0, disc(2.7, teal), at(0, 0, 0.24, disc(2.05, cream)), at(s * -0.2, 0, 0.5, disc(1.25, ink)), at(s * -0.55, 0.45, 0.82, disc(0.42, cream, 1, 1, 0.25)))))
    g.add(on(head, 2, 1, s * 5.3, 4.8, turn(disc(2.2, red, 1, 0.36), 0, 0, s * 0.32)))
    // 腮上三道花纹、胡须
    for (const [i, v] of [-0.6, -2.4, -4.2].entries()) g.add(on(head, 2, 1, s * (9.7 - i * 0.6), v, turn(disc(1.5, i % 2 ? red : ink, 1, 0.3), 0, 0, s * (0.3 - i * 0.3))))
    // 耳：红里子，尖上一颗绒球
    const ear = at(s * 8.6, 24.4, 5.4, cloth(ball(3.4, body, {}, [1, 1.1, 0.5], [18, 11])), cloth(ball(2.2, red, { z: 1 }, [1, 1.1, 0.42], [14, 8])), cloth(ball(1.05, teal, { y: 3.8 }, undefined, [12, 8])))
    ear.rotation.z = -s * 0.45
    g.add(ear)
  }
  // 额上的王字
  const bar = (w: number, y: number) => on(head, 2, 1, 0, y, disc(w, ink, 1, 0.5 / w, 0.45))
  g.add(bar(2, 7.4), bar(1.6, 6), bar(2, 4.6), on(head, 2, 1, 0, 6, disc(1.7, ink, 0.3, 1, 0.42)))
  // 鼻、嘴：红布大嘴，一排白牙、两颗獠牙
  g.add(on(head, 2, 1, 0, -0.4, disc(1.75, ink, 1, 0.72, 0.9)), on(head, 2, 1, 0, 1.4, disc(0.6, cream, 1, 2.6, 0.45)))
  g.add(on(head, 2, 1, 0, -4.1, at(0, 0, 0, disc(4.4, red, 1, 0.5, 0.6), at(0, 0, 0.26, disc(3.5, shade(red, -0.12), 1, 0.4, 0.5)), ...range(5).map((i) => cloth(rbox(0.85, 0.8, 0.4, cream, { x: (i - 2) * 1.05, y: 0.25, z: 0.45 - Math.abs(i - 2) * 0.05 }, 0.12))), ...[-1, 1].map((s) => cloth(cyl(0.45, 0.08, 1.4, cream, { x: s * 2.55, y: -0.95, z: 0.32 }, 10))))))
  // 项圈和铜铃
  const ringPts = range(28).map((i): V3 => { const a = (i / 28) * PI * 2; return [Math.cos(a) * 9.1, 12.4 + Math.sin(a) * 7.3, 1.2 + Math.sin(a) * 0.5] })
  g.add(cloth(tube(ringPts, 0.75, red, { seg: 44, radial: 6, closed: true })))
  // 身上的补花：背脊一道、两侧团花和虎斑
  for (const [i, z] of [-7.2, -4, -0.8].entries()) g.add(on(torso, 1, 1, 0, z + 0.4, disc(1.5, [red, teal, red][i], 1.6, 0.62, 0.5)))
  for (const s of [-1, 1]) {
    const flower = at(0, 0, 0, ...range(6).map((i) => at(Math.cos((i / 6) * PI * 2) * 1.35, Math.sin((i / 6) * PI * 2) * 1.35, 0, disc(0.85, red, 1, 1, 0.5))), at(0, 0, 0.14, disc(0.95, teal, 1, 1, 0.55)))
    g.add(on(torso, 0, s, -2.4, 1.2, flower))
    for (const [u, v, r] of [[-6.6, 2.6, 0.25], [-7, -1.4, 0.05]]) g.add(on(torso, 0, s, u, v, turn(disc(1.8, ink, 0.28, 1, 0.45), 0, 0, r)))
  }
  // 尾巴：从臀部翘上来，一节节红圈，尾尖绒球
  const tail: V3[] = [[0, 13, -9.8], [0, 13.6, -11.8], [0, 17.2, -13.1], [0.6, 21.4, -12.1], [1.4, 24.2, -10.6]]
  g.add(cloth(tube(tail, 1.25, body, { seg: 22, radial: 9 })), cloth(ball(2, red, { x: 1.5, y: 24.9, z: -10 }, undefined, [16, 12])))
  const curve = new THREE.CatmullRomCurve3(tail.map((q) => new THREE.Vector3(...q)))
  for (const t of [0.4, 0.62, 0.82]) { const [q, d] = [curve.getPointAt(t), curve.getTangentAt(t)]; g.add(facing(cloth(torus(1.2, 0.34, ink, {}, PI * 2, [6, 20])), [q.x, q.y, q.z], [d.x, d.y, d.z])) }
  return g
}

// ---------- 高足盘佛手石榴：清供的果盘，青釉高足盘里一只佛手、三只石榴 ----------

function handCitron(p: string[]) {
  const [glaze, citron, pome] = p
  const g = new THREE.Group()
  g.add(china(lathe([[0.001, 0.6], [3.6, 0.6], [3.9, 0], [4.8, 0], [4.7, 0.6], [3.4, 1.4], [2.2, 3], [2, 4.6], [2.6, 5.8], [6, 6.6], [9.6, 7.8], [11.6, 9.4], [11.9, 10.2], [11.6, 10.4], [11.2, 9.8], [9.2, 8.5], [5.6, 7.4], [0.001, 7.1]], glaze, 48)), china(torus(2.15, 0.28, shade(glaze, -0.06), { y: 3.8, rx: PI / 2 }, PI * 2, [8, 30])))
  // 佛手：下面一只圆柄，上面十来根指头先并拢再散开、指尖往里弯
  const f = at(-3.8, 7.3, 0.6)
  f.add(green(softLoft([[1, 1, 0, 2], [2.4, 2.2, 0.9, 2], [3.4, 3.1, 2.8, 2], [3.5, 3.2, 4.6, 2], [2.8, 2.6, 6, 2], [1.4, 1.3, 6.8, 2]], citron, { bottom: true, top: true, seg: 24 })))
  for (const [i, [a, r, h]] of ([[0.2, 3, 11.4], [0.95, 3.4, 10.2], [1.7, 3, 12], [2.5, 3.3, 10.6], [3.3, 3, 11.8], [4.1, 3.4, 10], [4.9, 3.1, 11.6], [5.6, 3.4, 10.4], [0.6, 1.3, 12.8], [2.8, 1.3, 12.6], [4.8, 1.2, 13]] as V3[]).entries()) {
    const [c, s] = [Math.cos(a), Math.sin(a)]
    f.add(green(cappedTube([[c * r * 0.45, 3.4, s * r * 0.45], [c * r * 0.86, 5.8, s * r * 0.86], [c * r * 1.14, h * 0.74, s * r * 1.14], [c * r * 0.92, h, s * r * 0.92]], 0.88 - (i % 3) * 0.08, i % 2 ? citron : shade(citron, -0.03), { seg: 10, radial: 8, capSeg: [8, 6] })))
  }
  f.rotation.set(0.12, 0, 0.2)
  g.add(f)
  // 石榴：圆果带六瓣的萼口；一只裂开露籽
  const pom = (r: number, split: boolean) => {
    const o = at(0, 0, 0, green(ball(r, pome, {}, [1, 0.94, 1], [26, 18])), green(cyl(r * 0.24, r * 0.32, r * 0.42, shade(pome, -0.05), { y: r * 0.82 }, 12)))
    for (const i of range(6)) { const a = (i / 6) * PI * 2; o.add(green(rod3([Math.cos(a) * r * 0.2, r * 1.18, Math.sin(a) * r * 0.2], [Math.cos(a) * r * 0.4, r * 1.5, Math.sin(a) * r * 0.4], r * 0.09, shade(pome, -0.05), 6))) }
    if (split) o.add(facing(at(0, 0, 0, green(ball(r * 0.5, '#f1dcb4', {}, [0.62, 1.1, 0.24], [16, 10])), green(bakeMeshes(range(11).map((i) => ball(r * 0.13, '#b3203a', { x: ((i % 3) - 1) * r * 0.18, y: (Math.floor(i / 3) - 1.5) * r * 0.24 + (i % 3 === 1 ? 0.12 : 0), z: r * 0.11 }, undefined, [7, 5])), '#b3203a'))), [0, r * 0.14, r * 0.93], [0, 0.12, 1]))
    return o
  }
  g.add(at(4.4, 10.75, 3.2, turn(pom(3.4, true), -0.1, 0.35, -0.3)), at(4.6, 10.6, -3.8, turn(pom(3.2, false), -0.5, 0, -0.25)), at(-0.4, 10.5, -5.9, turn(pom(2.5, false), -0.4, 0, 0.3)))
  // 垫在盘里的两片叶子，贴着盘面往外
  for (const a of [-0.12, -2.55]) {
    const l = green(outlineSlab([[0, 0], ...smooth([[0.8, 1], [1, 2.1], [0.5, 3.2], [0, 3.9]], 8), ...smooth([[0, 3.9], [-0.5, 3.2], [-1, 2.1], [-0.8, 1]], 8).slice(1)], 0.18, '#6d8f5a', { bevel: 0.05 }))
    const o = at(Math.sin(a) * 5.4, 7.44, Math.cos(a) * 5.4, turn(l, 1.27, 0, 0))
    o.rotation.y = a
    g.add(o)
  }
  return g
}

// ---------- 描金瓷筒马桶刷：带圈足的瓷筒画一圈玫瑰，黄铜长柄、瓷球柄头 ----------

function porcelainBrush(p: string[]) {
  const [ground, rose, brass] = p
  const g = new THREE.Group()
  const outer: V2[] = [[4.3, 0], [4.4, 0.6], [3.7, 1.2], ...smooth([[3.8, 2], [4.2, 4.4], [4.3, 8], [4.2, 11.4], [4, 13.4], [4.2, 14.4]], 16)]
  g.add(china(lathe([[0.001, 0.4], [3.9, 0.4], [4, 0], ...outer, [4.05, 14.6], [3.85, 14.4], [3.7, 13.4], [3.9, 11], [3.9, 5], [3.4, 2], [0.001, 1.6]], ground, 40)), qinghua(outer, [2, 13.2], ground, rose, [{ kind: 'rose', y0: 4.2, y1: 10.6, n: 4 }], 40))
  for (const [r, y] of [[4.42, 0.55], [3.78, 1.35], [4.1, 14.45]]) g.add(metal(torus(r, 0.16, brass, { y, rx: PI / 2 }, PI * 2, [6, 40])))
  // 盖着口的铜碗、柄、瓷球头
  g.add(metal(lathe([[0.4, 14.1], [3.95, 14.3], [4.05, 14.7], [3.2, 15.6], [1.4, 16.4], [0.7, 17.4], [0.4, 17.4]], brass, 36)), metal(cyl(0.45, 0.45, 32, brass, { y: 4 }, 12)), metal(torus(0.62, 0.22, brass, { y: 24, rx: PI / 2 }, PI * 2, [6, 16])))
  g.add(tagMat(ball(2.8, '#f4f1ea', { y: 4.5 }, [1, 1.1, 1], [18, 12]), 'plastic'))
  g.add(metal(lathe([[0.45, 34], [0.9, 34.6], [0.7, 35.4], [1.1, 36], [0.001, 36.2]], brass, 18)), china(ball(1.55, ground, { y: 37.2 }, [1, 0.95, 1], [20, 14])), metal(ball(0.36, brass, { y: 38.7 }, undefined, [10, 8])))
  return g
}

// ---------- 台阶刀座：拼板橡木块前低后高，铁箍包腰，后排大刀、前排四把牛排刀，铆钉木柄 ----------

function stepBlock(p: string[]) {
  const [wood, iron, grip] = p
  const g = new THREE.Group()
  const W = 12.6
  const [zf, zm, zb] = [10.4, 1.6, -10.4]
  // 三条木料拼成，中间那条深一点
  for (const [i, x] of [-4.2, 0, 4.2].entries()) for (const [z0, z1, h] of [[zb, zm, 21], [zm - 0.2, zf, 12]]) g.add(tagMat(rbox(W / 3, h, z1 - z0, i === 1 ? shade(wood, -0.07) : wood, { x, y: 1, z: (z0 + z1) / 2 }, 0.45), 'wood'))
  for (const sx of [-1, 1]) for (const z of [-8.4, 8.4]) g.add(puck(1.1, 1.3, '#3f3d3c', { x: sx * 4.6, z }))
  const strap = (y: number, h: number, z0: number, z1: number) => metal(outlineSlab(cornerRing(W + 0.5, z1 - z0 + 0.5, 0.5, 0, (z0 + z1) / 2, 4), h, iron, { axis: 'y', at: y, bevel: 0.08, holes: [cornerRing(W - 0.2, z1 - z0 - 0.2, 0.3, 0, (z0 + z1) / 2, 4)] }))
  g.add(strap(3.4, 1.7, zb, zf), strap(17, 1.7, zb, zm))
  for (const [y, z] of [[4.25, zf], [17.85, zm]]) for (const x of [-4.6, 4.6]) g.add(metal(ball(0.5, shade(iron, 0.14), { x, y, z: z + 0.3 }, [1, 1, 0.6], [10, 8])))
  for (const y of [4.25, 17.85]) for (const x of [-4.6, 4.6]) g.add(metal(ball(0.5, shade(iron, 0.14), { x, y, z: zb - 0.3 }, [1, 1, 0.6], [10, 8])))
  /** 刀：插槽口的深色缝、铁护手、一段弧形的木柄加铆钉；宽边沿 z */
  const knife = (x: number, z: number, y: number, len: number, w: number, n: number) => {
    const k = at(x, y, z)
    k.add(rbox(0.62, 0.16, w * 1.5, '#2e2927', { y: -0.02 }, 0.05), metal(rbox(0.4, 1.5, w * 0.86, '#c6cacf', { y: -0.4 }, 0.1)), metal(rbox(1.15, 0.7, w * 0.98, '#b4b9bf', { y: 0.9 }, 0.2)))
    const half: V2[] = [[w * 0.42, 1.5], ...smooth([[w * 0.46, 1.6], [w * 0.36, len * 0.35], [w * 0.4, len * 0.65], [w * 0.56, len * 0.92], [w * 0.4, len]], 14)]
    const back: V2[] = smooth([[-w * 0.3, len], [-w * 0.48, len * 0.9], [-w * 0.42, len * 0.6], [-w * 0.46, 1.6]], 10)
    k.add(turn(at(0, 0, 0, tagMat(outlineSlab([...half, ...back, [-w * 0.42, 1.5]], 1.35, grip, { bevel: 0.3, seg: 2 }), 'wood'), ...range(n).flatMap((i) => { const y1 = 1.5 + ((i + 0.6) * (len - 2)) / n; return [metal(cylZ(0.26, 1.56, '#cfd3d7', -w * 0.02, y1, 0, 10))] })), 0, PI / 2, 0))
    return k
  }
  for (const [x, z, len, w] of [[-4.2, -7, 12, 2.7], [0, -7, 11.4, 2.5], [4.2, -7, 11, 2.3], [-4.2, -2.2, 10.4, 2.1], [4.2, -2.2, 9.6, 1.9]]) g.add(knife(x, z, 22, len, w, 3))
  for (const i of range(4)) g.add(knife((i - 1.5) * 2.9, 6.2, 13, 8.6, 1.7, 2))
  // 磨刀棒：圆柄带吊环
  g.add(at(0, 22, -2.2, metal(cyl(0.45, 0.45, 2, '#b4b9bf', { y: -0.5 }, 12)), metal(cyl(1, 1, 0.5, '#b4b9bf', { y: 1.2 }, 18)), tagMat(lathe([[0.001, 1.6], [0.75, 1.6], [0.9, 3.4], [0.72, 6.6], [0.95, 9], [0.7, 9.8], [0.001, 10]], grip, 18), 'wood'), metal(torus(0.7, 0.14, iron, { y: 10.4 }, PI * 2, [6, 18]))))
  return g
}

// ---------- 人字纹棉织地垫：本色棉线织的人字纹，两头几道色条，流苏打结 ----------

function herringMat(p: string[]) {
  const [ground, stripe, thin] = p
  const g = new THREE.Group()
  const slabM = cloth(rbox(56, 1.2, 40, ground, {}, 0.5))
  slabM.castShadow = false
  g.add(slabM, cloth(paintPanel(55, 39, `np-herring-${p.join('')}`, inCm(55, (c, w, h) => {
    c.fillStyle = ground
    c.fillRect(0, 0, w, h)
    // 人字纹：一列往上斜一列往下斜
    c.strokeStyle = shade(ground, -0.09)
    c.lineWidth = 0.32
    const col = 2.75
    for (const i of range(20)) for (let y = -2; y < h + 3; y += 1.05) {
      c.beginPath()
      c.moveTo(i * col, y + (i % 2 ? 1.5 : 0))
      c.lineTo((i + 1) * col, y + (i % 2 ? 0 : 1.5))
      c.stroke()
    }
    for (const s of [0, 1]) {
      const X = (x: number, t: number) => (s ? w - x - t : x)
      for (const [x, t, k] of [[4, 0.6, thin], [5.6, 3.6, stripe], [10.2, 0.6, thin], [12, 1.4, stripe]] as [number, number, string][]) {
        c.fillStyle = k
        c.fillRect(X(x, t), 0, t, h)
        c.fillStyle = shade(k, 0.08)
        for (let y = 0; y < h; y += 0.9) c.fillRect(X(x, t), y, t, 0.32)
      }
    }
  }), { y: 1.3, z: 19.5, rx: -PI / 2 })))
  // 流苏：一束束打结的棉线
  const n = 14
  for (const s of [-1, 1]) {
    const knots = bakeMeshes(range(n).map((i) => ball(0.62, ground, { x: s * 28.4, y: 0.62, z: ((i + 0.5) / n - 0.5) * 38.4 }, [1, 0.9, 1], [8, 6])), ground)
    const ends = bakeMeshes(range(n).flatMap((i) => [-1, 0, 1].map((k) => rod3([s * 28.6, 0.45, ((i + 0.5) / n - 0.5) * 38.4 + k * 0.2], [s * (30.6 + (k ? 0 : 0.3)), 0.3, ((i + 0.5) / n - 0.5) * 38.4 + k * 0.62], 0.22, ground, 5))), shade(ground, -0.03))
    g.add(cloth(knots), cloth(noOutline(ends)))
  }
  return g
}

// ---------- 海棠形漆盘：四瓣海棠口的漆盘，盘心嵌螺钿折枝梅，搁着钥匙和一枚玉佩 ----------

/** 海棠口：长短轴 rx、ry 的四瓣轮廓 */
const crabapple = (rx: number, ry: number, n = 72): V2[] => range(n).map((i): V2 => { const a = (i / n) * PI * 2; const k = 0.88 + 0.12 * Math.abs(Math.sin(a * 2)) ** 0.7; return [Math.cos(a) * rx * k, Math.sin(a) * ry * k] })
function lacquerTray(p: string[]) {
  const [lacquer, pearl, jade] = p
  const g = new THREE.Group()
  const [rx, ry] = [10.6, 7.4]
  const inner = shade(lacquer, 0.03)
  g.add(outlineSlab(crabapple(rx - 1.8, ry - 1.8), 0.6, shade(lacquer, -0.05), { axis: 'y', bevel: 0.1 }), outlineSlab(crabapple(rx - 0.4, ry - 0.4), 0.5, inner, { axis: 'y', at: 0.5, bevel: 0.15 }))
  g.add(outlineSlab(crabapple(rx, ry), 1.5, lacquer, { axis: 'y', at: 0.7, bevel: 0.25, seg: 2, holes: [crabapple(rx - 0.75, ry - 0.75)] }))
  g.add(metal(outlineSlab(crabapple(rx - 0.16, ry - 0.16), 0.16, '#c9a35a', { axis: 'y', at: 2.1, bevel: 0.04, holes: [crabapple(rx - 0.56, ry - 0.56)] })))
  // 盘心的画：裁成海棠形
  const art = paintPanel(18.6, 12.2, `np-lacquer-${p.join('')}`, inCm(18.6, (c, w, h) => {
    c.fillStyle = inner
    c.fillRect(0, 0, w, h)
    const b: Bloom = { petal: pearl, deep: shade(pearl, -0.1), line: inner, core: '#d9b45a' }
    bough(c, [[2.4, 9.6], [5.4, 8], [8, 8.4], [11, 5.8], [15.6, 4]], 0.42, 0.14, shade(pearl, -0.14))
    bough(c, [[5.4, 8], [6.4, 5.2], [8.6, 3]], 0.26, 0.12, shade(pearl, -0.14))
    bough(c, [[11, 5.8], [13, 7.8], [14.6, 8.2]], 0.24, 0.12, shade(pearl, -0.14))
    for (const [x, y, r, a] of [[5.2, 7.6, 1.15, 0], [8.4, 8, 1, 0.5], [11, 5.6, 1.25, 1], [6.5, 4.9, 0.95, 0.3], [13.6, 7.9, 0.95, 2], [14, 4.6, 0.85, 1.4]]) plum(c, x, y, r, b, a)
    for (const [x, y] of [[8.7, 3], [15.7, 3.9], [14.8, 8.3], [3.4, 9.2], [7.4, 4]]) dotAt(c, x, y, 0.32, pearl)
  }), { y: 1.04, z: 6.1, rx: -PI / 2 })
  // 画幅的四角会伸出海棠形：换成同形的片，贴图按原画幅投影
  const poly = new THREE.ShapeGeometry(new THREE.Shape(crabapple(9.3, 6.1).map(([x, y]) => new THREE.Vector2(x, y))), 1).translate(0, 6.1, 0)
  const [ps, uv] = [poly.getAttribute('position'), poly.getAttribute('uv')]
  for (let i = 0; i < ps.count; i++) uv.setXY(i, ps.getX(i) / 18.6 + 0.5, ps.getY(i) / 12.2)
  art.geometry = poly
  g.add(tagMat(art, 'plastic'))
  // 钥匙：两把串在铜圈上
  const keys = at(-5.6, 1.06, -0.6, metal(torus(1.3, 0.16, '#c9a35a', { y: 0.34, rx: PI / 2 }, PI * 2, [6, 24])))
  for (const [a, c, y] of [[0.05, '#c9a35a', 0.02], [0.62, '#b9bec4', 0.3]] as [number, string, number][]) {
    const k = at(Math.cos(a) * 1.3, y, Math.sin(a) * 1.3, metal(outlineSlab(ellipseRing(1.25, 1.05, 1.05, 0, 20), 0.28, c, { axis: 'y', bevel: 0.06, holes: [ellipseRing(0.42, 0.42, 0.42, 0, 12)] })), metal(outlineSlab([[2.1, -0.28], [5, -0.28], [5.3, 0], [5, 0.28], [4.6, 0.28], [4.6, 0.8], [4.1, 0.8], [4.1, 0.5], [3.7, 0.5], [3.7, 0.75], [3.2, 0.75], [3.2, 0.28], [2.1, 0.28]], 0.28, c, { axis: 'y', bevel: 0.05 })))
    k.rotation.y = -a
    keys.add(k)
  }
  g.add(keys)
  // 玉佩：平安扣，红绳结加穗子
  g.add(tagMat(at(4.6, 1.06, 0.4, lathe([[0.55, 0.1], [0.9, 0], [1.6, 0], [1.9, 0.3], [1.6, 0.62], [0.9, 0.62], [0.55, 0.5], [0.55, 0.1]], jade, 32)), 'stone'))
  const cord = '#a8322c'
  g.add(cloth(cappedTube([[4.6, 1.5, 0.2], [4.6, 1.8, -1.2], [4.4, 1.36, -2.3], [3.6, 1.3, -3], [2.6, 1.3, -2.8]], 0.16, cord, { seg: 20, radial: 6 })), cloth(ball(0.42, cord, { x: 2.4, y: 1.45, z: -2.75 }, undefined, [10, 8])), cloth(bakeMeshes(range(5).map((i) => rod3([2.3, 1.36, -2.75], [-0.2 + Math.abs(i - 2) * 0.1, 1.2, -2.5 + (i - 2) * 0.32], 0.14, cord, 5)), cord)))
  return g
}

// ---------- 配色 ----------

const HAN_PALS: Pal[] = [
  ['chinese', ['#34507c', '#46658c', '#f1e6cc']],
  ['chinese', ['#8c3a32', '#3f5a80', '#f1e6cc']],
  ['chinese', ['#4f6658', '#b0844f', '#f3e8d0']],
  ['japanese', ['#5a5a6a', J.ai, J.washi]],
]
const GILT_PALS: Pal[] = [
  ['classic', ['#6e2a2c', '#2f4a40', '#8a5a34', '#d2ab5a', '#efe9df']],
  ['classic', ['#2f4060', '#6e2a2c', '#4a3428', '#d2ab5a', '#4f5a55']],
  ['farmhouse', ['#7a5236', '#4f6650', '#8f4a3c', '#c9a35a', '#d9d2c4']],
]
const QH_PALS: Pal[] = [
  ['chinese', ['#f3f4ef', '#2f55a0']],
  ['chinese', ['#f5f0e4', '#b23a2c']],
  ['chinese', ['#eef1e8', '#3f7a68']],
]
const ROSE_PALS: Pal[] = [
  ['classic', ['#fbf6ec', '#d4687c', '#d2a94e']],
  ['classic', ['#f3efe2', '#5a7fb4', '#d2a94e']],
  ['farmhouse', ['#f8f1e2', '#c9705e', '#b98f4e']],
]
const PLUM_PALS: Pal[] = [
  ['chinese', [CN.celadon, '#cf3f4a', '#5a4238']],
  ['chinese', ['#f3f1e8', '#d8506a', '#4f3a32']],
  ['chinese', ['#7a3038', '#f6ece0', '#5a4238']],
  ['japanese', ['#4a5a6a', '#e58a9c', '#54423a']],
]
const JUG_PALS: Pal[] = [
  ['farmhouse', ['#f7f3e8', '#33507a', '#ffffff']],
  ['farmhouse', ['#a9bcb4', '#3f4a48', '#fff7e0']],
  ['farmhouse', ['#f7f3e8', '#a5403a', '#ffffff']],
  ['nordic', [N.white, '#5a6068', '#ffffff']],
]
const TIGER_PALS: Pal[] = [
  ['chinese', ['#f0b53c', '#cf3a32', '#3f8f7a']],
  ['chinese', ['#d8453a', '#f0b53c', '#3a7f8f']],
  ['chinese', ['#f2e2bf', '#c93f38', '#3f6fa0']],
]
const FRUIT_PALS: Pal[] = [
  ['chinese', [CN.celadon, '#f0be3e', '#c8443c']],
  ['chinese', ['#8c2f2c', '#f0be3e', '#d2604a']],
  ['chinese', ['#f3f1e8', '#ecb636', '#b83a3a']],
]
const BLOCK_PALS: Pal[] = [
  ['farmhouse', [F.oak, F.iron, '#5e4030']],
  ['farmhouse', ['#a57a52', '#3a3a3c', '#e9dfca']],
  ['industrial', ['#8a6446', '#45474b', '#3a3230']],
]
const HERRING_PALS: Pal[] = [
  ['farmhouse', ['#efe6d2', '#6f8aa0', '#8f4f42']],
  ['farmhouse', ['#efe6d2', '#a5564a', '#4f5f72']],
  ['farmhouse', ['#ece4d0', '#7f9474', '#b08a4e']],
  ['nordic', ['#efece2', '#9aa39c', '#5f6a70']],
]
const LACQUER_PALS: Pal[] = [
  ['chinese', ['#8f2a26', '#f1e6d2', '#8fbf9a']],
  ['chinese', ['#2f2826', '#cfe0dc', '#e6eadb']],
  ['chinese', ['#5a2c22', '#e9d3a2', '#7fb08c']],
  ['japanese', ['#3a2f2c', '#d9b45a', '#a9c4a0']],
]
const ROSY_PALS: Pal[] = [
  ['classic', ['#fbf6ec', '#d4687c', CL.gold]],
  ['classic', ['#f3efe2', '#5a7fb4', CL.gold]],
  ['farmhouse', ['#f8f1e2', '#c9705e', '#8a6a4a']],
]

const CUP = ['cup', 'kitchen-shelf-ok', 'kitchenware'] as const
const BOOKS = ['high-ok', 'hobby:reading', 'multi-ok'] as const
const VASE = ['curio-ok', 'high-ok', 'hobby:plants', 'kitchen-shelf-ok', 'leafy', 'multi-ok'] as const

export const NATIVE_PROPS: AssetDef[] = [
  define('np-book-han', '函套线装书', 'tabletop', [23.8, 18.3, 8.9], HAN_PALS, fitBuild(hanBooks), { ...PROP, type: 'book', tags: [...BOOKS], mats: ['fabric', 'fabric', 'paper'] }),
  define('np-book-gilt', '皮面烫金书', 'tabletop', [25.4, 15, 21], GILT_PALS, fitBuild(giltRow), { ...PROP, type: 'book', tags: [...BOOKS], mats: ['leather', 'leather', 'leather', 'metal', 'stone'] }),
  define('np-mug-lid', '青花盖杯', 'kitchenware', [12.2, 8.9, 13.5], QH_PALS, fitBuild(lidMug), { ...PROP, type: 'mug', tags: [...CUP], mats: ['ceramic', 'ceramic'] }),
  define('np-cup-rose', '描金玫瑰茶杯', 'kitchenware', [14.4, 14.4, 7.4], ROSE_PALS, fitBuild(roseCup), { ...PROP, type: 'coffee-cup', tags: ['cup', 'hobby:coffee', 'kitchen-shelf-ok', 'kitchenware'], mats: ['ceramic', 'ceramic', 'metal'] }),
  define('np-vase-plum', '胆瓶红梅', 'plants', [16.6, 10.4, 45.2], PLUM_PALS, fitBuild(plumVase), { ...PROP, type: 'vase', tags: [...VASE], mats: ['ceramic', 'plant', 'wood'] }),
  define('np-vase-jug', '搪瓷壶野花', 'plants', [15.7, 12.4, 34.2], JUG_PALS, fitBuild(enamelJug), { ...PROP, type: 'vase', tags: [...VASE], mats: ['ceramic', 'ceramic', 'plant'] }),
  define('np-plush-tiger', '布老虎', 'deco', [26.5, 30.3, 29.3], TIGER_PALS, fitBuild(clothTiger), { ...PROP, type: 'plush', tags: ['bed-ok', 'collectible', 'decor', 'high-ok', 'multi-ok', 'toy'], mats: ['fabric', 'fabric', 'fabric'], mat: 'fabric' }),
  define('np-fruit-citron', '佛手石榴盘', 'kitchenware', [23.8, 23.8, 21.1], FRUIT_PALS, fitBuild(handCitron), { ...PROP, type: 'fruit-bowl', tags: ['kitchenware', 'own-colors'], mats: ['ceramic', 'plant', 'plant'] }),
  define('np-brush-rose', '描金瓷筒马桶刷', 'toiletry', [9.2, 9.2, 39], ROSY_PALS, fitBuild(porcelainBrush), { ...PROP, type: 'toilet-brush', tags: ['wet-supply'], mats: ['ceramic', 'ceramic', 'metal'] }),
  define('np-knife-step', '台阶刀座', 'kitchenware', [13.1, 22, 34], BLOCK_PALS, fitBuild(stepBlock), { ...PROP, type: 'knife-block', tags: ['cabinet', 'kitchenware'], mats: ['wood', 'metal', 'wood'] }),
  define('np-mat-herring', '人字纹棉地垫', 'toiletry', [61.8, 40, 1.4], HERRING_PALS, fitBuild(herringMat), { ...PROP, type: 'bath-mat', tags: ['multi-ok', 'play-mat', 'wet-supply'], mats: ['fabric', 'fabric', 'fabric'] }),
  define('np-tray-lacquer', '海棠漆盘', 'tabletop', [19.6, 13.8, 2.3], LACQUER_PALS, fitBuild(lacquerTray), { ...PROP, type: 'key-tray', mats: ['plastic', 'plastic', 'stone'] }),
]
