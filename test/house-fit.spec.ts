// 家具和房子的配合：相邻的墙半截变厚、设备正面有凸出的零件、冰箱旁边的门开着
import { expect, test } from 'vitest'
import { Decorator } from '/src/decorate'
import type { Fixture, Furniture, Plan, Room } from '/src/model'
import { fixtureBox } from '/src/model'
import { Occupancy, boxesOverlap, footprint } from '/src/occupancy'
import { placeCandidates } from '/src/place'
import { rng } from '/src/three/assetMeta'
import { ASSET_MAP } from '/src/three/assets'

const rect = (id: string, kind: Room['kind'], x0: number, y0: number, x1: number, y1: number): Room => ({
  id,
  name: id,
  kind,
  points: [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ],
})
const planOf = (rooms: Room[], o: Partial<Plan> = {}): Plan => ({ version: 1, name: 't', wall: 10, wallOuter: 18, rooms, openings: [], fixtures: [], furniture: [], appliancesAsFurniture: true, cabinetsAsFurniture: true, ...o })

test('墙角的侧墙前半截是隔墙、后半截是外墙：伸过去的床按厚的那截让', () => {
  const room = rect('a', 'western', 595, 520, 925, 800)
  const plan = planOf([room, rect('b', 'storage', 925, 520, 1110, 710), rect('c', 'hall', 170, 420, 1110, 520)])
  const all = placeCandidates(room, plan, { kind: 'ps', lengths: [148], depth: 217, front: 45 })
  expect(all.length).toBeGreaterThan(0)
  // 东墙：y 701 以上是 10 厚的隔墙（墙面 920），以下是 18 厚的外墙（墙面 916）
  const thick = { x0: 916, y0: 701, x1: 934, y1: 809 }
  for (const f of all) expect(boxesOverlap(fixtureBox(f), thick), `${f.x},${f.y},${f.rot}`).toBe(false)
})

test('管道间的检修门、对面式厨房的吧台板凸出来的一截也算占用', () => {
  const room = rect('a', 'wash', 0, 0, 400, 400)
  const ps: Fixture = { id: 'ps', kind: 'ps', x: 200, y: 30, w: 45, d: 40, rot: 0 }
  const kitchen: Fixture = { id: 'k', kind: 'kitchen', variant: 'facing', x: 200, y: 300, w: 240, rot: 0 }
  const occ = new Occupancy(planOf([room], { fixtures: [ps, kitchen] }), () => [], new Set(), new Map())
  const front = (id: string) => Math.max(...occ.fixtureBlocks.filter((b) => b[3] === id).map(([b]) => b.y1))
  expect(front('ps') - fixtureBox(ps).y1).toBeGreaterThan(1)
  expect(front('k') - fixtureBox(kitchen).y1).toBeGreaterThan(0.4)
})

test('冰箱位旁边的门开到底、把手伸进位里：冰箱挪开或换窄一点，不压住门扇', () => {
  const ldk = rect('l', 'ldk', 0, 110, 750, 380)
  const plan = planOf([ldk, rect('h', 'hall', 330, 380, 440, 830)], {
    region: 'jp',
    openings: [{ id: 'd', kind: 'door', roomId: 'h', edge: 0, offset: 55, width: 80, hinge: 'start', swing: 'out' }],
    fixtures: [{ id: 'f', kind: 'fridge', x: 311, y: 343, w: 60, d: 65, rot: 180 }],
  })
  for (let seed = 1; seed <= 12; seed++) {
    const d = new Decorator(plan, rng(seed), 'nordic')
    d.appliances('fridge')
    const [f] = d.out
    const occ = new Occupancy(plan, () => [], new Set(), new Map())
    expect(occ.openLeaves.length).toBeGreaterThan(0)
    for (const [b] of occ.openLeaves) expect(boxesOverlap(footprint(f.asset, f.x, f.y, f.rot), b), `${seed} ${f.asset}`).toBe(false)
  }
})

test('收尾挪开一两厘米时不借容差挪进墙里', () => {
  const room = rect('a', 'western', 0, 0, 400, 400)
  const d = new Decorator(planOf([room]), rng(1), 'nordic')
  // 背面、右侧都正好贴着墙面（外墙 18 厚，墙面在 9）
  const def = ASSET_MAP.get('bookshelf')!
  const f = d.push('bookshelf', 9 + Math.ceil(def.w / 2), 9 + Math.ceil(def.d / 2), 0)
  const nudge = (ok: () => boolean) => (d as unknown as { nudge: (f: Furniture, ok: () => boolean, shifts: [number, number][]) => boolean }).nudge(f, ok, [[-1, 0], [0, -1]])
  const at = { x: f.x, y: f.y }
  expect(nudge(() => true)).toBe(false)
  expect({ x: f.x, y: f.y }).toEqual(at)
})
