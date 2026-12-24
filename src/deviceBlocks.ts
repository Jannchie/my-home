// 门边墙上自动画的设备（灯开关、对讲、热水器和浴室遥控）占的范围，一键布置挂东西时避开。
// 位置规则和 three/wallDevices.ts 的 wallDeviceSpots 一致；那边要用 three 里的门窗信息，这里只要平面计算。

import { add, bbox, mul, openingGeom, pointInPolygon, type Box, type Plan } from './model'
import { isIndoor, wallThicknessAt } from './walls'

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
