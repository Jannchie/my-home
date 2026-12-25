import { describe, expect, it } from 'vitest'
import { decorate } from '../src/decorate'
import { generateHousehold } from '../src/household'
import { generatePlan } from '../src/generate-region'
import { boxesOverlap } from '../src/occupancy'
import { furnitureBox } from '../src/snap'
import { openZone } from '../src/stow'
import { ASSET_MAP } from '../src/three/assets'
import { hasTag } from '../src/three/tags'
import type { Region } from '../src/model'

const OPTS = { type: 'random', style: 'random', corner: 'random', access: 'random', minArea: null, maxArea: null } as const

describe('自动布置给柜门留开启空间', () => {
  it('开启范围按门扇真实伸出算；不能开的没有', () => {
    const at = { x: 0, y: 0, rot: 0 }
    const d = ASSET_MAP.get('wardrobe')!
    const z = openZone('wardrobe', at)!
    expect(Math.max(z.x1 - z.x0, z.y1 - z.y0)).toBeGreaterThan(d.w - 10)
    expect(Math.min(z.x1 - z.x0, z.y1 - z.y0)).toBeGreaterThan(20)
    expect(openZone('desk', at)).toBeNull()
  })

  // 按户数统计而不是盯某一件：换素材后每户摆的东西会变。改之前这 18 户 189 件柜子里有 26 件（14%）门前摆着落地家具
  it('柜子门前很少摆着落地家具', () => {
    let blocked = 0
    let cabinets = 0
    for (const region of ['jp', 'cn', 'west'] as Region[])
      for (const seed of [10, 16, 40, 42, 58, 59]) {
        const plan = generatePlan({ seed, ...OPTS, region }).plan
        const hh = generateHousehold(plan, seed)
        plan.household = hh
        const all = decorate(plan, seed, 'auto', hh)
        const solid = all.filter((f) => {
          const d = ASSET_MAP.get(f.asset)!
          return !f.z && !d.mount && !d.stick && d.h > 8 && !hasTag(d, 'chair', 'stool', 'seat', 'floor-cushion')
        })
        for (const c of solid) {
          const z = openZone(c.asset, c)
          if (!z) continue
          cabinets++
          if (solid.some((f) => f !== c && boxesOverlap(z, furnitureBox(f.asset, f.x, f.y, f.rot)))) blocked++
        }
      }
    expect(cabinets).toBeGreaterThan(60)
    expect(blocked / cabinets).toBeLessThan(0.1)
  }, 60000)
})
