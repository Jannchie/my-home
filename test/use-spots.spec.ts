// 房间内动线：户建 jp / cn / west 各 seed 1..12，起居房间里的使用位置（床边、衣柜 / 斗柜门前、书桌椅旁、落地窗前）
// 从门口侧身（宽 24）走得到。判断用整层的 NavGrid，不用布置器自己那张小格子（UseGrid）。
// 小房间里总有个别摆不开的（柜门正对着床），所以看比例：修之前约 11% 走不到。
import { beforeAll, describe, expect, test } from 'vitest'
import { decorateHouse } from '/src/decorate'
import { floorViews } from '/src/floors'
import { generateHousehold } from '/src/household'
import { generatePlan } from '/src/generate-region'
import { pointInPolygon, type Region } from '/src/model'
import { HouseNav, type NavGrid } from '/src/nav'
import { roomDoors, unreachedUses, USE_R, USE_ROOMS, useSpots } from '/src/useSpots'
import { JP_OPTS, range } from './helpers'

interface RoomCase {
  key: string
  spots: number
  miss: string[]
  /** 能站的格子里走得到的比例 */
  open: number
}
const rooms: RoomCase[] = []

function openShare(g: NavGrid, points: { x: number; y: number }[], from: { x: number; y: number }[]) {
  const reach = from.flatMap((p) => {
    const at = g.nearest('pet', p, USE_R, 40)
    return at ? [g.reach('pet', at, USE_R)] : []
  })
  let n = 0
  let m = 0
  for (let j = 0; j < g.ny; j++)
    for (let i = 0; i < g.nx; i++) {
      const p = g.center(i, j)
      if (!pointInPolygon(p, points) || !g.canStand('pet', p, USE_R)) continue
      n++
      if (reach.some((ok) => ok(p))) m++
    }
  return n ? m / n : 1
}

beforeAll(() => {
  for (const region of ['jp', 'cn', 'west'] as Region[])
    for (const seed of range(1, 12)) {
      const plan = generatePlan({ ...JP_OPTS, seed, region, dwelling: 'house' }).plan
      const hh = generateHousehold(plan, seed)
      plan.household = hh
      plan.furniture = decorateHouse(plan, seed, 'auto', hh)
      const nav = new HouseNav(plan, { stepOver: 10 })
      // 各层平面坐标是叠着的：门窗、家具都从这一层的 view 里取
      for (const { floor, view } of floorViews(plan))
        for (const room of view.rooms) {
          if (!USE_ROOMS.has(room.kind)) continue
          const g = nav.grid(floor.id)
          const from = roomDoors(view, room)
          if (!from.length) continue
          const spots = useSpots(view, room)
          const miss = unreachedUses(g, from, spots).map((s) => `${s.kind} ${s.f?.asset ?? ''}`)
          rooms.push({ key: `${region}#${seed} ${floor.id} ${room.name}`, spots: spots.length, miss, open: openShare(g, room.points, from) })
        }
    }
}, 600_000)

describe('房间内动线（户建 jp / cn / west seed 1..12）', () => {
  test('使用位置从门口走得到：走不到的不超过 3%', () => {
    const all = rooms.reduce((n, r) => n + r.spots, 0)
    const bad = rooms.flatMap((r) => r.miss.map((m) => `${r.key}: ${m}`))
    expect(all).toBeGreaterThan(300)
    expect(bad.length / all, bad.join('\n')).toBeLessThanOrEqual(0.03)
  })

  test('家具不把房间隔成几块：走得到不足六成的房间不超过 3%', () => {
    const bad = rooms.filter((r) => r.open < 0.6).map((r) => `${r.key}: ${Math.round(r.open * 100)}%`)
    expect(bad.length / rooms.length, bad.join('\n')).toBeLessThanOrEqual(0.03)
  })
})
