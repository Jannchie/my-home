// 透明件的轮廓线：玻璃、亚克力在浅底色上几乎看不见（描边阶段跳过半透明材质），
// 沿棱边 / 口沿补一圈同色系、深一档的实色细线，六个方向都看得出壁在哪儿。

import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cached, toon } from './toon'

/** 透明件轮廓线的颜色：同色相、压低饱和度、深一档（直接用 shade 压暗，浅玻璃色会变成刺眼的亮青） */
function lineOf(glass: string) {
  const c = new THREE.Color(glass)
  const { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 })
  return `#${c.setHSL(h, Math.min(s, 0.36), l * 0.62).getHexString()}`
}

function line(geo: THREE.BufferGeometry, color: string) {
  const m = new THREE.Mesh(geo, toon(color))
  m.castShadow = false
  m.userData.noOutline = true
  return m
}

/** 沿几何的棱（相邻面夹角大于 angle 度的边）补细线：每条棱一根三棱柱。geo 只读 */
export function edgeWire(geo: THREE.BufferGeometry, glass: string, r = 0.08, angle = 30): THREE.Mesh {
  const p = new THREE.EdgesGeometry(geo, angle).getAttribute('position')
  const parts: THREE.BufferGeometry[] = []
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < p.count; i += 2) {
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, i + 1)
    const len = a.distanceTo(b)
    if (len < 0.02) continue
    const c = new THREE.CylinderGeometry(r, r, len, 3, 1)
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()))
    c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    parts.push(c)
  }
  return line(mergeGeometries(parts), lineOf(glass))
}

/** 方盒的十二条棱：w × h × d，底面中心在 (x, y, z)；线往里收 r，不超出盒子 */
export function boxWire(w: number, h: number, d: number, glass: string, at: { x?: number; y?: number; z?: number } = {}, r = 0.08): THREE.Mesh {
  const geo = cached(`boxwire${w},${h},${d},${r}`, () => edgeWire(new THREE.BoxGeometry(w - r * 2, h - r * 2, d - r * 2), glass, r).geometry)
  const m = line(geo, lineOf(glass))
  m.position.set(at.x ?? 0, (at.y ?? 0) + h / 2, at.z ?? 0)
  return m
}

/** 圆口沿 / 圆底：半径 R、高度 y 处一圈细线 */
export function rimWire(R: number, y: number, glass: string, r = 0.1, at: { x?: number; z?: number } = {}, seg = 32): THREE.Mesh {
  const m = line(cached(`rimwire${R},${r},${seg}`, () => new THREE.TorusGeometry(R, r, 4, seg).rotateX(Math.PI / 2)), lineOf(glass))
  m.position.set(at.x ?? 0, y, at.z ?? 0)
  return m
}
