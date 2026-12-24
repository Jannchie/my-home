// 绿植贴墙弯折（house.ts bendToWalls）：放得下就原样不动（花架、格栅是硬的），越过墙面的才弯回来。
import { expect, test } from 'vitest'
import * as THREE from 'three'
import { ASSET_MAP } from '/src/three/assets'
import { bendToWalls, furnitureModel, isPlant, placeFurniture } from '/src/three/house'
import type { Furniture, Plan } from '/src/model'

const plan = {
  version: 1,
  wall: 10,
  wallOuter: 18,
  rooms: [{ id: 'r', name: '', kind: 'ldk', points: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 400 }, { x: 0, y: 400 }] }],
  openings: [],
  fixtures: [],
  furniture: [],
} as unknown as Plan

/** 背靠上墙（墙面在 y = 9）、背面离墙 gap 摆一件，弯过之后的模型和弯之前的包围盒 */
function against(asset: string, gap: number) {
  const f = { id: 'x', asset, x: 200, y: 9 + ASSET_MAP.get(asset)!.d / 2 + gap, rot: 0 } as Furniture
  const o = furnitureModel(f)
  placeFurniture(o, plan, f)
  const before = new THREE.Box3().setFromObject(o, true)
  bendToWalls(o, plan, f)
  let bent = 0
  o.traverse((m) => {
    if (m.userData.origGeo && (m as THREE.Mesh).geometry !== m.userData.origGeo) bent++
  })
  return { before, after: new THREE.Box3().setFromObject(o, true), bent }
}

test('贴墙放得下的花架不变形', () => {
  for (const id of ['gl-hydro-rack', 'gl-hanging-garden', 'gl-trellis-planter']) expect(against(id, 0.5).bent, id).toBe(0)
})

test('枝叶越过墙面的弯回来', () => {
  const r = against('pm-lemon-tree', -8)
  expect(r.before.min.z).toBeLessThan(9)
  expect(r.bent).toBeGreaterThan(0)
  expect(r.after.min.z).toBeGreaterThan(8.9)
})

test('带柜门的绿植家具不弯', () => {
  expect(isPlant('gl-vivarium')).toBe(false)
})
