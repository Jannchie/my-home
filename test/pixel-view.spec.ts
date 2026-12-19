import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { pixelGrid, pixelView } from '../src/three/pixel'

// 像素风漫游时的取景（pixel.ts pixelView）：朝向按一格吸附、四周多一格，上屏偏移把吸附掉的转角补回来

const W = 600
const H = 900
const buf = new THREE.Vector2(W, H)

function walkCamera(yaw: number, pitch: number) {
  const cam = new THREE.PerspectiveCamera(70, W / H, 1, 10000)
  cam.position.set(0, 150, 0)
  cam.rotation.order = 'YXZ'
  cam.rotation.set(pitch, yaw, 0)
  cam.updateMatrixWorld()
  return cam
}

/** 世界点在相机画面上的位置（左下为原点，单位 = 画面宽高 w × h 的像素） */
function screen(cam: THREE.PerspectiveCamera, p: THREE.Vector3, w: number, h: number) {
  const n = p.clone().project(cam)
  return new THREE.Vector2(((n.x + 1) / 2) * w, ((n.y + 1) / 2) * h)
}

/** 相机前方、视线偏 (ax, ay) 弧度的一点 */
function ahead(cam: THREE.PerspectiveCamera, ax: number, ay: number, dist = 400) {
  const d = new THREE.Vector3(Math.tan(ax), Math.tan(ay), -1).normalize().applyQuaternion(cam.quaternion)
  return cam.position.clone().addScaledVector(d, dist)
}

describe('pixelView', () => {
  const grid = pixelGrid(1, buf)

  it('上屏偏移把吸附后的画面对回原来的视角', () => {
    for (const [yaw, pitch] of [
      [0.31, 0.05],
      [1.234, -0.3],
      [-2.5, 0.6],
    ]) {
      const cam = walkCamera(yaw, pitch)
      const pts = [ahead(cam, 0, 0), ahead(cam, 0.3, 0.2), ahead(cam, -0.4, -0.3)]
      const want = pts.map((p) => screen(cam, p, W, H))
      const shift = new THREE.Vector2()
      pixelView(cam, buf, grid, true, shift, new THREE.Matrix4(), () => {
        pts.forEach((p, i) => {
          const got = screen(cam, p, grid.cols * grid.cell, grid.rows * grid.cell).sub(shift)
          // 视线上分毫不差；偏到画面边上，吸附的那一点转角近似成平移，差不到半个像素
          expect(got.distanceTo(want[i])).toBeLessThan(i === 0 ? 0.05 : 0.5)
        })
      })
    }
  })

  it('转头时视线附近的东西在缓冲里整格移动', () => {
    const base = walkCamera(0.5, 0.2)
    const p = ahead(base, 0.02, 0.01)
    const phase: number[] = []
    for (let i = 0; i < 40; i++) {
      const cam = walkCamera(0.5 + i * 0.0007, 0.2)
      pixelView(cam, buf, grid, true, new THREE.Vector2(), new THREE.Matrix4(), () => {
        const q = screen(cam, p, grid.cols * grid.cell, grid.rows * grid.cell)
        phase.push(((q.x % grid.cell) + grid.cell) % grid.cell)
      })
    }
    // 不吸附时 40 步的相位会扫过整格；吸附后几乎不动
    expect(Math.max(...phase) - Math.min(...phase)).toBeLessThan(0.15)
  })

  it('画完还原镜头', () => {
    const cam = walkCamera(0.7, -0.2)
    const q = cam.quaternion.clone()
    const proj = cam.projectionMatrix.clone()
    pixelView(cam, buf, grid, true, new THREE.Vector2(), new THREE.Matrix4(), () => {
      expect(cam.view?.enabled).toBe(true)
    })
    expect(cam.quaternion.equals(q)).toBe(true)
    expect(cam.view?.enabled ?? false).toBe(false)
    expect(cam.projectionMatrix.equals(proj)).toBe(true)
  })

  it('叠在已有的 view offset 上（手机底部面板）', () => {
    const cam = walkCamera(0.2, 0)
    // 面板让出 300 个 CSS 像素，画布按 2 倍像素比
    cam.setViewOffset(W / 2, H / 2 + 300, 0, 300, W / 2, H / 2)
    const p = ahead(cam, 0.1, -0.1)
    const want = screen(cam, p, W, H)
    const shift = new THREE.Vector2()
    pixelView(cam, buf, grid, false, shift, new THREE.Matrix4(), () => {
      const got = screen(cam, p, grid.cols * grid.cell, grid.rows * grid.cell).sub(shift)
      expect(got.distanceTo(want)).toBeLessThan(0.01)
    })
    expect(cam.view?.offsetY).toBe(300)
  })
})
