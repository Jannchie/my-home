import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { KEY_ORBIT, KEY_WINDOW, composeSun } from '../src/three/sky'

const RAD = Math.PI / 180
const dirOf = (azDeg: number, altDeg: number) =>
  new THREE.Vector3(Math.sin(azDeg * RAD) * Math.cos(altDeg * RAD), Math.sin(altDeg * RAD), Math.cos(azDeg * RAD) * Math.cos(altDeg * RAD))
const altOf = (d: THREE.Vector3) => Math.asin(d.y) / RAD
/** 太阳相对参考方向的水平夹角（带符号，度） */
const sideOf = (d: THREE.Vector3, view: THREE.Vector3) => {
  const a = Math.atan2(d.x, d.z) - Math.atan2(view.x, view.z)
  return (Math.atan2(Math.sin(a), Math.cos(a)) / RAD)
}

describe('构图光 composeSun', () => {
  const view = new THREE.Vector3(0, 0.8, 1)

  it('鸟瞰：太阳摆到视线的侧前方，留在真实太阳那一侧', () => {
    const right = composeSun(dirOf(80, 30), view, 1).dir
    expect(sideOf(right, view)).toBeCloseTo(55, 3)
    const left = composeSun(dirOf(-80, 30), view, 1).dir
    expect(sideOf(left, view)).toBeCloseTo(-55, 3)
  })

  it('真实太阳几乎正对视线时沿用上一次的一侧，不来回翻', () => {
    expect(composeSun(dirOf(3, 40), view, -1).side).toBe(-1)
    expect(composeSun(dirOf(-3, 40), view, 1).side).toBe(1)
  })

  it('正午的顶光往下压，清晨傍晚的低角度不变', () => {
    expect(altOf(composeSun(dirOf(90, 75), view, 1).dir)).toBeLessThan(55)
    expect(altOf(composeSun(dirOf(90, 8), view, 1).dir)).toBeCloseTo(8, 3)
  })

  it('漫游：阳光从窗外斜照进来，高度压在 20°–34°', () => {
    const out = new THREE.Vector3(0, 0, -1)
    const high = composeSun(dirOf(170, 70), out, 1, undefined, KEY_WINDOW).dir
    expect(altOf(high)).toBeCloseTo(34, 3)
    // 从窗外照进来：和窗朝外的方向同侧
    expect(high.dot(out)).toBeGreaterThan(0)
    expect(Math.abs(sideOf(high, out))).toBeCloseTo(30, 3)
    expect(altOf(composeSun(dirOf(170, 5), out, 1, undefined, KEY_WINDOW).dir)).toBeCloseTo(20, 3)
  })

  it('月亮（地平线以下）不抬高', () => {
    expect(altOf(composeSun(dirOf(90, -10), view, 1, undefined, KEY_WINDOW).dir)).toBeCloseTo(-10, 3)
    expect(KEY_ORBIT.minAlt).toBe(0)
  })
})
