// holePanel 的板角圆角小于倒角时，轮廓往里收会在四角自交，正面丢一大块三角面（能从板面看穿）。
import { expect, test } from 'vitest'
import * as THREE from 'three'
import { holePanel } from '/src/three/kit'

/** 朝 +z 的三角面总面积 */
function frontArea(m: THREE.Mesh) {
  const g = m.geometry.toNonIndexed()
  const p = g.getAttribute('position')
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  let sum = 0
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i)
    const n = b.fromBufferAttribute(p, i + 1).sub(a).cross(c.fromBufferAttribute(p, i + 2).sub(a))
    if (n.z > 0.99 * n.length()) sum += n.z / 2
  }
  return sum
}

test('圆角多小，板面都不缺', () => {
  const holes = [15, 30, 45].map((y) => ({ kind: 'circle' as const, x: 0, y, r: 3 }))
  const want = frontArea(holePanel(46.2, 58.5, 1.8, '#ffffff', holes, {}, 0))
  for (const corner of [0.05, 0.1, 0.3, 0.4, 1.5]) expect(frontArea(holePanel(46.2, 58.5, 1.8, '#ffffff', holes, {}, corner)) / want).toBeGreaterThan(0.97)
})

test('方孔顶到板边时洞口是通的', () => {
  // 40×40 的板，孔左右各留 5、下沿贴着板边：板面只剩左右两条和上面一条
  const area = frontArea(holePanel(40, 40, 1.8, '#ffffff', [{ kind: 'rect', x: 0, y: 0, w: 30, h: 30 }], {}, 0))
  expect(area).toBeGreaterThan(40 * 40 - 30 * 30 - 30)
  expect(area).toBeLessThan(40 * 40 - 30 * 30 + 30)
})
