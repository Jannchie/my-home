// 浴室、洗面所、洗衣区的补缺（wl- 前缀）：泡脚桶、伸缩浴缸架、三面镜柜、滚筒毛巾架、翻板晾衣架、折叠淋浴凳、
// 吹风机收纳架、挂杆洗衣车、浴室木地台、柱式暖气毛巾架、玻璃隔断、搓衣板洗衣盆。
// 约定见 kit.ts 开头。壁挂件在 build 里自己放到 mount 高度，背面在 -d/2；翻板晾衣架底边铰链，往前翻 90°。

import * as THREE from 'three'
import { ball, box, cyl, puck, rbox, shade, torus } from '../toon'
import { C, holePanel, movable, rectPoly, type AssetDef, type SurfaceDef } from '../kit'
import { PI, bakeMeshes, bentPipe, cappedTube, cylX, cylZ, fitBuild, ghost, lathe, mesh, rod3, sideSlab, tube, type V2, type V3 } from '../geo'
import { cabinetModel, cabinetSurfaces, type CabSpec } from '../cabinetKit'
import { tagMat } from '../mats'
import { CL, CN, F, I, J, M, N, PROP, R, define, fronted, type Pal } from '../packkit'

const BRASS = '#c9a25a'
const STEEL = '#c3c7cc'
const DARK = '#3d3f44'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 挪到位的小组合 */
function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  g.position.set(x, y, z)
  return g
}

/** 一圈圈截面放样成封闭的实体：每圈点数相同，头尾两圈各从圈心封口（圈要是凸的） */
function loft(rings: V3[][], color: string) {
  const m = rings[0].length
  const pos = rings.flat(2)
  const idx: number[] = []
  for (let i = 0; i + 1 < rings.length; i++) for (const j of range(m)) {
    const [a, b] = [i * m + j, i * m + ((j + 1) % m)]
    idx.push(a, b, b + m, a, b + m, a + m)
  }
  for (const [ring, flip] of [[rings[0], true], [rings[rings.length - 1], false]] as const) {
    const o = pos.length / 3
    const mid = [0, 1, 2].map((k) => ring.reduce((s, q) => s + q[k], 0) / m)
    pos.push(...ring.flat(), ...mid)
    for (const j of range(m)) idx.push(...(flip ? [o + ((j + 1) % m), o + j, o + m] : [o + j, o + ((j + 1) % m), o + m]))
  }
  let vol = 0
  const v = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
  for (let i = 0; i < idx.length; i += 3) vol += v(idx[i]).dot(v(idx[i + 1]).cross(v(idx[i + 2])))
  if (vol < 0) idx.reverse()
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, color)
}
/** 水平的一圈超椭圆：半宽 hw、半深 hd，n 越大越方 */
const oval = (hw: number, hd: number, y: number, n = 2, seg = 40): V3[] =>
  range(seg).map((i): V3 => {
    const a = (i / seg) * PI * 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const k = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n)
    return [c * k * hw, y, s * k * hd]
  })

// ---------- 泡脚桶：二十片木板箍成的高桶，两道铜箍、两只铜环提手；桶口搭半块盖板，桶里半桶热水泡着草药包 ----------

const FB = { r0: 17.6, r1: 20.4, h: 42, n: 20, t: 1.8, water: 29 }
/** 桶壁在高度 y 处的外半径 */
const fbR = (y: number) => FB.r0 + ((FB.r1 - FB.r0) * y) / FB.h
function footBucket(p: string[]) {
  const [wood, hoop, herb] = p
  const g = new THREE.Group()
  // 桶板：每片是一段带厚度的梯形，单独一块（板缝靠深浅相间看出来）
  const stave = (i: number) => {
    const [a0, a1] = [i, i + 1].map((k) => ((k + 0.5) / FB.n) * PI * 2)
    const q = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r]
    const ring = (y: number, k = 0): V3[] => [q(a0, fbR(y) - k, y), q(a1, fbR(y) - k, y), q(a1, fbR(y) - FB.t + k, y), q(a0, fbR(y) - FB.t + k, y)]
    const b = [ring(0), ring(FB.h - 0.5), ring(FB.h, 0.4)]
    const pos = [...[0, 1].flatMap((s) => [0, 1, 2, 3].flatMap((j) => { const [u, v] = [j, (j + 1) % 4]; return [b[s][u], b[s + 1][u], b[s + 1][v], b[s][u], b[s + 1][v], b[s][v]] })), b[0][0], b[0][1], b[0][2], b[0][0], b[0][2], b[0][3], b[2][0], b[2][2], b[2][1], b[2][0], b[2][3], b[2][2]]
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos.flat(), 3))
    geo.computeVertexNormals()
    return mesh(geo, i % 2 ? wood : shade(wood, -0.035))
  }
  for (const i of range(FB.n)) g.add(stave(i))
  for (const y of [6, 31]) g.add(lathe([[fbR(y) - 0.5, y], [fbR(y) + 0.35, y], [fbR(y + 2.6) + 0.35, y + 2.6], [fbR(y + 2.6) - 0.5, y + 2.6], [fbR(y) - 0.5, y]], hoop, 40))
  // 桶底、桶里的水、草药包、漂着的几片花瓣
  g.add(cyl(fbR(3) - 1, fbR(3) - 1, 2, shade(wood, -0.06), { y: 2 }, 32))
  const water = fbR(FB.water) - FB.t + 0.2
  g.add(ghost(cyl(water, fbR(4) - FB.t + 0.2, FB.water - 4.1, '#a9cfd6', { y: 4 }, 40), '#a9cfd6', 0.55))
  g.add(ball(4.2, herb, { x: 5, y: FB.water - 0.6, z: 7 }, [1, 0.7, 0.85], [16, 10]), cyl(1.6, 1.1, 1.8, herb, { x: 5, y: FB.water + 1.7, z: 7 }, 12), torus(1.2, 0.28, hoop, { x: 5, y: FB.water + 2, z: 7, rx: PI / 2 }, PI * 2, [6, 14]))
  for (const [x, z, a] of [[-6, 9, 0.4], [-1, 13, 1.7], [11, 3.4, 2.6], [-11, 4.6, 1.1]]) g.add(at(x, FB.water + 0.05, z, ball(1.1, '#d9838b', {}, [1.3, 0.2, 0.8], [8, 6])).rotateY(a))
  // 半块盖板：搭在后半边桶口，底下两根穿带卡住桶壁
  const half = (r: number, z0: number): V2[] => range(17).map((i): V2 => { const a = Math.asin(z0 / r) + ((PI - 2 * Math.asin(z0 / r)) * i) / 16; return [Math.cos(a) * r, Math.sin(a) * r] })
  const lid = (pts: V2[], t: number, y: number, c: string) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))), { depth: t - 0.6, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelOffset: -0.3, bevelSegments: 1 })
    return mesh(geo.rotateX(-PI / 2).translate(0, y + 0.3, 0), c)
  }
  g.add(lid(half(FB.r1 + 0.3, 0.8), 1.8, FB.h - 0.05, wood), lid(half(FB.r1 - FB.t - 0.5, 3), 1, FB.h - 0.9, shade(wood, -0.07)))
  g.add(...[7, 13.4].map((z) => rbox(z > 10 ? 22 : 32, 0.5, 0.5, shade(wood, -0.14), { y: FB.h + 1.5, z: -z }, 0.1)))
  g.add(cappedTube([[-4.6, FB.h + 1.6, -10.2], [-4.2, FB.h + 3.4, -10.2], [0, FB.h + 4, -10.2], [4.2, FB.h + 3.4, -10.2], [4.6, FB.h + 1.6, -10.2]], 0.55, hoop, { seg: 18, radial: 8 }))
  // 两侧的铜环提手：耳片钉在桶板上，环垂着
  for (const s of [-1, 1]) {
    const y = 27
    const r = fbR(y)
    g.add(rbox(1, 7, 4.6, hoop, { x: s * (r + 0.1), y: y - 3, z: 0 }, 0.4), cylZ(0.75, 3.4, hoop, s * (r + 1.1), y + 1.4, 0, 12))
    g.add(at(s * (r + 1.3), y - 2.4, 0, torus(3.6, 0.5, hoop, { ry: PI / 2 }, PI * 2, [8, 28])).rotateZ(s * -0.06))
  }
  return g
}

// ---------- 伸缩浴缸架：两截竹框一截套一截，中间一副看书的斜架，右边插高脚杯、放香薰蜡烛，左边留一块空台 ----------

const TT = { w: 76, d: 23, top: 3.2, mid: 27 }
function tubTray(p: string[]) {
  const [wood, metal, wax] = p
  const g = new THREE.Group()
  const dk = shade(wood, -0.08)
  // 外截：两根长料架在浴缸沿上，两端各一道提手横档；内截的竹条面板压在上面
  for (const s of [-1, 1]) g.add(rbox(TT.w, 1.6, 2, dk, { z: s * 8.2 }, 0.4), rbox(2.4, 2.8, TT.d, wood, { x: s * (TT.w / 2 - 1.2) }, 0.7))
  // 沿口防滑垫：露在长料下面一线
  for (const s of [-1, 1]) for (const k of [-1, 1]) g.add(rbox(6, 0.5, 1.4, DARK, { x: s * 32, y: -0.3, z: k * 8.2 }, 0.1))
  for (const s of [-1, 1]) g.add(rbox(TT.mid * 2, 1.7, 1.8, wood, { y: 1.5, z: s * (TT.d / 2 - 0.9) }, 0.4), rbox(2, 1.7, TT.d - 3, wood, { x: s * (TT.mid - 1), y: 1.5 }, 0.4))
  const n = 7
  for (const i of range(n)) g.add(rbox(TT.mid * 2 - 3.6, 1.2, 2.5, i % 2 ? wood : shade(wood, 0.025), { y: 1.55, z: (i - 3) * 2.8 }, 0.3))
  // 书架：斜靠板 + 托边 + 两只夹书页的铜夹，后面一根撑杆
  const board = at(-1, TT.top - 0.2, 0.6, rbox(24, 15, 0.9, wood, {}, 0.4), rbox(24, 1.4, 2.8, wood, { z: 1.4 }, 0.4))
  board.rotation.x = -0.42
  // 摊开的书：左右两叠纸，中缝往下凹
  const page = (s: number) => {
    const w = 10.4
    const top = range(9).map((i): V2 => { const u = i / 8; return [s * (0.1 + u * w), 0.5 + Math.sin(Math.min(1, u * 1.6) * PI * 0.5) * 0.9 - u * 0.5] })
    const sh = new THREE.Shape([[s * 0.1, 0], ...top, [s * (0.1 + w), 0]].map(([x, y]) => new THREE.Vector2(x, y)))
    return mesh(new THREE.ExtrudeGeometry(sh, { depth: 13.6, bevelEnabled: false }).rotateX(PI / 2).translate(0, 13.6, 0), '#fbf6ea')
  }
  const book = at(0, 1.5, 0.75, rbox(21.8, 14, 0.4, wax, { z: -0.1 }, 0.1))
  for (const s of [-1, 1]) {
    book.add(at(0, 0.2, 0, page(s)))
    // 几行字
    book.add(bakeMeshes(range(7).map((i) => box(i === 6 ? 4.4 : 7.4, 0.4, 0.12, '#9a948a', { x: s * (i === 6 ? 4.1 : 5.6), y: 11.4 - i * 1.5, z: 1.14 })), '#9a948a'))
  }
  board.add(book, ...[-1, 1].map((s) => rbox(0.7, 4.4, 0.4, metal, { x: s * 8.6, y: 0.6, z: 2.8 }, 0.15)))
  g.add(board)
  for (const s of [-1, 1]) g.add(rod3([-1 + s * 9, TT.top + 9.4, -4], [-1 + s * 9, TT.top - 0.5, -8.4], 0.5, metal, 8))
  // 高脚杯：杯脚卡在一圈木环里
  const [gx, gz] = [19.4, -4.4]
  g.add(cyl(4.2, 4.2, 0.9, dk, { x: gx, y: 2.6, z: gz }, 28))
  const glass = lathe([[0.001, 0], [3.4, 0], [3.4, 0.25], [0.5, 0.8], [0.4, 7.4], [1.4, 8.2], [3.3, 10.4], [3.8, 13], [3.5, 16], [3, 18], [2.85, 18], [3.35, 16], [3.65, 13], [3.15, 10.6], [1.3, 8.5], [0.001, 8]], '#d6e6ea', 28).translateX(gx).translateY(3.4).translateZ(gz)
  // 杯脚和杯柱很细，和杯身一样淡的话看不见，酒就像悬空：单独加深一层
  const stem = lathe([[0.001, 0], [3.5, 0], [3.5, 0.32], [0.55, 0.85], [0.48, 7.4], [1.3, 8.1], [0.001, 8.1]], '#8fb3bf', 24).translateX(gx).translateY(3.4).translateZ(gz)
  g.add(ghost(stem, '#8fb3bf', 0.8), ghost(glass, '#b9d6df', 0.5), lathe([[0.001, 8.15], [1.25, 8.6], [3.1, 10.7], [3.55, 12.4], [0.001, 12.4]], '#8c2f3a', 24).translateX(gx).translateY(3.4).translateZ(gz))
  // 蜡烛
  g.add(cyl(3, 2.8, 4.6, wax, { x: 20, y: 2.6, z: 5.6 }, 24), cyl(2.7, 2.7, 0.3, '#fbf3df', { x: 20, y: 7.1, z: 5.6 }, 24), cyl(0.18, 0.18, 1.2, DARK, { x: 20, y: 7.3, z: 5.6 }, 6), cyl(3.12, 3.12, 1.6, metal, { x: 20, y: 3.4, z: 5.6 }, 24))
  return g
}

// ---------- 三面镜柜：三扇镜门，下面一长条开放格带铜围杆，底下一条暖光灯 ----------

const TM = { w: 88, d: 14, h: 74, mount: 113 }
const TM_SPEC = {
  w: TM.w,
  d: TM.d,
  h: TM.h,
  t: 1.6,
  sections: [
    { y1: 17, front: 'open' },
    { y1: TM.h - 1.6, front: 'doors', door: 'mirror', n: 3, shelves: [36, 54] },
  ],
} satisfies CabSpec
function triMirror(p: string[]) {
  const [front, body, metal] = p
  const g = new THREE.Group()
  const m = cabinetModel(TM_SPEC, [front, body, metal])
  m.position.y = TM.mount
  g.add(m)
  // 开放格：两道立板分三格，前沿一根围杆；柜底嵌灯条
  const z = TM.d / 2 - 1.6
  for (const x of [-14.6, 14.6]) g.add(rbox(1.2, 15.6, 10.4, body, { x, y: TM.mount + 1.5, z: -0.6 }, 0.2))
  g.add(cylX(0.45, TM.w - 2.6, metal, 0, TM.mount + 5.2, z - 0.8, 10))
  const lamp = rbox(TM.w - 12, 0.7, 2.4, '#fff1d0', { y: TM.mount - 0.5, z: 1 }, 0.2)
  g.add(lamp)
  return g
}
const TM_SURFS: SurfaceDef[] = cabinetSurfaces(TM_SPEC).flatMap((l, i): SurfaceDef[] => {
  const y = Math.round((l.y + TM.mount) * 10) / 10
  if (i) return [{ ...l, y }]
  return [{ ...l, y, shape: [[-41.6, -15.6], [-13.6, 13.6], [15.6, 41.6]].map(([a, b]) => rectPoly(a, -4.8, b, 3.4)) }]
})

// ---------- 滚筒毛巾架：木背板两只耳座夹着一根粗滚筒，一整圈首尾相连的亚麻长巾套在上面，拉着转着用 ----------

const RT = { w: 48, d: 11.8, h: 86.3, mount: 85.7, y: 164, z: 2.2, r: 2.4 }
function rollerTowel(p: string[]) {
  const [wood, cloth, stripe] = p
  const g = new THREE.Group()
  const zb = -RT.d / 2
  // 背板：上沿中间拱起
  const top = range(17).map((i): V2 => { const x = 24 - i * 3; return [x, RT.y + 4.4 + 3.6 * Math.cos((x / 24) * (PI / 2)) ** 2] })
  const plate = new THREE.ExtrudeGeometry(new THREE.Shape([[-24, RT.y - 6], [24, RT.y - 6], ...top].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 1.2, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelOffset: -0.3, bevelSegments: 1 })
  g.add(mesh(plate.translate(0, 0, zb + 0.3), wood))
  for (const s of [-1, 1]) {
    g.add(sideSlab([[zb + 1.6, RT.y - 5], [zb + 4, RT.y - 5], [RT.z + 1, RT.y - 3.6], [RT.z + 3, RT.y - 1.4], [RT.z + 3, RT.y + 1.4], [RT.z + 1.4, RT.y + 3], [zb + 3.4, RT.y + 3.6], [zb + 1.6, RT.y + 3.6]], 1.8, wood, s * 21.4, { bevel: 0.3 }))
    g.add(cylX(0.9, 1.4, shade(wood, -0.1), s * 22.4, RT.y, RT.z, 14), cylZ(0.7, 0.5, shade(wood, -0.2), s * 22.4, RT.y + 4.6, zb + 1.9, 10))
  }
  g.add(cylX(RT.r, 41.2, shade(wood, 0.04), 0, RT.y, RT.z, 20))
  // 长巾：绕过滚筒垂到底再折回去的一整圈，薄薄一层；下端兜住，微微起伏
  const [w, t, yb] = [36, 0.35, 88.6]
  const loop: V2[] = [
    ...range(9).map((i): V2 => { const a = PI - (i / 8) * PI; return [RT.z + Math.cos(a) * (RT.r + 0.3), RT.y + Math.sin(a) * (RT.r + 0.3)] }),
    [RT.z + 2.9, RT.y - 14], [RT.z + 3.1, RT.y - 34], [RT.z + 2.8, RT.y - 56],
    ...range(7).map((i): V2 => { const a = -(i / 6) * PI; return [RT.z + Math.cos(a) * 2.6, yb + Math.sin(a) * 2.6] }),
    [RT.z - 2.5, RT.y - 56], [RT.z - 2.9, RT.y - 34], [RT.z - 2.7, RT.y - 14],
  ]
  const n = loop.length
  const nor = loop.map((_, i): V2 => { const [a, b] = [loop[(i + n - 1) % n], loop[(i + 1) % n]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] })
  const strip = (x0: number, x1: number, out: number, color: string, nx: number) => {
    const wave = (x: number, i: number) => Math.sin(x * 0.42 + 0.6) * 0.3 * Math.min(1, Math.max(0, (RT.y - 6 - loop[i][1]) / 24))
    const rings = range(nx + 1).map((k) => {
      const x = x0 + ((x1 - x0) * k) / nx
      const o = loop.map(([z, y], i): V3 => [x, y + nor[i][1] * (t / 2 + out), z + nor[i][0] * (t / 2 + out) + wave(x, i)])
      const u = loop.map(([z, y], i): V3 => [x, y - nor[i][1] * (t / 2 + out), z - nor[i][0] * (t / 2 + out) + wave(x, i)])
      return { o, u }
    })
    const pos: number[] = []
    const idx: number[] = []
    for (const side of ['o', 'u'] as const) {
      const o = pos.length / 3
      for (const q of rings) pos.push(...q[side].flat())
      for (const k of range(nx)) for (const i of range(n)) {
        const [a, b] = [o + k * n + i, o + k * n + ((i + 1) % n)]
        idx.push(...(side === 'o' ? [a, b, b + n, a, b + n, a + n] : [a, b + n, b, a, a + n, b + n]))
      }
    }
    for (const k of [0, nx]) {
      const o = pos.length / 3
      pos.push(...rings[k].o.flat(), ...rings[k].u.flat())
      for (const i of range(n)) {
        const [a, b, c, d] = [o + i, o + ((i + 1) % n), o + n + ((i + 1) % n), o + n + i]
        idx.push(...(k ? [a, b, c, a, c, d] : [a, c, b, a, d, c]))
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return mesh(geo, color)
  }
  g.add(tagMat(strip(-w / 2, w / 2, 0, cloth, 24), 'fabric'))
  for (const [a, b] of [[-14.6, -11.8], [-10.8, -10], [10, 10.8], [11.8, 14.6]]) g.add(tagMat(strip(a, b, 0.09, stripe, 2), 'fabric'))
  return g
}

// ---------- 翻板晾衣架：墙上一只竖拼背板的浅柜，里面一层搁洗衣用品，顶上还有小搁板；木框晾架当柜门，翻下来架在两只牛腿上 ----------

const FD = { w: 66, d: 22, h: 74, mount: 108, hy: 122, hz: 4, rack: 48, shelf: 150 }
function flipDryer(p: string[]) {
  const [frame, panel, metal] = p
  const g = new THREE.Group()
  const zb = -FD.d / 2
  const top = FD.mount + FD.h
  g.add(rbox(FD.w - 4, 60, 1, shade(panel, -0.05), { y: FD.hy - 4, z: zb + 0.6 }, 0.2))
  const n = 8
  const step = (FD.w - 10.4) / n
  g.add(...range(n).map((i) => rbox(step - 0.3, 57.6, 0.9, panel, { x: (i - (n - 1) / 2) * step, y: FD.hy - 2.6, z: zb + 1.4 }, 0.25)))
  for (const s of [-1, 1]) g.add(rbox(1.8, 61, 13, frame, { x: s * 30.2, y: FD.hy - 4.4, z: zb + 6.5 }, 0.4))
  // 柜底、柜里的一层搁板
  g.add(rbox(59, 1.4, 11.4, frame, { y: FD.hy - 3.4, z: zb + 7 }, 0.3), rbox(59, 1.4, 10.2, frame, { y: FD.shelf - 1.4, z: zb + 6.6 }, 0.3))
  // 顶搁板 + 前沿小围杆 + 两只托
  g.add(rbox(FD.w, 1.8, FD.d, frame, { y: top - 4.6 }, 0.5), cylX(0.45, FD.w - 5, metal, 0, top - 0.5, zb + FD.d - 1.4, 10))
  for (const x of [-30, 0, 30]) g.add(cyl(0.4, 0.4, 2.6, metal, { x, y: top - 3, z: zb + FD.d - 1.4 }, 8))
  // 牛腿：晾架翻平后压在上面
  g.add(rbox(FD.w - 4, 4.6, 1.8, frame, { y: FD.hy - 8.4, z: zb + 0.9 }, 0.4))
  for (const s of [-1, 1]) g.add(sideSlab([[zb + 1.6, FD.mount], [zb + 3.4, FD.mount], [zb + 6, FD.mount + 4], [zb + 18.6, FD.hy - 4.6], [zb + 18.6, FD.hy - 2.4], [zb + 1.6, FD.hy - 2.4]], 2, frame, s * 27, { bevel: 0.3 }))
  // 晾架：四边框、八根圆棍；原点在铰链线上，收起时竖着，打开往前翻平
  const r = at(0, FD.hy - 1, FD.hz)
  for (const s of [-1, 1]) r.add(rbox(2.6, FD.rack, 2, frame, { x: s * 27, y: -1, z: 0 }, 0.5))
  for (const y of [-1, FD.rack - 3.6]) r.add(rbox(51.8, 2.6, 1.8, frame, { y }, 0.4))
  for (const i of range(7)) r.add(cylX(0.6, 52.4, i % 2 ? panel : shade(panel, -0.05), 0, 6.4 + i * 5.7, 0, 10))
  r.add(rbox(4, 1.6, 0.8, metal, { y: FD.rack - 3.1, z: 1.2 }, 0.3))
  g.add(movable(r, { kind: 'flap', angle: PI / 2 }))
  for (const s of [-1, 1]) g.add(cylX(0.8, 3.2, metal, s * 30, FD.hy - 1, FD.hz, 14), rbox(1.2, 3, 4.6, metal, { x: s * 31.4, y: FD.hy - 2.5, z: FD.hz - 1.4 }, 0.3))
  // 收起时吸住晾架两边的磁扣：装在柜身侧板的前沿
  for (const s of [-1, 1]) g.add(rbox(2.6, 3, 1.4, metal, { x: s * 28.4, y: FD.hy + FD.rack - 6, z: FD.hz - 1.8 }, 0.2))
  return g
}

// ---------- 折叠淋浴凳：不锈钢墙座上一块翻下来的木条凳面，转轴两头夹在耳座里，底下两只三角托撑着；前沿一道提手，往上一掀就能贴墙收起 ----------

const FS = { w: 41.2, d: 37.6, h: 24, mount: 32, hy: 47, hz: -13.1, len: 33 }
function foldSeat(p: string[]) {
  const [wood, metal, pad] = p
  const g = new THREE.Group()
  const zb = -FS.d / 2
  // 墙座：左右两块立板钉在墙上，一根横梁，下面两只三角托
  for (const s of [-1, 1]) {
    const x = s * 15
    g.add(rbox(6, 24, 0.8, metal, { x, y: FS.mount, z: zb + 0.4 }, 0.3), ...[3, 21].map((y) => cylZ(0.9, 0.5, shade(metal, -0.16), x, FS.mount + y, zb + 0.9, 6)))
    g.add(sideSlab([[zb + 0.6, FS.mount + 1], [zb + 1.6, FS.mount + 1], [zb + 11.4, FS.hy - 5.6], [zb + 11.4, FS.hy - 2.6], [zb + 0.6, FS.hy - 2.6]], 1.2, metal, x, { bevel: 0.2 }))
    g.add(rbox(1.2, 5.6, 6.6, metal, { x: s * 18.6, y: FS.hy - 4, z: zb + 3.6 }, 0.3), rbox(4.4, 1.2, 2.4, metal, { x: s * 16.8, y: FS.hy - 4.4, z: zb + 1.6 }, 0.2))
  }
  // 凳面：原点在转轴上，先竖着搭好再整个翻平
  const s = at(0, FS.hy, FS.hz, cylX(0.9, 38.8, metal, 0, 0, 0, 14))
  for (const k of [-1, 1]) s.add(rbox(2, FS.len - 1, 1.4, metal, { x: k * 12, y: -1.2, z: 1.2 }, 0.3))
  const n = 6
  for (const i of range(n)) s.add(rbox(FS.w, 4.7, 1.8, i % 2 ? wood : shade(wood, -0.03), { y: 1.6 + i * 5.1, z: -0.4 }, 0.6))
  // 前沿两角的防撞胶块、背面一道把手
  s.add(...[-1, 1].map((k) => cylZ(1.3, 1, pad, k * 12, FS.len - 4, 2.2, 16)), cappedTube([[-5, FS.len - 6, 0.4], [-5, FS.len - 6, 2.6], [5, FS.len - 6, 2.6], [5, FS.len - 6, 0.4]], 0.5, metal, { seg: 24, radial: 8 }))
  s.rotation.x = PI / 2
  g.add(s)
  return g
}

// ---------- 吹风机收纳架：墙上一块弯折钢板，圆孔插吹风机、小孔插卷发棒，右边一格放梳子，下面挂着盘好的电线 ----------

const DS = { w: 40, d: 14.8, h: 31.5, mount: 131.5, y: 147 }
function dryerShelf(p: string[]) {
  const [metal, dryer, acc] = p
  const g = new THREE.Group()
  const zb = -DS.d / 2
  const dk = shade(metal, -0.08)
  // 背板 + 台板（开三个孔）+ 前沿翻边 + 右边梳子盒
  g.add(rbox(DS.w, 10, 0.8, metal, { y: DS.y - 7, z: zb + 0.4 }, 0.3))
  const plate = holePanel(DS.w, 14.6, 0.8, metal, [{ kind: 'circle', x: -10.4, y: 7, r: 4 }, { kind: 'circle', x: 2.2, y: 7, r: 2 }], { y: DS.y - 0.4, z: zb + 14.6, rx: -PI / 2 }, 1.2)
  g.add(plate, rbox(DS.w, 2, 0.7, dk, { y: DS.y - 1.6, z: zb + 14.4 }, 0.2))
  for (const s of [-1, 1]) g.add(sideSlab([[zb + 0.6, DS.y - 6.6], [zb + 1.6, DS.y - 6.6], [zb + 13.6, DS.y - 1.2], [zb + 13.6, DS.y - 0.4], [zb + 0.6, DS.y - 0.4]], 0.6, dk, s * (DS.w / 2 - 0.6), { bevel: 0.1 }))
  const [bx, bz] = [13.2, zb + 7]
  for (const s of [-1, 1]) g.add(rbox(11.6, 7, 0.7, acc, { x: bx, y: DS.y, z: bz + s * 5 }, 0.2), rbox(0.7, 7, 9.6, acc, { x: bx + s * 5.45, y: DS.y, z: bz }, 0.2))
  // 盒里：圆梳、扁梳
  g.add(cyl(0.7, 0.6, 9, shade(dryer, 0.1), { x: bx - 2.9, y: DS.y - 0.1, z: bz + 0.6 }, 10), cyl(1.9, 1.9, 7, DARK, { x: bx - 2.9, y: DS.y + 8.8, z: bz + 0.6 }, 14))
  g.add(bakeMeshes(range(4).flatMap((j) => range(10).map((i) => { const a = (i / 10) * PI * 2 + j * 0.3; return cylAt(a, bx - 2.9, DS.y + 10 + j * 1.6, bz + 0.6) })), '#f1e6d2'))
  const paddle = at(bx + 2.9, DS.y, bz - 1, rbox(1.8, 8.4, 1.1, acc, {}, 0.4), rbox(5, 7.4, 1.4, acc, { y: 7.8 }, 0.6), rbox(3.9, 6, 0.5, DARK, { y: 8.5, z: 0.85 }, 0.2))
  paddle.rotation.z = -0.04
  g.add(paddle)
  // 吹风机：风筒竖着插在孔里（嘴朝下），手柄朝前往下弯，尾端进风网
  const dx = -10.4
  const dz = zb + 7.6
  g.add(lathe([[0.001, -7], [2.4, -7], [2.5, -4.4], [3, -3.4], [3.4, 0.6], [4.3, 1], [4.4, 7], [4, 9.4], [3.2, 10], [0.001, 10]], dryer, 28).translateX(dx).translateY(DS.y).translateZ(dz))
  g.add(cyl(2.9, 2.9, 0.4, DARK, { x: dx, y: DS.y + 9.8, z: dz }, 24), torus(3.2, 0.4, acc, { x: dx, y: DS.y + 10, z: dz, rx: PI / 2 }, PI * 2, [6, 28]), torus(1.5, 0.2, acc, { x: dx, y: DS.y + 10.2, z: dz, rx: PI / 2 }, PI * 2, [6, 20]), cyl(2.6, 2.6, 0.8, DARK, { x: dx, y: DS.y - 7.4, z: dz }, 20))
  g.add(cappedTube([[dx - 2, DS.y + 5.4, dz - 1], [dx - 6.8, DS.y + 5, dz], [dx - 7.8, DS.y + 5, dz]], 1.7, dryer, { seg: 10, radial: 14 }))
  g.add(rbox(0.6, 1.2, 1.6, acc, { x: dx - 6.4, y: DS.y + 6, z: dz }, 0.2).rotateZ(PI / 2))
  // 卷发棒
  const cx = 2.2
  g.add(cyl(1.5, 1.2, 10.4, dryer, { x: cx, y: DS.y - 0.4, z: dz }, 16), cyl(2.5, 2.5, 0.9, dryer, { x: cx, y: DS.y + 0.1, z: dz }, 20), cyl(1.3, 1.3, 13, BRASS, { x: cx, y: DS.y - 13, z: dz }, 16), cyl(0.6, 1.1, 1.4, DARK, { x: cx, y: DS.y - 14.4, z: dz }, 12))
  // 电线：从手柄尾和棒尾垂到背板下的挂钩上，盘成圈
  for (const [x, c] of [[-14.6, DARK], [6.4, DARK]] as [number, string][]) {
    g.add(cappedTube([[x, DS.y - 5.6, zb + 0.6], [x, DS.y - 5.8, zb + 3.4], [x, DS.y - 4.6, zb + 4.4]], 0.5, metal, { seg: 12, radial: 8 }))
    for (const [i, r] of [[0, 4.6], [1, 5]]) g.add(at(x, DS.y - 5.2 - r, zb + 2.1 + i * 0.7, torus(r, 0.32, c, {}, PI * 2, [6, 28])).rotateY(i * 0.05))
  }
  g.add(tube([[dx - 8.6, DS.y + 5, dz], [dx - 9.2, DS.y + 1, dz - 1], [dx - 9.2, DS.y - 6, zb + 5], [-17, DS.y - 13, zb + 3.4], [-14.6, DS.y - 14.8, zb + 2.6]], 0.32, DARK, { seg: 22, radial: 6 }))
  g.add(tube([[cx, DS.y + 9.8, dz], [cx + 1.2, DS.y + 11.6, dz - 1.4], [cx + 3, DS.y + 8, zb + 1.6], [cx + 3.4, DS.y + 3, zb + 1.2]], 0.32, DARK, { seg: 16, radial: 6 }))
  return g
}
/** 圆梳的一根短鬃毛（水平，沿角度 a 伸出） */
const cylAt = (a: number, x: number, y: number, z: number) => {
  const m = box(1.5, 0.22, 0.22, '#f1e6d2', { x: x + Math.cos(a) * 2.4, y, z: z + Math.sin(a) * 2.4 })
  m.rotation.y = -a
  return m
}

// ---------- 挂杆洗衣车：圆管车架带四只脚轮，下面吊着一只敞口帆布袋，上面一根挂杆挂刚熨好的衣服 ----------

const HC = { h: 164, rim: 72, x: 30, z: 20 }
function hotelCart(p: string[]) {
  const [canvas, metal, trim] = p
  const g = new THREE.Group()
  const r = 1.25
  // 底盘、两侧立杆（往上收拢到挂杆两头）、袋口框
  const ring = (y: number, hx: number, hz: number) => tube(oval(hx, hz, y, 7, 48), r, metal, { seg: 72, radial: 10, closed: true })
  g.add(ring(12.4, HC.x, HC.z), ring(HC.rim, HC.x, HC.z))
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) g.add(rod3([s * HC.x, 12.4, k * 13], [s * HC.x, HC.rim, k * 13], 1.1, metal, 12))
    g.add(bentPipe([[s * HC.x, HC.rim, -13], [s * HC.x, 112, -10], [s * HC.x, HC.h - 1.4, 0], [s * HC.x, 112, 10], [s * HC.x, HC.rim, 13]], r, metal, 0, false, 12))
    g.add(cylX(0.9, 4, trim, s * (HC.x + 0.4), HC.h - 1.4, 0, 14))
    g.add(rod3([s * HC.x, 104, -10.6], [s * HC.x, 104, 10.6], 0.9, metal, 10))
  }
  g.add(cylX(r, HC.x * 2, metal, 0, HC.h - 1.4, 0, 14))
  // 底网：几根横杆托着袋底
  g.add(...[-12, -4, 4, 12].map((z) => cylX(0.6, HC.x * 2, metal, 0, 12.4, z, 8)))
  // 脚轮
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [sx * (HC.x - 4), sz * (HC.z - 0.6)]
    g.add(cyl(1.3, 1.3, 2.4, STEEL, { x, y: 9.4, z }, 12), rbox(3.4, 1, 3.6, STEEL, { x, y: 8.6, z }, 0.3), ...[-1, 1].map((k) => rbox(0.5, 6.4, 2.6, STEEL, { x: x + k * 1.6, y: 3, z }, 0.2)))
    g.add(cylX(4, 2, DARK, x, 4, z, 24), cylX(2.2, 2.3, trim, x, 4, z, 16), cylX(0.5, 4, STEEL, x, 4, z, 8))
  }
  // 帆布袋：外皮、翻过袋口框的一圈边、内壁，一次放样；四面微微鼓、底收圆
  const body: V3[][] = [oval(21, 13, 13.2, 4), oval(25, 16, 14.2, 4), oval(27, 17.6, 18, 4), oval(27.6, 18.2, 34, 4), oval(28, 18.6, 54, 4), oval(28.2, 18.2, 67, 5)]
  const cuff: V3[][] = [oval(28.8, 18.8, 68.6, 6), oval(31.9, 21.9, 68, 7), oval(32, 22, 69, 7), oval(31.8, 21.8, 73, 7), oval(30.6, 20.6, 73.9, 7), oval(28.4, 18.4, 73.6, 6), oval(27.4, 17.4, 71.4, 5)]
  const inner: V3[][] = [oval(27, 17.6, 54, 4), oval(26.6, 17.2, 34, 4), oval(26, 16.6, 19, 4), oval(22, 13, 15.4, 4)]
  g.add(tagMat(loft([...body, ...cuff, ...inner], canvas), 'fabric'))
  // 袋身的织带：前后两条竖带加一块布标
  for (const s of [-1, 1]) {
    for (const x of [-14, 14]) g.add(at(x, 0, 0, tube([[0, 20, s * 17.9], [0, 34, s * 18.35], [0, 54, s * 18.75], [0, 67.4, s * 18.5]], 1.2, trim, { seg: 14, radial: 8 })).translateZ(0))
    g.add(rbox(15, 9, 0.6, trim, { y: 42, z: s * 18.6 }, 0.2), rbox(11, 1, 0.3, canvas, { y: 47, z: s * 19 }, 0.1), rbox(8, 1, 0.3, canvas, { y: 44.4, z: s * 19 }, 0.1))
  }
  // 袋里堆着的衣物
  for (const [x, y, z, k, c, sc] of [[-11, 55, -3, 11, C.white, [1.15, 0.6, 1.1]], [10, 56, 3, 11, N.blue, [1.2, 0.6, 1.05]], [0, 58, 6, 8, '#e6c9b4', [1.3, 0.6, 0.9]], [1, 57, -7, 9, N.linen, [1.3, 0.6, 0.8]], [0, 47, 0, 17, C.white, [1.6, 0.6, 1.07]]] as [number, number, number, number, string, [number, number, number]][]) g.add(tagMat(ball(k, c, { x, y, z }, sc, [16, 10]), 'fabric'))
  return g
}

// ---------- 浴室木地台：柚木条踏板，左边一格嵌着鹅卵石，四角圆头胶脚；一整块铺在淋浴间门口 ----------

const BD = { w: 92, d: 56, h: 6.4, part: -18 }
function bathDeck(p: string[]) {
  const [wood, stone, foot] = p
  const g = new THREE.Group()
  const y = 2.6
  const th = BD.h - y
  const dk = shade(wood, -0.05)
  for (const s of [-1, 1]) g.add(rbox(BD.w, th, 4.4, dk, { y, z: s * (BD.d / 2 - 2.2) }, 0.8), rbox(4.4, th, BD.d - 8.6, dk, { x: s * (BD.w / 2 - 2.2), y }, 0.6))
  g.add(rbox(3.4, th - 0.2, BD.d - 8.6, dk, { x: BD.part, y }, 0.5))
  // 踏板条：前后向，缝里漏水；底下两根承条
  const [x0, x1] = [BD.part + 1.7, BD.w / 2 - 4.4]
  const n = 9
  const step = (x1 - x0) / n
  for (const i of range(n)) g.add(rbox(step - 0.8, 1.8, BD.d - 8.4, i % 3 === 1 ? shade(wood, 0.03) : wood, { x: x0 + (i + 0.5) * step, y: BD.h - 2 }, 0.4))
  for (const z of [-16, 0, 16]) g.add(rbox(BD.w - 8.6, 1.8, 3, dk, { y: y + 0.1, z }, 0.3))
  // 鹅卵石格：一块网底，卵石错缝铺满
  const [a, b] = [-BD.w / 2 + 4.4, BD.part - 1.7]
  g.add(rbox(b - a + 0.4, 0.8, BD.d - 8.4, foot, { x: (a + b) / 2, y: 4 }, 0.2))
  const stones: Record<string, THREE.Mesh[]> = {}
  const cols = 5
  for (const j of range(11)) for (const i of range(cols)) {
    const k = (i * 7 + j * 5) % 6
    const c = [stone, shade(stone, 0.06), shade(stone, -0.08)][k % 3]
    const m = ball(1, c, { x: a + 2.4 + (i + (j % 2 ? 0.4 : 0)) * 4.4, y: 5.1, z: -BD.d / 2 + 6.6 + j * 4.28 }, [2 + (k % 2) * 0.2, 1.15, 1.7 + (k % 3) * 0.18], [10, 6])
    m.rotation.y = k * 0.5
    ;(stones[c] ??= []).push(m)
  }
  for (const [c, list] of Object.entries(stones)) g.add(tagMat(bakeMeshes(list, c), 'stone'))
  // 胶脚
  for (const x of [-40, BD.part, 6, 40]) for (const z of [-24, 24]) g.add(cyl(2.4, 2, y + 0.2, foot, { x, z }, 18))
  return g
}

// ---------- 柱式暖气毛巾架：铸铁双柱暖气片架在一副铜管架子里，铜管上搭毛巾；左下角老式手轮阀 ----------

const CR = { x: 32, z: 7.8, n: 8, pitch: 5.6, bar: 91 }
function columnRadiator(p: string[]) {
  const [iron, brass, wheel] = p
  const g = new THREE.Group()
  const zc = -3
  // 暖气片：每片前后两根圆柱，上下各一个圆头横段；片与片之间靠接口串起来
  const seg = (x: number) => {
    const q: THREE.Mesh[] = []
    for (const k of [-1, 1]) q.push(cyl(1.75, 1.75, 50, iron, { x, y: 16, z: zc + k * 3.6 }, 12))
    for (const y of [13.6, 67.6]) {
      const m = cylX(3.4, 4.9, iron, x, y, zc, 16)
      m.scale.set(1, 1, 1)
      q.push(m)
      for (const k of [-1, 1]) q.push(cylX(3, 4.7, iron, x, y + (y > 40 ? -0.6 : 0.6), zc + k * 3.4, 16))
    }
    return bakeMeshes(q, iron)
  }
  const x0 = (-(CR.n - 1) * CR.pitch) / 2
  for (const i of range(CR.n)) g.add(seg(x0 + i * CR.pitch))
  for (const y of [13.6, 67.6]) g.add(cylX(2.2, CR.n * CR.pitch + 2, iron, 0, y, zc, 16))
  // 头尾两片带脚
  for (const s of [-1, 1]) for (const k of [-1, 1]) g.add(lathe([[0.001, 0], [2.2, 0], [2, 1.4], [1.2, 3], [1.4, 8], [2.2, 12.4], [0.001, 12.6]], iron, 14).translateX(s * -x0).translateZ(zc + k * 3.8))
  // 铜管架：前后各两根立柱，顶上一圈横杆，中段前面再加一根
  for (const s of [-1, 1]) {
    for (const z of [zc - 6.8, CR.z]) g.add(cyl(1, 1, CR.bar - 1, brass, { x: s * CR.x, y: 1, z }, 14), cyl(2.4, 2.6, 1.2, brass, { x: s * CR.x, z }, 20), ball(1.9, brass, { x: s * CR.x, y: CR.bar + 1, z }, undefined, [14, 10]), ...[40, 68].map((y) => ball(1.5, brass, { x: s * CR.x, y, z }, undefined, [12, 8])))
    g.add(...[13.6, 40, CR.bar].map((y) => cylZ(0.8, CR.z - zc + 6.8, brass, s * CR.x, y, (CR.z + zc - 6.8) / 2, 12)))
    // 暖气片接到架子上的横管
    g.add(cylX(1.1, CR.x + x0 - 2, brass, s * ((CR.x - x0) / 2 + 1), 13.6, zc, 14), cylX(1.7, 1.6, brass, s * (-x0 + 4), 13.6, zc, 6))
  }
  for (const [y, z] of [[CR.bar, CR.z], [68, CR.z], [CR.bar, zc - 6.8]]) g.add(cylX(0.9, CR.x * 2, brass, 0, y, z, 14))
  // 手轮阀：装在左边立柱脚上
  g.add(cylZ(1.5, 3, brass, -CR.x, 13.6, CR.z + 1.8, 16), cylZ(0.6, 3, brass, -CR.x, 13.6, CR.z + 3.4, 10), at(-CR.x, 13.6, CR.z + 4.4, torus(2.1, 0.5, wheel, {}, PI * 2, [8, 24]), ...[0, 1].map((i) => rbox(4, 0.6, 0.6, wheel, { y: -0.3 }, 0.15).rotateZ((i * PI) / 2)), cylZ(0.9, 1, wheel, 0, 0, 0, 12)))
  return g
}

// ---------- 淋浴玻璃隔断：一片落地玻璃插在地槽里，左边靠墙型材、右边一根落地立柱，顶上骑着一只双层置物篮 ----------

const GS = { w: 92, h: 196, y: 3.4, top: 192 }
/** 骑在玻璃上的篮子：中心 x、上下两层篮底 y */
const GB = { x: 12, w: 30, d: 11, ys: [150, 112] }
function glassScreen(p: string[]) {
  const [metal, bottle, cap] = p
  const g = new THREE.Group()
  const hw = GS.w / 2
  // 地槽、顶边、靠墙型材、立柱 + 法兰底座
  g.add(rbox(GS.w, 2.4, 3.6, metal, {}, 0.5), rbox(GS.w, 1.4, 1.6, metal, { y: 2.2 }, 0.3), rbox(2.4, GS.h - 2, 3.2, metal, { x: -hw + 1.2, y: 2 }, 0.4), rbox(GS.w - 3, 2, 2, metal, { y: GS.top - 0.6 }, 0.5))
  g.add(cyl(1.6, 1.6, GS.h - 2, metal, { x: hw - 1.8, y: 0.4 }, 18), puck(1.8, 1.8, metal, { x: hw - 1.8, y: GS.h - 1.8 }))
  // 玻璃 + 两只夹子，中段一条磨砂带
  const pane = rbox(GS.w - 5, GS.top - GS.y + 0.2, 0.8, '#cfe6ec', { x: -0.4, y: GS.y }, 0.1)
  g.add(ghost(pane, '#c4e0e8', 0.34))
  for (const y of [40, 150]) g.add(rbox(4.6, 4, 2.4, metal, { x: hw - 3.6, y }, 0.4))
  // 置物篮：两根挂条从玻璃顶上弯过来，后面一对橡皮脚抵着玻璃
  const z0 = 1.2
  for (const s of [-1, 1]) {
    const x = GB.x + s * 11
    g.add(tube([[x, GS.top - 8, -2.2], [x, GS.top + 0.6, -2.2], [x, GS.top + 2, -1.6], [x, GS.top + 2, 1], [x, GS.top + 0.6, 1.9], [x, GS.top - 8, 1.9], [x, 140, 1.9], [x, GB.ys[1] - 0.4, 1.9]], 0.5, metal, { seg: 60, radial: 8 }), ball(0.5, metal, { x, y: GB.ys[1] - 0.4, z: 1.9 }), ball(0.5, metal, { x, y: GS.top - 8, z: -2.2 }))
    g.add(cylZ(1, 1.5, DARK, x, GB.ys[1] + 2, 1.1, 14))
  }
  for (const y of GB.ys) {
    const zc = z0 + 1 + GB.d / 2
    const rim = (yy: number, t: number) => tube(oval(GB.w / 2, GB.d / 2, yy, 8, 32).map(([a, b, c]): V3 => [a + GB.x, b, c + zc]), t, metal, { seg: 64, radial: 6, closed: true })
    g.add(rim(y + 6.4, 0.42), rim(y, 0.42))
    g.add(bakeMeshes(range(11).map((i) => box(0.5, 0.5, GB.d - 0.2, metal, { x: GB.x + (i - 5) * 2.7, y: y - 0.25, z: zc })), metal))
    for (const s of [-1, 1]) g.add(...[-13, -4.4, 4.4, 13].map((k) => cyl(0.28, 0.28, 6.4, metal, { x: GB.x + k, y, z: zc + s * (GB.d / 2 - 0.05) }, 6)))
  }
  // 上层：三只瓶子；下层空着，右边立柱上挂一只刮水器
  const zc = z0 + 1 + GB.d / 2
  for (const [x, h, r, c] of [[-8.6, 15, 3.4, bottle], [0, 17.4, 3.2, shade(bottle, -0.1)], [8.2, 12, 3.6, cap]] as [number, number, number, string][]) {
    g.add(lathe([[0.001, 0], [r - 0.4, 0], [r, 0.5], [r, h - 2.4], [r * 0.7, h - 0.8], [1.3, h - 0.2], [1.3, h], [0.001, h]], c, 22).translateX(GB.x + x).translateY(GB.ys[0] + 0.25).translateZ(zc))
    g.add(cyl(1.5, 1.5, 1.6, c === cap ? bottle : cap, { x: GB.x + x, y: GB.ys[0] + h, z: zc }, 14), cyl(0.4, 0.4, 1.6, metal, { x: GB.x + x, y: GB.ys[0] + h + 1.4, z: zc }, 8), rbox(1.2, 0.8, 4, c === cap ? bottle : cap, { x: GB.x + x, y: GB.ys[0] + h + 2.6, z: zc + 1 }, 0.3))
  }
  const q = at(-26, 100, 0.4, cylZ(1.5, 0.8, metal, 0, 18, 0.4, 16), cappedTube([[0, 18, 0.6], [0, 18, 2.6], [0, 19.6, 3]], 0.45, metal, { seg: 12, radial: 8 }), torus(1.7, 0.4, metal, { y: 17, z: 2 }, PI * 2, [8, 20]), rbox(1.8, 15.6, 1.4, cap, { z: 2 }, 0.5), rbox(24, 2, 1.8, cap, { y: -1.8, z: 2 }, 0.5), rbox(24, 2.2, 0.5, DARK, { y: -3.6, z: 2 }, 0.1))
  g.add(q)
  return g
}
const GS_SURFS: SurfaceDef[] = [{ y: GB.ys[1] + 0.3, h: 30, shape: [rectPoly(GB.x - 13.6, -2.4, GB.x + 13.6, 7)] }]

// ---------- 搓衣板洗衣盆：搪瓷椭圆盆里一盆泡沫水，斜靠一块木框搓衣板；盆边搁着肥皂碟和板刷 ----------

const WS = { hw: 23, hd: 16.5, h: 14 }
function washboardSet(p: string[]) {
  const [enamel, rim, wood] = p
  const g = new THREE.Group()
  // 盆：外皮、卷边、内壁一次放样；底下一圈矮足
  const [a, b] = [WS.hw, WS.hd]
  g.add(tagMat(loft([oval(a - 6, b - 5.4, 0), oval(a - 5.4, b - 4.8, 0), oval(a - 5.2, b - 4.6, 1.2), oval(a - 3.4, b - 2.8, 4), oval(a - 1.8, b - 1.4, 9), oval(a - 1, b - 0.8, WS.h - 0.8), oval(a - 1.6, b - 1.4, WS.h - 0.8), oval(a - 2.4, b - 2, 9), oval(a - 4, b - 3.4, 4.2), oval(a - 6.4, b - 5.6, 1.8)], enamel), 'ceramic'))
  g.add(tube(oval(a - 0.7, b - 0.6, WS.h - 0.5, 2, 48), 0.65, rim, { seg: 72, radial: 8, closed: true }))
  for (const s of [-1, 1]) g.add(cappedTube([[s * (a - 3), 8.4, -5], [s * (a + 1), 9.2, -4.6], [s * (a + 2), 9.8, 0], [s * (a + 1), 9.2, 4.6], [s * (a - 3), 8.4, 5]], 0.6, rim, { seg: 22, radial: 8 }))
  // 泡沫水
  const wy = 9.6
  g.add(loft([oval(a - 6, b - 5.2, 2.2), oval(a - 3.9, b - 3.3, 4.6), oval(a - 2.1, b - 1.7, wy)], '#cfe3ea'))
  for (const [x, z, r] of [[8, 7, 3.4], [12.6, 3.6, 2.8], [4, 9.4, 2.6], [14.6, -2, 2.3], [11, 7.8, 2.2], [-12, 5.4, 2.8], [-8, 8.6, 2.4], [-15, 1.6, 2], [9, 3, 2.2]]) g.add(ball(r, '#f7fbfc', { x, y: wy + 0.2, z }, [1, 0.62, 1], [12, 8]))
  // 搓衣板：两根边料、上下横档、波纹板；下脚抵着盆底，靠在后沿
  const wb = at(-3, 2.6, 5.4)
  for (const s of [-1, 1]) wb.add(rbox(2, 35, 2, wood, { x: s * 9.6 }, 0.5))
  wb.add(rbox(17.6, 5, 1.6, wood, { y: 28.6 }, 0.4), rbox(17.6, 2, 1.6, wood, { y: 4 }, 0.4), rbox(17.4, 23, 0.6, shade(rim, 0.05), { y: 5.8 }, 0.1))
  wb.add(tagMat(bakeMeshes(range(12).map((i) => cylX(0.62, 17.2, STEEL, 0, 7.2 + i * 1.82, 0.4, 8)), STEEL), 'metal'), tagMat(bakeMeshes(range(12).map((i) => cylX(0.62, 17.2, STEEL, 0, 7.2 + i * 1.82, -0.4, 8)), STEEL), 'metal'))
  wb.rotation.x = -0.62
  g.add(wb)
  // 肥皂碟 + 板刷：摆在盆前沿的搭板上
  g.add(rbox(17, 1, 7.4, wood, { x: 12, y: WS.h, z: b - 6.2, ry: 0.42 }, 0.3))
  const deck = at(12, WS.h + 0.9, b - 6.2, puckOval(3.6, 2.5, 1.8, '#e9d9a4', -4), rbox(8, 1.7, 3.8, wood, { x: 3.6, y: 1.9 }, 0.6), rbox(7.4, 2, 3.2, '#e8ddc4', { x: 3.6, y: -0.05 }, 0.2))
  deck.rotation.y = 0.42
  g.add(deck)
  return g
}
/** 椭圆肥皂块 */
function puckOval(rx: number, rz: number, h: number, color: string, x: number) {
  const m = puck(2, h, color, { x })
  m.scale.set(rx / 2, 1, rz / 2)
  return m
}

// ---------- 素材表 ----------

const BUCKET_PALS: Pal[] = [
  ['japanese', [J.hinoki, '#b9774a', J.washi]],
  ['chinese', ['#a5653f', CN.brass, '#d9c39a']],
  ['nordic', [N.oak, '#8d9296', N.linen]],
  ['modern', [M.walnut, M.black, M.light]],
]
const TRAY_PALS: Pal[] = [
  ['nordic', [N.oak, '#8d9296', N.sage]],
  ['japanese', [J.wood, J.sumi, J.washi]],
  ['modern', [M.walnut, BRASS, M.white]],
  ['cute', [C.woodL, '#e0b3a4', C.sakura]],
]
const TRI_PALS: Pal[] = [
  ['modern', [M.white, M.white, M.gray]],
  ['modern', [M.walnut, M.walnut, M.black]],
  ['nordic', [N.oak, N.white, '#8d9296']],
  ['japanese', [J.hinoki, J.hinoki, J.sumi]],
  ['classic', [CL.ivory, CL.ivory, CL.gold]],
]
const ROLLER_PALS: Pal[] = [
  ['farmhouse', [F.oak, F.white, F.navy]],
  ['farmhouse', ['#a97a4c', F.linen, F.barn]],
  ['nordic', [N.oakL, N.white, N.sage]],
  ['retro', [R.caramel, R.cream, R.teal]],
]
const FLIP_PALS: Pal[] = [
  ['nordic', [N.oak, N.white, '#8d9296']],
  ['farmhouse', [F.white, F.sage, F.iron]],
  ['modern', [M.walnut, M.light, M.black]],
  ['japanese', [J.hinoki, J.washi, J.sumi]],
]
const SEAT_PALS: Pal[] = [
  ['modern', ['#b88a5a', M.silver, M.char]],
  ['nordic', [N.oak, '#f1f0ec', N.gray]],
  ['japanese', [J.hinoki, J.sumi, J.sumi]],
  ['classic', [CL.ivory, CL.gold, CL.walnut]],
]
const DRYER_PALS: Pal[] = [
  ['modern', [M.white, '#5b5f68', M.light]],
  ['modern', ['#4a4c52', M.white, BRASS]],
  ['nordic', [N.white, N.blue, N.oak]],
  ['cute', [C.white, C.pink, C.sakura]],
]
const CART_PALS: Pal[] = [
  ['industrial', ['#d8cfbd', I.iron, I.leather]],
  ['modern', [M.light, M.silver, M.char]],
  ['nordic', [N.linen, N.white, N.oak]],
  ['farmhouse', [F.white, F.iron, F.navy]],
]
const DECK_PALS: Pal[] = [
  ['nordic', ['#c08a57', '#b9bdbd', M.char]],
  ['japanese', [J.hinoki, '#8f8f88', J.sumi]],
  ['modern', [M.walnut, '#d9d7d0', M.black]],
  ['chinese', ['#a5653f', '#a9b0a6', CN.ink]],
]
const RAD_PALS: Pal[] = [
  ['classic', [CL.ivory, CL.gold, CL.ivory]],
  ['classic', ['#4a4f55', CL.gold, '#4a4f55']],
  ['farmhouse', [F.white, '#8d8f90', F.oak]],
  ['industrial', ['#5e6166', '#b5774d', I.rust]],
  ['retro', ['#8fb3ab', R.caramel, R.cream]],
]
const GLASS_PALS: Pal[] = [
  ['modern', [M.black, '#8fa3a8', M.white]],
  ['modern', [M.silver, '#6d7f8c', M.white]],
  ['nordic', ['#e9e6df', N.sage, N.white]],
  ['classic', [CL.gold, CL.sage, CL.ivory]],
]
const WASH_PALS: Pal[] = [
  ['farmhouse', [F.white, F.navy, F.oak]],
  ['retro', ['#8fc0b5', '#fbf5e6', R.caramel]],
  ['japanese', [J.washi, J.sumi, J.hinoki]],
  ['nordic', [N.gray, N.white, N.oakL]],
]

export const BATH_LAUNDRY: AssetDef[] = [
  define('wl-foot-bucket', '泡脚木桶', 'toiletry', [42.8, 40.9, 46.6], BUCKET_PALS, footBucket, { type: 'wet-supply', tags: ['personal-care', 'spot-basin'], mats: ['wood', 'metal', 'fabric'] }),
  define('wl-tub-tray', '伸缩浴缸置物架', 'toiletry', [TT.w, TT.d, 21.7], TRAY_PALS, fitBuild(tubTray), { ...PROP, type: 'wet-supply', tags: ['spot-tub'], mats: ['wood', 'metal', 'paper'], surface: 3, surfaceShape: [rectPoly(-25, -9.6, -14, 9.6)] }),
  fronted(1.4, 'wl-tri-mirror', '三面镜柜', 'toiletry', [TM.w, TM.d, TM.h], TRI_PALS, triMirror, { type: 'mirror', tags: ['cabinet', 'wet-supply'], mats: ['wood', 'wood', 'metal'], mount: TM.mount, surfaces: TM_SURFS, openable: true }),
  define('wl-roller-towel', '滚筒毛巾架', 'toiletry', [RT.w, RT.d, RT.h], ROLLER_PALS, rollerTowel, { type: 'towel-rail', tags: ['spot-basin', 'wet-supply'], mats: ['wood', 'fabric', 'fabric'], mount: RT.mount }),
  define('wl-flip-dryer', '翻板晾衣架', 'toiletry', [FD.w, FD.d, FD.h], FLIP_PALS, flipDryer, { type: 'wet-supply', tags: ['cabinet', 'laundry-supply'], mats: ['wood', 'paint', 'metal'], mount: FD.mount, surfaces: [
      { y: FD.hy - 2, h: 26, inside: true, shape: [rectPoly(-28.6, -8.4, 28.6, 1.4)] },
      { y: FD.shelf, h: 24, inside: true, shape: [rectPoly(-28.6, -8.4, 28.6, 0.8)] },
      { y: FD.mount + FD.h - 2.8, h: 20, shape: [rectPoly(-31, -10, 31, 8)] },
    ], openable: true }),
  define('wl-fold-seat', '折叠淋浴凳', 'toiletry', [FS.w, FS.d, FS.h], SEAT_PALS, foldSeat, { type: 'wet-supply', tags: ['seat', 'spot-shower'], mats: ['wood', 'metal', 'plastic'], mount: FS.mount }),
  define('wl-dryer-shelf', '吹风机收纳架', 'toiletry', [DS.w, DS.d, DS.h], DRYER_PALS, dryerShelf, { type: 'hair-dryer', tags: ['cabinet', 'spot-basin', 'wet-supply'], mats: ['metal', 'plastic', 'plastic'], mount: DS.mount }),
  define('wl-hotel-cart', '挂杆洗衣车', 'toiletry', [64.8, 46.8, HC.h], CART_PALS, hotelCart, {
    type: 'hamper',
    tags: ['wet-supply', 'spot-laundry'],
    mats: ['fabric', 'metal', 'leather'],
    surfaces: [{ y: HC.h + 0.3, kind: 'hook', h: 84, shape: [rectPoly(-26, -1.6, 26, 1.4)] }],
  }),
  define('wl-bath-deck', '浴室木地台', 'toiletry', [BD.w, BD.d, BD.h], DECK_PALS, bathDeck, { type: 'bath-mat', tags: ['spot-shower', 'wet-supply'], mats: ['wood', 'stone', 'plastic'], surface: BD.h }),
  define('wl-column-radiator', '柱式暖气毛巾架', 'toiletry', [69.2, 25.3, 94], RAD_PALS, columnRadiator, {
    type: 'towel-rail',
    tags: ['heater', 'spot-laundry'],
    mats: ['metal', 'metal', 'metal'],
    surfaces: [{ y: CR.bar + 1.4, kind: 'hook', h: 86, shape: [rectPoly(-28, CR.z - 1.6, 28, CR.z + 1.4)] }],
  }),
  define('wl-glass-screen', '淋浴玻璃隔断', 'toiletry', [GS.w, 16.4, GS.h], GLASS_PALS, fitBuild(glassScreen), { type: 'wet-supply', mats: ['metal', 'plastic', 'plastic'], surfaces: GS_SURFS }),
  define('wl-washboard-set', '搓衣板洗衣盆', 'toiletry', [51.2, 33.6, 31.6], WASH_PALS, fitBuild(washboardSet), { ...PROP, type: 'laundry-supply', tags: ['wet-supply'], mats: ['ceramic', 'metal', 'wood'] }),
]
