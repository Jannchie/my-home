// 只差一两厘米的穿插：包围盒的几处容差叠起来，收尾时又挪不开的那几种。
import { expect, test } from 'vitest'
import { decorate } from '/src/decorate'
import { generateHousehold } from '/src/household'
import { generatePlan } from '/src/generate-region'
import type { Furniture, Region } from '/src/model'
import { bodyOf, boxesOverlap, grow, Occupancy } from '/src/occupancy'
import { levels, restsOn } from '/src/surface'
import { modelsMeet } from '/src/three/meshclip'
import { hasTag } from '/src/three/tags'

const OPTS = { type: 'random', style: 'random', corner: 'random', access: 'random', minArea: null, maxArea: null } as const
function home(region: Region, seed: number) {
  const plan = generatePlan({ seed, ...OPTS, region }).plan
  plan.furniture = decorate(plan, seed, 'auto', generateHousehold(plan, seed))
  return plan
}

test('书桌咬进旁边的衣柜时，带着桌前的椅子一起挪开', () => {
  const plan = home('west', 710)
  const floor = plan.furniture.flatMap((f) => bodyOf(f) ?? []).filter((b) => b.layer === 'floor')
  const desks = floor.filter((b) => hasTag(b.def, 'desk'))
  expect(desks.length).toBeGreaterThan(0)
  const bad = desks.flatMap((a) => floor.filter((b) => b !== a && boxesOverlap(grow(a.box, 2), b.box) && modelsMeet(a.f, b.f)).map((b) => `${a.f.asset} × ${b.f.asset}`))
  expect(bad).toEqual([])
})

test('冰箱比冰箱位宽时，不咬进旁边橱柜凸出来的台面', () => {
  const plan = home('jp', 639)
  const blocks = new Occupancy(plan, () => plan.furniture, new Set(), new Map()).fixtureBlocks
  const fridges = plan.furniture.flatMap((f) => bodyOf(f) ?? []).filter((b) => b.layer === 'floor' && hasTag(b.def, 'fridge'))
  expect(fridges.length).toBeGreaterThan(0)
  // 再收 0.5，加上 boxesOverlap 自带的 0.5：咬进去 1cm 以内算贴着
  for (const b of fridges) expect(blocks.filter(([x, lo, hi]) => lo < b.hi && hi > b.lo && boxesOverlap(grow(b.box, -0.5), x))).toEqual([])
})

test('挂杆的区域只有几厘米宽：中心正好落在边线上的衣服也算挂在上面', () => {
  const stand: Furniture = { id: 's', asset: 'va-lstand-bamboo', x: 1010, y: 980, rot: 180 }
  const [bar] = levels(stand.asset)
  const at = (y: number): Furniture => ({ id: 'j', asset: 'gm-jeans-s2-hanging', x: 1038.6, y, z: bar.y, rot: 180 })
  expect(bar.kind).toBe('hook')
  expect(restsOn(stand, bar, at(980))).toBe(true)
  expect(restsOn(stand, bar, at(980.5))).toBe(true)
  expect(restsOn(stand, bar, at(981.5))).toBe(false)
})
