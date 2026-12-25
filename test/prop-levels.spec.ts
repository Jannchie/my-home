// 桌面小物穿插的两个根因：
// 1. 同一高度有几格、净高不同（卷盖桌的桌面和后面的信格）：要按落进去的那一格算放不放得下，不能拿桌面的净高放行。
// 2. 高脚床的床底层只有 0.2 高：摆在上面的东西也算摆件，互相之间要查重叠。
import { describe, expect, test } from 'vitest'
import type { Furniture, Plan } from '/src/model'
import { layerOf, Occupancy } from '/src/occupancy'
import { fitsOnSurface } from '/src/surface'
import { ASSET_MAP } from '/src/three/assets'

const put = (id: string, asset: string, x: number, y: number, z?: number): Furniture => ({ id, asset, x, y, rot: 0, color: 0, z })

describe('台面的每一格', () => {
  test('同高的两格净高不同：高的只能放在敞开的那一格', () => {
    const desk = put('d', 'wh-rolltop-desk', 0, 0)
    const top = ASSET_MAP.get('wh-rolltop-desk')!.surface!
    const tall = 'hg-trophy-laurel-bronze'
    expect(ASSET_MAP.get(tall)!.h).toBeGreaterThan(17.6)
    expect(fitsOnSurface(desk, top, tall, 0, -18, 0)).toBe(false)
    expect(fitsOnSurface(desk, top, tall, 0, 10, 0)).toBe(true)
    // 矮的照样放得进信格
    expect(fitsOnSurface(desk, top, 'prop-mug', 0, -18, 0)).toBe(true)
  })

  test('床底层上的东西算摆件，互相不能叠', () => {
    expect(layerOf(ASSET_MAP.get('vb-books-mag')!, 0.2)).toBe('prop')
    const points = [{ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 500, y: 500 }, { x: 0, y: 500 }]
    const plan: Plan = { version: 1, name: 't', wall: 10, wallOuter: 18, rooms: [{ id: 'r', name: 'r', kind: 'western', points }], openings: [], fixtures: [], furniture: [] }
    const bed = put('b', 'fm-nordic-bed', 250, 250)
    const mag = put('m', 'vb-books-mag', 250, 250, 0.2)
    const occ = new Occupancy(plan, () => [bed, mag], new Set(['m']), new Map([['m', 'b']]))
    expect(occ.canPlace('of-handheld', 250, 250, 0, 0.2, { parent: 'b' }).ok).toBe(false)
    expect(occ.canPlace('of-handheld', 200, 250, 0, 0.2, { parent: 'b' }).ok).toBe(true)
  })
})
