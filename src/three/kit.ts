// 素材制作工具箱：所有素材包（assets.ts、packs/*.ts）共用的类型、配色和小部件。
//
// 约定（写新素材前必读）：
//   - 单位 cm。局部坐标原点在占地中心的地面上：宽沿 x，进深沿 z，高沿 y。
//   - 背面（贴墙一侧）朝 -z，正面朝 +z。rbox / cyl / cup 等的 at.y 是底面高度，ball / torus 的 at.y 是中心。
//   - 描边由 addOutlines 统一加，build 里不用管；不想描边的小贴片设 userData.noOutline = true。
//   - 不要让两个面在同一平面上重叠（会闪烁）：贴在表面上的东西至少浮出 0.3cm，或者整体嵌进去。
//   - 容器（杯、碗、花盆、桶、箱）用 cup / tray 做成空心，里面的东西放在口沿以下。
//   - 只有玩偶、角色类才加 face()，家具和日用品不要加脸。
//   - 桌、柜等可以在上面摆东西的家具：本体保持空的，声明 surface（顶面高度），
//     不规则顶面再给 surfaceShape；桌上的东西做成独立的 prop 素材。

import * as THREE from 'three'
import { cached, cyl, gradientMap, rbox, shade, toon, useAnisotropy } from './toon'
import { syncMatrix } from './matrices'
import { G, sideSlab } from './geo'

export * from './assetMeta'
import { rectPoly, type Poly, type SurfaceDef } from './assetMeta'

/** 把若干对象放进一个新 Group（实现在 geo.ts，这里转出，老代码照旧从 kit 引入） */
export { G }

/** 竖直的屏幕 / 发光面板：用很薄的圆角盒，正面朝 +z */
export function glow(w: number, h: number, color: string, at: { x?: number; y: number; z: number; rx?: number; ry?: number }, k = 0.55) {
  const m = rbox(w, h, 0.6, color, at, 0.3)
  m.material = toon(color, { emissive: k })
  m.userData.noOutline = true
  return m
}

/** 四条腿 */
export function legs(w: number, d: number, h: number, color: string, r = 2.2, inset = 6, round = true) {
  const g = new THREE.Group()
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const at = { x: sx * (w / 2 - inset), z: sz * (d / 2 - inset) }
      g.add(round ? cyl(r, r * 0.8, h, color, at, 12) : rbox(r * 2, h, r * 2, color, at, 0.6))
    }
  return g
}

/** 一根两端已知的细杆 */
export function rod(ax: number, ay: number, bx: number, by: number, r: number, color: string, z = 0) {
  const len = Math.hypot(bx - ax, by - ay)
  const m = cyl(r, r, len, color, {}, 8)
  m.position.set((ax + bx) / 2, (ay + by) / 2, z)
  m.rotation.z = Math.atan2(-(bx - ax), by - ay)
  return m
}


/** 按多边形挤出一块板（桌面、台面）：底面在 y，厚 t，带一点倒角（倒角往里收，轮廓不超出多边形） */
export function slab(poly: Poly, t: number, color: THREE.ColorRepresentation, y = 0) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)))
  const bevel = Math.min(1, t * 0.25)
  const geo = new THREE.ExtrudeGeometry(shape, { depth: t - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, bevel, 0)
  const m = new THREE.Mesh(geo, toon(color))
  m.position.y = y
  m.castShadow = true
  m.receiveShadow = true
  return m
}

// ---------- 真开口：带洞的板、空心外壳 ----------

/**
 * 洞的形状（板的局部坐标：x 以板中心为 0，y 以板底为 0）
 *   circle：圆心 (x, y)，半径 r；给 n 就开成正 n 边形（成片的小孔：孔小到看不出是不是正圆，8 边就够）
 *   rect  ：底边中点 (x, y)，宽 w 高 h，圆角 r
 *   arch  ：底边中点 (x, y)，宽 w 高 h，顶部是半圆（狗窝门、猫窝入口）
 *   poly  ：任意多边形（削角方孔这类），顶点顺序不限
 */
export type Hole =
  | { kind: 'circle'; x: number; y: number; r: number; n?: number }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r?: number }
  | { kind: 'arch'; x: number; y: number; w: number; h: number }
  | { kind: 'poly'; pts: [number, number][] }

function holePath(h: Hole) {
  const p = new THREE.Path()
  if (h.kind === 'poly') {
    p.setFromPoints(h.pts.map(([x, y]) => new THREE.Vector2(x, y)))
    p.closePath()
  } else if (h.kind === 'circle' && h.n) {
    for (let i = 0; i < h.n; i++) {
      const a = -(i / h.n) * Math.PI * 2
      if (i) p.lineTo(h.x + Math.cos(a) * h.r, h.y + Math.sin(a) * h.r)
      else p.moveTo(h.x + Math.cos(a) * h.r, h.y + Math.sin(a) * h.r)
    }
    p.closePath()
  } else if (h.kind === 'circle') {
    p.absarc(h.x, h.y, h.r, 0, Math.PI * 2, true)
  } else if (h.kind === 'arch') {
    const r = h.w / 2
    const top = h.y + Math.max(h.h - r, 0)
    p.moveTo(h.x - r, h.y)
    p.lineTo(h.x - r, top)
    p.absarc(h.x, top, r, Math.PI, 0, true)
    p.lineTo(h.x + r, h.y)
    p.lineTo(h.x - r, h.y)
  } else if ((h.r ?? 2) <= 0) {
    // 直角方孔：四个点（走下面的圆弧写法会生成一堆零半径的重复点，格子一多面数翻几倍）
    const x0 = h.x - h.w / 2
    const x1 = h.x + h.w / 2
    p.setFromPoints([new THREE.Vector2(x0, h.y), new THREE.Vector2(x0, h.y + h.h), new THREE.Vector2(x1, h.y + h.h), new THREE.Vector2(x1, h.y)])
    p.closePath()
  } else {
    const r = Math.min(h.r ?? 2, h.w / 2, h.h / 2)
    const x0 = h.x - h.w / 2
    const x1 = h.x + h.w / 2
    const y0 = h.y
    const y1 = h.y + h.h
    p.moveTo(x0 + r, y0)
    p.absarc(x0 + r, y0 + r, r, -Math.PI / 2, -Math.PI, true)
    p.lineTo(x0, y1 - r)
    p.absarc(x0 + r, y1 - r, r, Math.PI, Math.PI / 2, true)
    p.lineTo(x1 - r, y1)
    p.absarc(x1 - r, y1 - r, r, Math.PI / 2, 0, true)
    p.lineTo(x1, y0 + r)
    p.absarc(x1 - r, y0 + r, r, 0, -Math.PI / 2, true)
  }
  return p
}

/** 板角圆角的细分段数：1.5cm 的小圆角 4 段，越大越细，最多 12 段 */
const cornerSegments = (r: number) => Math.max(2, Math.min(12, Math.ceil(r * 2.5)))

/** 洞的圆弧（四分之一圈）按半径细分：一两厘米的小圆角 4 段，大洞 16 段 */
const holeSegments = (r: number) => (r <= 1.5 ? 4 : r <= 3 ? 6 : r <= 6 ? 10 : 16)

/**
 * 带洞的板：在 xy 平面里，宽 w（x 居中）、高 h（底边在 y = 0）、厚 t（z 居中），可以开多个真正透光的洞。
 * at 和 rbox 一样：at.y 是底面；ry 转 90° 就能当侧板用。
 * o.seg：圆弧的细分（默认按洞里最大的圆角半径取 4～16；圆孔一圈是它的两倍）；o.bevel：倒角宽（默认 min(0.4, t × 0.2)，0 = 不倒角）。
 * 孔多的板（散热孔、网面、藤编）用直角孔 / n 边形孔、不倒角：每个圆角孔加倒角要上千个三角面。
 */
export function holePanel(
  w: number,
  h: number,
  t: number,
  color: THREE.ColorRepresentation,
  holes: Hole[] = [],
  at: { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number } = {},
  corner = 1.5,
  o: { seg?: number; bevel?: number } = {},
) {
  let bevel = o.bevel ?? Math.min(0.4, t * 0.2)
  // 方孔顶到板边（柜口和底板、顶板齐平）：轮廓和洞重合，三角化会把洞口斜着填死一半。让洞离板边留一丝、整块板不倒角
  // （倒角把洞往外扩、把轮廓往里收，还是会碰上）
  const edge = 0.05
  const reach = (k: number) => (q: Hole) => q.kind === 'rect' && (q.x - q.w / 2 < -w / 2 + k || q.x + q.w / 2 > w / 2 - k || q.y < k || q.y + q.h > h - k)
  if (holes.some(reach(bevel * 2 + 0.01))) {
    bevel = 0
    holes = holes.map((q) => {
      if (q.kind !== 'rect' || !reach(edge)(q)) return q
      const x0 = Math.max(q.x - q.w / 2, -w / 2 + edge)
      const x1 = Math.min(q.x + q.w / 2, w / 2 - edge)
      const y0 = Math.max(q.y, edge)
      return { ...q, x: (x0 + x1) / 2, y: y0, w: x1 - x0, h: Math.min(q.y + q.h, h - edge) - y0 }
    })
  }
  // 圆角不能小于倒角：轮廓往里收 bevel 时四角会自交，板面三角化丢一大块（直接看穿）
  const r = corner > 0 ? Math.min(Math.max(corner, bevel), w / 2, h / 2) : 0
  const s = new THREE.Shape()
  if (r <= 0) s.setFromPoints([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)])
  else {
    // 板角按圆角半径细分（不走 curveSegments：那是给洞的圆弧用的，一律 16 段的话一块板光四个角就上百个点）
    const n = cornerSegments(r)
    const corner = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number) => {
      for (const p of new THREE.QuadraticBezierCurve(new THREE.Vector2(x0, y0), new THREE.Vector2(cx, cy), new THREE.Vector2(x1, y1)).getPoints(n).slice(1)) s.lineTo(p.x, p.y)
    }
    s.moveTo(-w / 2 + r, 0)
    s.lineTo(w / 2 - r, 0)
    corner(w / 2 - r, 0, w / 2, 0, w / 2, r)
    s.lineTo(w / 2, h - r)
    corner(w / 2, h - r, w / 2, h, w / 2 - r, h)
    s.lineTo(-w / 2 + r, h)
    corner(-w / 2 + r, h, -w / 2, h, -w / 2, h - r)
    s.lineTo(-w / 2, r)
    corner(-w / 2, r, -w / 2, 0, -w / 2 + r, 0)
  }
  for (const hole of holes) s.holes.push(holePath(hole))
  const arcs = holes.map((q) => (q.kind === 'poly' ? 0 : q.kind === 'rect' ? holeSegments(q.r ?? 0) : Math.max(8, holeSegments(q.kind === 'arch' ? q.w / 2 : q.r))))
  const geo = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, t - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: o.seg ?? Math.max(1, ...arcs) })
  geo.translate(0, 0, -t / 2 + bevel)
  const m = new THREE.Mesh(geo, toon(color))
  m.position.set(at.x ?? 0, at.y ?? 0, at.z ?? 0)
  m.rotation.set(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/**
 * 格栅孔：在 w × h 的板上开 cols × rows 个直角方孔（板条宽 bar、四周留边 margin），配 holePanel 用。
 * 方孔不带圆角：圆角每个角要细分，格子一多面数就上万（屏风、格子门都是几十个孔）。
 */
export function gridHoles(w: number, h: number, cols: number, rows: number, bar = 2.4, margin = 3): Hole[] {
  const holes: Hole[] = []
  const cw = (w - margin * 2 - bar * (cols - 1)) / cols
  const ch = (h - margin * 2 - bar * (rows - 1)) / rows
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) holes.push({ kind: 'rect', x: -w / 2 + margin + cw / 2 + i * (cw + bar), y: margin + j * (ch + bar), w: cw, h: ch, r: 0 })
  return holes
}

/** 洞的坐标换算：x 乘 sx（背板从外面看是左右镜像的）、y 平移 dy */
export function moveHole(o: Hole, sx: number, dy: number): Hole {
  if (o.kind === 'poly') return { kind: 'poly', pts: o.pts.map(([x, y]) => [x * sx, y + dy]) }
  return { ...o, x: o.x * sx, y: o.y + dy }
}

/**
 * 空心外壳：外尺寸 w × h × d、壁厚 t，原点在底面中心。每个面可以开洞（洞坐标用该面自己的局部坐标，从外面看）。
 * top / bottom 为 false 时不封顶 / 不封底（盒子、花箱、猫砂盆盆体）。
 */
export function shell(
  w: number,
  h: number,
  d: number,
  t: number,
  color: THREE.ColorRepresentation,
  opts: { front?: Hole[]; back?: Hole[]; left?: Hole[]; right?: Hole[]; top?: boolean; bottom?: boolean; /** 洞的圆角段数 */ seg?: number } = {},
) {
  const g = new THREE.Group()
  const o = { seg: opts.seg }
  const y0 = opts.bottom === false ? 0 : t
  const ih = h - y0 - (opts.top === false ? 0 : t)
  // 前后板盖住全宽，左右板夹在中间
  g.add(holePanel(w, ih, t, color, (opts.front ?? []).map((o) => moveHole(o, 1, -y0)), { y: y0, z: d / 2 - t / 2 }, undefined, o))
  g.add(holePanel(w, ih, t, color, (opts.back ?? []).map((o) => moveHole(o, -1, -y0)), { y: y0, z: -d / 2 + t / 2, ry: Math.PI }, undefined, o))
  g.add(holePanel(d - t * 2, ih, t, color, (opts.right ?? []).map((o) => moveHole(o, 1, -y0)), { x: w / 2 - t / 2, y: y0, ry: Math.PI / 2 }, undefined, o))
  g.add(holePanel(d - t * 2, ih, t, color, (opts.left ?? []).map((o) => moveHole(o, 1, -y0)), { x: -w / 2 + t / 2, y: y0, ry: -Math.PI / 2 }, undefined, o))
  if (opts.bottom !== false) g.add(rbox(w, t, d, color, {}, Math.min(t * 0.4, 1)))
  if (opts.top !== false) g.add(rbox(w, t, d, color, { y: h - t }, Math.min(t * 0.4, 1)))
  return g
}

// ---------- 画面：相框里的照片、挂画、屏幕画面 ----------

export type Draw = (g: CanvasRenderingContext2D, W: number, H: number) => void

/**
 * 画好的材质，按最近使用排（Map 的插入顺序）。键里有颜色，拖着调色盘走一遍就是上百张，所以按总像素设上限，
 * 超了从最久没用的开始释放；还摆在场景里的不受影响，three 下次画到它会重新上传。
 */
const painted = new Map<string, { mat: THREE.MeshToonMaterial; px: number }>()
const PAINT_BUDGET = 48e6
let paintedPx = 0

let blank: THREE.MeshToonMaterial | null = null
/** 只要几何（查穿模、量包围盒）时用它包住 build：画面不真的画，全给同一张空白材质 */
export function geometryOnly<T>(build: () => T): T {
  if (blank) return build()
  blank = new THREE.MeshToonMaterial({ color: '#ffffff' })
  try {
    return build()
  } finally {
    blank = null
  }
}

/** 在 W × H 像素的画布上作画，得到贴图材质；key 和尺寸相同的共用。emissive > 0 时自发光；loop：横向首尾相接（绕一圈的瓶身） */
export function paintMat(key: string, W: number, H: number, draw: Draw, { emissive = 0, loop = false } = {}) {
  if (blank) return blank
  const k = `${key}|${W}x${H}|${emissive}`
  const hit = painted.get(k)
  if (hit) {
    painted.delete(k)
    painted.set(k, hit)
    return hit.mat
  }
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  draw(cv.getContext('2d')!, W, H)
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  if (loop) tex.wrapS = THREE.RepeatWrapping
  useAnisotropy(tex)
  const mat = new THREE.MeshToonMaterial({ map: tex, color: '#ffffff', gradientMap: gradientMap() })
  if (emissive > 0) {
    mat.emissive = new THREE.Color('#ffffff')
    mat.emissiveMap = tex
    mat.emissiveIntensity = emissive
  }
  painted.set(k, { mat, px: W * H })
  paintedPx += W * H
  for (const [old, e] of painted) {
    if (paintedPx <= PAINT_BUDGET || old === k) break
    painted.delete(old)
    paintedPx -= e.px
    e.mat.map!.dispose()
    e.mat.dispose()
  }
  return mat
}

/** 把画贴到任意形状上：不描边、接收阴影 */
export function paintOn(geo: THREE.BufferGeometry, mat: THREE.MeshToonMaterial): THREE.Mesh<THREE.BufferGeometry, THREE.MeshToonMaterial> {
  const m = new THREE.Mesh(geo, mat)
  m.userData.noOutline = true
  m.receiveShadow = true
  return m
}

/** 贴图从正前方（'z'）或正上方（'y'）平着投到面上，画布盖住 ±half 的方形 */
export function projectUV(geo: THREE.BufferGeometry, half: number, from: 'y' | 'z') {
  const p = geo.getAttribute('position')
  const uv = geo.getAttribute('uv')
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / (2 * half), 0.5 + (from === 'y' ? -p.getZ(i) : p.getY(i)) / (2 * half))
  return geo
}

/**
 * 画布面板：在 w × h（cm）的竖直面板上用 Canvas 作画，正面朝 +z，at.y 为底边。
 * 画面天然被裁在面板范围内，不会像拼贴小网格那样溢出画框。key 相同的画面共用贴图。
 * 默认每厘米 12 像素、长边不超过 512；满幅的大画给 at.hd（长边像素上限），密度放到每厘米 24。
 * at.part = [i, n]：n 扇连成一幅的画（屏风），这块是第 i 扇；draw 画的是 n × w 宽的整幅，各扇共用一张贴图。
 * emissive > 0 时自发光（屏幕）。不描边。
 * 材质（按画面 + 自发光）和几何（按尺寸）都是全局共用的：要改材质属性（抠形、polygonOffset…）先 clone 再改。
 */
export function paintPanel(
  w: number,
  h: number,
  key: string,
  draw: Draw,
  at: { x?: number; y?: number; z?: number; rx?: number; ry?: number; hd?: number; part?: [i: number, n: number] } = {},
  emissive = 0,
) {
  const pxPerCm = Math.min(at.hd ? 24 : 12, (at.hd ?? 512) / Math.max(w, h))
  const [i, n] = at.part ?? [0, 1]
  const px = (cm: number) => Math.max(16, Math.round(cm * pxPerCm))
  const geo = cached(`pp${w},${h},${i}/${n}`, () => {
    const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0)
    const uv = g.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / n)
    return g
  })
  const m = paintOn(geo, paintMat(key, px(w * n), px(h), draw, { emissive }))
  m.position.set(at.x ?? 0, at.y ?? 0, at.z ?? 0)
  m.rotation.set(at.rx ?? 0, at.ry ?? 0, 0)
  return m
}

/** 圆形的画面（团扇、表盘）：半径 r，朝 +z，圆心在 (at.x, at.y)；画的时候当成 2r × 2r 的方画布 */
export function paintRound(r: number, key: string, draw: Draw, at: Omit<NonNullable<Parameters<typeof paintPanel>[4]>, 'part'> = {}, seg = 40) {
  const m = paintPanel(r * 2, r * 2, key, draw, at)
  m.geometry = cached(`pd${r},${seg}`, () => new THREE.CircleGeometry(r, seg))
  return m
}

/** 瓷盘盘面的画：沿盘子内面的轮廓 [半径, 高]（从口沿到圆心）铺一层，从正上方投影，画布（px 见方）顶边朝后（-z） */
export function paintPlate(profile: [number, number][], key: string, draw: Draw, px: number, seg = 32) {
  const geo = cached(`ppl${JSON.stringify(profile)},${seg}`, () => projectUV(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), profile[0][0], 'y'))
  const m = paintOn(geo, paintMat(key, px, px, draw))
  m.userData.mat = 'ceramic'
  return m
}

/** 现成的画：风景（天空、远山、近山、太阳、云） */
export function paintLandscape(sky: string, hill: string, sun: string) {
  return (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = sky
    g.fillRect(0, 0, W, H)
    g.fillStyle = sun
    g.beginPath()
    g.arc(W * 0.72, H * 0.3, Math.min(W, H) * 0.12, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#ffffff'
    for (const [x, y, r] of [
      [0.2, 0.22, 0.07],
      [0.28, 0.2, 0.09],
      [0.36, 0.23, 0.06],
    ]) {
      g.beginPath()
      g.arc(W * x, H * y, Math.min(W, H) * r, 0, Math.PI * 2)
      g.fill()
    }
    const mountain = (cx: number, top: number, half: number, color: string) => {
      g.fillStyle = color
      g.beginPath()
      g.moveTo(W * (cx - half), H)
      g.lineTo(W * cx, H * top)
      g.lineTo(W * (cx + half), H)
      g.closePath()
      g.fill()
    }
    mountain(0.32, 0.38, 0.5, shade(hill, 0.18))
    mountain(0.78, 0.55, 0.45, hill)
    // 雪顶
    g.fillStyle = '#ffffff'
    g.beginPath()
    g.moveTo(W * 0.32, H * 0.38)
    g.lineTo(W * (0.32 - 0.1), H * (0.38 + 0.124))
    g.lineTo(W * (0.32 + 0.1), H * (0.38 + 0.124))
    g.closePath()
    g.fill()
  }
}

/** 现成的画：一枝花 */
export function paintFlower(ground: string, petal: string, center: string) {
  return (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = ground
    g.fillRect(0, 0, W, H)
    const cx = W / 2
    const cy = H * 0.35
    const r = Math.min(W, H) * 0.11
    g.strokeStyle = '#4f9e5b'
    g.lineWidth = Math.max(2, W * 0.03)
    g.beginPath()
    g.moveTo(cx, cy)
    g.lineTo(cx, H * 0.86)
    g.stroke()
    g.fillStyle = '#78c47a'
    for (const s of [-1, 1]) {
      g.beginPath()
      g.ellipse(cx + s * W * 0.1, H * 0.6, W * 0.11, H * 0.035, -s * 0.5, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = petal
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2
      g.beginPath()
      g.arc(cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 1.2, r, 0, Math.PI * 2)
      g.fill()
    }
    g.fillStyle = center
    g.beginPath()
    g.arc(cx, cy, r * 0.75, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = shade(ground, -0.12)
    g.fillRect(cx - W * 0.16, H * 0.82, W * 0.32, H * 0.12)
  }
}

/** 现成的画：几何抽象（大圆 + 色块 + 横线） */
export function paintAbstract(ground: string, a: string, line: string) {
  return (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = ground
    g.fillRect(0, 0, W, H)
    g.fillStyle = a
    g.beginPath()
    g.arc(W * 0.36, H * 0.42, Math.min(W, H) * 0.26, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = shade(a, -0.25)
    g.fillRect(W * 0.58, H * 0.3, W * 0.24, H * 0.55)
    g.fillStyle = line
    g.fillRect(W * 0.12, H * 0.74, W * 0.6, Math.max(2, H * 0.035))
    g.fillStyle = shade(a, 0.2)
    g.beginPath()
    g.arc(W * 0.8, H * 0.18, Math.min(W, H) * 0.07, 0, Math.PI * 2)
    g.fill()
  }
}

// ---------- 柜门、抽屉：可开合的部件 ----------

/**
 * 开合动作（挂在门扇 / 抽屉的 Group 的 userData.door 上，poseDoors 按家具的 open 状态摆）：
 *   swing ：平开门，绕 Group 原点的竖轴转 angle 弧度（three.js rotation.y 的增量；铰链在左、门往 +x 伸的，往外开是负角）
 *   slide ：推拉门，沿 x 平移 dx
 *   drawer：抽屉，沿 +z 拉出 dz
 *   flap  ：翻门 / 翻斗，绕 Group 原点的横轴转 angle 弧度（rotation.x 的增量；底边铰链往外翻是正角）
 */
export type DoorMotion = { kind: 'swing'; angle: number } | { kind: 'slide'; dx: number } | { kind: 'drawer'; dz: number } | { kind: 'flap'; angle: number }

/** 把一个部件标成会动的（门扇、抽屉…）。部件本身的 position / rotation 是关着时的位姿 */
export function movable<T extends THREE.Object3D>(o: T, m: DoorMotion): T {
  o.userData.door = m
  return o
}

/**
 * 标成「部件里面的东西」（抽屉里码着的衣物这类）：放在会动的部件（movable）里，部件关严时不画（poseDoor 管可见性），
 * 一格格抽屉里几百个小零件不再每帧白画、白投影。合并网格时它自成一组（toon.ts mergeMeshes），不和抽屉面板并在一起。
 */
export function innards<T extends THREE.Object3D>(o: T): T {
  o.userData.innards = true
  return o
}

/** 部件自己的「里面的东西」（不含套在里面的别的会动部件的） */
function innardsOf(part: THREE.Object3D, out: THREE.Object3D[] = []) {
  for (const c of part.children) {
    if (c.userData.door) continue
    if (c.userData.innards) out.push(c)
    else innardsOf(c, out)
  }
  return out
}


/** 按开 / 关摆好模型里所有会动的部件（可以反复调用，不会累积） */
export function poseDoors(root: THREE.Object3D, open: boolean) {
  for (const o of doorParts(root)) poseDoor(o, open ? 1 : 0)
}

/** 模型里会动的部件（门扇、抽屉…），按遍历顺序：同一件素材的模型顺序固定，下标可以当部件的编号 */
export function doorParts(root: THREE.Object3D) {
  const out: THREE.Object3D[] = []
  root.traverse((o) => {
    if (o.userData.door) out.push(o)
  })
  return out
}

/** 把一个会动的部件摆到开合程度 open（0 = 关着，1 = 开到底，中间按比例） */
export function poseDoor(o: THREE.Object3D, open: number) {
  const m = o.userData.door as DoorMotion
  const base = (o.userData.doorBase ??= { p: o.position.clone(), r: o.rotation.clone() }) as { p: THREE.Vector3; r: THREE.Euler }
  o.position.copy(base.p)
  o.rotation.copy(base.r)
  if (m.kind === 'swing') o.rotation.y += m.angle * open
  else if (m.kind === 'flap') o.rotation.x += m.angle * open
  else if (m.kind === 'slide') o.position.x += m.dx * open
  else o.position.z += m.dz * open
  for (const c of innardsOf(o)) c.visible = open > 0
  // 静态矩阵（freezeMatrices）的模型也要跟着变
  if (!o.matrixAutoUpdate) syncMatrix(o)
}

/** 模型里会动的部件个数 */
export function countDoors(root: THREE.Object3D) {
  let n = 0
  root.traverse((o) => {
    if (o.userData.door) n++
  })
  return n
}

/** 平开门开到多少度（弧度）：约 100°，门扇转到柜子侧面外，里面看得清 */
export const SWING_OPEN = (100 * Math.PI) / 180

/**
 * 柜体（正面敞开的箱子）：背板、两侧、顶板、底板，外尺寸 w × h × d，板厚 t，原点在底面中心、正面朝 +z。
 * base 为踢脚 / 底座高度（底板抬到 base 上，下面是一块缩进的踢脚板）。门、抽屉另外做，层板用 shelvesIn。
 */
export function carcass(w: number, h: number, d: number, color: string, opts: { t?: number; base?: number; plinth?: string; back?: string; top?: boolean } = {}) {
  const t = opts.t ?? 1.8
  const base = opts.base ?? 0
  const g = new THREE.Group()
  g.add(rbox(w - t * 2, h - base - t, t, opts.back ?? shade(color, -0.04), { y: base, z: -d / 2 + t / 2 }, 0.3))
  for (const s of [-1, 1]) g.add(rbox(t, h, d, color, { x: (s * (w - t)) / 2 }, 0.3))
  if (opts.top !== false) g.add(rbox(w - t * 2 + 0.01, t, d, color, { y: h - t }, 0.3))
  g.add(rbox(w - t * 2, t, d - t, color, { y: base, z: t / 2 }, 0.3))
  if (base > 0) g.add(rbox(w - t * 2, base, d - 4, opts.plinth ?? shade(color, -0.12), { z: -1 }, 0.3))
  return g
}

/** 柜内层板：每个 y 是层板顶面高度（= surfaces 的 y），柜体外宽 w、外深 d，侧板厚 t。两头和后沿各嵌进侧板 / 背板 0.2（不留缝，层板不悬着） */
export function shelvesIn(w: number, d: number, ys: number[], color: string, t = 1.8, th = 1.6) {
  const g = new THREE.Group()
  for (const y of ys) g.add(rbox(w - t * 2 + 0.4, th, d - t - 0.4, color, { y: y - th, z: t / 2 - 0.4 }, 0.3))
  return g
}

/** 柜内一根挂衣杆（两端杆座）：x0..x1、杆中心高 y、进深位置 z */
export function hangingPipe(x0: number, x1: number, y: number, z: number, color = '#d9dee6', r = 1.4) {
  const g = new THREE.Group()
  const pipe = cyl(r, r, x1 - x0, color, {}, 14)
  pipe.position.set((x0 + x1) / 2, y, z)
  pipe.rotation.z = Math.PI / 2
  g.add(pipe)
  for (const x of [x0 + 0.5, x1 - 0.5]) {
    const seat = cyl(r + 0.8, r + 0.8, 1, color, {}, 12)
    seat.position.set(x, y, z)
    seat.rotation.z = Math.PI / 2
    g.add(seat)
  }
  return g
}

/**
 * 挂衣杆的挂钩层（和 surface.ts 里旧内置收纳的写法一致）：挂点带沿杆、窄窄一条，钩环内顶搭在杆顶。
 * clear 为杆下净空（衣服长度上限）。
 */
export function pipeHook(x0: number, x1: number, y: number, z: number, clear: number, r = 1.4): SurfaceDef {
  return { y: y + r + 0.45, kind: 'hook', inside: true, h: clear, shape: [rectPoly(x0 + 2, z - 1.7, x1 - 2, z + 1.3)] }
}

/**
 * 平开门扇：门洞 x0..x1 × y0..y1，门板正面在 z（门板厚 th，背面贴着柜体正面）。
 * hinge 为铰链在哪一侧，把手在另一侧。panel 可以换成别的门板做法（玻璃、格栅…）：参数为门板宽高，
 * 返回的部件以门板中心底边为原点（x 居中、y 从 0 起、z 居中）。返回已标好 swing 动作的 Group（原点在铰链线上）。
 */
export function hingedDoor(o: {
  x0: number
  x1: number
  y0: number
  y1: number
  z: number
  hinge: 'left' | 'right'
  color: string
  th?: number
  gap?: number
  knob?: string | false
  knobY?: number
  angle?: number
  panel?: (w: number, h: number) => THREE.Object3D[]
}) {
  const th = o.th ?? 1.6
  const gap = o.gap ?? 0.3
  const w = o.x1 - o.x0 - gap * 2
  const h = o.y1 - o.y0 - gap * 2
  const left = o.hinge === 'left'
  const leaf = new THREE.Group()
  const inner = new THREE.Group()
  for (const m of o.panel ? o.panel(w, h) : [rbox(w, h, th, o.color, {}, 0.5)]) inner.add(m)
  if (o.knob !== false) {
    // 把手：高柜在离地 95 左右，矮柜在门的上部
    const kh = Math.min(10, h * 0.3)
    const ky = o.knobY ?? (o.y1 > 120 ? Math.min(Math.max(95 - o.y0, kh), h - kh - 2) : h - kh - Math.min(4, h * 0.15))
    inner.add(rbox(1.2, kh, 1.4, o.knob ?? '#c9ced6', { x: (left ? 1 : -1) * (w / 2 - 3), y: ky, z: th / 2 + 0.7 }, 0.4))
  }
  inner.position.set(left ? w / 2 : -w / 2, 0, 0)
  leaf.add(inner)
  leaf.position.set(left ? o.x0 + gap : o.x1 - gap, o.y0 + gap, o.z - th / 2)
  return movable(leaf, { kind: 'swing', angle: (left ? -1 : 1) * (o.angle ?? SWING_OPEN) })
}

/** 一排平开门：门洞 x0..x1 均分成 n 扇（默认每扇约 45 宽），左半边铰链在左、右半边在右（单扇铰链在 hinge 侧） */
export function doorRow(o: Omit<Parameters<typeof hingedDoor>[0], 'hinge'> & { n?: number; hinge?: 'left' | 'right' }) {
  const n = o.n ?? Math.max(1, Math.round((o.x1 - o.x0) / 45))
  const g = new THREE.Group()
  const dw = (o.x1 - o.x0) / n
  for (let i = 0; i < n; i++) {
    const hinge: 'left' | 'right' = n === 1 ? (o.hinge ?? 'left') : i < n / 2 ? 'left' : 'right'
    g.add(hingedDoor({ ...o, x0: o.x0 + dw * i, x1: o.x0 + dw * (i + 1), hinge }))
  }
  return g
}

/**
 * 翻门（上翻 / 下翻）：门洞 x0..x1 × y0..y1，门板正面在 z。hinge 'bottom' = 底边铰链往前放倒（电视柜翻门、写字台），
 * 'top' = 顶边铰链往上掀（吊柜上翻门）。
 */
export function flapDoor(o: { x0: number; x1: number; y0: number; y1: number; z: number; color: string; hinge: 'bottom' | 'top'; th?: number; gap?: number; knob?: string | false; angle?: number }) {
  const th = o.th ?? 1.6
  const gap = o.gap ?? 0.3
  const w = o.x1 - o.x0 - gap * 2
  const h = o.y1 - o.y0 - gap * 2
  const g = new THREE.Group()
  const bottom = o.hinge === 'bottom'
  const panel = rbox(w, h, th, o.color, { y: bottom ? 0 : -h }, 0.5)
  g.add(panel)
  if (o.knob !== false) g.add(rbox(Math.min(12, w * 0.3), 1.2, 1.4, o.knob ?? '#c9ced6', { y: bottom ? h - 4 : -h + 3, z: th / 2 + 0.7 }, 0.4))
  g.position.set((o.x0 + o.x1) / 2, bottom ? o.y0 + gap : o.y1 - gap, o.z - th / 2)
  // 下翻放平（约 85°），上翻掀到 75° 左右
  return movable(g, { kind: 'flap', angle: bottom ? (o.angle ?? (85 * Math.PI) / 180) : -(o.angle ?? (75 * Math.PI) / 180) })
}

/**
 * 抽屉：抽屉口 x0..x1 × y0..y1，面板正面在 z，抽屉盒深 depth（往 -z）。打开时拉出 pull（默认 depth 的 0.6）。
 * 返回 Group（标好 drawer 动作）。抽屉格的 surfaces 用 drawerLevel 生成。
 */
export function drawerBox(o: { x0: number; x1: number; y0: number; y1: number; z: number; depth: number; color: string; inner?: string; th?: number; gap?: number; knob?: string | false; pull?: number; front?: (w: number, h: number) => THREE.Object3D[] }) {
  const th = o.th ?? 1.6
  const gap = o.gap ?? 0.3
  const w = o.x1 - o.x0 - gap * 2
  const h = o.y1 - o.y0 - gap * 2
  const g = new THREE.Group()
  const inner = o.inner ?? shade(o.color, 0.06)
  for (const m of o.front ? o.front(w, h) : [rbox(w, h, th, o.color, { z: -th / 2 }, 0.5)]) g.add(m)
  // 抽屉盒：底板、两侧、后板（比面板矮一点）；关严时整个在柜体里，不画（innards）
  const bh = Math.max(2, h - 3)
  const bw = w - 2
  const bd = o.depth - th - 1
  const box = innards(new THREE.Group())
  box.add(rbox(bw, 1, bd, inner, { y: DRAWER_FLOOR - 1, z: -th - bd / 2 }, 0.2))
  for (const s of [-1, 1]) box.add(rbox(1, bh, bd, inner, { x: (s * (bw - 1)) / 2, y: DRAWER_FLOOR - 1, z: -th - bd / 2 }, 0.2))
  box.add(rbox(bw - 2, bh, 1, inner, { y: DRAWER_FLOOR - 1, z: -th - bd + 0.5 }, 0.2))
  g.add(box)
  if (o.knob !== false) g.add(rbox(Math.min(10, w * 0.3), 1.2, 1.4, o.knob ?? '#c9ced6', { y: Math.max(1, h / 2 - 0.6), z: 0.7 }, 0.4))
  g.position.set((o.x0 + o.x1) / 2, o.y0 + gap, o.z)
  return movable(g, { kind: 'drawer', dz: o.pull ?? drawerPull(o.depth) })
}

// 翻斗：翻门背后的斗（斗底 + 两侧挡板 + 后沿），跟着门一起往前翻，鞋放在斗里

/** 翻斗的几何，都是柜子坐标；关着时斗底是平的 */
export interface FlipBin {
  x0: number
  x1: number
  /** 铰链轴 */
  hy: number
  hz: number
  /** 门板背面 */
  front: number
  /** 斗最多往后伸到哪（柜子背板前面） */
  back: number
  /** 斗底的顶面（东西站的高度） */
  y: number
  /** 上面那块隔板的底面：斗和斗里的东西翻的时候都不能扫到它 */
  lid: number
  /** 翻开的角度（弧度） */
  a: number
}
const BIN_T = 0.8
/** 斗的后沿离轴多远、里面放得下多高：后上角翻起来画的弧要在上面那块隔板以下。柜子很深时斗不做满，留出放得下鞋的高度 */
function binSize(o: FlipBin) {
  const r = o.lid - o.hy - 0.6
  const up = o.y - o.hy
  const reach = Math.min(o.hz - o.back, Math.sqrt(Math.max(1, r * r - (20 + up) ** 2)) + BIN_T)
  return { r, reach, h: Math.floor((Math.sqrt(r * r - (reach - BIN_T) ** 2) - up) * 10) / 10 }
}
/** 翻斗的斗身（加进翻门的 Group：原点在铰链轴上，x 以 ox 为 0）；关严时不画 */
export function flipBin(o: FlipBin, color: string, ox = (o.x0 + o.x1) / 2) {
  const { r, reach } = binSize(o)
  const g = innards(new THREE.Group())
  const f = o.front - o.hz
  const w = o.x1 - o.x0
  const cx = (o.x0 + o.x1) / 2 - ox
  const y0 = o.y - o.hy - BIN_T
  const lip = 7
  g.add(rbox(w - BIN_T * 2 + 0.2, BIN_T, reach + f - 0.2, color, { x: cx, y: y0, z: (f - reach + 0.2) / 2 }, 0.2))
  g.add(rbox(w - BIN_T * 2 + 0.2, lip, BIN_T, color, { x: cx, y: y0 + 0.1, z: -reach + BIN_T / 2 }, 0.2))
  const top = Math.min(r - 3, (o.lid - o.hy) * 0.8)
  for (const s of [-1, 1])
    g.add(
      sideSlab(
        [
          [-reach, y0],
          [f + 0.2, y0],
          [f + 0.2, top],
          [f - 5, top],
          [-reach, y0 + lip + 0.3],
        ],
        BIN_T,
        color,
        cx + s * (w / 2 - BIN_T / 2),
      ),
    )
  return g
}
/** 翻斗里的可摆放层（和 flipBin 同样的参数） */
export function flipLevel(o: FlipBin): SurfaceDef {
  const { reach, h } = binSize(o)
  return { y: o.y, h, inside: true, shape: [rectPoly(o.x0 + BIN_T + 0.2, o.hz - reach + BIN_T + 0.2, o.x1 - BIN_T - 0.2, o.front - 0.2)], tilt: { y: o.hy, z: o.hz, a: o.a } }
}

/** 抽屉默认拉出多少 */
const drawerPull = (depth: number) => Math.round(depth * 0.6)

/** 抽屉盒内底面离抽屉面板底边的高度（drawerBox 的底板顶面） */
export const DRAWER_FLOOR = 2

/**
 * 抽屉格的可摆放层：和 drawerBox 同样的参数，返回关着时的位置（surfaces 里的 y、shape），打开时按 slide 往前移。
 */
export function drawerLevel(o: { x0: number; x1: number; y0: number; y1: number; z: number; depth: number; th?: number; gap?: number; pull?: number }): SurfaceDef {
  const th = o.th ?? 1.6
  const gap = o.gap ?? 0.3
  const w = o.x1 - o.x0 - gap * 2
  const h = o.y1 - o.y0 - gap * 2
  const bw = w - 2
  const bd = o.depth - th - 1
  const cx = (o.x0 + o.x1) / 2
  return { y: o.y0 + gap + DRAWER_FLOOR, h: Math.max(2, h - 3.6), inside: true, slide: o.pull ?? drawerPull(o.depth), shape: [rectPoly(cx - bw / 2 + 1.2, o.z - th - bd + 1.2, cx + bw / 2 - 1.2, o.z - th - 0.2)] }
}

/**
 * 推拉门：门洞 x0..x1 × y0..y1 均分成 n 扇，前后两条轨道交错（偶数扇在前轨 z，奇数扇在后轨）。
 * 打开时前轨的门推到相邻后轨门的正前方（露出一半柜内）。
 */
export function slidingDoors(o: { x0: number; x1: number; y0: number; y1: number; z: number; color: string; n?: number; th?: number; panel?: (w: number, h: number) => THREE.Object3D[]; pull?: string | false }) {
  const n = o.n ?? 2
  const th = o.th ?? 1.8
  const g = new THREE.Group()
  const dw = (o.x1 - o.x0) / n
  for (let i = 0; i < n; i++) {
    const front = i % 2 === 0
    // 前轨的门会动，上下各留 0.3 的缝；后轨的门不动，上下各嵌进门洞 0.2（卡在轨道槽里，不然哪儿都不挨着）
    const h = o.y1 - o.y0 + (front ? -0.6 : 0.4)
    // 相邻两扇在中间重叠 1.5cm
    const w = dw + 1.5
    const leaf = new THREE.Group()
    for (const m of o.panel ? o.panel(w, h) : [rbox(w, h, th, o.color, {}, 0.5)]) leaf.add(m)
    // 凹槽拉手（靠近和相邻门交错的一侧）
    if (o.pull !== false) leaf.add(rbox(1.6, Math.min(16, h * 0.4), 0.6, o.pull ?? shade(o.color, -0.25), { x: (front ? 1 : -1) * (w / 2 - 4), y: Math.max(1, Math.min(h / 2, 100 - o.y0) - 8), z: th / 2 + 0.1 }, 0.3))
    const cx = o.x0 + dw * (i + 0.5)
    leaf.position.set(Math.min(Math.max(cx, o.x0 + w / 2), o.x1 - w / 2), o.y0 + (front ? 0.3 : -0.2), o.z - th / 2 - (front ? 0 : th + 0.4))
    // 前轨的门往右边那扇推（最后一扇往左）
    const dir = i < n - 1 ? 1 : -1
    g.add(front ? movable(leaf, { kind: 'slide', dx: dir * dw }) : leaf)
  }
  return g
}
