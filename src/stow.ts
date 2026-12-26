// 一键布置里和柜子有关的两步（decorate.ts 调用）：
//   1. cabinetsOnSpots：每个空着的收纳位（鞋柜位 / 衣柜位 / 食品柜位）上放一件尺寸合适的柜子，款式按地区、风格挑；
//   2. stowAll：往有柜门 / 抽屉的柜子里收东西——衣柜挂衣服、叠衣服、收纳箱，鞋柜放鞋，食器棚放碗盘杯，
//      食品柜放食品罐头调味料（齐腰到齐眼高的层、玻璃门里放碗盘），厨房一带的柜子优先放盘子碗、再是杯子，低处放锅具，洗面柜放洗剂卷纸，电视柜 / 斗柜 / 床头柜放收纳盒和日用杂物；最后少数柜子开着门展示里面。
//
// 柜内收纳是额外的：放在所有外面的摆设之后，只用日常收纳类的东西。能体现住户个性的物品（兴趣、收藏、手办、奖杯、乐器、
// 相机、绿植、装饰摆件、书…）不往关着门的柜子里放，留在外面看得到的地方（isPersonal）。

import * as THREE from 'three'
import { bbox, edgesOf, fixtureBox, pointInPolygon, projectToSegment, uid, type Box, type Fixture, type Furniture, type Plan, type Room } from './model'
import { propsOn, toWorld } from './surface'
import { geometryOnly, poseDoors, type SurfaceDef } from './three/kit'
import { isIndoor } from './walls'
import { offThickWall } from './place'
import { DOOR_ZONES, STAIR_ZONES, type Occupancy } from './occupancy'
import { cabinetsOn, fitIn, poseOnStorageSpot, setOpen, SPOT_CABINET_TYPES } from './cabinet'
import { ASSET_MAP, ASSETS, type StyleTag } from './three/assets'
import type { AssetMeta } from './three/assetMeta'
import type { Region } from './model'
import type { Member } from './household'
import type { Wardrobe } from './three/garments'
import { hasTag, type Sel, type Tag } from './three/tags'

export interface StowHost {
  out: Furniture[]
  style: StyleTag
  readonly region: Region
  styleFor(room: Room): StyleTag
  pick<T>(xs: T[]): T
  shuffle<T>(xs: T[]): T[]
  weighted<T>(items: [T, number][]): T | undefined
  find(sel: Sel, filter?: (d: AssetMeta) => boolean): AssetMeta[]
  colorFor(def: AssetMeta): number
  onLevel(parent: Furniture, asset: string, fx: number, fz: number, lrot?: number, level?: number): Furniture | null
  wardrobesFor(people?: Member[]): Wardrobe[]
  peopleIn(room: Room): Member[]
  hangRows(owner: { id: string; x: number; y: number; rot: number }, cx: number, cz: number, len: number, hookZ: number, wds: Wardrobe[], maxH: number, maxD: number, room?: Room): Furniture[]
  /** 收进柜子：这期间放开「门里的层不能放」和同类数量限制 */
  stowing<T>(fn: () => T): T
  /** 统一的空间占用表：开着的柜门不碰的东西、不挡的门前空间都按它算 */
  readonly occ: Occupancy
}
export interface StowCtx {
  d: StowHost
  plan: Plan
  rand: () => number
}

const roomOf = (plan: Plan, p: { x: number; y: number }) => plan.rooms.find((r) => pointInPolygon(p, r.points))

// ---------- 收纳位上的柜子 ----------

/** 各种收纳位的款式权重（系列 id → 权重），按地区；recessed 为嵌墙壁龛 */
function seriesWeights(fx: Fixture, region: Region, room?: Room): [string, number][] {
  const t = fx.builtinType ?? 'shoe'
  if (t === 'shoe') {
    if (region === 'jp')
      return fx.recessed
        ? [['cb-shoe-tall', 5], ['cb-shoe-low', 1], ['cb-shoe-louver', 1]]
        : [['cb-shoe-low', 3], ['cb-shoe-tall', 2], ['cb-shoe-louver', 2], ['cb-shoe-flip', 1]]
    if (region === 'cn') return [['cb-shoe-low', 2], ['cb-shoe-flip', 2], ['cb-shoe-tall', 2], ['cb-shoe-louver', 1]]
    return [['cb-shoe-louver', 2], ['cb-shoe-low', 1], ['cb-shoe-tall', 1]]
  }
  if (t === 'closet') {
    const wa = room?.kind === 'japanese' ? 3 : 0
    if (region === 'jp') return [['cb-closet-sliding', 2], ['cb-closet-hinged', 1], ['cb-oshiire', 1 + wa]]
    if (region === 'cn') return [['cb-closet-hinged', 3], ['cb-closet-sliding', 2], ['cb-closet-mirror', 1]]
    return [['cb-closet-sliding', 3], ['cb-closet-mirror', 2], ['cb-closet-hinged', 1]]
  }
  if (region === 'west') return [['cb-pantry-frame', 3], ['cb-pantry-glass', 2], ['cb-pantry-drawer', 1]]
  return [['cb-pantry-glass', 2], ['cb-pantry-drawer', 2], ['cb-pantry-frame', 1]]
}

/** 收纳位上放哪件柜子：按权重挑款式（当前风格适合的加倍），定制成正好填满位的宽深（cabinet.ts fitIn）；挑中的款都放不进就在同类里找 */
export function cabinetFor(c: StowCtx, fx: Fixture): AssetMeta | undefined {
  const { d } = c
  const room = roomOf(c.plan, fx)
  const type = fx.builtinType ?? 'shoe'
  const sized = (series: string) => fitIn(fx, ASSETS.filter((a) => a.series === series))
  const opts = seriesWeights(fx, d.region, room)
    .map(([s, w]): [string, number] => {
      const one = ASSETS.find((a) => a.series === s)
      return [s, sized(s) ? w * (one?.styles?.includes(d.style) ? 2 : 1) : 0]
    })
    .filter(([, w]) => w > 0)
  const s = d.weighted(opts)
  if (s) return sized(s)
  // 挑中的款都放不进：同类里挑一件定制
  return fitIn(fx, ASSETS.filter((a) => !a.prop && !a.mount && !!a.type && SPOT_CABINET_TYPES[type].includes(a.type)))
}

/** 每个空着的收纳位上放一件柜子（only：只补某一种位） */
export function cabinetsOnSpots(c: StowCtx, only?: Fixture['builtinType']) {
  const { d } = c
  const base = d.style
  for (const fx of c.plan.fixtures) {
    if (fx.kind !== 'builtin' || (only && (fx.builtinType ?? 'shoe') !== only)) continue
    if (cabinetsOn(d.out, fx).length) continue
    const room = roomOf(c.plan, fx)
    d.style = room ? d.styleFor(room) : base
    const def = cabinetFor(c, fx)
    if (!def) continue
    d.out.push({ id: uid('u'), asset: def.id, ...offThickWall(c.plan, room, poseOnStorageSpot(fx, def.id), def.w, def.d), color: d.colorFor(def) })
  }
  d.style = base
}

// ---------- 往柜子里收东西 ----------

/** 体现住户个性的东西：留在外面展示，不收进关着门的柜子 */
export function isPersonal(def: AssetMeta) {
  return (
    (def.tags ?? []).some((t) => t.startsWith('hobby:')) ||
    hasTag(def, 'collectible', 'curio-ok', 'decor', 'figure', 'plush', 'trophy', 'acrylic-stand', 'gacha', 'toy', 'plant', 'vase', 'wall-art', 'book', 'manga', 'magazine', 'instrument', 'camera', 'lens', 'model', 'puzzle', 'record', 'mineral', 'coin', 'stamp', 'clock', 'tabletop-game', 'video-game', 'game-console')
  )
}

type StowKind = 'clothes' | 'folded' | 'shoes' | 'food' | 'dishes' | 'cookware' | 'wet' | 'toilet' | 'sundries'

/** 这件柜子里该收什么；kitchen：在厨房里，或在 LDK 的厨房一带（离整体厨房不远）；toilet：独立厕所里，或挂在马桶上方 */
function stowKind(def: AssetMeta, room?: Room, kitchen = false, toilet = false): StowKind {
  if (hasTag(def, 'shoe-storage')) return 'shoes'
  if (toilet) return 'toilet'
  if (hasTag(def, 'pantry')) return 'food'
  if (hasTag(def, 'wardrobe')) return 'clothes'
  if (hasTag(def, 'dresser')) return 'folded'
  if (hasTag(def, 'wet-supply') || room?.kind === 'wash' || room?.kind === 'bath' || room?.kind === 'toilet') return 'wet'
  if (hasTag(def, 'tv-stand', 'nightstand', 'bookshelf')) return 'sundries'
  if (def.category === 'kitchenware' || def.category === 'dining' || kitchen || room?.kind === 'kitchen' || room?.kind === 'dining') return 'dishes'
  if (room?.kind === 'western' || room?.kind === 'japanese') return 'folded'
  return 'sundries'
}

const POOL_TAGS: Record<Exclude<StowKind, 'clothes'>, Tag[]> = {
  folded: ['clothing', 'storage-box'],
  shoes: ['shoe'],
  food: ['food', 'drink', 'spice', 'oil-bottle'],
  dishes: ['tableware', 'cup', 'mug', 'teacup', 'coffee-cup', 'tea-set'],
  cookware: ['cookware'],
  wet: ['toilet-paper', 'detergent', 'softener', 'towel', 'laundry-supply', 'shampoo', 'body-soap', 'wet-supply'],
  // 厕所吊柜：备用卷纸、生理用品为主，再是芳香剂、清洁剂、消臭剂
  toilet: ['toilet-paper', 'sanitary', 'air-freshener', 'cleaning', 'toilet-shelf-ok'],
  sundries: ['storage-box', 'sundries', 'stationery', 'personal-care', 'electronics', 'cleaning'],
}

/** 可以收进柜子的东西：摆件、不挂起不壁挂不贴附、不是个性物品；衣服只要叠好的；不会发光的 */
const stowable = (a: AssetMeta) => !!a.prop && !a.mount && !a.stick && a.form !== 'hanging' && !a.screenClip && !isPersonal(a) && !hasTag(a, 'light') && (!hasTag(a, 'clothing') || a.form === 'folded')

/** 收纳箱 / 盒里适合放进衣柜、斗柜的（不要厨房、餐桌、洗护类的盒子） */
const clothesBox = (a: AssetMeta) => !hasTag(a, 'storage-box') || !['kitchenware', 'tabletop', 'toiletry', 'dining'].includes(a.category)
const KIND_FILTER: Partial<Record<StowKind, (a: AssetMeta) => boolean>> = {
  clothes: clothesBox,
  folded: clothesBox,
  // 食品柜放能久放的东西（pantry-ok），不放做好的饭菜、水果
  food: (a) => hasTag(a, 'pantry-ok'),
  // 漱口杯（toothbrush）不是餐具；餐垫、杯垫（no-stow）平平一张，不往柜子里收
  dishes: (a) => !hasTag(a, 'food', 'cookware', 'appliance', 'toothbrush', 'no-stow'),
  // 锅、平底锅、蒸笼这类；台面上专门摆的家电（电饭煲、水壶、烤面包机、空气炸锅、压力锅、咖啡器具）不收进柜子
  cookware: (a) => !hasTag(a, 'food', 'appliance', 'rice-cooker', 'kettle', 'electric-kettle', 'toaster', 'air-fryer', 'pressure-cooker', 'coffee-gear', 'outdoor-gear'),
  sundries: (a) => !hasTag(a, 'food', 'drink', 'tableware', 'cookware', 'wet-supply'),
  // 卷纸、生理用品、芳香剂、厕所清洁剂、消臭剂（马桶刷、搋子这类落地用的不收；洗衣、洗澡用的东西也不放厕所）
  toilet: (a) =>
    hasTag(a, 'toilet-paper', 'sanitary', 'air-freshener') ||
    (a.category === 'toiletry' && a.h >= 8 && hasTag(a, 'cleaning') && !hasTag(a, 'toilet-brush', 'plunger')) ||
    (hasTag(a, 'toilet-shelf-ok') && hasTag(a, 'wet-supply') && !hasTag(a, 'humidifier'))
}

const poolCache = new Map<string, AssetMeta[]>()
function poolFor(c: StowCtx, kind: StowKind): AssetMeta[] {
  if (kind === 'clothes') {
    const k = 'clothes'
    let p = poolCache.get(k)
    if (!p) poolCache.set(k, (p = c.d.find(['clothing', 'storage-box'], (a) => stowable(a) && clothesBox(a) && (hasTag(a, 'storage-box') ? a.form !== 'open' : true))))
    return p
  }
  let p = poolCache.get(kind)
  const extra = KIND_FILTER[kind] ?? (() => true)
  if (!p) poolCache.set(kind, (p = c.d.find(kind === 'food' ? ['pantry-ok', ...POOL_TAGS.food] : POOL_TAGS[kind], (a) => stowable(a) && a.form !== 'open' && extra(a))))
  return p
}

/** 盘子、碗、成套餐具（不是杯子、茶具、酒器）：碗柜里优先放这些 */
export const isPlateLike = (a: AssetMeta) => hasTag(a, 'tableware') && !hasTag(a, 'cup', 'mug', 'teacup', 'coffee-cup', 'tea-set', 'drink')

/** 一层的局部包围盒 */
function bounds(def: AssetMeta, i: number) {
  const s = def.surfaces![i]
  const pl = s.shape?.[0] ?? [
    [-def.w / 2, -def.d / 2],
    [def.w / 2, def.d / 2],
  ]
  const xs = pl.map((q) => q[0])
  const zs = pl.map((q) => q[1])
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }
}

/** 沿一层从左往右摆一排东西（不要求摆满，fill 为大约摆到几成）；prefer 命中的先摆，摆完了才轮到别的 */
function fillLevel(c: StowCtx, cab: Furniture, def: AssetMeta, i: number, pool: AssetMeta[], fill: number, prefer?: (a: AssetMeta) => boolean) {
  const { d, rand } = c
  const lv = def.surfaces![i]
  const b = bounds(def, i)
  const depth = b.z1 - b.z0
  const width = b.x1 - b.x0
  const fits = (a: AssetMeta) => a.h <= (lv.h ?? 40) - 0.5 && Math.min(a.w, a.d) <= depth - 0.5 && Math.min(a.w, a.d) <= width - 0.5
  const fit = pool.filter(fits)
  const cands = prefer ? [...d.shuffle(fit.filter(prefer)), ...d.shuffle(fit.filter((a) => !prefer(a)))] : d.shuffle(fit)
  if (!cands.length) return 0
  let x = b.x0 + 0.5 + rand() * 2
  const stop = b.x0 + width * fill
  let n = 0
  let miss = 0
  while (x < stop && miss < 4) {
    const a = cands[(n + miss) % cands.length]
    // 放不下就转 90° 再试（翻斗鞋柜比鞋短）
    const rot = a.d <= depth - 0.5 && a.w <= b.x1 - x - 0.5 ? 0 : a.w <= depth - 0.5 && a.d <= b.x1 - x - 0.5 ? 90 : -1
    if (rot < 0) {
      miss++
      continue
    }
    const span = rot ? a.d : a.w
    const lx = x + span / 2
    const lz = (b.z0 + b.z1) / 2
    const f = d.onLevel(cab, a.id, lx / def.w, lz / def.d, rot, i)
    if (f) {
      const fd = ASSET_MAP.get(f.asset)!
      x += (rot ? fd.d : fd.w) + 0.8
      n++
      miss = 0
    } else {
      miss++
      x += 2
    }
  }
  return n
}

/**
 * 某一层收什么：食品柜齐腰到齐眼高的层（75–165）和玻璃门里放碗盘，其余放食品；
 * 厨房一带落地柜的低层（< 45）先放锅具再放碗盘；碗柜的层先放盘子、碗，少数层先放杯子
 */
function levelPlan(c: StowCtx, kind: StowKind, def: AssetMeta, cab: Furniture, lv: SurfaceDef, kitchen: boolean): { pool: AssetMeta[]; prefer?: (a: AssetMeta) => boolean } | null {
  const y = (cab.z ?? 0) + lv.y
  const k: StowKind = kind === 'food' && (lv.glass || (y >= 75 && y <= 165)) ? 'dishes' : kind
  // 玻璃门里看得见：只放碗盘（其他种类的柜子玻璃格按展示格对待，不在这里收）
  if (lv.glass && k !== 'dishes') return null
  if (k === 'dishes') {
    const dishes = poolFor(c, 'dishes')
    if (kitchen && !def.mount && !lv.glass && y < 45) return { pool: [...poolFor(c, 'cookware'), ...dishes], prefer: (a) => hasTag(a, 'cookware') }
    const cups = !lv.glass && c.rand() < 0.3
    return { pool: dishes, prefer: cups ? (a) => !isPlateLike(a) : isPlateLike }
  }
  return { pool: poolFor(c, k) }
}

/** 一件柜子里收东西：每个门里的层按概率摆一些，衣柜的挂衣杆挂衣服 */
function stowInto(c: StowCtx, cab: Furniture, wds: Wardrobe[], room?: Room, kitchen = false) {
  const { d, rand } = c
  const def = ASSET_MAP.get(cab.asset)!
  const kind = stowKind(def, room, kitchen, room?.kind === 'toilet' || (!!def.mount && overToilet(c.plan, cab)))
  const pool = poolFor(c, kind)
  let n = 0
  ;(def.surfaces ?? []).forEach((lv, i) => {
    if (!lv.inside) return
    if (lv.glass) {
      const plan = kind === 'dishes' || kind === 'food' ? levelPlan(c, kind, def, cab, lv, kitchen) : null
      if (plan && rand() < 0.85) n += fillLevel(c, cab, def, i, plan.pool, 0.4 + rand() * 0.4, plan.prefer)
      return
    }
    if (lv.kind === 'hook') {
      if (kind !== 'clothes' || rand() < 0.1) return
      const b = bounds(def, i)
      // 挂点带：杆在带子靠后 1.7 处（kit.pipeHook）
      const rows = d.hangRows(cab, (b.x0 + b.x1) / 2, b.z0 + 1.7, b.x1 - b.x0 - 4, (cab.z ?? 0) + lv.y, wds, (lv.h ?? 150) - 2, def.d - 6)
      n += rows.length
      return
    }
    if (lv.kind === 'clip') return
    // 衣柜挂衣杆下面的地板只放矮的收纳箱 / 叠好的衣服（衣服下摆在上面）
    const hang = kind === 'clothes' && (def.surfaces ?? []).some((h) => h.kind === 'hook' && h.y > lv.y && h.y - (h.h ?? 0) - 2 < lv.y + (lv.h ?? 0))
    const p = hang ? pool.filter((a) => a.h <= 40) : pool
    if (kind === 'toilet') {
      // 厕所吊柜几乎每层都有东西：第一层先放卷纸，往上的层多半先放卫生巾 / 护垫
      const first = n === 0
      const prefer = first || rand() < 0.3 ? (a: AssetMeta) => hasTag(a, 'toilet-paper') : (a: AssetMeta) => hasTag(a, 'sanitary')
      if (first || rand() < 0.85) n += fillLevel(c, cab, def, i, p, 0.5 + rand() * 0.45, prefer)
      return
    }
    if (kind === 'dishes' || kind === 'food') {
      // 碗柜、食品柜几乎每层都收着东西
      const plan = levelPlan(c, kind, def, cab, lv, kitchen)
      if (plan && rand() < 0.85) n += fillLevel(c, cab, def, i, plan.pool, 0.45 + rand() * 0.5, plan.prefer)
      return
    }
    if (rand() < (kind === 'shoes' || kind === 'clothes' ? 0.85 : 0.65)) n += fillLevel(c, cab, def, i, p, 0.45 + rand() * 0.5)
  })
  // 碗柜、食品柜（厨房吊柜）每层都随机落空时：补满第一层能放的，不留空柜
  if (!n && (kind === 'dishes' || kind === 'food'))
    for (const [i, lv] of (def.surfaces ?? []).entries()) {
      if (!lv.inside || lv.kind === 'hook' || lv.kind === 'clip') continue
      const plan = levelPlan(c, kind, def, cab, lv, kitchen)
      if (plan && (n += fillLevel(c, cab, def, i, plan.pool, 0.45 + rand() * 0.5, plan.prefer))) break
    }
  return n
}

/**
 * 往全屋有柜门 / 抽屉的柜子里收东西，然后让少数柜子开着门（开着的展示里面）。
 * 摆在别的东西上的柜子（z > 0）、预留给专用摆法的柜子（相机防潮柜）不碰。
 */
export function stowAll(c: StowCtx, skip: (f: Furniture) => boolean = () => false) {
  const { d, rand } = c
  const cabs = d.out.filter((f) => !f.z && ASSET_MAP.get(f.asset)?.openable && !skip(f))
  const kitchens = c.plan.fixtures.filter((f) => f.kind === 'kitchen')
  d.stowing(() => {
    for (const cab of cabs) {
      const room = roomOf(c.plan, cab)
      const base = d.style
      if (room) d.style = d.styleFor(room)
      const people = room ? d.peopleIn(room) : []
      stowInto(c, cab, d.wardrobesFor(people.length ? people : undefined), room, !!room && kitchens.some((k) => nearKitchen(k, cab, room)))
      d.style = base
    }
  })
  // 默认多数关着门；少数开着（开着的展示里面）。门扇 / 抽屉打开后扫过的地方碰到墙、别的家具、设备的不开
  for (const cab of cabs) if (rand() < 0.2 && canOpen(c, cab)) setOpen({ furniture: d.out }, cab, true)
}

/** 壁挂的柜子在马桶正上方一带（三件套卫浴里的马桶上方吊柜）：离马桶中心不到 60 */
function overToilet(plan: Plan, cab: Furniture) {
  return plan.fixtures.some((f) => f.kind === 'toilet' && Math.hypot(f.x - cab.x, f.y - cab.y) < 60)
}

/** 柜子在这间房的整体厨房一带：厨房在同一间房里，柜子中心离厨房占地不到 120cm（吊柜、旁边的食器棚） */
function nearKitchen(k: Fixture, cab: Furniture, room: Room) {
  if (!pointInPolygon(k, room.points)) return false
  const b = fixtureBox(k)
  return Math.hypot(Math.max(b.x0 - cab.x, 0, cab.x - b.x1), Math.max(b.y0 - cab.y, 0, cab.y - b.y1)) < 120
}

/** 素材关着 / 开着的实际模型包围盒（局部坐标，按素材缓存） */
const openBoxes = new Map<string, { closed: THREE.Box3; open: THREE.Box3 }>()
function boxesOf(asset: string) {
  let b = openBoxes.get(asset)
  if (!b) {
    const def = ASSET_MAP.get(asset)!
    const g = geometryOnly(() => def.build(def.palettes[0] ?? []))
    g.updateMatrixWorld(true)
    const closed = new THREE.Box3().setFromObject(g, true)
    poseDoors(g, true)
    g.updateMatrixWorld(true)
    openBoxes.set(asset, (b = { closed, open: new THREE.Box3().setFromObject(g, true) }))
  }
  return b
}

/** 柜门、抽屉全打开时往前伸出多少、比柜体往两侧多出多少（cm，按声明的宽深算）；不能开的都是 0 */
export function openReach(asset: string) {
  const def = ASSET_MAP.get(asset)
  if (!def?.openable) return { front: 0, left: 0, right: 0 }
  const { open } = boxesOf(asset)
  return { front: Math.max(0, open.max.z - def.d / 2), left: Math.max(0, -def.w / 2 - open.min.x), right: Math.max(0, open.max.x - def.w / 2) }
}

/** 柜子摆在 p 时门扇、抽屉打开要用的那块地方（柜子正面往前）；share：只要靠柜子这边的几成。不能开的返回 null */
export function openZone(asset: string, p: { x: number; y: number; rot: number }, share = 1): Box | null {
  const r = openReach(asset)
  if (r.front < 3) return null
  const d = ASSET_MAP.get(asset)!
  return bbox([-d.w / 2 + 2 - Math.max(0, r.left - 4), d.w / 2 - 2 + Math.max(0, r.right - 4)].flatMap((x) => [d.d / 2, d.d / 2 + r.front * share].map((z) => toWorld(p, x, z))))
}

/**
 * 柜子能不能开着：打开后伸出柜体的部分（门扇、抽屉）每 4cm 取一个点，都要在室内、离墙面有半个墙厚，
 * 且不碰到别的东西（落地家具、壁挂物、设备；高度范围有重叠才算）。柜子自己和里面的东西不算。
 */
export function canOpen(c: StowCtx, cab: Furniture) {
  const { d, plan } = c
  const { closed, open } = boxesOf(cab.asset)
  const base = cab.z ?? 0
  const y0 = base + open.min.y
  const y1 = base + open.max.y
  const mine = new Set([cab.id, ...propsOn({ furniture: d.out }, cab).map((o) => o.id)])
  const half = Math.max(plan.wall, plan.wallOuter ?? plan.wall) / 2
  // 占用表里的东西（按各自的立体范围：壁挂物、挂件、贴附物都算）和柜门伸出部分在高度上重叠的。
  // 挂得低的柜子（翻板写字柜）要人站 / 坐在跟前用：翻板底下的落地家具（被炉）就算比它矮、碰不到，也不打开
  const low = y0 < 120
  const others = d.occ
    .bodies()
    .filter((b) => !mine.has(b.f.id) && b.def.h > 3 && Math.min(y1, b.hi) - Math.max(low && b.layer === 'floor' ? 0 : y0, b.lo) > 2)
    .map((b) => b.box)
  // 别的柜子已经开着的：拉出来的抽屉、打开的门扇也算（占用表只登记关着时的占地，两只抽屉会对着拉进彼此里）
  for (const o of d.out) {
    if (!o.open || o.id === cab.id || !ASSET_MAP.get(o.asset)?.openable) continue
    const b = boxesOf(o.asset).open
    if (Math.min(y1, (o.z ?? 0) + b.max.y) - Math.max(y0, (o.z ?? 0) + b.min.y) <= 2) continue
    const ps = [b.min.x, b.max.x].flatMap((x) => [b.min.z, b.max.z].map((z) => toWorld(o, x, z)))
    others.push({ x0: Math.min(...ps.map((p) => p.x)), y0: Math.min(...ps.map((p) => p.y)), x1: Math.max(...ps.map((p) => p.x)), y1: Math.max(...ps.map((p) => p.y)) })
  }
  // 窗帘垂在窗两侧：对开门开过来会扫进帘子里
  for (const [b, lo, hi] of d.occ.curtains) if (Math.min(y1, hi) - Math.max(y0, lo) > 2) others.push(b)
  // 房门开到底时门扇和把手占着的地方（开进这个房间的门扇扫过的范围另算在 DOOR_ZONES 里，把手会再凸出来）
  for (const [b, lo, hi] of d.occ.openLeaves) if (Math.min(y1, hi) - Math.max(y0, lo) > 2) others.push(b)
  const solid = plan.fixtures.filter((fx) => fx.kind !== 'builtin' && fx.kind !== 'fridge' && fx.kind !== 'washer').map(fixtureBox)
  // 门扇开合范围、门口前的通道、楼梯口也不能挡（不含落地窗前：柜门开着也过得去）
  const doorZones = new Map<string, { x0: number; y0: number; x1: number; y1: number }[]>()
  const zonesOf = (r: Room) =>
    doorZones.get(r.id) ??
    doorZones
      .set(
        r.id,
        d.occ.zoneBoxes(r, [DOOR_ZONES, STAIR_ZONES], { sash: false }),
      )
      .get(r.id)!
  const inBox = (b: { x0: number; y0: number; x1: number; y1: number }, p: { x: number; y: number }) => p.x > b.x0 + 1 && p.x < b.x1 - 1 && p.y > b.y0 + 1 && p.y < b.y1 - 1
  // 每 4cm 一个点，两头都要取到：只比柜体宽出一两厘米的推拉门扇，差的就是最后那一点
  const steps = (lo: number, hi: number) => {
    const n = Math.max(1, Math.ceil((hi - lo) / 4))
    return Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n)
  }
  // 薄的东西（墙上的吸音棉、画）会从取样点之间漏过去：伸出柜体的四条（左右前后）整块和它们比一遍
  if (cab.rot % 90 === 0) {
    const strips = [
      [open.min.x, closed.min.x - 0.5, open.min.z, open.max.z],
      [closed.max.x + 0.5, open.max.x, open.min.z, open.max.z],
      [open.min.x, open.max.x, closed.max.z + 0.5, open.max.z],
      [open.min.x, open.max.x, open.min.z, closed.min.z - 0.5],
    ].filter(([x0, x1, z0, z1]) => x1 > x0 && z1 > z0)
    for (const [x0, x1, z0, z1] of strips) {
      const [p, q] = [toWorld(cab, x0, z0), toWorld(cab, x1, z1)]
      const s = { x0: Math.min(p.x, q.x), y0: Math.min(p.y, q.y), x1: Math.max(p.x, q.x), y1: Math.max(p.y, q.y) }
      if (others.some((b) => Math.min(b.x1 - 1, s.x1) > Math.max(b.x0 + 1, s.x0) && Math.min(b.y1 - 1, s.y1) > Math.max(b.y0 + 1, s.y0))) return false
    }
  }
  for (const x of steps(open.min.x, open.max.x))
    for (const z of steps(open.min.z, open.max.z)) {
      if (x > closed.min.x - 0.5 && x < closed.max.x + 0.5 && z > closed.min.z - 0.5 && z < closed.max.z + 0.5) continue
      const p = toWorld(cab, x, z)
      const room = plan.rooms.find((r) => isIndoor(r) && pointInPolygon(p, r.points))
      if (!room || edgesOf(room.points).some((e) => projectToSegment(p, e.a, e.b).d < half)) return false
      if (others.some((b) => inBox(b, p)) || solid.some((b) => inBox(b, p)) || zonesOf(room).some((b) => inBox(b, p))) return false
    }
  return true
}
