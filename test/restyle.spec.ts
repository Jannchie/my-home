// 只换风格、不动布局（restyle.ts）：位置不变、换成目标风格的同类款，配色属于目标风格；上面摆着东西的桌柜不换成台面高度不同的款；范围限定
import { describe, expect, test } from 'vitest'
import { Decorator, decorateHouse, sameShapeSlot } from '/src/decorate'
import { generateHousehold } from '/src/household'
import { furnitureRoom, restyleFurniture } from '/src/restyle'
import { propsOn } from '/src/surface'
import { modelsMeet } from '/src/three/meshclip'
import { rng } from '/src/three/assetMeta'
import { ASSETS, ASSET_MAP, type StyleTag } from '/src/three/assets'
import { paletteStyleOf, pickStyleColor, STYLE_ORDER } from '/src/three/stylePalettes'
import { genJp } from './helpers'

function furnished(seed: number) {
  const p = genJp(seed)
  p.household = generateHousehold(p)
  p.furniture = decorateHouse(p, seed, 'nordic', p.household)
  return p
}

describe('restyleFurniture', () => {
  test('位置、朝向、高度不变；每件都是目标风格的造型或配色', () => {
    const p = furnished(11)
    const before = p.furniture.map((f) => ({ id: f.id, x: f.x, y: f.y, rot: f.rot, z: f.z, asset: f.asset }))
    const n = restyleFurniture(p, () => 'industrial', 1)
    expect(n).toBeGreaterThan(0)
    let swapped = 0
    for (const f of p.furniture) {
      const b = before.find((x) => x.id === f.id)!
      expect([f.x, f.y, f.rot, f.z]).toEqual([b.x, b.y, b.rot, b.z])
      const def = ASSET_MAP.get(f.asset)!
      if (def.fixture) continue
      if (f.asset !== b.asset) {
        swapped++
        expect(def.styles).toContain('industrial')
        expect(def.type).toBe(ASSET_MAP.get(b.asset)!.type)
      }
      // 有工业风配色的（原生或派生）就一定是工业风的；绿植、宠物这类不能派生、也没有的保持默认
      if (pickStyleColor(def, 'industrial', 0) !== null) expect(paletteStyleOf(def, f.color ?? 0)).toBe('industrial')
      expect(f.colors).toBeUndefined()
    }
    expect(swapped).toBeGreaterThan(0)
  })

  test('上面摆着东西的桌柜：换上的款台面高度差不超过 3cm', () => {
    const p = furnished(23)
    const held = new Map(p.furniture.filter((f) => propsOn(p, f).length).map((f) => [f.id, ASSET_MAP.get(f.asset)!]))
    restyleFurniture(p, () => 'retro', 2)
    for (const f of p.furniture) {
      const old = held.get(f.id)
      if (!old || old.id === f.asset || old.surface === undefined) continue
      expect(Math.abs(ASSET_MAP.get(f.asset)!.surface! - old.surface)).toBeLessThanOrEqual(3)
    }
  })

  test('连着换遍所有风格：摆在柜子、层板上的东西一直有支撑，换过的家具不和别的家具互相穿插', () => {
    const p = furnished(7)
    const held = () => new Map(p.furniture.flatMap((f) => propsOn(p, f).map((c) => [c.id, f.id] as const)))
    const meets = () => {
      const solid = p.furniture.filter((f) => !f.z && !ASSET_MAP.get(f.asset)!.mount)
      return new Set(solid.flatMap((a, i) => solid.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 300 && modelsMeet(a, b, 1)).map((b) => `${a.id}|${b.id}`)))
    }
    const on = held()
    const was = meets()
    expect(on.size).toBeGreaterThan(20)
    for (const [i, st] of STYLE_ORDER.entries()) {
      restyleFurniture(p, () => st, i)
      const now = held()
      expect([...on.keys()].filter((id) => !now.has(id)), `${st} 悬空`).toEqual([])
      expect([...meets()].filter((k) => !was.has(k)), `${st} 穿插`).toEqual([])
    }
  })

  test('只换某个房间时，别的房间不动', () => {
    const p = furnished(5)
    const room = p.rooms.find((r) => p.furniture.some((f) => furnitureRoom(p, f)?.id === r.id))!
    const outside = p.furniture.filter((f) => furnitureRoom(p, f)?.id !== room.id).map((f) => JSON.stringify(f))
    restyleFurniture(p, (f) => (furnitureRoom(p, f)?.id === room.id ? 'cute' : undefined), 3)
    expect(p.furniture.filter((f) => furnitureRoom(p, f)?.id !== room.id).map((f) => JSON.stringify(f))).toEqual(outside)
  })
})

describe('每种风格的配色', () => {
  test('能派生的素材，每种风格至少 4 套（原生 + 派生，编号互不相同、都属于这个风格）', async () => {
    const { ASSETS } = await import('/src/three/assets')
    const { STYLE_ORDER, canDerive, pickStyleColor, paletteStyleOf, MIN_PER_STYLE } = await import('/src/three/stylePalettes')
    const def = ASSETS.find((a) => a.id === 'sofa2')!
    expect(canDerive(def)).toBe(true)
    for (const st of STYLE_ORDER) {
      const picks = new Set<number>()
      for (let k = 0; k < 40; k++) picks.add(pickStyleColor(def, st, (k + 0.5) / 40)!)
      expect(picks.size).toBeGreaterThanOrEqual(MIN_PER_STYLE)
      for (const c of picks) expect(paletteStyleOf(def, c)).toBe(st)
    }
  })
})

describe('换款的边界', () => {
  const slot = (a: string, b: string) => sameShapeSlot(ASSET_MAP.get(a)!, ASSET_MAP.get(b)!)
  test('浴凳只和浴凳换，不会换成钓鱼凳；专用家具不顶替普通桌子', () => {
    for (const id of ['wet-bath-stool-25', 'wet-bath-stool-35', 'ch-bath-stool']) {
      const subs = ASSETS.filter((a) => sameShapeSlot(ASSET_MAP.get(id)!, a))
      for (const s of subs) expect(s.tags, `${id} → ${s.id}`).toContain('bath-stool')
    }
    expect(slot('ch-square-stool', 'int-fishing-stool')).toBe(false)
    expect(slot('tbl-half-moon', 'care-overbed-table')).toBe(false)
  })

  test('一键布置：北欧、现代、可爱的落地大件也会换成代表造型；宽洗衣机位的干衣机两款都会出现', () => {
    const plan = genJp(3)
    const picks = (st: StyleTag, id: string) => {
      const d = new Decorator({ ...plan, furniture: [] }, rng(7), st)
      return new Set(Array.from({ length: 80 }, () => d.vary(id)))
    }
    expect(picks('nordic', 'wardrobe')).toContain('cz-wd-cane')
    expect(picks('modern', 'dresser')).toContain('vb-dr-tall')
    expect(picks('cute', 'nightstand')).toContain('va-ns-candy')
    const west = new Decorator({ ...plan, region: 'west', furniture: [] }, rng(7), 'cute')
    const dryers = new Set(Array.from({ length: 40 }, () => west.washersFor(140)[1][0]))
    expect([...dryers]).toEqual(expect.arrayContaining(['ap2-dryer', 'kn-dryer']))
  })

  test('摆件换款：笔记本能换成带目标风格的一款，尺寸不变大', () => {
    const p = genJp(3)
    p.furniture = [{ id: 'a', asset: 'prop-laptop', x: 0, y: 0, rot: 0, z: 74 }]
    restyleFurniture(p, () => 'retro', 1)
    const now = ASSET_MAP.get(p.furniture[0].asset)!
    expect(now.styles).toContain('retro')
    expect(now.type).toBe('laptop')
    expect(now.w).toBeLessThanOrEqual(ASSET_MAP.get('prop-laptop')!.w + 0.5)
  })
})
