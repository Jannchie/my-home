// 门边墙上自动画的设备（灯开关、对讲、热水器和浴室遥控）占的范围，一键布置挂东西时避开。
// 位置规则和 three/wallDevices.ts 的 wallDeviceSpots 一致；那边要用 three 里的门窗信息，这里只要平面计算。

import { add, bbox, edgesOf, fixtureDepth, mul, openingGeom, pointInPolygon, type Box, type Plan } from './model'
import { isIndoor, sharedIntervals, wallThicknessAt } from './walls'

/**
 * 阳台上不是设备、但占着地方的附属件（和 three/house.ts 的 balconyRails / balconyExtras 一致），落地的东西要让开：
 *   - 混凝土栏板内侧排水沟端头的排水口：高出地面 1cm，架子腿踩上去会陷进箅子；
 *   - 空调外机侧面的配管盖：从外机旁一直爬到两米高。装在哪一侧由房间 id 决定（每次生成都不同），两侧都让开，布置结果才稳定。
 * 返回 [平面包围盒, 所在房间 id]
 */
export function balconyBlocks(plan: Plan): [Box, string][] {
  const out: [Box, string][] = []
  for (const r of plan.rooms) {
    if (isIndoor(r)) continue
    if (r.railing === 'concrete')
      for (const e of edgesOf(r.points)) {
        let cur = 0
        const starts: number[] = []
        const shared = plan.rooms.filter(isIndoor).flatMap((o) => sharedIntervals(e, o)).sort((a, b) => a[0] - b[0])
        for (const [lo, hi] of [...shared, [e.length, e.length]]) {
          if (lo - cur >= 2) starts.push(cur)
          cur = Math.max(cur, hi)
        }
        for (const t of starts) {
          const p = add(add(e.a, mul(e.dir, t + 8)), mul(e.out, -13))
          out.push([{ x0: p.x - 4, y0: p.y - 4, x1: p.x + 4, y1: p.y + 4 }, r.id])
        }
      }
    for (const f of plan.fixtures) {
      if (f.kind !== 'outdoor' || !pointInPolygon(f, r.points)) continue
      const d = fixtureDepth(f)
      const a = (f.rot * Math.PI) / 180
      const at = (x: number, z: number) => ({ x: f.x + x * Math.cos(a) - z * Math.sin(a), y: f.y + x * Math.sin(a) + z * Math.cos(a) })
      for (const s of [-1, 1]) out.push([bbox([at((s * f.w) / 2, -d / 2), at(s * (f.w / 2 + 11), -d / 2 + 14)]), r.id])
    }
  }
  return out
}

/** [平面包围盒, 底, 顶] */
export function deviceBlocks(plan: Plan): [Box, number, number][] {
  const out: [Box, number, number][] = []
  const placed = new Set<string>()
  for (const o of plan.openings) {
    if (o.kind === 'window') continue
    const g = openingGeom(plan.rooms, o)
    const owner = plan.rooms.find((r) => r.id === o.roomId)
    if (!g || !owner) continue
    const wall = wallThicknessAt(plan, g.center, g.e.out, owner)
    const latch = o.kind === 'door' ? (o.hinge === 'start' ? 1 : -1) : 1
    const along = latch * (o.width / 2 + 10)
    for (const sgn of [-1, 1]) {
      const side = mul(g.e.out, sgn)
      const room = plan.rooms.find((r) => pointInPolygon(add(g.center, mul(side, wall / 2 + 20)), r.points))
      if (!room || !isIndoor(room) || room.kind === 'storage') continue
      const put = (t: number, half: number, lo: number, hi: number) => {
        const p = add(add(g.center, mul(g.e.dir, t)), mul(side, wall / 2))
        out.push([bbox([add(p, mul(g.e.dir, -half)), add(add(p, mul(g.e.dir, half)), mul(side, 3))]), lo, hi])
      }
      put(along, 4, 118, 132)
      if (room.kind === 'ldk' && !placed.has('ldk')) {
        placed.add('ldk')
        put(along + latch * 20, 10.5, 142, 158)
        put(along + latch * 36, 7, 142, 158)
      }
      if (room.kind === 'bath' && !placed.has('bath')) {
        placed.add('bath')
        put(along + latch * 14, 7, 103, 117)
      }
    }
  }
  return out
}
