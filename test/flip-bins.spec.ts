// 翻斗柜（SurfaceDef.tilt）：斗和里面的东西一起往前翻，翻到哪都不扫到柜体；翻完东西还贴着斗底。
import * as THREE from 'three'
import { describe, expect, test } from 'vitest'
import { setOpen } from '/src/cabinet'
import { generatePlan } from '/src/generate-region'
import type { Furniture } from '/src/model'
import { levels } from '/src/surface'
import { ASSET_MAP, ASSETS } from '/src/three/assets'
import { drawerSlots } from '/src/three/drawers'
import { placeFurniture } from '/src/three/house'
import { doorParts, poseDoor } from '/src/three/kit'
import { clipPoint, solidOf, soupOfObject } from '/src/three/meshclip'
import { tiltOpenBins } from '/src/three/tilt'
import { JP_OPTS } from './helpers'

const BINS = ASSETS.filter((a) => a.surfaces?.some((s) => s.tilt))
/** 调过尺寸的也查：加宽加深后按新尺寸重搭 */
const IDS = [...BINS.map((a) => a.id), 'cb-shoe-flip-60@100x36', 'cb-shoe-flip-90@120x40']

describe('翻斗柜', () => {
  test('翻斗鞋柜都有斗', () => {
    expect(BINS.map((a) => a.id).sort()).toEqual(['cb-shoe-flip-60', 'cb-shoe-flip-75', 'cb-shoe-flip-90', 'fm-tilt-shoe-2', 'fm-tilt-shoe-3', 'sb-flip-cab-2', 'sb-flip-cab-3'])
  })

  test.each(IDS)('%s：每个斗对得上一格，放得下一双鞋的高度，翻的时候不扫到柜体', (id) => {
    const def = ASSET_MAP.get(id)!
    const g = def.build(def.palettes[0])
    g.updateMatrixWorld(true)
    const parts = doorParts(g)
    const slots = drawerSlots(id, g)
    const tilts = def.surfaces!.flatMap((s, i) => (s.tilt ? [i] : []))
    expect([...slots.values()].sort((a, b) => a - b)).toEqual(tilts)
    expect(slots.size).toBe(parts.length)
    for (const [part, i] of slots) {
      const s = def.surfaces![i]
      expect(s.h!).toBeGreaterThanOrEqual(19)
      const xs = s.shape!.flat().map((p) => p[0])
      const zs = s.shape!.flat().map((p) => p[1])
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
      // 装满的斗：一整块占满这一格的东西
      const load = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, s.h! - 0.2, z1 - z0))
      load.position.set((x0 + x1) / 2, s.y + 0.1 + (s.h! - 0.2) / 2, (z0 + z1) / 2)
      const others = parts.filter((_, k) => k !== part)
      for (const k of [0, 0.25, 0.5, 0.75, 1]) {
        poseDoor(parts[part], k)
        parts[part].visible = false
        others.forEach((o) => (o.visible = true))
        // 柜体（不含这扇翻斗）
        const hold = parts[part].parent!
        hold.remove(parts[part])
        const body = solidOf(soupOfObject(g), new THREE.Matrix4())
        hold.add(parts[part])
        parts[part].visible = true
        const t = s.tilt!
        const M = new THREE.Matrix4().makeTranslation(0, t.y, t.z).multiply(new THREE.Matrix4().makeRotationX(t.a * k)).multiply(new THREE.Matrix4().makeTranslation(0, -t.y, -t.z))
        const root = new THREE.Group().add(load)
        const hit = clipPoint(solidOf(soupOfObject(root), M), body, 0.2)
        expect(hit, `${id} 第 ${i} 格翻到 ${k}`).toBeNull()
      }
      poseDoor(parts[part], 0)
    }
  })

  test('打开后鞋跟着斗翻，关上放平；存档位置不变', () => {
    const plan = generatePlan({ seed: 1, ...JP_OPTS }).plan
    const room = plan.rooms[0].points
    const c = { x: (room[0].x + room[2].x) / 2, y: (room[0].y + room[2].y) / 2 }
    const cab: Furniture = { id: 'cab', asset: 'cb-shoe-flip-75', ...c, rot: 90 }
    const lv = levels(cab.asset)[1]
    const shoe: Furniture = { id: 'shoe', asset: 'gm-towel-hand-folded', ...c, rot: 90, z: lv.y }
    plan.furniture = [cab, shoe]
    const objs = new Map([cab, shoe].map((f) => [f.id, new THREE.Object3D()]))
    const pose = () => {
      for (const f of plan.furniture) placeFurniture(objs.get(f.id)!, plan, f)
      tiltOpenBins(plan, (id) => objs.get(id))
      return objs.get('shoe')!
    }
    const flat = pose().position.clone()
    setOpen(plan, cab, true)
    expect([shoe.x, shoe.y, shoe.z]).toEqual([c.x, c.y, lv.y])
    const o = pose()
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(o.quaternion)
    const tilt = ASSET_MAP.get(cab.asset)!.surfaces![0].tilt!
    expect(up.y).toBeCloseTo(Math.cos(tilt.a), 5)
    // 柜子转了 90°：正面朝 -x，往前倒就是往 -x 倒
    expect(up.x).toBeCloseTo(-Math.sin(tilt.a), 5)
    // 到转轴的距离不变
    const axis = new THREE.Vector3(c.x - tilt.z, flat.y - lv.y + tilt.y, c.y)
    expect(o.position.distanceTo(axis)).toBeCloseTo(flat.distanceTo(axis), 4)
    setOpen(plan, cab, false)
    const back = pose()
    expect(back.position.distanceTo(flat)).toBeLessThan(1e-9)
    expect(back.rotation.x).toBe(0)
  })
})
