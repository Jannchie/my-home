// 透明件的轮廓线：玻璃、亚克力在浅底色上几乎看不见（描边阶段跳过半透明材质），
// 沿棱边 / 口沿补一圈同色系、深一档的实色细线，六个方向都看得出壁在哪儿。

import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cached, toon } from './toon'
import { injectLightMask } from './lightMask'

/** 透明件轮廓线的颜色：同色相、压低饱和度、深一档（直接用 shade 压暗，浅玻璃色会变成刺眼的亮青） */
function lineOf(glass: string) {
  const c = new THREE.Color(glass)
  const { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 })
  return `#${c.setHSL(h, Math.min(s, 0.36), l * 0.62).getHexString()}`
}

const rimMats = new Map<string, THREE.MeshToonMaterial>()
/**
 * 弧面的玻璃（球、瓶肚、杯壁）：没有棱可以沿着补线，改在着色器里把轮廓那一两个像素（法线和视线垂直处）画成深一档的线，
 * 哪个方向看都有一圈瓶壁。按屏幕上的距离算，线宽不随大小变；平的面（杯底、瓶盖）斜着看不会整片变深。
 */
function rimToon(glass: string, a: number) {
  const key = `${glass}|${a}`
  let m = rimMats.get(key)
  if (m) return m
  m = toon(glass, { transparent: a }).clone()
  const [g, l] = [new THREE.Color(glass), new THREE.Color(lineOf(glass))]
  const k = new THREE.Vector3(Math.min(1, l.r / Math.max(g.r, 0.01)), Math.min(1, l.g / Math.max(g.g, 0.01)), Math.min(1, l.b / Math.max(g.b, 0.01)))
  m.onBeforeCompile = (sh) => {
    injectLightMask(sh)
    // 各种玻璃色共用一个着色器，颜色走 uniform
    sh.uniforms.uRimK = { value: k }
    sh.fragmentShader = `uniform vec3 uRimK;\n${sh.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      `float rimNV = abs( dot( normalize( normal ), isOrthographic ? vec3( 0.0, 0.0, 1.0 ) : normalize( vViewPosition ) ) );
	float rimFw = fwidth( rimNV );
	float rimK = rimFw > 1e-4 ? 1.0 - smoothstep( 1.2, 2.4, rimNV / rimFw ) : 0.0;
	outgoingLight = mix( outgoingLight, outgoingLight * uRimK, rimK );
	diffuseColor.a = mix( diffuseColor.a, 0.9, rimK );
	#include <opaque_fragment>`,
    )
  }
  m.customProgramCacheKey = () => 'glass-rim'
  rimMats.set(key, m)
  return m
}

/** 弧面玻璃：半透明、带轮廓线，不投影 */
export function rimGlass<T extends THREE.Object3D>(o: T, glass: string, a = 0.3): T {
  o.traverse((c) => {
    const m = c as THREE.Mesh
    if (!m.isMesh) return
    m.material = rimToon(glass, a)
    m.castShadow = false
    m.userData.noOutline = true
  })
  return o
}

function line(geo: THREE.BufferGeometry, color: string) {
  const m = new THREE.Mesh(geo, toon(color))
  m.castShadow = false
  m.userData.noOutline = true
  return m
}

const UP = new THREE.Vector3(0, 1, 0)
/** 两点之间的一段细线；两点重合返回空 */
function segment(a: THREE.Vector3, b: THREE.Vector3, r: number, sides: number): THREE.BufferGeometry[] {
  const len = a.distanceTo(b)
  if (len < 0.02) return []
  const c = new THREE.CylinderGeometry(r, r, len, sides, 1)
  c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()))
  return [c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)]
}

/** 沿几何的棱（相邻面夹角大于 angle 度的边）补细线：每条棱一根三棱柱。geo 只读 */
export function edgeWire(geo: THREE.BufferGeometry, glass: string, r = 0.08, angle = 30): THREE.Mesh {
  const p = new THREE.EdgesGeometry(geo, angle).getAttribute('position')
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < p.count; i += 2) parts.push(...segment(new THREE.Vector3().fromBufferAttribute(p, i), new THREE.Vector3().fromBufferAttribute(p, i + 1), r, 3))
  return line(mergeGeometries(parts), lineOf(glass))
}

/** 方盒的十二条棱：w × h × d，底面中心在 (x, y, z)；线往里收 r，不超出盒子 */
export function boxWire(w: number, h: number, d: number, glass: string, at: { x?: number; y?: number; z?: number } = {}, r = 0.08): THREE.Mesh {
  const geo = cached(`boxwire${w},${h},${d},${r}`, () => edgeWire(new THREE.BoxGeometry(w - r * 2, h - r * 2, d - r * 2), glass, r).geometry)
  const m = line(geo, lineOf(glass))
  m.position.set(at.x ?? 0, (at.y ?? 0) + h / 2, at.z ?? 0)
  return m
}

/** 沿一串点走的细线（波浪口沿、异形开口） */
export function pathWire(pts: [number, number, number][], glass: string, r = 0.1): THREE.Mesh {
  const vs = pts.map((q) => new THREE.Vector3(...q))
  const parts = vs.slice(1).flatMap((b, i) => segment(vs[i], b, r, 4))
  return line(mergeGeometries(parts), lineOf(glass))
}

/** 圆口沿 / 圆底：半径 R、高度 y 处一圈细线 */
export function rimWire(R: number, y: number, glass: string, r = 0.1, at: { x?: number; z?: number } = {}, seg = 32): THREE.Mesh {
  const m = line(cached(`rimwire${R},${r},${seg}`, () => new THREE.TorusGeometry(R, r, 4, seg).rotateX(Math.PI / 2)), lineOf(glass))
  m.position.set(at.x ?? 0, y, at.z ?? 0)
  return m
}
