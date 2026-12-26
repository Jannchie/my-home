// 素材包共用的几何小工具（唯一实现）。依赖方向：toon → geo → kit → packs。
// 这里只放「和具体素材无关」的建模小件：摆放、描边 / 发光 / 半透明标记、两点之间的杆和条、弯管、包围盒对齐。
// 素材包不要再在自己文件里复制这些函数：同名不同义（参数顺序、默认值不同）是最大的隐患——
// 改一个包里 bar 的参数顺序，另一个包的调用就悄悄变成另一种几何。语义不同的函数在这里用不同的名字区分，
// test/packs-hygiene.spec.ts 会检查各包没有再定义与这里同名的顶层函数。
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ball, box, cyl, rbox, toon, torus } from './toon'

export const PI = Math.PI
/** 三维点 [x, y, z]，cm */
export type V3 = [number, number, number]
/** 二维点 [x, y]，cm */
export type V2 = [number, number]
/** 只读的 y 轴单位向量（不要修改它） */
export const UP = new THREE.Vector3(0, 1, 0)
/** 只读的 z 轴单位向量（不要修改它） */
const ZAX = new THREE.Vector3(0, 0, 1)

/** 两点距离 */
export const dist = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])

// ---------- 摆放 / 分组 ----------

/** 就地设置位置和欧拉角，返回原对象 */
export function P<T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): T {
  o.position.set(x, y, z)
  o.rotation.set(rx, ry, rz)
  return o
}

/** 把若干对象放进一个新 Group */
export function G(...c: THREE.Object3D[]) {
  const g = new THREE.Group()
  for (const o of c) g.add(o)
  return g
}

/** 任意几何 + toon 材质，投影并接收阴影 */
export function mesh(geo: THREE.BufferGeometry, color: string) {
  const m = new THREE.Mesh(geo, toon(color))
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** 任意几何 + 指定材质，投影并接收阴影 */
export function meshWith(geo: THREE.BufferGeometry, mat: THREE.Material) {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** 精确包围盒（先更新世界矩阵） */
export function box3(o: THREE.Object3D) {
  o.updateMatrixWorld(true)
  return new THREE.Box3().setFromObject(o, true)
}

// ---------- 描边 / 发光 / 半透明 ----------

/** 只给这个对象本身标「不描边」（子节点不管） */
export const noOutline = <T extends THREE.Object3D>(o: T): T => {
  o.userData.noOutline = true
  return o
}

/** 整棵子树的每个节点都标「不描边」 */
export function noOutlineDeep<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    c.userData.noOutline = true
  })
  return o
}

/** 发光件（屏幕、指示灯、灯泡）：自发光材质，不描边 */
export function lit<T extends THREE.Mesh>(m: T, color: string, k = 0.6): T {
  m.material = toon(color, { emissive: k })
  m.userData.noOutline = true
  return m
}

/** 发光件，但保留描边（大块的发光面板、灯罩） */
export function litOutlined<T extends THREE.Mesh>(m: T, color: string, k = 0.6): T {
  m.material = toon(color, { emissive: k })
  return m
}

/** 整棵子树的网格都换成自发光材质并标「不描边」 */
export function litDeep<T extends THREE.Object3D>(o: T, color: string, k = 0.8): T {
  o.traverse((c) => {
    const m = c as THREE.Mesh
    if (!m.isMesh) return
    m.material = toon(color, { emissive: k })
    m.userData.noOutline = true
  })
  return o
}

/** 半透明件（玻璃、亚克力、水）：半透明材质，不投影，不描边 */
export function ghost<T extends THREE.Mesh>(m: T, color: string, a = 0.35): T {
  m.material = toon(color, { transparent: a })
  m.castShadow = false
  m.userData.noOutline = true
  return m
}

/** 半透明件，不投影，但保留描边标记（描边阶段本来就跳过半透明材质） */
export function ghostOutlined<T extends THREE.Mesh>(m: T, color: string, a = 0.35): T {
  m.material = toon(color, { transparent: a })
  m.castShadow = false
  return m
}

/** 整棵子树的网格都换成半透明材质、不投影 */
export function ghostDeep<T extends THREE.Object3D>(o: T, color: string, a = 0.35): T {
  o.traverse((c) => {
    const m = c as THREE.Mesh
    if (m.isMesh) {
      m.material = toon(color, { transparent: a })
      m.castShadow = false
    }
  })
  return o
}

/** 只换成半透明材质（投影、描边标记不动） */
export function clearMat<T extends THREE.Mesh>(m: T, color: string, a = 0.35): T {
  m.material = toon(color, { transparent: a })
  return m
}

/** 整棵子树的网格都换成半透明材质（投影、描边标记不动） */
export function clearDeep<T extends THREE.Object3D>(o: T, color: string, a = 0.4): T {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = toon(color, { transparent: a })
  })
  return o
}

/** 只接阴影的地面（缩略图、预览）。不写深度：挂着的素材在 y = 0 以下，写了的话它们的玻璃（和地面一起排进透明队列）会被地面挡没 */
export const shadowCatcher = (opacity: number) => new THREE.ShadowMaterial({ opacity, depthWrite: false })

/** 竖直的玻璃板（柜门玻璃、展示柜）：薄圆角盒 + 半透明（默认色同 kit.ts 的 C.glass） */
export function glassPane(w: number, h: number, t: number, at: { x?: number; y: number; z: number }, color = '#bfe6ff') {
  const m = rbox(w, h, t, color, at, 0.2)
  m.material = toon(color, { transparent: 0.32 })
  return m
}

// ---------- 两点之间的杆 / 条 ----------

/**
 * 两点之间的圆杆（cyl 体素，尺寸量化、几何共享）：最短弧旋转，不控制绕轴的扭转。长度至少 0.01。
 */
export function rod3(a: V3, b: V3, r: number, color: string, seg = 10) {
  return taperRod3(a, b, r, r, color, seg)
}

/** 两点之间的锥杆：a 端半径 ra，b 端半径 rb */
export function taperRod3(a: V3, b: V3, ra: number, rb: number, color: string, seg = 10) {
  const va = new THREE.Vector3(...a)
  const vb = new THREE.Vector3(...b)
  const dir = vb.clone().sub(va)
  const m = cyl(rb, ra, Math.max(0.01, dir.length()), color, {}, seg)
  m.position.copy(va).add(vb).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(UP, dir.normalize())
  return m
}

/**
 * 两点之间的方料（圆角盒）：截面 w（局部 x）× t（局部 z），最短弧旋转。圆角默认 min(w, t) × 0.25。
 */
export function batten(a: V3, b: V3, w: number, t: number, color: string, radius = Math.min(w, t) * 0.25) {
  const va = new THREE.Vector3(...a)
  const vb = new THREE.Vector3(...b)
  // radius 0：直角薄条（缎带、吊布这类几毫米厚的，圆角看不出来）
  const m = radius > 0 ? rbox(w, va.distanceTo(vb), t, color, {}, radius) : box(w, va.distanceTo(vb), t, color)
  m.position.copy(va).add(vb).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(UP, vb.clone().sub(va).normalize())
  return m
}

/**
 * 把对象的局部 y 轴对准 a → b，并控制绕轴的扭转：局部 z 尽量朝世界 z（杆接近竖直 z 时改朝世界 y），位置放到中点。
 * 椅子框架的方料要求截面朝向稳定，用它而不是最短弧旋转。
 */
function orientBasis<T extends THREE.Object3D>(m: T, a: V3, b: V3): T {
  const va = new THREE.Vector3(...a)
  const vb = new THREE.Vector3(...b)
  const y = vb.clone().sub(va).normalize()
  const ref = Math.abs(y.dot(ZAX)) > 0.9 ? UP : ZAX
  const z = ref.clone().addScaledVector(y, -ref.dot(y)).normalize()
  const x = new THREE.Vector3().crossVectors(y, z)
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
  m.position.copy(va.add(vb).multiplyScalar(0.5))
  return m
}

/** 两点之间的圆管（不量化的圆柱几何，扭转受控，见 orientBasis）：a 端半径 r，b 端半径 rb */
export function strut(a: V3, b: V3, r: number, color: string, rb = r, seg = 10) {
  return orientBasis(mesh(new THREE.CylinderGeometry(rb, r, dist(a, b), seg), color), a, b)
}

/** 两点之间的方料（扭转受控，见 orientBasis）：截面 sx × sz，圆角不超过 round */
export function strutBox(a: V3, b: V3, sx: number, sz: number, color: string, round = 0.6) {
  return orientBasis(rbox(sx, dist(a, b), sz, color, {}, Math.min(round, sx / 2 - 0.05, sz / 2 - 0.05)), a, b)
}

// ---------- 横放的圆柱 ----------

/** 沿 x 轴横放的圆柱，(x, y, z) 为中心 */
export const cylX = (r: number, len: number, color: string, x: number, y: number, z: number, seg = 16) => P(cyl(r, r, len, color, {}, seg), x, y, z, 0, 0, PI / 2)

/** 沿 z 轴横放的圆柱，(x, y, z) 为中心 */
export const cylZ = (r: number, len: number, color: string, x: number, y: number, z: number, seg = 24) => P(cyl(r, r, len, color, {}, seg), x, y, z, PI / 2)

/**
 * 旧写法的横放圆柱（bath-extra / variants-a / wet 用）：先按「底面在 y - len / 2」摆，再绕 z / x 轴转 90°。
 * 体素长度量化到 0.1cm，所以中心比 y 偏 (q(len) - len) / 2（≤ 0.025cm）。新代码用 cylX / cylZ；
 * 这里保留是为了让已有模型逐顶点不变。
 */
export function cylXLegacy(r: number, len: number, color: string, x: number, y: number, z: number, seg = 12) {
  return cyl(r, r, len, color, { x, y: y - len / 2, z, rz: PI / 2 }, seg)
}
/** 见 cylXLegacy */
export function cylZLegacy(r: number, len: number, color: string, x: number, y: number, z: number, seg = 12) {
  return cyl(r, r, len, color, { x, y: y - len / 2, z, rx: PI / 2 }, seg)
}

/** 沿 z 轴横放的圆柱，从 z0 往 +z 伸出 len（(x, y) 为轴心） */
export const cylZFrom = (r: number, len: number, color: string, x: number, y: number, z0: number, seg = 20) => P(cyl(r, r, len, color, {}, seg), x, y, z0 + len / 2, PI / 2)

/** 横放的圆台：axis 'x'（rTop 朝 +x）或 'z'（rTop 朝 -z），(x, y, z) 为中心 */
export function hcyl(rTop: number, rBottom: number, len: number, color: string, x: number, y: number, z: number, axis: 'x' | 'z' = 'x', seg = 16) {
  const m = cyl(rTop, rBottom, len, color, {}, seg)
  m.position.set(x, y, z)
  if (axis === 'x') m.rotation.z = -PI / 2
  else m.rotation.x = PI / 2
  return m
}

// ---------- 弯管 ----------

/** 弯管段数：固定值，或按控制点数自适应 { per, min } → max(min, 点数 × per) */
export type TubeSeg = number | { per: number; min: number }

export interface TubeOpts {
  /** 沿路径的段数，默认 24 */
  seg?: TubeSeg
  /** 截面段数，默认 8 */
  radial?: number
  /** 闭合路径，默认 false */
  closed?: boolean
  /** 接收阴影，默认 true（投影总是开） */
  receive?: boolean
  /** cappedTube：两端加球帽，默认 true（闭合路径没有球帽） */
  caps?: boolean
  /** cappedTube：没有球帽时也包一层 Group，默认 false */
  group?: boolean
  /** cappedTube：球帽的 [一圈, 上下] 段数，默认按半径（toon.ts ball）；细管配低段数的截面时跟着压低 */
  capSeg?: [number, number]
}

/** 过控制点的弯管（centripetal Catmull-Rom 曲线），两端开口 */
export function tube(pts: V3[], r: number, color: string, o: TubeOpts = {}) {
  const closed = o.closed ?? false
  const s = o.seg ?? 24
  const seg = typeof s === 'number' ? s : Math.max(s.min, pts.length * s.per)
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(...p)),
    closed,
    'centripetal',
  )
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, seg, r, o.radial ?? 8, closed), toon(color))
  m.castShadow = true
  if (o.receive ?? true) m.receiveShadow = true
  return m
}

/**
 * 两端带球帽的弯管：开口路径返回 Group(管, 球, 球)；闭合路径（或 caps: false）没有球帽，
 * group 为 true 时仍包一层 Group，否则直接返回管。
 */
export function cappedTube(pts: V3[], r: number, color: string, o: TubeOpts = {}): THREE.Object3D {
  const m = tube(pts, r, color, o)
  if (o.closed || o.caps === false) return o.group ? G(m) : m
  const a = pts[0]
  const b = pts[pts.length - 1]
  return G(m, ball(r, color, { x: a[0], y: a[1], z: a[2] }, undefined, o.capSeg), ball(r, color, { x: b[0], y: b[1], z: b[2] }, undefined, o.capSeg))
}

// ---------- 折线弯管 ----------

/**
 * 折线弯管：pts 是折线顶点，直段是圆柱，每个内角用一段圆弧（圆环的一截）过渡；圆弧的切点离顶点 bend × 0.85（不超过相邻直段的四成）。
 * 整根管子均匀细分（tube / cappedTube 的样条）的话，面全花在直段上（一根助行器侧架要 1500 个三角面），
 * 而且样条在两个拐点之间会往外鼓（把轮子垫离地面、握套套不到管上）；这样拼只有拐弯处有细分，直段就是直的。
 * 直段和圆弧的截面都是正 radial 边形：折线走在竖直面里、或者每一段都和坐标轴平行时，两边的棱正好对上（radial 取 4 的倍数）。
 * bend 为 0：不倒圆角，拐点垫一颗同样粗的球（拐得很缓、又不在一个竖直面里的折线用）。caps 为 true 时两端加球帽（管口露在外面时用）。
 */
export function bentPipe(pts: V3[], r: number, color: string, bend = 3, caps = false, radial = 8) {
  const g = new THREE.Group()
  const v = pts.map((q) => new THREE.Vector3(...q))
  const arr = (q: THREE.Vector3): V3 => [q.x, q.y, q.z]
  const knob = (q: THREE.Vector3) => g.add(ball(r, color, { x: q.x, y: q.y, z: q.z }, undefined, [radial, 6]))
  // 直段：圆柱的长度会量化到 0.1。接着圆弧的那一头往圆弧里多伸一点（至少 0.06），把总长凑成 0.1 的整数倍：
  // 接头处不留缝，不接圆弧的那一头（管口）也正好落在给的点上
  const leg = (a: THREE.Vector3, b: THREE.Vector3, intoA: boolean, intoB: boolean) => {
    const d = b.clone().sub(a)
    const len = d.length()
    const n = (intoA ? 1 : 0) + (intoB ? 1 : 0)
    d.normalize().multiplyScalar(n ? (Math.ceil((len + 0.06 * n) * 10) / 10 - len) / n : 0)
    g.add(rod3(arr(intoA ? a.clone().sub(d) : a), arr(intoB ? b.clone().add(d) : b), r, color, radial))
  }
  let from = v[0]
  let afterArc = false
  for (let i = 1; i < v.length - 1; i++) {
    const b = v[i]
    const toA = v[i - 1].clone().sub(b)
    const toC = v[i + 1].clone().sub(b)
    const k = Math.min(bend, toA.length() * 0.4, toC.length() * 0.4) * 0.85
    toA.normalize()
    toC.normalize()
    const turn = PI - toA.angleTo(toC)
    // 圆弧半径取整到 0.1（torus 会量化），切点跟着半径走，圆弧两头才正好接在直段上
    const R = Math.round((k / Math.tan(turn / 2)) * 10) / 10
    if (R <= r) {
      leg(from, b, afterArc, false)
      knob(b)
      from = b
      afterArc = false
      continue
    }
    const t = R * Math.tan(turn / 2)
    const p0 = b.clone().addScaledVector(toA, t)
    const p1 = b.clone().addScaledVector(toC, t)
    const c = b.clone().addScaledVector(toA.clone().add(toC).normalize(), R / Math.cos(turn / 2))
    // 圆环的局部 x 指向起点、y 在弯管所在的平面里朝终点一侧：弧从 p0 扫到 p1
    const u = p0.clone().sub(c).normalize()
    const w = p1.clone().sub(c)
    w.addScaledVector(u, -w.dot(u)).normalize()
    const arc = torus(R, r, color, {}, turn, [radial, Math.max(2, Math.ceil(turn / 0.3))])
    arc.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, w, u.clone().cross(w)))
    arc.position.copy(c)
    leg(from, p0, afterArc, true)
    g.add(arc)
    from = p1
    afterArc = true
  }
  leg(from, v[v.length - 1], afterArc, false)
  if (caps) {
    knob(v[0])
    knob(v[v.length - 1])
  }
  return g
}

// ---------- 车削体 ----------

/**
 * 旋转面收到轴上的那一圈顶点，法线统一沿轴向（按原法线的上下取正负）。
 * 收口处几十个重合的顶点法线各朝一边，描边外壳按法线外推时会把极点四周的细三角面翻过来，顶上露出一小撮杂点。
 */
export function poleNormals<T extends THREE.BufferGeometry>(geo: T, r = 0.02): T {
  const P = geo.attributes.position
  const N = geo.attributes.normal
  for (let i = 0; i < P.count; i++) if (Math.hypot(P.getX(i), P.getZ(i)) <= r) N.setXYZ(i, 0, N.getY(i) < 0 ? -1 : 1, 0)
  return geo
}

/** 车削体：轮廓点 [半径, 高度] 绕 y 轴旋转；phi = [起始角, 扫过的角度]。投影并接收阴影 */
export function lathe(pts: V2[], color: string, seg = 32, phi: [number, number] = [0, PI * 2]) {
  return mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, phi[0], phi[1]), color)
}

/** 车削体并放到 at；半径小于 minR 的轮廓点抬到 minR（避免轴上退化三角形） */
export function latheAt(pts: V2[], color: string, at: { x?: number; y?: number; z?: number } = {}, seg = 32, minR = 0) {
  const m = mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(minR, r), y)), seg), color)
  m.position.set(at.x ?? 0, at.y ?? 0, at.z ?? 0)
  return m
}

// ---------- 侧面轮廓板 / 斜面坐标系 ----------

/**
 * 侧面轮廓挤出的实心板：轮廓点是侧视图里的 [z, y]（z 朝前、y 朝上），沿 x 挤出厚 t，x 为中心。
 * 倒角往里收（轮廓不变大），倒角宽不超过 bevel（默认 0.5）、也不超过厚度的两成。街机侧板、弹珠台箱体、斜背的器材底座用。
 */
export function sideSlab(pts: V2[], t: number, color: string, x = 0, o: { bevel?: number; bevelSeg?: number } = {}) {
  const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)))
  const bevel = Math.min(o.bevel ?? 0.5, t * 0.2)
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: o.bevelSeg ?? 1 })
  geo.translate(0, 0, -t / 2 + bevel)
  // 轮廓的横轴转到世界 z，厚度转到世界 x
  geo.rotateY(-PI / 2)
  return P(mesh(geo, color), x, 0, 0)
}

/**
 * 侧视图（[z, y]）里从 a 到 b 的斜面上建一个局部坐标系：原点在 a，绕 x 轴转。
 * axis 'y'（默认）：局部 +y 沿 a → b，局部 +z 是斜面朝外的法线——斜着的屏幕、操作台按「竖直面板」来摆；
 * axis 'z'：局部 +z 沿 a → b，局部 +y 是法线——斜躺的板（仰卧板、斜坡）按「水平的板」来摆。
 */
export function tiltFrame(a: V2, b: V2, axis: 'y' | 'z' = 'y') {
  const dz = b[0] - a[0]
  const dy = b[1] - a[1]
  const g = new THREE.Group()
  g.position.set(0, a[1], a[0])
  g.rotation.x = axis === 'y' ? Math.atan2(dz, dy) : -Math.atan2(dy, dz)
  return { g, len: Math.hypot(dz, dy) }
}

// ---------- 按包围盒对齐（几种语义不同，名字区分） ----------

/**
 * 外包一层 Group，把 g 挪到「x / z 居中、底面贴 y0」（keepZ 时 z 不动）。返回外层 Group，g 自身的变换被改写。
 */
export function fitGroup(g: THREE.Object3D, y0 = 0, keepZ = false) {
  const outer = new THREE.Group()
  outer.add(g)
  outer.updateMatrixWorld(true)
  const b = new THREE.Box3().setFromObject(outer, true)
  g.position.x -= (b.min.x + b.max.x) / 2
  if (!keepZ) g.position.z -= (b.min.z + b.max.z) / 2
  g.position.y += y0 - b.min.y
  return outer
}

/** 壁挂物：背面（最小 z）贴到 -d/2，水平居中，最低点 = mount（素材的 mount / d 对得上模型） */
export function fitWall(g: THREE.Object3D, mount: number, d: number) {
  const outer = fitGroup(g, mount, true)
  outer.updateMatrixWorld(true)
  const b = new THREE.Box3().setFromObject(outer, true)
  g.position.z += -d / 2 - b.min.z
  return outer
}

/** 不包新层：把 g 的每个子节点平移，使整体 x / z 居中、底面贴 y0。返回 g */
export function fitChildren<T extends THREE.Object3D>(g: T, y0 = 0): T {
  g.updateMatrixWorld(true)
  const b = new THREE.Box3().setFromObject(g, true)
  const off = new THREE.Vector3(-(b.min.x + b.max.x) / 2, y0 - b.min.y, -(b.min.z + b.max.z) / 2)
  for (const c of g.children) c.position.add(off)
  return g
}

/** 就地平移 o 自身，使 x / z 居中、底面贴 y0。返回 o */
export function fitInPlace<T extends THREE.Object3D>(o: T, y0 = 0): T {
  o.updateMatrixWorld(true)
  const b = new THREE.Box3().setFromObject(o, true)
  o.position.x -= (b.min.x + b.max.x) / 2
  o.position.z -= (b.min.z + b.max.z) / 2
  o.position.y += y0 - b.min.y
  return o
}

/** fitInPlace / fitGroup 会给模型的平移量 [dx, dy, dz]（手写的 surface / screens 要跟着平移时用，见 packkit.shiftDeclared） */
export function fitOffset(o: THREE.Object3D, y0 = 0): [number, number, number] {
  const b = box3(o)
  return [-(b.min.x + b.max.x) / 2, y0 - b.min.y, -(b.min.z + b.max.z) / 2]
}

/** 只把 x / z 居中（高度不动），就地平移 o。返回 o */
export function centerXZInPlace<T extends THREE.Object3D>(o: T): T {
  o.updateMatrixWorld(true)
  const b = new THREE.Box3().setFromObject(o, true)
  o.position.x -= (b.min.x + b.max.x) / 2
  o.position.z -= (b.min.z + b.max.z) / 2
  return o
}

/** 只把 x / z 居中（高度不动），再外包一层 Group 返回 */
export function centerGroup(g: THREE.Object3D) {
  return G(centerXZInPlace(g))
}

type BuildFn = (p: string[]) => THREE.Group
/** build 包装：每次建模后 fitGroup（x / z 居中、底面贴 y0） */
export const fitBuild =
  (build: BuildFn, y0 = 0): BuildFn =>
  (p) =>
    fitGroup(build(p), y0)
/** build 包装：每次建模后 fitChildren（不加新层） */
export const fitChildrenBuild =
  (build: BuildFn, y0 = 0): BuildFn =>
  (p) =>
    fitChildren(build(p), y0)
/** build 包装：每次建模后 centerGroup（只居中 x / z） */
export const centerBuild =
  (build: BuildFn): BuildFn =>
  (p) =>
    centerGroup(build(p))

/** 平面多边形按自身外接矩形缩放到 w × d、并居中（L 形、云朵形桌面） */
export function fitPoly(poly: [number, number][], w: number, d: number): [number, number][] {
  const xs = poly.map((p) => p[0])
  const zs = poly.map((p) => p[1])
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  return poly.map(([x, z]): [number, number] => [((x - x0) / (x1 - x0) - 0.5) * w, ((z - z0) / (z1 - z0) - 0.5) * d])
}

// ---------- 布料软团 ----------

/** 按位置把重合顶点（球面接缝）的法线取平均 */
function smoothNormals(geo: THREE.BufferGeometry) {
  geo.computeVertexNormals()
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  const key = (i: number) => `${Math.round(pos.getX(i) * 50)},${Math.round(pos.getY(i) * 50)},${Math.round(pos.getZ(i) * 50)}`
  const acc = new Map<string, THREE.Vector3>()
  for (let i = 0; i < pos.count; i++) {
    const k = key(i)
    let v = acc.get(k)
    if (!v) acc.set(k, (v = new THREE.Vector3()))
    v.x += nor.getX(i)
    v.y += nor.getY(i)
    v.z += nor.getZ(i)
  }
  for (let i = 0; i < pos.count; i++) {
    const v = acc.get(key(i))!.clone().normalize()
    nor.setXYZ(i, v.x, v.y, v.z)
  }
}

export type SoftFn = (x: number, y: number, z: number) => V3
/** 软团：f 把单位球上的点映射成模型坐标；wrinkle 为褶皱幅度（cm），freq 越大褶越密（长毛款用很密的小起伏） */
export function soft(color: string, f: SoftFn, opts: { wrinkle?: number; freq?: number; seed?: number; seg?: [number, number] } = {}) {
  const [ws, hs] = opts.seg ?? [48, 32]
  const geo = new THREE.SphereGeometry(1, ws, hs)
  const pos = geo.attributes.position
  const amp = opts.wrinkle ?? 0.7
  const F = opts.freq ?? 1
  const sd = opts.seed ?? 1
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    let [X, Y, Z] = f(x, y, z)
    if (amp && Y > 0.5) {
      const n = Math.sin(x * 7 * F + sd) * Math.sin(z * 6 * F + sd * 1.7) + 0.5 * Math.sin(y * 9 * F + x * 4 * F + sd * 0.6)
      const q = Math.hypot(x, z) || 1
      const k = amp * n * Math.min(1, Y / 4)
      X += (x / q) * k
      Z += (z / q) * k
      Y = Math.max(0, Y + y * k * 0.5)
    }
    pos.setXYZ(i, X, Y, Z)
  }
  smoothNormals(geo)
  return mesh(geo, color)
}

/** 软面的一圈截面：[半宽, 半深, 高, 方圆程度（2 = 椭圆，越大越方）] */
export type LoftRing = [number, number, number, number]
/** 沿高度从下往上蒙出来的软面（袋子、衣身、袖子）：每圈一个圆角方截面；每圈后面还可以给中心的 x、z（不给就在轴上）；cap：底 / 顶要不要封上 */
export function softLoft(rings: [...LoftRing, cx?: number, cz?: number][], color: string, cap: { bottom?: boolean; top?: boolean; seg?: number } = {}) {
  const seg = cap.seg ?? 32
  const pos: number[] = []
  const idx: number[] = []
  for (const [w, d, y, e, cx = 0, cz = 0] of rings)
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * PI * 2
      const c = Math.cos(a)
      const s = Math.sin(a)
      pos.push(cx + w * Math.sign(c) * Math.abs(c) ** (2 / e), y, cz + d * Math.sign(s) * Math.abs(s) ** (2 / e))
    }
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg
      const [p, q, u, v] = [k * seg + i, k * seg + j, (k + 1) * seg + i, (k + 1) * seg + j]
      idx.push(p, u, q, q, u, v)
    }
  const fan = (k: number, up: boolean) => {
    const c = pos.length / 3
    pos.push(rings[k][4] ?? 0, rings[k][2], rings[k][5] ?? 0)
    for (let i = 0; i < seg; i++) {
      const [p, q] = [k * seg + i, k * seg + ((i + 1) % seg)]
      if (up) idx.push(c, q, p)
      else idx.push(c, p, q)
    }
  }
  if (cap.bottom) fan(0, false)
  if (cap.top) fan(rings.length - 1, true)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(geo, color)
}

// ---------- 合并 ----------

/**
 * 把一堆同色网格（按各自的局部变换）烘成一个：半透明件不参与按材质合并（toon.ts mergeMeshes），几十片就是几十次绘制；
 * 豆芽、松针这类成堆的小件也合成一个。只留位置和法线；有带索引的也有不带的才统一转成不带索引
 */
export function bakeMeshes(parts: THREE.Mesh[], color: string) {
  const mixed = parts.some((m) => m.geometry.index) && parts.some((m) => !m.geometry.index)
  const geos = parts.map((m) => {
    m.updateMatrix()
    const g = m.geometry.clone().applyMatrix4(m.matrix)
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    return mixed && g.index ? g.toNonIndexed() : g
  })
  return mesh(mergeGeometries(geos, false) ?? geos[0], color)
}

/** 几何体的三角面数 */
export const triCount = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3

// ---------- 各素材包共用的小工具 ----------

export const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** 挪到位的小组合 */
export function at(x: number, y: number, z: number, ...parts: THREE.Object3D[]) {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  g.position.set(x, y, z)
  return g
}

/** 整组转一下 */
export function turn<T extends THREE.Object3D>(o: T, rx: number, ry = 0, rz = 0): T {
  o.rotation.set(rx, ry, rz)
  return o
}

/** 过控制点的平滑曲线 */
export function smooth(pts: V2[], n = 24): V2[] {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  return c.getPoints(n).map((q): V2 => [q.x, q.y])
}

/** 圆角矩形轮廓，n 为每个角的点数；r 可以四角分别给（右上、左上、左下、右下） */
export function cornerRing(w: number, h: number, r: number | [number, number, number, number], cx = 0, cy = 0, n = 6): V2[] {
  const rs = typeof r === 'number' ? [r, r, r, r] : r
  return ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).flatMap(([sx, sy], q) =>
    range(rs[q] > 0.05 ? n : 1).map((i): V2 => { const a = (q + i / (n - 1)) * (PI / 2); return [cx + sx * (w / 2 - rs[q]) + Math.cos(a) * rs[q], cy + sy * (h / 2 - rs[q]) + Math.sin(a) * rs[q]] }))
}

/** 轮廓挤出成板：厚 t，可带洞，边缘倒角 bevel；axis z 立着（厚度中心在 at），axis y 平放（底面在 at，轮廓的 y 对应 +z） */
export function outlineSlab(pts: V2[], t: number, color: string, o: { at?: number; holes?: V2[][]; bevel?: number; seg?: number; axis?: 'y' | 'z' } = {}) {
  const bevel = o.bevel ?? Math.min(0.4, t * 0.2)
  const sgn = o.axis === 'y' ? -1 : 1
  const v = (q: V2[]) => q.map(([x, y]) => new THREE.Vector2(x, y * sgn))
  const s = new THREE.Shape(v(pts))
  for (const h of o.holes ?? []) s.holes.push(new THREE.Path(v(h)))
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: o.seg ?? 1 })
  if (o.axis === 'y') geo.rotateX(-PI / 2).translate(0, (o.at ?? 0) + bevel, 0)
  else geo.translate(0, 0, (o.at ?? 0) - t / 2 + bevel)
  return mesh(geo, color)
}

/** 立着的板：轮廓 [x, y]，厚 t，厚度中心在 z */
export const faceSlab = (pts: V2[], t: number, color: string, z = 0, holes: V2[][] = [], bevel?: number) => outlineSlab(pts, t, color, { at: z, holes, bevel })

/** 圆 / 椭圆轮廓 */
export const ellipseRing = (rx: number, ry: number, cx = 0, cy = 0, n = 48): V2[] => range(n).map((i): V2 => [cx + Math.cos((i / n) * PI * 2) * rx, cy + Math.sin((i / n) * PI * 2) * ry])

/** 圆方轮廓：半宽 a、半高 b，e 越大越方（2 = 椭圆） */
export const superRing = (a: number, b: number, e: number, n = 20): V2[] =>
  range(n).map((i): V2 => { const t = (i / n) * PI * 2; const [c, s] = [Math.cos(t), Math.sin(t)]; return [a * Math.sign(c) * Math.abs(c) ** (2 / e), b * Math.sign(s) * Math.abs(s) ** (2 / e)] })

/** 右半边轮廓镜像成整圈（从底边中间走到顶边中间），中线上的点不重复 */
export const mirrorHalf = (r: V2[]): V2[] => [...r, ...[...r].reverse().filter(([x]) => x > 0.001).map(([x, y]): V2 => [-x, y])]

/** 壸门牙板的轮廓：上沿平，下沿两头垂、中间起尖；半宽 hw，上沿 y，垂下 h */
export const kunmen = (hw: number, y: number, h: number): V2[] =>
  mirrorHalf([[0, y - h * 0.42], ...smooth([[hw * 0.08, y - h * 0.5], [hw * 0.45, y - h * 0.36], [hw * 0.72, y - h * 0.55], [hw * 0.9, y - h * 0.8], [hw, y - h]], 12), [hw, y]])

/** 三角面围出的有向体积：负数说明绕向朝里 */
export function signedVolume(pos: number[], idx: number[]) {
  let vol = 0
  const v = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [v(idx[i]), v(idx[i + 1]), v(idx[i + 2])]
    vol += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])
  }
  return vol
}
/** 每个三角面翻个面 */
export const flipFaces = (idx: number[]) => idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]])
/** 一圈圈截面（点数相同）蒙成实体，两头封口；绕向按体积正负自动纠正。flat：棱角分明的薄带子，按面算法线 */
export function loftSolid(rings: V3[][], color: string, flat = false) {
  const m = rings[0].length
  const n = rings.length
  const pos = rings.flat(2)
  const idx: number[] = []
  for (const i of range(n - 1)) for (const j of range(m)) {
    const [a, b] = [i * m + j, i * m + ((j + 1) % m)]
    idx.push(a, b, b + m, a, b + m, a + m)
  }
  for (const [k, up] of [[0, false], [n - 1, true]] as const) {
    const base = pos.length / 3
    pos.push(...rings[k].flat(), ...[0, 1, 2].map((q) => rings[k].reduce((s, v) => s + v[q], 0) / m))
    for (const j of range(m)) idx.push(...(up ? [base + m, base + j, base + ((j + 1) % m)] : [base + m, base + ((j + 1) % m), base + j]))
  }
  let geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setIndex(signedVolume(pos, idx) < 0 ? flipFaces(idx) : idx)
  if (flat) geo = geo.toNonIndexed()
  geo.computeVertexNormals()
  return mesh(geo, color)
}
