// 小卧室里的平开门衣柜：门前被床、书桌、机柜挡着打不开的，换成占地一样的推拉门款（decorate.ts slideClosets）。
// 国内户型的主卧、次卧最容易出现，拿 20 套看总数：修之前 9 件衣柜的门开不到一半。
import { expect, test } from 'vitest'
import { decorate } from '/src/decorate'
import { generateHousehold } from '/src/household'
import { generatePlan } from '/src/generate-region'
import { bodyOf, boxesOverlap } from '/src/occupancy'
import { openReach } from '/src/stow'
import { toWorld } from '/src/surface'
import { ASSET_MAP } from '/src/three/assets'
import { hasTag } from '/src/three/tags'
import { JP_OPTS, range } from './helpers'

test('衣柜门前不被落地家具挡住', () => {
  const blocked: string[] = []
  let closets = 0
  for (const seed of range(1, 20)) {
    const plan = generatePlan({ seed, ...JP_OPTS, region: 'cn' }).plan
    const fs = decorate(plan, seed, 'auto', generateHousehold(plan, seed))
    const bodies = fs.flatMap((f) => bodyOf(f) ?? []).filter((b) => b.layer === 'floor' && !hasTag(b.def, 'chair', 'stool', 'seat', 'floor-cushion'))
    for (const f of fs) {
      const d = ASSET_MAP.get(f.asset)!
      if (f.z || !d.openable || !hasTag(d, 'wardrobe') || d.w < 80) continue
      closets++
      const reach = openReach(f.asset).front / 2
      if (reach < 3) continue
      const ps = [toWorld(f, -d.w / 2 + 3, d.d / 2 + 1), toWorld(f, d.w / 2 - 3, d.d / 2 + reach)]
      const box = { x0: Math.min(ps[0].x, ps[1].x), x1: Math.max(ps[0].x, ps[1].x), y0: Math.min(ps[0].y, ps[1].y), y1: Math.max(ps[0].y, ps[1].y) }
      const by = bodies.find((b) => b.f.id !== f.id && boxesOverlap(b.box, box))
      if (by) blocked.push(`cn#${seed} ${f.asset} 被 ${by.f.asset} 挡住`)
    }
  }
  expect(closets).toBeGreaterThan(20)
  expect(blocked.length, blocked.join('\n')).toBeLessThanOrEqual(1)
})
