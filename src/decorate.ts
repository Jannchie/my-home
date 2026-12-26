// 一键布置家具：按房间用途挑家具，靠墙的复用设备的贴墙摆放（place.ts），
// 居中的（茶几、餐桌、被炉）在房间里找空地。

import { fnv1a } from './hash'
import {
  add,
  area,
  bbox,
  centroid,
  fixtureDepth,
  boxOverlaps,
  dist,
  dot,
  fixtureBox,
  mul,
  pointInPolygon,
  uid,
  type Box,
  type Fixture,
  type Furniture,
  type Plan,
  type Room,
  type Vec,
} from './model'
import { boxInsideWalls, firstDoorCenter, isSashWindow, offThickWall, placeCandidates, type PlaceSpec } from './place'
import { fixFloor, type CheckItem } from './checklist'
import { ASSETS, ASSET_MAP, STYLE_LABELS, assetMemo, type AssetMeta, type StyleTag } from './three/assetIndex'
import { rng, type Poly } from './three/kit'
import { artKindOf, parseArt, pickArt } from './three/artwork'
import { paletteStyle } from './three/catalog'
import { pickStyleColor } from './three/stylePalettes'
import { fitsOnFixture, fitsOnSurface, fixtureTop, levels as levelsOf, toLocal, toWorld } from './surface'
import { isRimTub, tubTopPose } from './tubTop'
import { COMPETITIVE, INTEREST_TIERS, JOBS, interestFloor, interestProps, interestStickers, interestWall, jobDeskProps, levelOf, topLevel, type Household, type InterestId, type Member, type Tier } from './household'
import { furnitureBox } from './snap'
import { floorOf } from './floors'
import { deskExtras, fridgeSpot, settleDesks, tidyDesks, workstations } from './workstation'
import { appliancesOn, isApplianceOf, isMainAppliance, poseOnSpot, type SpotKind } from './appliance'
import { cornerSpots, SHOWER_SHELF, showerBoxes, showerId, showerSpot } from './bathroom'
import { lidSizeFor } from './three/packs/bath-extra'
import { kitchenSlots, openingsOn, rotFacingWall } from './model'
import { isWallOwner, snapToHook } from './surface'
import { isOpenBetween, sharedIntervals, wallHalf, wallThicknessAt } from './walls'
import { edgesOf, projectToSegment } from './model'
import type { Wardrobe } from './three/garments'
import { PIPE, ROW_LENGTHS } from './three/packs/garments-pack'
import { floorY, roomAt } from './roomAt'
import { openingGeom, regionOf, type Region } from './model'
import { gameWeight } from './gameRegion'
import { homeCams, strayPetCams } from './homecams'
import { cabinetsOnSpots, canOpen, openZone, stowAll } from './stow'
import { setOpen, spotInRoom } from './cabinet'
import { fixtureSpans } from './curtains'
import { hasTag, isIdRef, isSleepable, matchSel, selKey, type Sel, type Tag } from './three/tags'
import { allocateRooms, type Allocation, type RoomPurpose } from './household'
import { baseFloorId, floorViews, isMultiFloor, riseOf, stampFloor } from './floors'
import { stairFootprint, stairToWorld, stairUnderZone, stairWalk, withStairKeepout } from './stairs'
import { NavGrid } from './nav'
import { baseAssetId, resizedId } from './three/resizeMeta'
import { UseGrid, USE_ROOMS } from './useSpots'
import { arrange, bedSides, pickWidth, twinCenters, type Pick, type Slot } from './arrange'
import { FIXTURE_ZONES, HARD_ZONES, OPENING_ZONES, Occupancy, STAIR_ZONES, SWING_ZONES, bodyCenter, bodyOf, boxesOverlap, footprint, grow, solidFixture, type Body, type PlaceOpts, type ZoneKind } from './occupancy'
import { seatOnBeams } from './beamMount'
import { modelsMeet } from './three/meshclip'
import { dentDepth } from './three/bedding'

export type { RoomPurpose }

/**
 * 多层户型按层布置时的全户信息：
 *   alloc  全户统一的房间分配（allocateRooms(整份户型)），每层都用它；
 *   prior  别的楼层已经摆好的家具：全户限量的东西（游戏机、路由器…）、冰箱 / 洗衣机算上它们，不每层都放；
 *   fixtures 整份户型的设备：别的楼层有洗衣机位 / 冰箱位时，这一层不靠墙另放。
 */
export interface HouseCtx {
  alloc?: Allocation
  prior?: Furniture[]
  fixtures?: Fixture[]
  /** 整份户型和这一层的 id：校验主要通道时要算上这一层的楼梯起步处 / 出梯口 */
  plan?: Plan
  floorId?: string
}

/** 咬到旁边 1cm 时试着挪开的距离，从近到远（0 在最前：本来就不咬的不动） */
const NUDGES = [-2, -1, 0, 1, 2].flatMap((x) => [-2, -1, 0, 1, 2].map((y) => [x, y] as const)).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
/** 收尾时按模型查出穿插，往旁边挪的距离，从近到远 */
const SHIFTS = [-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((x) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((y) => [x, y] as const)).filter(([x, y]) => x || y).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
/** 椅子从桌边往后拉开的距离 */
const PULLS = [5, 7, 9, 11, 13, 15]

type Rand = () => number

/** 家具在平面上的朝向向量（局部 +y = 正面） */
function frontDir(rot: number): Vec {
  const a = (rot * Math.PI) / 180
  return { x: -Math.sin(a), y: Math.cos(a) }
}

/** 家具当作一件 PS 设备参与 placeCandidates 的避让（PS 没有使用空间） */
function asFixture(f: Furniture): Fixture {
  const def = ASSET_MAP.get(f.asset)!
  const c = bodyCenter(f.asset, f.x, f.y, f.rot)
  return { id: f.id, kind: 'ps', x: c.x, y: c.y, w: def.w, d: def.d, rot: Math.round(f.rot / 90) * 90 }
}

/**
 * 按选择器（语义标签 / 锚定 id 的正则，见 three/tags.ts）在全部素材（不含设备）里找，结果按选择器缓存：一次布置要调几百次 find。
 * 成套摆放专用的部件（双人桌 hg-duo-*、成对的棋罐 hg-go-bowl-*、相机展示柜 / 防潮柜，标签 set-piece）不进按标签的通用查询，
 * 只有用 id 正则点名时才返回。ASSETS 加载后不再增减；带 g / y 标志的正则有状态，不缓存。
 */
const findCache = assetMemo<string, AssetMeta[]>()
/** 换款用的几张候选表（vary / ownShape / lampPick）：只和素材表有关，各户共用 */
const siblings = assetMemo<string, AssetMeta[]>()
const shapePools = assetMemo<string, AssetMeta[]>()
const lampPools = assetMemo<string, AssetMeta[]>()
const selHit = (d: AssetMeta, sel: Sel): boolean => (typeof sel === 'string' ? matchSel(d, sel) && (isIdRef(sel) || !hasTag(d, 'set-piece')) : sel instanceof RegExp ? matchSel(d, sel) : sel.some((x) => selHit(d, x)))
function findBySel(sel: Sel) {
  const scan = () => ASSETS.filter((d) => !d.fixture && selHit(d, sel))
  const key = selKey(sel)
  if (key === null) return scan()
  let hit = findCache.get(key)
  if (!hit) findCache.set(key, (hit = scan()))
  return hit
}
/** 全部可摆的素材（不含设备、成套部件） */
const ALL = () => ASSETS.filter((d) => !d.fixture && !hasTag(d, 'set-piece'))

export class Decorator {
  out: Furniture[] = []
  /** 地毯之类可以被压在下面的，不参与碰撞 */
  flat = new Set<string>()
  /** 每个居室住着谁 */
  occupants = new Map<string, Member[]>()
  /** 多出来的居室：给谁当书房 / 兴趣房 */
  studyOf = new Map<string, Member>()
  /** 没人住的居室做什么用：书房、电竞房、音乐室、影音室、手作室、健身房、游戏室、客房、衣帽间 */
  purposeOf = new Map<string, RoomPurpose>()
  /** 当前房间的风格（住户各自的房间风格可以不同） */
  style: StyleTag

  constructor(
    private plan: Plan,
    private rand: Rand,
    /** 公共空间的风格 */
    private baseStyle: StyleTag,
    private household?: Household,
    /** 多层户型按层布置时的全户信息（见 HouseCtx）；单层不给 */
    private house?: HouseCtx,
  ) {
    this.style = baseStyle
    this.occ = new Occupancy(plan, () => this.out, this.flat, this.parentOf)
  }

  /** 统一的空间占用表：所有「这里能不能放」的规则都在 occupancy.ts */
  occ: Occupancy

  /**
   * 立体上能不能放（规则见 Occupancy.canPlace）；数量限制另由 allow 管。校验后重摆时，拿掉之前的位置不再用（avoid）。
   * 跟着主件走的东西（餐椅、座垫、沙发前的地毯）直接问 occ.fits：桌子换了地方，椅子可以落在桌子原来的地方
   */
  canPlace(asset: string, x: number, y: number, rot: number, z?: number, opts?: PlaceOpts) {
    if (this.avoidPose?.has(`${asset}|${Math.round(x)}|${Math.round(y)}|${Math.round(rot) % 360}`)) return false
    if (this.avoid?.length) {
      const b = footprint(asset, bodyCenter(asset, x, y, rot).x, bodyCenter(asset, x, y, rot).y, rot)
      if (this.avoid.some((a) => boxesOverlap(a, b))) return false
    }
    return this.occ.fits(asset, x, y, rot, z, opts)
  }

  // ---------- 统一校验 + 局部重摆 ----------

  /** 每件东西是怎么摆上去的（贴墙 / 找空地 / 挂墙 / 贴墙面）：校验发现问题时拿掉它，照原来的摆法换个位置再摆 */
  private recipes = new Map<string, () => Furniture | null>()
  /** 不挪的：冰箱 / 洗衣机、收纳位上的柜子、楼梯下储物角的东西、按打分挑好位置的大件 */
  private fixed = new Set<string>()
  /** 重摆时要避开的地方（之前那几次的位置） */
  private avoid: Box[] | null = null
  /** 重摆大件时不再用的位置（素材 + 位置 + 朝向）：大件可以挪一点、换小一号，只是不能原样放回 */
  private avoidPose: Set<string> | null = null
  private poseKey = (f: Furniture) => `${f.asset}|${Math.round(f.x)}|${Math.round(f.y)}|${Math.round(f.rot) % 360}`

  private remember(f: Furniture | null, again: () => Furniture | null) {
    if (f && !this.recipes.has(f.id)) this.recipes.set(f.id, again)
    return f
  }

  /** 成组摆的（餐桌和围着它的椅子、被炉和坐垫、牌桌和座位）：组员 → 主件。拿掉 / 重摆主件时组员跟着走 */
  private groupOf = new Map<string, string>()

  /** 一组：主件的重摆就是整组重摆 */
  group(leader: Furniture, members: Furniture[], again: () => Furniture | null) {
    for (const m of members) this.groupOf.set(m.id, leader.id)
    this.recipes.set(leader.id, again)
  }

  /** 拿掉一件东西，连同摆在它上面 / 挂在它上面的东西、和它成组的东西 */
  removeTree(f: Furniture) {
    const gone = new Set([f.id])
    for (let grew = true; grew; ) {
      grew = false
      for (const o of this.out) if (!gone.has(o.id) && (gone.has(this.parentOf.get(o.id) ?? '') || gone.has(this.groupOf.get(o.id) ?? ''))) (gone.add(o.id), (grew = true))
    }
    this.out = this.out.filter((o) => !gone.has(o.id))
    for (const id of gone) {
      this.flat.delete(id)
      this.parentOf.delete(id)
      this.occ.release(id)
    }
  }

  /**
   * 局部重摆：拿掉 id 这件，照原来的摆法换个位置再摆（避开之前的位置），新位置要满足 ok；最多试 3 次（大件 6 次），都不行就不摆了。
   * 按打分摆的大件（床）不删：换不到更好的位置就放回原处。返回新摆的那件（没摆成返回 null）。
   */
  relocate(id: string, ok: (f: Furniture) => boolean): Furniture | null {
    let cur = this.out.find((o) => o.id === id)
    const kids = cur ? this.kidsOf([cur]) : []
    try {
      return this.relocateOnce(id, cur, ok)
    } finally {
      this.replaceProps(kids)
    }
  }

  private relocateOnce(id: string, cur: Furniture | undefined, ok: (f: Furniture) => boolean): Furniture | null {
    const again = this.recipes.get(id)
    const keep = this.fixed.has(id) ? this.checkpoint() : null
    const fail = () => {
      if (keep) this.restore(keep)
      else if (cur && this.out.includes(cur)) this.removeTree(cur)
      return null
    }
    const avoid: Box[] = []
    const poses = new Set<string>()
    // 大件（床）多试几个位置：它挪不走的话别的东西怎么挪都没用
    for (let t = 0; t < (keep ? 6 : 3) && cur; t++) {
      const c = bodyCenter(cur.asset, cur.x, cur.y, cur.rot)
      avoid.push(footprint(cur.asset, c.x, c.y, cur.rot))
      poses.add(this.poseKey(cur))
      this.removeTree(cur)
      this.relocated++
      if (!again) return fail()
      // 大件只排除试过的那几个位置；小件避开之前占过的整块地方
      if (keep) this.avoidPose = poses
      else this.avoid = avoid
      let g: Furniture | null = null
      try {
        g = again()
      } finally {
        this.avoid = null
        this.avoidPose = null
      }
      if (!g) return fail()
      if (ok(g)) {
        this.recipes.set(g.id, again)
        if (keep) this.fixed.add(g.id)
        this.carryOver(id, g)
        return g
      }
      cur = g
    }
    return fail()
  }

  /**
   * 重摆成功的家具接上原来那件的身份：专用柜（相机展示柜 / 防潮柜）换了 id 照样是专用柜，柜里的相机重新摆满
   * （否则跟着被拿掉的摆件重新找地方时会塞进新柜子里）
   */
  private carryOver(fromId: string, to: Furniture) {
    if (!this.reserved.has(fromId)) return
    this.reserved.add(to.id)
    if (hasTag(ASSET_MAP.get(to.asset), 'camera-case')) this.fillCameras(to)
  }

  /** 布置状态的存档点（重摆大件失败时整个放回去） */
  private checkpoint() {
    return {
      out: [...this.out],
      flat: [...this.flat],
      parentOf: [...this.parentOf],
      groupOf: [...this.groupOf],
      beds: [...this.beds],
      fixed: [...this.fixed],
      held: this.occ.heldState(),
    }
  }
  private restore(c: ReturnType<Decorator['checkpoint']>) {
    this.out = c.out
    // 占用表拿着这几个集合的引用：原地换内容
    this.flat.clear()
    for (const x of c.flat) this.flat.add(x)
    this.parentOf.clear()
    for (const [k, v] of c.parentOf) this.parentOf.set(k, v)
    this.groupOf = new Map(c.groupOf)
    this.beds = new Map(c.beds)
    this.fixed = new Set(c.fixed)
    this.occ.setHeld(c.held)
  }
  /** 校验时挪过几次（测试 / 统计用） */
  relocated = 0

  /**
   * 布置结束时的统一校验（和测试同一套检查）：立体碰撞、设备、窗帘、留空区（Occupancy.audit），主要通道可达（clearPassages）。
   * 有问题的那件（冲突里后摆、不固定的那件）拿掉后照原来的摆法换个位置重摆（最多 3 次），实在放不下才删掉。
   */
  /**
   * 装饰画 / 海报 / 相框 / 挂轴的画面（artwork.ts）：按所在房间的风格挑画种，全户（连同别的楼层）尽量不重复。
   * only 给了就只给这些家具挑（补齐清单时不动原有的画）。最后才调用：不影响前面摆放的随机序列。
   */
  assignArt(only?: Set<string>) {
    const used = new Map<string, number>()
    for (const f of [...this.prior, ...this.out]) {
      const p = parseArt(f.art)
      if (p) used.set(p.motif.id, (used.get(p.motif.id) ?? 0) + 1)
    }
    for (const f of this.out) {
      if (f.art || (only && !only.has(f.id))) continue
      const kind = artKindOf(f.asset)
      if (!kind) continue
      const room = this.plan.rooms.find((r) => pointInPolygon(f, r.points))
      f.art = pickArt(kind, room ? this.styleFor(room) : this.baseStyle, this.rand, used)
    }
  }

  /**
   * 贴附物（便签、贴纸）随手一贴总有点歪：在贴着的面里转 -8° ~ 8°（spin）。按 id 算，不动随机序列；已经有角度的不动。
   * 大张的（海报）贴得正一些：占位按没转的算，边角最多探出去 0.8
   */
  tiltStuck(only?: Set<string>) {
    for (const f of this.out) {
      const def = ASSET_MAP.get(f.asset)
      if (f.spin !== undefined || (only && !only.has(f.id)) || !def?.stick) continue
      let h = 0
      for (let i = 0; i < f.id.length; i++) h = (h * 31 + f.id.charCodeAt(i)) | 0
      const max = Math.min(8, Math.floor((Math.asin(Math.min(1, 1.6 / Math.max(def.w, def.h))) * 180) / Math.PI))
      const spin = (Math.abs(h) % (2 * max + 1)) - max
      if (spin) f.spin = spin
    }
  }

  validate() {
    const before = this.relocated
    for (let round = 0; round < 3; round++) {
      const victims = new Set<string>()
      for (const c of this.occ.audit(undefined, this.fixed)) {
        const v = !this.fixed.has(c.a) ? c.a : c.b && !this.fixed.has(c.b) && this.out.some((o) => o.id === c.b) ? c.b : null
        if (v) victims.add(v)
      }
      if (!victims.size) break
      for (const id of victims) this.relocate(id, (g) => !this.occ.audit(g, this.fixed).length)
    }
    this.clearPassages()
    this.clearUses()
    // 玄关再查一遍：摆玄关时大门到内门可能还能绕经隔壁房间走通，等别的房间摆满了，只剩玄关里那条被小件挤窄的路
    for (const room of this.plan.rooms) if (room.kind === 'entrance') this.entryClear(room, 0, null)
    // 重摆过的书架、展示柜里的东西跟着拿掉了：开放格子再补一遍
    if (this.relocated > before) this.fillCompartments()
  }

  /**
   * 收尾：按真实模型再查一遍互相穿插（包围盒层面各处都有 1–2cm 容差，几处容差叠起来、把手和裙边再凸一点，就真的咬进去了）。
   * 只看包围盒在三个方向上都交叠超过 1 的，支撑链上的、同一台面上的摆件、挂件、地毯不看。
   * 后摆的那件连同上面的东西往旁边挪 1–4cm；挪不开的换个位置重摆。
   */
  private untangle() {
    const bodies = () => this.occ.bodies().filter((b) => b.layer !== 'hang' && !b.def.stick && !(b.layer === 'flat' && hasTag(b.def, 'rug', 'bath-mat')))
    const rootOf = (f: Furniture) => [...this.occ.chainOf(f.id)].pop()!
    const meets = (a: Body, b: Body) => {
      const deep = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0) > 0.6
      if (a === b || !deep(a.box.x0, a.box.x1, b.box.x0, b.box.x1) || !deep(a.box.y0, a.box.y1, b.box.y0, b.box.y1) || !deep(a.lo, a.hi, b.lo, b.hi)) return false
      return rootOf(a.f) !== rootOf(b.f) && modelsMeet(a.f, b.f, 0.8)
    }
    // 固定不动的：设备、开到底的门扇（从地面起的那块四周各放宽了 3，收回 1；把手那块是实际大小）、窗框
    const solid: [Box, number, number][] = [
      ...this.occ.fixtureBlocks.map(([x, lo, hi]): [Box, number, number] => [x, lo, hi]),
      ...this.occ.openLeaves.map(([x, lo, hi]): [Box, number, number] => [lo ? x : grow(x, -1), lo, hi]),
      ...this.occ.windowFrames,
    ]
    const intoFixture = (b: Body, by = 0.6) => b.layer === 'floor' && solid.some(([x, lo, hi]) => Math.min(b.box.x1, x.x1) - Math.max(b.box.x0, x.x0) > by && Math.min(b.box.y1, x.y1) - Math.max(b.box.y0, x.y0) > by && Math.min(b.hi, hi) - Math.max(b.lo, lo) > 0.6)
    const clear = (fs: Furniture[]) => {
      const all = bodies()
      return fs.every((f) => {
        const b = all.find((x) => x.f === f)
        return !b || (!intoFixture(b) && !all.some((o) => meets(b, o)))
      })
    }
    const all = bodies()
    // 立着的东西边上咬进设备（橱柜、洗面台…）、开着的门扇、窗框一两厘米的，也挪开；餐桌那一套里的椅子单独挪一点不要紧
    // 桌子前面的椅子紧挨着桌沿：桌子单独挪会顶到椅子，就带着椅子一起挪
    const shift = (v: Furniture) => {
      if (this.nudge(v, clear)) return true
      const def = ASSET_MAP.get(v.asset)
      if (!def || !hasTag(def, 'table', 'desk')) return false
      const near = grow(footprint(v.asset, v.x, v.y, v.rot), 5)
      const seats = bodies().filter((b) => b.layer === 'floor' && hasTag(b.def, 'seat', 'dining-seat') && this.out.includes(b.f) && boxesOverlap(near, b.box))
      return seats.length > 0 && this.nudge(v, clear, SHIFTS, seats.map((b) => b.f))
    }
    const offSolid = (bs: Body[]) => {
      for (const b of bs) {
        const pinned = this.fixed.has(b.f.id)
        if ((pinned && !hasTag(b.def, 'seat', 'dining-seat')) || !intoFixture(b) || shift(b.f)) continue
        // 两头都卡死挪不开（橱柜和门扇之间的空当比它窄），又咬进去一公分以上：这里本来就放不下，换个地方
        if (!pinned && intoFixture(b, 1) && this.recipes.has(b.f.id) && this.out.includes(b.f)) this.relocate(b.f.id, (g) => !this.occ.audit(g, this.fixed).length && clear([g]))
      }
    }
    offSolid(all)
    for (let i = 0; i < all.length; i++)
      for (let j = 0; j < i; j++) {
        // 前面可能挪过、拿掉过：按现在的位置重新取
        const [a, b] = [bodyOf(all[i].f)!, bodyOf(all[j].f)!]
        if (!meets(a, b) || !this.out.includes(a.f) || !this.out.includes(b.f)) continue
        // 动的是支撑链最底下那件：后摆的、不固定的先
        const roots = [a, b].map((x) => this.out.find((f) => f.id === rootOf(x.f))).filter((f): f is Furniture => !!f)
        const order = [...roots].sort((x, y) => Number(this.fixed.has(x.id)) - Number(this.fixed.has(y.id)))
        if (order.some(shift)) continue
        // 椅子扶手、靠背顶在桌沿上：往后再拉开一些，不为这个把整套桌椅重摆
        const seat = [a, b].find((x) => hasTag(x.def, 'seat', 'dining-seat') && order.includes(x.f))
        if (seat && this.nudge(seat.f, clear, PULLS.map((k) => mul(frontDir(seat.f.rot), -k)).map((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]))) continue
        const v = order.find((f) => !this.fixed.has(f.id) && this.recipes.has(f.id))
        if (v) this.relocate(v.id, (g) => !this.occ.audit(g, this.fixed).length && clear([g]))
      }
    // 重摆会带着一整套（餐桌椅）换位置：再看一遍
    offSolid(bodies())
  }

  /** 一件东西连同上面的东西（和 along 里跟着走的几件）整个挪一点（1–4cm，壁挂的只沿墙挪），挪到不违规、ok 的地方；都不行就留在原处，返回 false */
  private nudge(v: Furniture, ok: (tree: Furniture[]) => boolean, shifts: readonly (readonly [number, number])[] = SHIFTS, along: Furniture[] = []): boolean {
    const movers = [v, ...along]
    const tree = this.out.filter((o) => movers.some((m) => o === m || this.occ.chainOf(o.id).has(m.id)))
    const room = this.plan.rooms.find((r) => pointInPolygon(v, r.points))
    const def = ASSET_MAP.get(v.asset)
    if (!room || !def) return false
    const from = tree.map((o) => ({ x: o.x, y: o.y }))
    const move = (dx: number, dy: number) => tree.forEach((o, i) => ((o.x = Math.round((from[i].x + dx) * 10) / 10), (o.y = Math.round((from[i].y + dy) * 10) / 10)))
    const side = toWorld({ x: 0, y: 0, rot: v.rot }, 1, 0)
    const ignore = new Set(tree.map((o) => o.id))
    const faults = () => movers.map((m) => this.occ.audit(m, this.fixed).length)
    const before = faults()
    // 不挪进门扇扫过的范围（原来就占着的不管）
    const own = footprint(v.asset, v.x, v.y, v.rot)
    const swings = this.occ.zoneBoxes(room, [SWING_ZONES]).filter((b) => !boxesOverlap(b, own))
    // inside 有 1cm 的容差：本来贴着墙面的不能借着它挪进墙里（原来就咬着一点的维持原来的标准）
    const pad = this.inside(grow(own, 0.6), room) ? 0.6 : 0
    for (const [dx, dy] of shifts) {
      if (def.mount !== undefined && Math.abs(dx * side.y - dy * side.x) > 0.1) continue
      move(dx, dy)
      const fp = footprint(v.asset, v.x, v.y, v.rot)
      if (this.inside(grow(fp, pad), room) && !swings.some((b) => boxesOverlap(b, fp)) && movers.every((m) => this.occ.fits(m.asset, m.x, m.y, m.rot, m.z, { ignore })) && along.every((m) => this.inside(footprint(m.asset, m.x, m.y, m.rot), room)) && faults().every((n, i) => n <= before[i]) && ok(tree)) return true
    }
    move(0, 0)
    return false
  }

  /**
   * 主要通道的端点：起居房间（客厅、居室、走廊、厨房、餐厅、玄关、洗面所）的门口内外 30（通往阳台的落地窗算门口，只取屋里一侧），
   * 和这一层的楼梯起步处 / 出梯口。落地窗前常是床和窗之间的窄缝（r = SASH_R）、玄关摆了鞋柜只剩五十来公分（r = ENTRY_KEY_R），侧身挤得过去就行
   */
  private passageKeys(): PassageKey[] {
    const keys: PassageKey[] = []
    for (const o of this.plan.openings) {
      const g = openingGeom(this.plan.rooms, o)
      if (!g) continue
      let r: number | undefined
      if (o.kind === 'window') {
        const owner = this.plan.rooms.find((x) => x.id === o.roomId)
        if (!owner || !isSashWindow(this.plan, owner, g.e, g.center, o)) continue
        r = SASH_R
      }
      for (const k of [30, -30]) {
        const q = add(g.center, mul(g.e.out, k))
        const room = this.plan.rooms.find((x) => pointInPolygon(q, x.points))
        if (!room || !PASSAGE_ROOMS.has(room.kind)) continue
        const kr = r ?? (room.kind === 'entrance' ? ENTRY_KEY_R : undefined)
        keys.push(kr ? { ...q, r: kr } : q)
      }
    }
    const full = this.house?.plan
    const floorId = this.house?.floorId
    if (full && floorId)
      for (const f of full.fixtures) {
        if (f.kind !== 'stairs') continue
        const w = stairWalk(full, f)
        if (!w) continue
        if (w.from === floorId) keys.push(w.entry)
        if (w.to === floorId) keys.push(w.exit)
      }
    return keys
  }

  /** 走不到的端点：以第一个能站的端点为起点，宽 2 × PASSAGE_R 的格子导航（和测试同一套） */
  private unreachable<K extends PassageKey>(keys: K[], without: Furniture[] = [], r = PASSAGE_R): K[] {
    // 楼梯口留空区这类伪设备不是实物；楼梯洞口按洞口多边形算
    const fixtures = this.plan.fixtures.filter((f) => !f.ghost)
    const holes = this.plan.fixtures.filter((f) => f.ghost === 'stair-hole').map((f) => stairFootprint(f))
    const gone = new Set(without.map((f) => f.id))
    // 体重秤、拖鞋这类贴地的小东西一步跨过去，不算堵路
    const g = new NavGrid({ ...this.plan, fixtures, furniture: gone.size ? this.out.filter((o) => !gone.has(o.id)) : this.out }, { holes, stepOver: STEP_OVER })
    const pts = keys.map((k) => ({ k, r: Math.min(r, k.r ?? r), at: g.nearest('pet', k, Math.min(r, k.r ?? r), 40) }))
    // 从按正常宽度能站的端点出发（窄缝那种端点当不了起点）
    const hub = pts.find((p) => p.at && p.r === r)
    // 没有一个端点按正常宽度站得进去（门口全被挤住了）：站不进去的都算走不到。以前这里返回空，最堵的情况反而被当成了通畅
    if (!hub) return pts.filter((p) => !p.at).map((p) => p.k)
    const from = new Map<number, (to: Vec) => boolean>()
    const reached = (at: Vec, pr: number) => {
      let f = from.get(pr)
      if (!f) from.set(pr, (f = g.reach('pet', hub.at!, pr)))
      return f(at)
    }
    return pts.filter((p) => p !== hub && (!p.at || !reached(p.at, p.r))).map((p) => p.k)
  }

  /** 各起居房间的使用位置格子（useSpots.ts），用到才建；墙、门洞、设备整个布置过程里不变 */
  private useGrids = new Map<string, UseGrid | null>()
  private useGrid(room: Room): UseGrid | null {
    let g = this.useGrids.get(room.id)
    if (g === undefined) {
      if (!USE_ROOMS.has(room.kind)) g = null
      else {
        const fixtures = this.plan.fixtures.filter((f) => !f.ghost)
        const holes = this.plan.fixtures.filter((f) => f.ghost === 'stair-hole').map((f) => stairFootprint(f))
        g = new UseGrid((this.bareGrid ??= new NavGrid({ ...this.plan, fixtures, furniture: [] }, { holes })), this.plan, room)
      }
      this.useGrids.set(room.id, g)
    }
    return g
  }
  private bareGrid: NavGrid | null = null

  /**
   * 摆在哪儿会把房间隔开：返回「asset 摆在 p 时，走不到的使用位置（床边、柜门前、书桌椅旁、落地窗前）会不会变多」。
   * 它自己的使用位置也算（衣柜摆在走不到的角落里不行）
   */
  private cutsUses(room: Room, asset: string): (p: { x: number; y: number; rot: number }) => boolean {
    const g = this.useGrid(room)
    const def = ASSET_MAP.get(asset)
    if (!g || !def || def.h < STEP_OVER || def.mount || def.stick) return () => false
    let had = -1
    return (p) => {
      if (had < 0) had = g.misses(this.out).length
      return g.misses([...this.out, { id: '', asset, x: Math.round(p.x), y: Math.round(p.y), rot: p.rot, color: 0 }]).length > had
    }
  }

  /**
   * 进了门走不到的使用位置：在这个房间里找拿掉就能少隔开一处的那件（一件不够就两件），换个位置重摆，不堵路的地方都放不下才不摆。
   * 摆的时候已经避开了大多数，剩下的是后来的东西凑在一起堵住的（椅子、成组的桌椅、床头柜旁边的小件）
   */
  private clearUses() {
    let keys: PassageKey[] | null = null
    for (const room of this.plan.rooms) {
      const g = this.useGrid(room)
      if (!g) continue
      const tried = new Set<string>()
      for (let guard = 0; guard < 5; guard++) {
        const miss = g.misses(this.out).length
        if (!miss) break
        const without = (gone: Furniture[]) => {
          const ids = new Set(gone.map((f) => f.id))
          return g.misses(this.out.filter((o) => !ids.has(o.id) && !ids.has(this.groupOf.get(o.id) ?? ''))).length
        }
        const here = this.out.filter((f) => {
          const d = ASSET_MAP.get(f.asset)
          return !!d && !f.z && !d.mount && !d.stick && d.h >= STEP_OVER && !tried.has(f.id) && pointInPolygon(f, room.points)
        })
        // 小件先挪；有重摆办法的大件（床、衣柜）排在后面，挪不动会放回原处
        const loose = here.filter((f) => !this.fixed.has(f.id) && !this.groupOf.has(f.id))
        const majors = here.filter((f) => this.fixed.has(f.id) && this.recipes.has(f.id))
        const size = (f: Furniture) => ASSET_MAP.get(f.asset)!.w * ASSET_MAP.get(f.asset)!.d
        loose.sort((a, b) => size(a) - size(b))
        const best = (groups: Furniture[][]) => {
          let hit: Furniture[] | null = null
          let left = miss
          for (const c of groups) {
            const n = without(c)
            if (n < left) (left = n), (hit = c)
          }
          return hit
        }
        const pairs = () => loose.flatMap((a, i) => loose.slice(0, i).map((b) => [a, b]))
        const group = best(loose.map((f) => [f])) ?? best(majors.map((f) => [f])) ?? best(pairs())
        if (!group) break
        for (const f of group) tried.add(f.id)
        keys ??= this.passageKeys()
        const doors = this.unreachable(keys).length
        const moved = this.relocateGroup(group, () => g.misses(this.out).length < miss && this.unreachable(keys!).length <= doors)
        for (const f of moved) tried.add(f.id)
      }
    }
  }

  /**
   * 主要通道可达：走不通时，按离走不到的门口由近到远（最多 30 件）找拿掉就能走通（或少堵一处）的那件，换个位置重摆；
   * 重摆的位置还堵就再换，最多 3 次，不行就不摆了。几件一起堵住的，先挪离门口最近的（最多挪 3 件这样的）。最多处理 8 件。
   */
  clearPassages() {
    const keys = this.passageKeys()
    if (keys.length < 2) return
    // 挪过的不再挪（挪不动的大件会放回原处，下一轮别又挑中它）
    const tried = new Set<string>()
    for (let guard = 0; guard < 6; guard++) {
      const miss = this.unreachable(keys)
      if (!miss.length) return
      const near = (f: Furniture) => Math.min(...miss.map((m) => dist(m, f)))
      // 候选：不固定的落地家具（离走不到的门口由近到远，最多 30 件），排在后面的是有重摆办法的大件（床）
      const looseOf = (again: boolean) =>
        this.out
          .filter((f) => {
            const d = ASSET_MAP.get(f.asset)
            return !!d && !f.z && !d.mount && !d.stick && d.h >= STEP_OVER && !this.fixed.has(f.id) && (again || !tried.has(f.id))
          })
          .sort((a, b) => near(a) - near(b))
          .slice(0, 30)
      let loose = looseOf(false)
      const majors = this.out.filter((f) => this.fixed.has(f.id) && this.recipes.has(f.id) && !tried.has(f.id)).sort((a, b) => near(a) - near(b))
      let pool = [...loose, ...majors]
      // 挪过的小件（为了别的门口挪的）可能正好挪到了这个门口前：没挪过的不够用时把它们也算上
      if (!pool.length || this.unreachable(keys, pool).length >= miss.length) {
        loose = looseOf(true)
        pool = [...loose, ...majors]
      }
      // 全拿掉也走不通：挪家具没用
      if (!pool.length || this.unreachable(keys, pool).length >= miss.length) return
      // 二分：拿掉前 k 件就能少堵一处的最小 k（每试一次要重建一遍导航格子，逐件试太慢）
      let lo = 1
      let hi = pool.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (this.unreachable(keys, pool.slice(0, mid)).length < miss.length) hi = mid
        else lo = mid + 1
      }
      // 第 k 件单独拿掉就行的话只挪它；否则前 k 件是一起把路堵死的，一起挪
      const last = pool[lo - 1]
      let group = this.unreachable(keys, [last]).length < miss.length ? [last] : pool.slice(0, lo)
      const target = this.unreachable(keys, group).length
      for (const f of group) tried.add(f.id)
      const ok = () => this.unreachable(keys).length <= target
      const moved = this.relocateGroup(group, ok)
      for (const g of moved) tried.add(g.id)
      // 堵路的里面有大件、单挪又挪不开（房间里别的位置都被小件占了，或者是大件和小件一起把路堵死）：
      // 连同这个房间里不固定的落地家具一起重摆，大件先挑位置（原来的位置也可以用），小件再找不堵路的地方
      const major = group.find((f) => this.fixed.has(f.id))
      if (!moved.length && major) {
        group = [major]
        const room = this.plan.rooms.find((r) => pointInPolygon(group[0], r.points))
        const inRoom = (f: Furniture) => !!room && f !== group[0] && pointInPolygon(f, room.points)
        // 同屋能重摆的大件（衣柜）排在小件前面
        const majorMates = majors.filter(inRoom)
        const mates = [...majorMates, ...loose.filter(inRoom)]
        // 同屋的大件（衣柜）也可以回到原来的位置：它们只是给堵路的那件让地方，找不到新位置就整组回滚的话，堵路的那件也挪不成
        const same = new Set([group[0].id, ...majorMates.map((f) => f.id)])
        if (mates.length) for (const g of this.relocateGroup([group[0], ...mates], ok, same)) tried.add(g.id)
      }
    }
  }

  /**
   * 一起挪几件：先全拿掉，再一件件照原来的摆法换个位置重摆（避开之前的位置），每件的新位置要立体上不冲突、并满足 ok；
   * 一件最多试 3 次（大件 6 次），不行就不摆了——有大件挪不动时整组放回原处。返回新摆的。
   */
  relocateGroup(group: Furniture[], ok: () => boolean, samePose?: ReadonlySet<string>): Furniture[] {
    const kids = this.kidsOf(group)
    try {
      return this.relocateGroupOnce(group, ok, samePose)
    } finally {
      this.replaceProps(kids)
    }
  }

  /** 摆在这几件上面的摆件（挪家具时它们跟着被拿掉）：[素材, 所在房间] */
  private kidsOf(group: Furniture[]): [string, Room][] {
    const ids = new Set(group.map((f) => f.id))
    const out: [string, Room][] = []
    for (const o of this.out) {
      if (!o.z || ids.has(o.id)) continue
      const chain = this.occ.chainOf(this.parentOf.get(o.id))
      if (![...chain].some((p) => ids.has(p))) continue
      const d = ASSET_MAP.get(o.asset)
      const room = this.plan.rooms.find((r) => pointInPolygon(o, r.points))
      // 显示器、电脑这类只摆在书桌上的不另找地方（工位那一步管）
      if (d?.prop && !d.stick && d.form !== 'hanging' && !d.screens?.length && d.type !== 'pc' && room) out.push([o.asset, room])
    }
    return out
  }

  /**
   * 挪家具时跟着被拿掉的摆件，在同一个房间里另找台面 / 层板放（洗发水、沐浴露这类卫浴用品放不上就靠墙放地上），
   * 已经有了的（家具挪成功、摆件跟着重新摆上的）不重复放
   */
  private replaceProps(kids: [string, Room][]) {
    for (const [asset, room] of kids) {
      if (this.out.some((o) => o.asset === asset && pointInPolygon(o, room.points))) continue
      const def = ASSET_MAP.get(asset)!
      let done = false
      for (let k = 0; k < 6 && !done; k++) {
        const before = this.out.length
        this.scatter(room, [def], 1)
        done = this.out.length > before
      }
      if (!done && hasTag(def, 'wet-supply')) this.wall(room, asset) ?? this.freePush(room, asset, 0, centroid(room.points))
    }
  }

  private relocateGroupOnce(group: Furniture[], ok: () => boolean, samePose?: ReadonlySet<string>): Furniture[] {
    const keep = group.some((f) => this.fixed.has(f.id)) ? this.checkpoint() : null
    // 大件（床、衣柜）先挑位置，小件再找不堵路的地方：小件先摆的话大件常常哪儿都放不下，整组又放回原处
    const order = [...group].sort((a, b) => Number(this.fixed.has(b.id)) - Number(this.fixed.has(a.id)))
    const plans = order.map((f) => {
      const c = bodyCenter(f.asset, f.x, f.y, f.rot)
      // samePose 里的（整屋重摆时的大件）原来的位置也可以再用
      const poses = samePose?.has(f.id) ? new Set<string>() : new Set([this.poseKey(f)])
      return { f, again: this.recipes.get(f.id), avoid: [footprint(f.asset, c.x, c.y, f.rot)], poses, fixed: this.fixed.has(f.id) }
    })
    for (const { f } of plans) this.removeTree(f)
    const placed: Furniture[] = []
    for (const p of plans) {
      this.relocated++
      let got: Furniture | null = null
      for (let t = 0; t < (p.fixed ? 6 : 3) && p.again && !got; t++) {
        // 大件只排除试过的那几个位置；小件避开之前占过的整块地方
        if (p.fixed) this.avoidPose = p.poses
        else this.avoid = p.avoid
        let g: Furniture | null = null
        try {
          g = p.again()
        } finally {
          this.avoid = null
          this.avoidPose = null
        }
        if (!g) break
        if (!this.occ.audit(g, this.fixed).length && ok()) got = g
        else {
          const c = bodyCenter(g.asset, g.x, g.y, g.rot)
          p.avoid.push(footprint(g.asset, c.x, c.y, g.rot))
          p.poses.add(this.poseKey(g))
          this.removeTree(g)
        }
      }
      if (got) {
        this.recipes.set(got.id, p.again!)
        // 重摆的大件还是大件（被褥这类摆法里不登记 fixed 的）：不然下一轮会被当成小件拿掉
        if (p.fixed) this.fixed.add(got.id)
        this.carryOver(p.f.id, got)
        placed.push(got)
      } else if (p.fixed && keep) {
        this.restore(keep)
        return []
      }
    }
    return placed
  }

  /** 别的楼层已经摆好的家具（全户限量的东西要算上它们） */
  get prior(): Furniture[] {
    return this.house?.prior ?? []
  }

  /** 多层户型的上层（不是最底层）：走廊收纳、每层垃圾桶等按层的东西 */
  get upper() {
    return isMultiFloor(this.plan) && this.plan.rooms.length > 0 && floorOf(this.plan, this.plan.rooms[0]) !== baseFloorId(this.plan)
  }

  /** 东西多少的系数（住户性格决定） */
  get clutter() {
    return this.household?.clutter ?? 1
  }

  /** 按住户分配居室：夫妻住最大的，长辈优先和室，孩子、室友各一间，多余的做书房 / 兴趣房 */
  assign() {
    const hh = this.household
    if (!hh) return
    // 多层户型按层布置时用全户统一的分配（同一个人不会在两层都有房间）
    const a = this.house?.alloc ?? allocateRooms(this.plan, hh)
    this.occupants = a.occupants
    this.studyOf = a.studyOf
    this.purposeOf = a.purposeOf
  }

  /** 这个人的房间（住的或书房）在这一层：返回它；在别的层：null；没分到房间：undefined */
  homeOf(m: Member): Room | null | undefined {
    const here = this.plan.rooms.find((r) => this.occupants.get(r.id)?.includes(m) || this.studyOf.get(r.id) === m)
    if (here) return here
    for (const [, ms] of this.occupants) if (ms.includes(m)) return null
    for (const [, o] of this.studyOf) if (o === m) return null
    return undefined
  }

  /** 这个房间用谁的风格 */
  styleFor(room: Room): StyleTag {
    const occ = this.occupants.get(room.id)
    if (occ?.length) return occ[0].style
    return this.studyOf.get(room.id)?.style ?? this.baseStyle
  }

  /** 房间里的人（含书房的主人） */
  peopleIn(room: Room) {
    const occ = this.occupants.get(room.id) ?? []
    const st = this.studyOf.get(room.id)
    return st ? [...occ, st] : occ
  }

  /** 按选择器（语义标签 / 锚定 id 的正则）在素材里找 */
  find(sel: Sel, filter: (d: AssetMeta) => boolean = () => true) {
    return findBySel(sel).filter(filter)
  }

  /** 摆件放在哪件家具上（同一台面的数量限制用） */
  parentOf = new Map<string, string>()

  /** limitOf 的结果缓存：allow 里会对已摆的每件家具反复查（每件都要跑一遍 LIMITS 正则） */
  private limits = new Map<AssetMeta, ReturnType<Decorator['computeLimit']>>()
  /** 这件素材的数量规则 */
  limitOf(def: AssetMeta) {
    let r = this.limits.get(def)
    if (r === undefined) this.limits.set(def, (r = this.computeLimit(def)))
    return r
  }
  private computeLimit(def: AssetMeta) {
    const group = def.limitGroup ?? def.series ?? def.id
    if (def.limit) return { group: def.limit.group ?? group, scope: def.limit.scope, max: def.limit.max }
    // 灯具按细分类型算：落地灯每间一盏、壁灯每间一对、台灯每个台面一盏
    const lamp = def.type ? LAMP_TYPES[def.type] : undefined
    if (lamp) return { group: def.type!, scope: lamp.scope, max: lamp.max }
    // 牙刷杯、漱口杯是洗漱用品，不算进全家的杯子数（cup 标签不含它们）
    const r = LIMITS.find(([, tag]) => hasTag(def, ...[tag].flat()))
    // 没有专门规则的：可以多摆的（multi-ok）不限，其余同款（同系列）每个房间一个
    if (!r) return hasTag(def, 'multi-ok') ? null : { group, scope: 'room' as const, max: 1 }
    const max = r[3] === 0 ? (this.household?.members.length ?? 2) + 1 : r[3]
    return { group: r[0], scope: r[2], max }
  }

  /** 一键布置时还能不能再摆这件（手动摆放不经过这里） */
  allow(asset: string, at: Vec, parentId?: string) {
    const def = ASSET_MAP.get(asset)
    if (!def) return false
    if (this.noLimit) return true
    const lim = this.limitOf(def)
    if (!lim) return true
    const same = this.out.filter((o) => {
      const d = ASSET_MAP.get(o.asset)
      const l = d && this.limitOf(d)
      return !!l && l.group === lim.group
    })
    if (lim.scope === 'house') {
      // 全户限量：别的楼层已经有的也算
      const elsewhere = this.prior.length
        ? this.prior.filter((o) => {
            const d = ASSET_MAP.get(o.asset)
            const l = d && this.limitOf(d)
            return !!l && l.group === lim.group
          }).length
        : 0
      return same.length + elsewhere < lim.max
    }
    if (lim.scope === 'surface') return same.filter((o) => this.parentOf.get(o.id) === parentId).length < lim.max
    const room = this.plan.rooms.find((r) => pointInPolygon(at, r.points))
    return same.filter((o) => room && pointInPolygon(o, room.points)).length < lim.max
  }

  /**
   * 按风格挑一组配色：在这个风格的全部配色（原生 + 派生补齐的几套）里随机挑；这个风格一套都没有才随便挑。
   * 只按套数抽编号，不在这里算出派生配色的颜色（要先探测一遍模型，一键布置时每件都算会慢一倍）：颜色在显示时才生成
   */
  colorFor(def: AssetMeta) {
    const r = this.rand()
    return pickStyleColor(def, this.style, r) ?? Math.floor(r * def.palettes.length)
  }

  ctx() {
    return this.occ.ctx()
  }

  /** 占地整块在房间的墙面轮廓内（房间多边形是墙体中心线，直接用它会让家具嵌进半个墙厚） */
  inside(fp: Box, room: Room) {
    return boxInsideWalls(fp, room, this.plan)
  }

  /** 候选位置里前 k 个立体上不冲突的（canPlace）、满足 also 的，随机挑一个；一个都没有返回 undefined */
  pickClear(c: Fixture[], asset: string, k: number, also: (f: Fixture) => boolean = () => true) {
    const ok: Fixture[] = []
    for (const f of c) {
      if (this.canPlace(asset, f.x, f.y, f.rot) && also(f)) ok.push(f)
      if (ok.length >= k) break
    }
    return ok[Math.floor(this.rand() * ok.length)]
  }

  pick<T>(xs: T[]) {
    return xs[Math.floor(this.rand() * xs.length)]
  }

  push(asset: string, x: number, y: number, rot: number, flat = false) {
    const def = ASSET_MAP.get(asset)!
    const f: Furniture = { id: uid('u'), asset, x: Math.round(x), y: Math.round(y), rot, color: this.colorFor(def) }
    this.out.push(f)
    if (flat) this.flat.add(f.id)
    return f
  }

  /** 贴墙摆一件；返回摆好的家具 */
  wall(room: Room, asset: string, opts: Partial<PlaceSpec> = {}): Furniture | null {
    return this.remember(this.wallOnce(room, asset, opts), () => this.wall(room, asset, opts))
  }

  private wallOnce(room: Room, asset: string, opts: Partial<PlaceSpec> = {}) {
    asset = this.vary(asset, room)
    const def = ASSET_MAP.get(asset)!
    const spec: PlaceSpec = { kind: 'ps', lengths: [def.w], depth: def.d, front: 0, sash: true, guardFront: true, ...opts }
    // 跳舞毯这类低矮的东西不压在地毯上：底板比毯面还低，会被毯子淹掉
    // 充电座、宠物窝的底板也薄
    const rugs = def.h <= 8 || def.actor?.role === 'home' ? this.rugBoxes() : []
    const c = placeCandidates(room, this.ctx(), spec).filter((p) => !rugs.some((o) => boxOverlaps(o, footprint(asset, p.x, p.y, p.rot))))
    // 立着的东西先挑不堵柜门 / 抽屉的位置
    const fronts = def.h > 8 ? this.openFronts(room) : []
    const stops = def.openable ? this.doorStops(room) : []
    const blocks = (p: Fixture) => fronts.some((o) => boxOverlaps(o, footprint(asset, p.x, p.y, p.rot))) || this.frontBlocked(room, asset, p, stops)
    // 前几名里随机挑一个，每次布置都有点不一样（不顶到墙上已挂的东西）
    const cuts = this.cutsUses(room, asset)
    const f = this.pickClear(c, asset, 3, (p) => !blocks(p) && !cuts(p)) ?? this.pickClear(c, asset, 3, (p) => !cuts(p)) ?? this.pickClear(c, asset, 3)
    if (f && !this.allow(asset, f)) return null
    if (f) return this.push(asset, f.x, f.y, f.rot)
    // 小东西（马桶刷、伞架、垃圾桶…）在挤的小房间里：不管门前 / 设备前的活动空间，只要不撞上实物就行
    return Math.max(def.w, def.d) <= 70 ? this.squeeze(room, asset) : null
  }

  /**
   * 挤一挤：在房间里找一处贴墙、不和设备本体 / 立着的家具重叠的位置（门开合范围、设备前方的活动空间可以占用），
   * 背面朝最近的墙。给检查清单补齐和小房间里的小东西兜底用。
   */
  squeeze(room: Room, asset: string, extra: Box[] = [], cost: (p: Vec) => number = () => 0) {
    const def = ASSET_MAP.get(asset)
    if (!def || !this.allow(asset, centroid(room.points))) return null
    const solid = [...this.squeezeSolids(room), ...extra]
    const b = bbox(room.points)
    const edges = edgesOf(room.points)
    const fronts = this.openFronts(room)
    const stops = def.openable ? this.doorStops(room) : []
    const spots: { p: Vec; rot: number; score: number }[] = []
    for (let x = b.x0; x <= b.x1; x += 5)
      for (let y = b.y0; y <= b.y1; y += 5) {
        const p = { x, y }
        // 离最近的墙多远；背面朝那面墙
        let best: { d: number; out: Vec } | null = null
        for (const e of edges) {
          const pr = projectToSegment(p, e.a, e.b)
          if (!best || pr.d < best.d) best = { d: pr.d, out: e.out }
        }
        if (!best) continue
        const rot = rotFacingWall(best.out)
        const fp = footprint(asset, x, y, rot)
        if (!this.inside(fp, room) || solid.some((o) => boxOverlaps(o, fp)) || !this.canPlace(asset, x, y, rot)) continue
        spots.push({ p, rot, score: best.d + this.rand() * 8 + cost(p) + (fronts.some((o) => boxOverlaps(o, fp)) ? 300 : 0) + (this.frontBlocked(room, asset, { x, y, rot }, stops) ? 300 : 0) })
      }
    spots.sort((a, b) => a.score - b.score)
    if (!spots.length) return null
    // 上面的判断各有 1cm 容差，格子又是 5cm 一格：咬进墙面 / 旁边柜子（把手还要再凸一点）1cm 的，往旁边挪一两厘米让开
    const clear = (s: (typeof spots)[number], x: number, y: number, gap: number) => {
      const fp = footprint(asset, x, y, s.rot)
      const g = { x0: fp.x0 - gap, y0: fp.y0 - gap, x1: fp.x1 + gap, y1: fp.y1 + gap }
      return this.inside(g, room) && !solid.some((o) => boxOverlaps(o, g)) && this.canPlace(asset, x, y, s.rot)
    }
    // 只是不嵌进墙里（inside 自带 1cm 容差，往外扩 1 就是一点都不许嵌），旁边的东西仍按 1cm 容差
    const offWall = (s: (typeof spots)[number], x: number, y: number) => {
      const fp = footprint(asset, x, y, s.rot)
      return this.inside({ x0: fp.x0 - 1, y0: fp.y0 - 1, x1: fp.x1 + 1, y1: fp.y1 + 1 }, room) && !solid.some((o) => boxOverlaps(o, fp)) && this.canPlace(asset, x, y, s.rot)
    }
    // 最好的那个位置两头都挤着、挪不出缝，就看下一个位置；只有嵌进墙里才放得下的就不放了
    const tries: ((s: (typeof spots)[number], x: number, y: number) => boolean)[] = [(s, x, y) => clear(s, x, y, 1.5) || clear(s, x, y, 0.5), offWall]
    for (const ok of tries)
      for (const s of ok === offWall ? spots : spots.slice(0, 40)) {
        const near = NUDGES.find(([dx, dy]) => ok(s, s.p.x + dx, s.p.y + dy))
        if (near) return this.push(asset, s.p.x + near[0], s.p.y + near[1], s.rot)
      }
    return null
  }

  /** 已摆的柜子门扇、抽屉打开要用的地方（按各自的门有多宽算）：尽量不堵（贴着抽屉面放就拉不开了），实在没有别的地方才用 */
  private openFronts(room: Room): Box[] {
    // 按门前那块地在哪个房间算：壁龛里的内置柜子本体在墙里，门朝房间里开
    return this.out
      .filter((o) => !o.z && ASSET_MAP.get(o.asset)?.mount === undefined)
      .flatMap((o) => openZone(o.asset, o) ?? [])
      .filter((b) => pointInPolygon({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }, room.points))
  }

  /** 反过来：柜子摆在 p 时，自己的门前有没有被墙、设备、已摆的家具挡着（solids：这个房间里挡得住门的东西） */
  private frontBlocked(room: Room, asset: string, p: { x: number; y: number; rot: number }, solids: Box[]) {
    const z = openZone(asset, p)
    return !!z && (!this.inside(z, room) || solids.some((o) => boxOverlaps(o, z)))
  }

  /** 挡得住柜门的东西：设备本体、已摆的落地家具（椅凳挪开就行，不算） */
  private doorStops(room: Room): Box[] {
    const seats = new Set(this.out.filter((o) => hasTag(ASSET_MAP.get(o.asset), 'chair', 'stool', 'seat', 'floor-cushion')).map((o) => o.id))
    return [...this.occ.zoneBoxes(room, [FIXTURE_ZONES]), ...this.occ.solids(room, seats)]
  }

  /**
   * 落地的都摆完了，平开门的衣柜门前被挡着的（小卧室里床尾、书桌离柜子只有二三十公分）换成占地一样的推拉门衣柜：
   * 门不往外开，挡在前面的东西不用再挪。推拉款里优先挑合这个房间风格的，都不合就用素面的那款。
   */
  private slideClosets() {
    const sliding = this.find('wardrobe', (d) => !!d.openable && !openZone(d.id, { x: 0, y: 0, rot: 0 }))
    for (const f of this.out) {
      const def = ASSET_MAP.get(f.asset)
      const zone = !f.z && def?.openable && hasTag(def, 'wardrobe') && def.w >= 80 ? openZone(f.asset, f) : null
      if (!def || !zone) continue
      const c = { x: (zone.x0 + zone.x1) / 2, y: (zone.y0 + zone.y1) / 2 }
      const room = this.plan.rooms.find((r) => pointInPolygon(c, r.points))
      // 门开到三成大约往外伸出一半
      const front = toWorld({ x: 0, y: 0, rot: f.rot }, 0, 1)
      const back = Math.min(zone.x1 - zone.x0, zone.y1 - zone.y0) / 2
      const near = Math.abs(front.x) > Math.abs(front.y) ? (front.x > 0 ? { ...zone, x1: zone.x1 - back } : { ...zone, x0: zone.x0 + back }) : front.y > 0 ? { ...zone, y1: zone.y1 - back } : { ...zone, y0: zone.y0 + back }
      if (!room || (this.inside(near, room) && !this.doorStops(room).some((b) => boxOverlaps(b, near)))) continue
      const main = this.style
      this.aside(() => {
        this.style = this.styleFor(room)
        // 每个系列拿宽度最接近的那一档来改；深度差得多的不改（往浅里压，里面挂的衣服会顶到门）
        const near = [...new Set(sliding.map((d) => d.series))].map((k) => sliding.filter((d) => d.series === k).sort((a, b) => Math.abs(a.w - def.w) - Math.abs(b.w - def.w))[0])
        const fits = near.filter((d) => Math.abs(d.d - def.d) <= 4).map((d) => ASSET_MAP.get(resizedId(ASSET_MAP.get(baseAssetId(d.id))!, def.w, def.d))).filter((d): d is AssetMeta => !!d && Math.abs(d.w - def.w) <= 1 && Math.abs(d.d - def.d) <= 1)
        const styled = fits.filter((d) => d.styles?.includes(this.style))
        const to = this.pick(styled.length ? styled : fits.filter((d) => d.series === 'cb-closet-sliding'))
        if (!to) return
        f.asset = to.id
        f.color = this.colorFor(to)
      })
      this.style = main
    }
  }

  /** 挤一挤时也不能占的地方：设备本体、楼梯口留空区、门扇开合范围、已摆的实体家具、门洞正前方的通道 */
  squeezeSolids(room: Room): Box[] {
    return [
      // 设备本体、楼梯口留空区、门扇的开合范围（平开门、折门扫过的地方）、已摆的实体家具
      ...this.hardIn(room, [SWING_ZONES]),
      // 门洞正前方的通道（门宽 × 进深 60）：门的开合范围可以占，但不能堵在门口。通往阳台的落地窗同样是出入口
      ...openingsOn(room, this.plan)
        .filter(({ o, owner, e, center }) => o.kind !== 'window' || isSashWindow(this.plan, owner, e, center, o))
        .map(({ o, e, center }) => {
          // 门洞可能记在隔壁房间的墙上（法线朝隔壁外侧）：通道一律朝本房间一侧
          const into = pointInPolygon(add(center, mul(e.out, 10)), room.points) ? e.out : mul(e.out, -1)
          const pts = [-1, 1].flatMap((sd) => [0, 60].map((k) => add(add(center, mul(e.dir, (sd * o.width) / 2)), mul(into, k))))
          return { x0: Math.min(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), x1: Math.max(...pts.map((p) => p.x)), y1: Math.max(...pts.map((p) => p.y)) }
        }),
    ]
  }

  /**
   * 马桶旁边的地上（马桶刷、搋子、卫生桶、备用卷纸）：贴着马桶侧面 2–30cm、靠后墙或侧墙放，
   * 不超出马桶前沿（不挡坐下的位置），也不占门扇开合范围和门口通道。放不下返回 null。
   */
  besideToilet(room: Room, fx: Fixture, asset: string): Furniture | null {
    asset = this.vary(asset)
    const def = ASSET_MAP.get(asset)
    if (!def || !this.allow(asset, fx)) return null
    const fd = fixtureDepth(fx)
    const half = fx.w / 2 + 3
    const solid = this.squeezeSolids(room)
    const spots: { p: Vec; rot: number; score: number }[] = []
    const dirOf = (lx: number, lz: number) => {
      const p = toWorld(fx, lx, lz)
      return { x: p.x - fx.x, y: p.y - fx.y }
    }
    // 放不放得下：在墙里、不压到实物；against：往某个方向挪 5cm 就出墙（= 贴着那面墙）
    const fits = (x: number, y: number, rot: number) => {
      const fp = footprint(asset, x, y, rot)
      return this.inside(fp, room) && !solid.some((o) => boxOverlaps(o, fp)) && this.canPlace(asset, x, y, rot)
    }
    const against = (x: number, y: number, rot: number, dir: Vec) => !this.inside(footprint(asset, x + dir.x * 5, y + dir.y * 5, rot), room)
    for (const s of [-1, 1]) {
      const side = dirOf(s, 0)
      const back = dirOf(0, -1)
      // 背面贴后墙（和马桶同向）/ 背面贴侧墙（转 90°）
      for (const [rot, hx, hz] of [
        [fx.rot, def.w / 2, def.d / 2],
        [rotFacingWall(side), def.d / 2, def.w / 2],
      ] as const) {
        for (const gap of [2, 5, 9, 14, 20, 26]) {
          const lx = s * (half + gap + hx)
          // 前后：从贴着后墙往前挪，最多挪到马桶前沿往里 12cm
          for (let lz = -fd / 2 + hz + 1; lz + hz <= fd / 2 - 12; lz += 4) {
            const p = toWorld(fx, lx, lz)
            const toBack = against(p.x, p.y, rot, back)
            const toSide = against(p.x, p.y, rot, side)
            if (!toBack && !toSide) continue
            // 转了 90° 的要贴侧墙；和马桶同向的要贴后墙
            if (rot === fx.rot ? !toBack : !toSide) continue
            if (!fits(p.x, p.y, rot)) continue
            spots.push({ p, rot, score: gap + (lz + fd / 2 - hz) * 0.4 + this.rand() * 4 })
          }
        }
      }
    }
    if (!spots.length) return null
    spots.sort((a, b) => a.score - b.score)
    const s = spots[0]
    return this.push(asset, s.p.x, s.p.y, s.rot)
  }

  /**
   * 马桶旁边贴着放不下时（马桶和浴缸、墙挨得太紧）：在房间里找一处贴墙、离马桶最近的位置，
   * 不放在马桶正前方（坐下、起身的地方），离马桶超过 80cm 就不放。
   */
  nearToilet(room: Room, fx: Fixture, asset: string): Furniture | null {
    const fd = fixtureDepth(fx)
    const body = fixtureBox(fx)
    // 马桶正前方：马桶宽 + 两边各 10、往前 70
    const pts = [-1, 1].flatMap((s) => [fd / 2, fd / 2 + 70].map((z) => toWorld(fx, s * (fx.w / 2 + 10), z)))
    const front = { x0: Math.min(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), x1: Math.max(...pts.map((p) => p.x)), y1: Math.max(...pts.map((p) => p.y)) }
    const gap = (p: Vec) => Math.hypot(Math.max(body.x0 - p.x, 0, p.x - body.x1), Math.max(body.y0 - p.y, 0, p.y - body.y1))
    const f = this.squeeze(room, asset, [front], (p) => gap(p) * 3)
    if (f && gap(f) > 80) {
      this.removeTree(f)
      return null
    }
    return f
  }

  /** 地上摆东西要让开的：禁放区（门窗前、落地窗前、楼梯口、设备本体和使用空间）+ 已摆的实体家具 */
  obstacles(room: Room) {
    return this.occ.floorBlockers(room)
  }

  /**
   * 「硬」障碍：设备本体、楼梯口 / 洞口 / 挑空栏杆留空区、已摆的实体家具（门前通道、设备使用空间可以占）。
   * extra：再加上哪些种类的禁放区（门扇开合范围…）
   */
  hardIn(room: Room, extra: ReadonlySet<ZoneKind>[] = []) {
    return [...this.occ.zoneBoxes(room, [HARD_ZONES, ...extra]), ...this.occ.solids(room)]
  }

  /** 在房间里找一块空地，离 target 越近越好；margin 是四周要留的走道 */
  free(room: Room, asset: string, rot: number, target: Vec, margin = 0, avoid: Box[] = []) {
    const obs = this.obstacles(room)
    const b = bbox(room.points)
    let best: Vec | null = null
    let bd = Infinity
    for (let x = b.x0; x <= b.x1; x += 10)
      for (let y = b.y0; y <= b.y1; y += 10) {
        const fp = footprint(asset, x, y, rot)
        const grown = { x0: fp.x0 - margin, y0: fp.y0 - margin, x1: fp.x1 + margin, y1: fp.y1 + margin }
        if (!this.inside(fp, room)) continue
        if (obs.some((o) => boxOverlaps(o, grown)) || avoid.some((o) => boxOverlaps(o, fp))) continue
        const d = dist({ x, y }, target)
        if (d < bd && this.canPlace(asset, x, y, rot)) {
          bd = d
          best = { x, y }
        }
      }
    return best
  }

  freePush(room: Room, asset: string, rot: number, target: Vec, margin = 0, flat = false): Furniture | null {
    return this.remember(this.freePushOnce(room, asset, rot, target, margin, flat), () => this.freePush(room, asset, rot, target, margin, flat))
  }

  /** 平铺在地上的薄东西（地毯、地垫、体重秤）：互相也不能压着，压着就是一张陷进另一张 */
  private rugBoxes() {
    return this.out.filter((f) => {
      const d = ASSET_MAP.get(f.asset)
      return !!d && !f.z && d.h <= 3 && !d.mount && !d.stick
    }).map((f) => footprint(f.asset, f.x, f.y, f.rot))
  }

  private freePushOnce(room: Room, asset: string, rot: number, target: Vec, margin = 0, flat = false) {
    asset = this.vary(asset, room)
    if (!this.allow(asset, target)) return null
    // 薄垫子不压地毯边，也不陷在毯面里
    const p = this.free(room, asset, rot, target, margin, flat ? this.rugBoxes() : [])
    // flat（可以被压在下面、不参与碰撞）只给真的扁平的东西：地毯、垫子；豆袋沙发、茶几这类立着的照样要挡住后来的家具
    return p ? this.push(asset, p.x, p.y, rot, flat && ASSET_MAP.get(asset)!.h <= 3) : null
  }

  /**
   * 壁挂空调：挂在墙上不占地，只避开门窗、不和别的家具碰撞。
   * 优先挂在外墙附近、离门远的墙上（冷暖风吹满整个房间）。
   */
  /** 全屋的空调是同一批装的：第一次挑定款式，之后都用它 */
  private acModel: string | null = null
  aircon(room: Room) {
    this.acModel ??= this.vary('aircon')
    const id = this.acModel
    const def = ASSET_MAP.get(id)!
    const door = firstDoorCenter(room, this.plan)
    // 贴墙候选只先避开已经挂上墙的东西（平面错开）；高度上的规则交给占用表：空调连同下方到 170 的空间不能碰到高家具（衣柜、高书柜、冰箱）、
    // 别的壁挂物、设备（吊柜、抽油烟机、楼梯），也不挂在设备上方
    const spec: PlaceSpec = { kind: 'ps', lengths: [def.w], depth: def.d, front: 0, far: door, centered: true }
    const f = placeCandidates(room, { ...this.plan, fixtures: this.mountedIn(room) }, spec).find((c) => this.canPlace(id, c.x, c.y, c.rot, undefined, { walls: true, room, inside: false, fixtureFree: true }))
    // 找不到空墙段就不挂（宁可这间没有空调，也不嵌进柜子里）
    if (f) this.push(id, f.x, f.y, f.rot, true)
  }

  /** 挂到墙上：只避开门窗和别的壁挂物，不和地上的家具冲突 */
  mount(room: Room, asset: string): Furniture | null {
    return this.remember(this.mountOnce(room, asset), () => this.mount(room, asset))
  }

  private mountOnce(room: Room, asset: string) {
    asset = this.vary(asset)
    const def = ASSET_MAP.get(asset)
    if (!def?.mount) return null
    // 已经挂上墙 / 贴在墙上的东西（贴附物：门边的磁吸挂钩、海报）
    const mounted = this.out.filter((o) => (ASSET_MAP.get(o.asset)?.mount || ASSET_MAP.get(o.asset)?.stick) && pointInPolygon(o, room.points)).map(asFixture)
    const spec: PlaceSpec = { kind: 'ps', lengths: [def.w], depth: def.d, front: 0, centered: this.rand() < 0.5 }
    const c = placeCandidates(room, { ...this.plan, fixtures: mounted }, spec)
    // 不压到下面的高家具、台面上的东西和设备（吊柜、内置收纳…）
    const f = this.pickMount(room, c, asset, 4)
    if (f && !this.allow(asset, f)) return null
    return f ? this.push(asset, f.x, f.y, f.rot, true) : null
  }

  /** 壁挂物的候选里挑一个（同 pickClear）；有门的（调料柜）先挑门打得开的位置：不顶着油烟机、旁边的墙 */
  private pickMount(room: Room, c: Fixture[], asset: string, k: number) {
    const def = ASSET_MAP.get(asset)!
    if (!def.openable || def.mount === undefined) return this.pickClear(c, asset, k)
    const [lo, hi] = [def.mount, def.mount + def.h]
    const near = [...this.occ.fixtureBlocks.map(([b, a0, a1]) => ({ b, a0, a1 })), ...this.occ.bodies().map((o) => ({ b: o.box, a0: o.lo, a1: o.hi }))].filter((o) => Math.min(hi, o.a1) - Math.max(lo, o.a0) > 1)
    const opens = (p: Fixture) => {
      const z = openZone(asset, p)
      return !z || (this.inside(z, room) && !near.some((o) => boxesOverlap(o.b, z)))
    }
    return this.pickClear(c.filter(opens), asset, k) ?? this.pickClear(c, asset, k)
  }

  /** 房间里能摆东西的家具 */
  surfacesIn(room: Room) {
    return this.out.filter((o) => {
      const d = ASSET_MAP.get(o.asset)
      return !!d && !d.prop && (!!d.surface || !!d.surfaces?.length) && d.h > 5 && pointInPolygon(o, room.points)
    })
  }

  /** 把摆件随机放到房间里的某个台面 / 层板上，放不下就算了 */
  scatter(room: Room, assets: AssetMeta[], n: number) {
    const parents = this.surfacesIn(room)
    if (!parents.length || !assets.length) return
    const pool = [...assets]
    for (let k = 0; k < n && pool.length; k++) {
      const a = pool.splice(Math.floor(this.rand() * pool.length), 1)[0]
      for (let t = 0; t < 8; t++) {
        const parent = this.pick(parents)
        const pd = ASSET_MAP.get(parent.asset)!
        // 高处（> 140，书柜顶、吊柜）只放书、绿植、收纳盒、装饰品，不放耳机、手柄、电器之类
        const high = (y: number) => (parent.z ?? 0) + y > 140
        const okHigh = hasTag(a, 'high-ok')
        // 床面只放玩偶、书、手机这类随手放的软东西，不放棋牌、电器、整套的书（细则见 onLevelAs）；漫画全套只放柜架
        const fine = (i: number | undefined) => (bedOk(a) || !isSleepLevel(pd, i)) && (!hasTag(a, 'shelf-only') || shelfOnlyOk(pd, i))
        const levels = [...(pd.surface && (okHigh || !high(pd.surface)) ? [undefined] : []), ...(pd.surfaces ?? []).flatMap((l, i) => ((okHigh || !high(l.y)) && !(l.inside && !l.glass) ? [i] : []))].filter(fine)
        if (!levels.length) continue
        const lv = this.pick(levels)
        if (this.onLevel(parent, a.id, (this.rand() - 0.5) * 0.7, (this.rand() - 0.5) * 0.6, Math.round((this.rand() - 0.5) * 40), lv)) break
      }
    }
  }

  /**
   * 换款：经常出现的东西每次都挑同一细分类型（type）里的不同造型，优先当前房间的风格。
   * 只在尺寸几乎一样的款之间换，所以按尺寸挑好的规格（单人床 / 双人床、110 / 140 书桌）不会被换掉。
   */
  vary(asset: string, room?: Room) {
    const def = ASSET_MAP.get(asset)
    if (!def?.type) return asset
    // 阳台、露台上的坐具桌子只在户外款里换：屋里的布艺单椅不搬出去
    const patio = room?.kind === 'balcony' && hasTag(def, 'seat', 'table')
    if (LAMP_TYPES[def.type]) return this.lampPick(def.type)
    const own = this.ownShape(def, patio)
    if (own) return own
    // 同一细分类型里「同一尺寸、不同造型」的各款（宽深差在 10% 以内；尺寸规格不同的——床、书桌、餐桌的大小——不算）
    let sib = siblings.get(asset)
    if (!sib) {
      const near = (a: number, b: number) => Math.abs(a - b) <= b * 0.1 + 2
      sib = ASSETS.filter(
        (a) => a.type === def.type && a.form === def.form && !!a.mount === !!def.mount && !!a.prop === !!def.prop && !!a.stick === !!def.stick && near(a.w, def.w) && near(a.d, def.d) && Math.abs(a.h - def.h) <= def.h * 0.35 + 5,
      )
      siblings.set(asset, sib)
    }
    // 只在常换款的细分类型上换（见 VARY_TYPES / ALWAYS_VARY）
    if (sib.length < 2 || !(ALWAYS_VARY.has(def.type) || (VARY_TYPES.has(def.type) && def.sizeLabel === '标准'))) return asset
    if (patio) sib = sib.filter((a) => a.id === asset || a.category === 'outdoor')
    const styled = sib.filter((a) => a.styles?.includes(this.style))
    return this.pick(styled.length && this.rand() < 0.75 ? styled : sib).id
  }

  /**
   * 风格专属造型（见 SHAPE_STYLES）：默认款（sofa2、bed-double、dining-table、tv-board、wardrobe、desk…）在当前风格下没有原生配色、
   * 只能套派生配色时，八成换成同一细分类型、尺寸相当、带这个风格原生配色的落地家具。
   * 床按宽度分档（单人 / 双人不混），其余宽、深各差 25% 以内；高度在默认款的 0.7 倍到 1.6 倍 + 10 之间（架子床、华盖床这类不换进来）。
   * 其余风格（HALF_SHAPE_STYLES）的默认款本来就有原生配色，四成换成这个风格的代表造型（见 signature），占地不比默认款大出两成。
   * 只有换款候选不为空时才消耗随机数，别的风格的布置结果不受影响。
   */
  private ownShape(def: AssetMeta, patio = false): string | null {
    const st = this.style
    // 牌桌 / 棋桌按用途点名摆（自动麻将桌的牌做在模型里，手积麻将桌、折叠麻将桌另摆牌）：不和别的桌子互换造型
    const half = HALF_SHAPE_STYLES.has(st)
    if (!(half || SHAPE_STYLES.has(st)) || def.prop || def.mount || def.stick || (half ? stylesOf(def).size < 5 : isNativeTo(def, st)) || hasTag(def, 'game-table')) return null
    const key = `${def.id}|${st}`
    let pool = shapePools.get(key)
    if (!pool) {
      pool = ASSETS.filter((a) => sameShapeSlot(def, a) && (half ? signature(a, st) && a.w * a.d <= def.w * def.d * 1.2 : isNativeTo(a, st)))
      // 专属造型（只属于少数几个风格的）权重三倍：不然会被「九种风格都有配色」的通用柜子稀释掉
      pool = pool.flatMap((a) => (signature(a, st) ? [a, a, a] : [a]))
      shapePools.set(key, pool)
    }
    if (patio) pool = pool.filter((a) => a.category === 'outdoor')
    if (!pool.length || this.rand() >= (half ? 0.4 : 0.8)) return null
    return this.pick(pool).id
  }

  /** 客厅茶几边的休闲座：专属造型风格摆一把同风格的单人椅（面朝茶几），其余风格是豆袋沙发 */
  loungeSeat(room: Room, tableAt: Vec, side: Vec) {
    const st = this.style
    const chairs = SHAPE_STYLES.has(st) ? this.find('armchair', (a) => isNativeTo(a, st) && !a.prop && !a.mount && !a.fixture && Math.max(a.w, a.d) <= 100) : []
    if (!chairs.length) return this.freePush(room, 'beanbag', 0, add(tableAt, mul(side, 110)), 5)
    const id = this.pick(chairs).id
    const at = add(tableAt, mul(side, 95))
    // 面朝茶几：四个朝向里挑正面最对着茶几的
    const want = mul(side, -1)
    const rot = [0, 90, 180, 270].reduce((b, r) => (dot(frontDir(r), want) > dot(frontDir(b), want) ? r : b), 0)
    return this.freePush(room, id, rot, at, 5)
  }

  /**
   * 灯具换款：从同一细分类型（书桌灯还可以用台灯）里均匀地挑，85% 挑当前房间风格的款。
   * 不按尺寸限制换款（各风格的灯高矮胖瘦差别大），只去掉占地太大的（弧形钓鱼灯）；放不下由调用方换一款再试。
   */
  lampPick(type: Tag) {
    const spec = LAMP_TYPES[type]!
    let pool = lampPools.get(type)
    if (!pool) {
      pool = ASSETS.filter((a) => !!a.type && spec.pool.includes(a.type) && !a.fixture && Math.max(a.w, a.d) <= spec.maxSide)
      lampPools.set(type, pool)
    }
    const styled = pool.filter((a) => a.styles?.includes(this.style))
    const r = this.rand()
    return this.pick(styled.length && r < 0.85 ? styled : pool).id
  }

  /** 房间里要让开的高处障碍：设备（造作收纳、厨房吊柜）和高过壁灯的家具 */
  private tallBoxes(room: Room) {
    return [
      ...this.plan.fixtures.filter((f) => pointInPolygon(f, room.points)).map(fixtureBox),
      ...this.out
        .filter((o) => !o.z && pointInPolygon(o, room.points))
        .filter((o) => {
          const d = ASSET_MAP.get(o.asset)
          return !!d && !d.mount && !d.stick && d.h > 130
        })
        .map((o) => footprint(o.asset, o.x, o.y, o.rot)),
    ]
  }

  /** 床头两侧各一盏壁灯（同一款）；挂不上就算了 */
  bedSconces(room: Room, bed: Furniture) {
    const def = ASSET_MAP.get(bed.asset)
    if (!def) return
    const id = this.lampPick('wall-lamp')
    const lamp = ASSET_MAP.get(id)!
    const fd = frontDir(bed.rot)
    const side = { x: fd.y, y: -fd.x }
    const head = add({ x: bed.x, y: bed.y }, mul(fd, -def.d / 2))
    const extra = this.tallBoxes(room)
    for (const s of [-1, 1]) {
      const l = this.mountAvoiding(room, id, extra, add(head, mul(side, s * (def.w / 2 + lamp.w / 2 + 12))), 45)
      // 壁灯跟着床：床被挪走时一起拿掉
      if (l) this.groupOf.set(l.id, bed.id)
    }
  }

  /** 一定要摆上的小东西：先找台面 / 层板，摆不上就靠墙放地上 */
  must(room: Room, asset: string) {
    asset = this.vary(asset)
    const def = ASSET_MAP.get(asset)
    if (!def) return null
    for (let k = 0; k < 6; k++) {
      const before = this.out.length
      this.scatter(room, [def], 1)
      if (this.out.length > before) return this.out[this.out.length - 1]
    }
    return this.wall(room, asset) ?? this.freePush(room, asset, 0, centroid(room.points))
  }

  /**
   * 挂在设备正上方的墙上（设备背面贴的那面墙）：lx 为沿设备宽度方向的偏移。
   * 和已经挂上的东西重叠就不挂。
   */
  mountAbove(fx: Fixture, asset: string, lx = 0) {
    asset = this.vary(asset)
    const def = ASSET_MAP.get(asset)
    if (!def?.mount) return null
    const fd = fixtureDepth(fx)
    // 设备背面在墙上；对面式厨房的背面是食器棚，同样贴墙
    const p = toWorld(fx, lx, -fd / 2 + def.d / 2)
    // 不和已经挂上的东西重叠；比设备宽的搁板不能伸进旁边的墙里；也不能撞上吊柜、抽油烟机、旁边的高家具
    const room = this.plan.rooms.find((r) => pointInPolygon(p, r.points))
    if (!room || !this.canPlace(asset, p.x, p.y, fx.rot, undefined, { walls: true, room })) return null
    if (!this.allow(asset, p)) return null
    return this.push(asset, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, fx.rot, true)
  }

  /** 厨房台面上方：开放搁板 / 带挂杆的搁板 / 吊柜（壁挂式厨房避开灶台上方的抽油烟机） */
  kitchenWall(fx: Fixture) {
    const w = fx.w
    // 可挂的区段：壁挂式去掉灶台上方（抽油烟机 60 宽 + 两侧各留 5）；对面式背面食器棚整段
    const hob = w / 2 - 48
    const spans: [number, number][] = fx.variant === 'facing' ? [[-w / 2, w / 2]] : [[-w / 2, hob - 35]]
    const r = this.rand()
    const kind = r < 0.45 ? 'ws-kitchen-shelf' : r < 0.65 ? 'ws-kitchen-rail' : r < 0.9 ? 'ws-kitchen-cab' : null
    if (!kind) return
    for (const [a, b] of spans) {
      const len = b - a
      const fits = [...new Set(seriesIds(`${kind}-60`).concat(seriesIds(`${kind}2-60`)))].map((id) => ASSET_MAP.get(id)!).filter((d) => d.w <= len - 4).sort((x, y) => y.w - x.w)
      if (!fits.length) continue
      // 吊柜尽量占满；搁板随机挑一款
      const d = kind === 'ws-kitchen-cab' ? fits[0] : this.pick(fits.slice(0, 3))
      const shelf = this.mountAbove(fx, d.id, (a + b) / 2 + (this.rand() - 0.5) * Math.max(0, len - d.w - 4))
      // 搁板上摆调料瓶、罐子、杯子、小绿植
      if (shelf && d.surface) {
        const props = this.find('kitchen-shelf-ok', (a) => !!a.prop && a.h < 26 && a.w < d.w / 2 && !a.form?.includes('hanging'))
        const n = 1 + Math.floor(this.rand() * 3 * this.clutter + this.rand())
        for (const a of this.shuffle(props).slice(0, n)) for (let t = 0; t < 4; t++) if (this.onLevel(shelf, a.id, (this.rand() - 0.5) * 0.8, 0, 0, d.surfaces?.length && this.rand() < 0.5 ? 0 : undefined)) break
      }
    }
  }

  /** 马桶正上方：搁板或吊柜，放卷纸备用、芳香剂、小绿植 */
  toiletWall(fx: Fixture) {
    const room = this.plan.rooms.find((r) => pointInPolygon(fx, r.points))
    if (!room) return
    // 日式独立厕所大多装了吊戸棚 / 搁板（放备用卷纸、生理用品）；别的地区、三件套卫浴里少一些
    const jp = this.region === 'jp' && room.kind === 'toilet'
    if (this.rand() > (jp ? 0.88 : room.kind === 'toilet' ? 0.45 : 0.3)) return
    const cabinet = this.rand() < (jp ? 0.8 : 0.5)
    // 吊柜：能放下的最宽一款优先（吊戸棚 75 → 60 / 旧款 60 → 窄款 45）；搁板：双层 / 单层随机
    const ids = cabinet
      ? ['wet-toilet-upper-cab-75', this.rand() < 0.7 ? 'wet-toilet-upper-cab-60' : 'ws-toilet-cab', 'wet-toilet-wall-cabinet']
      : this.shuffle(['ws-toilet-shelf', 'ws-toilet-shelf-1'])
    let shelf: Furniture | null = null
    for (const id of ids) if ((shelf = this.overToilet(room, fx, id))) break
    const d = shelf && ASSET_MAP.get(shelf.asset)
    if (!shelf || !d) return
    // 外面看得见的层（开放搁板、吊柜底下的开放格）：先放一卷 / 一叠备用卷纸，再放一两件芳香剂、小绿植、纸巾盒
    const levels = [...(d.surface ? [undefined] : []), ...(d.surfaces ?? []).flatMap((l, i) => (l.inside ? [] : [i]))]
    if (!levels.length) return
    const visible = (a: AssetMeta) => !!a.prop && !a.mount && a.form !== 'hanging'
    const rolls = this.find('toilet-paper', (a) => visible(a) && a.h < 36 && Math.max(a.w, a.d) < 25)
    const deco = this.find('toilet-shelf-ok', (a) => visible(a) && a.h < 20 && a.w < 22 && !hasTag(a, 'toilet-paper', 'humidifier', 'appliance'))
    const put = (a: AssetMeta) => {
      for (let t = 0; t < 6; t++) if (this.onLevel(shelf!, a.id, (this.rand() - 0.5) * 0.7, 0, 0, this.pick(levels))) return true
      return false
    }
    if (rolls.length && this.rand() < 0.85) for (const a of this.shuffle(rolls).slice(0, 3)) if (put(a)) break
    for (const a of this.shuffle(deco).slice(0, Math.floor(this.rand() * 3))) put(a)
  }

  /**
   * 马桶上方的墙上挂吊柜 / 搁板：先试马桶背后那面墙（水箱上方），挂不上（窗、门、旁边的高家具）再试左右侧墙（窄厕所）。
   * 不碰窗和门洞两侧、门扇开合范围、别的壁挂物和设备；不伸出墙外。
   */
  overToilet(room: Room, fx: Fixture, asset: string): Furniture | null {
    const def = ASSET_MAP.get(asset)
    if (!def?.mount || !this.allow(asset, fx)) return null
    const fd = fixtureDepth(fx)
    const swing = this.occ.zoneBoxes(room, [SWING_ZONES])
    const ok = (p: Vec, rot: number) =>
      this.canPlace(asset, p.x, p.y, rot, undefined, { walls: true, room, openings: 5 }) && !swing.some((z) => boxesOverlap(footprint(asset, p.x, p.y, rot), z))
    const at = (p: Vec, rot: number) => this.push(asset, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, rot, true)
    const back = toWorld(fx, 0, -fd / 2 + def.d / 2)
    if (ok(back, fx.rot)) return at(back, fx.rot)
    // 侧墙：沿马桶前后方向挂在水箱 / 座圈上方，背面往侧墙推到贴墙为止
    for (const s of this.shuffle([-1, 1])) {
      const o = toWorld(fx, s, 0)
      const side = { x: o.x - fx.x, y: o.y - fx.y }
      const rot = rotFacingWall(side)
      const lz = -fd / 2 + def.w / 2 + 2
      // 侧墙离马桶不超过 45：再远就不算「马桶上方」了
      let p: Vec | null = null
      let wall = false
      for (let k = fx.w / 2; k <= fx.w / 2 + 45; k += 1) {
        const q = toWorld(fx, s * (k + def.d / 2), lz)
        if (!this.inside(footprint(asset, q.x, q.y, rot), room)) {
          wall = true
          break
        }
        p = q
      }
      if (p && wall && ok(p, rot)) return at(p, rot)
    }
    return null
  }

  /** 摆一件东西到固定设备的台面上（厨房台面、洗面台、洗衣机顶、马桶水箱盖） */
  onFixture(fx: Fixture, asset: string, lx: number, lz: number, top?: number) {
    asset = this.vary(asset)
    const def = ASSET_MAP.get(asset)
    const z = top ?? fixtureTop(fx)
    if (!def || z === null) return null
    const p = toWorld(fx, lx, lz)
    if (!this.allow(asset, p, fx.id)) return null
    const f: Furniture = { id: uid('u'), asset, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, rot: fx.rot, color: this.colorFor(def), z }
    // 指定了高度（对面式厨房的背面食器棚）也要整块落在那一层上：不压到灶台、不悬在台面外
    if (!fitsOnFixture(fx, asset, f.x, f.y, f.rot, top)) return null
    // 设备靠着的墙有一段更厚（隔壁一头是房间、一头是室外）：台面后沿有一截陷在墙里，那里摆不下
    const room = this.plan.rooms.find((r) => spotInRoom(fx, r.points))
    if (room && !this.inside(furnitureBox(asset, f.x, f.y, f.rot), room)) return null
    // 不和台面上已有的东西重叠、不顶到墙上挂的东西
    if (!this.canPlace(asset, f.x, f.y, f.rot, z, { parent: fx.id })) return null
    this.out.push(f)
    this.flat.add(f.id)
    this.parentOf.set(f.id, fx.id)
    return f
  }

  /**
   * 厨房台面：烹饪用具优先摆这里。靠墙一排，避开水槽和炉灶；对面式厨房的大件家电放背面食器棚上。
   * 爱料理的人家摆得多，极简的摆得少。
   */
  kitchenDress(fx: Fixture, only?: Sel[]) {
    const cooks = this.household?.members.some((m) => m.interests.includes('cooking')) ?? false
    const coffee = this.household?.members.some((m) => m.interests.includes('coffee')) ?? false
    const want: Sel[] = [
      'rice-cooker',
      'electric-kettle',
      'cutting-board',
      'knife-block',
      'toaster',
      'microwave',
      'dish-rack',
      'spice',
      ...(cooks ? (['air-fryer', 'pressure-cooker', 'stand-mixer', 'oil-bottle', 'paper-towel'] as const) : []),
      ...(coffee ? (['coffee-gear'] as const) : []),
    ]
    // 中式 / 欧美厨房微波炉很常见：排到前面
    if (this.region !== 'jp') want.splice(2, 0, ...want.splice(5, 1))
    const n = only ? only.length : Math.round((cooks ? 7 : 4) * this.clutter)
    let placed = 0
    for (const sel of only ?? want) {
      if (placed >= n) break
      const cand = this.find(sel, (a) => !!a.prop && a.form !== 'hanging')
      if (!cand.length) continue
      if (this.kitchenPut(fx, this.pick(cand))) placed++
    }
  }

  /** 一件东西放到厨房台面上：避开水槽和炉灶，砧板放在两者之间 */
  private kitchenPut(fx: Fixture, a: AssetMeta): boolean {
    const w = fx.w
    const facing = fx.variant === 'facing'
    const d = facing ? 200 : 65
    const { sink: sx, hob: bx } = kitchenSlots(fx)
    const blocked: [number, number][] = [
      [sx - 30, sx + 30],
      [bx - 28, bx + 28],
    ]
    // 大件家电（> 30cm 宽）在对面式厨房里放背面柜上
    const back = facing && a.w > 30
    const top = back ? 92 : 88
    const z0 = back ? -d / 2 : facing ? d / 2 - 65 : -d / 2
    const lz = z0 + a.d / 2 + 2
    const xs: number[] = []
    for (let x = -w / 2 + a.w / 2 + 2; x <= w / 2 - a.w / 2 - 2; x += 5) xs.push(x)
    const ok = xs.filter((x) => back || !blocked.some(([lo, hi]) => x + a.w / 2 > lo && x - a.w / 2 < hi))
    // 砧板放在水槽和炉灶之间
    const pref = hasTag(a, 'cutting-board') ? ok.sort((p, q) => Math.abs(p - (sx + bx) / 2) - Math.abs(q - (sx + bx) / 2)) : ok.sort(() => this.rand() - 0.5)
    for (const x of pref.slice(0, 12)) if (this.onFixture(fx, a.id, x, lz, top)) return true
    return false
  }

  // ---------- 浴室 / 洗面所的补充布置（转角架进墙角、浴缸盖、门外地垫、毛巾挂钩） ----------

  /** 盒子当作一件不占使用空间的设备（壁挂物避让用） */
  private boxFixture(b: Box): Fixture {
    return { id: uid('b'), kind: 'ps', x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, d: b.y1 - b.y0, rot: 0 }
  }

  /** 房间里已挂的壁挂物 + 额外要避开的盒子（淋浴） */
  private mountedIn(room: Room, extra: Box[] = []) {
    const mounted = this.out.filter((o) => (ASSET_MAP.get(o.asset)?.mount || ASSET_MAP.get(o.asset)?.stick) && pointInPolygon(o, room.points)).map(asFixture)
    return [...mounted, ...extra.map((b) => this.boxFixture(b))]
  }

  /** 挂到墙上（同 mount），但避开额外的盒子；near 给了就挂在那附近 */
  mountAvoiding(room: Room, asset: string, extra: Box[], near?: Vec, nearMax = 150): Furniture | null {
    return this.remember(this.mountAvoidingOnce(room, asset, extra, near, nearMax), () => this.mountAvoiding(room, asset, extra, near, nearMax))
  }

  private mountAvoidingOnce(room: Room, asset: string, extra: Box[], near?: Vec, nearMax = 150) {
    const def = ASSET_MAP.get(asset)
    if (!def?.mount) return null
    // placeCandidates 不处理 20 以下的长度：小挂钩按 20 找位置，中心不变
    const spec: PlaceSpec = { kind: 'ps', lengths: [Math.max(20, def.w)], depth: def.d, front: 0, centered: !near && this.rand() < 0.5, ...(near ? { near, nearMax } : {}) }
    const c = placeCandidates(room, { ...this.plan, fixtures: this.mountedIn(room, extra) }, spec)
    const f = this.pickMount(room, c, asset, near ? 2 : 4)
    if (!f || !this.allow(asset, f)) return null
    return this.push(asset, f.x, f.y, f.rot, true)
  }

  /**
   * 浴室墙上的收纳：约六成放转角架（bathCorner），两成多放普通壁挂置物架（直排篮、玻璃板 + 毛巾杆、壁龛感搁板、挂篮），
   * 其余时候不放——东西少的住户（clutter < 1.1）就空着，东西多的退回普通置物架。转角架放不进墙角也退回普通置物架。
   */
  bathStorage(room: Room) {
    const r = this.rand()
    if (r < 0.6 && this.bathCorner(room)) return
    if (r >= 0.85 && this.clutter < 1.1) return
    const cand = this.find('bath-wall-shelf')
    if (cand.length) this.mountAvoiding(room, this.styledPick(cand).id, showerBoxes(this.plan, room))
  }

  /** 在各款里均匀挑一款，七成偏向当前风格（款式本身的 styles 含当前风格的）；不能为空 */
  private styledPick(cand: AssetMeta[]) {
    return this.pick(this.styledPool(cand))
  }

  /** 七成的概率只留下带当前风格的款（一款都没有就全留） */
  private styledPool(cand: AssetMeta[]) {
    const styled = cand.filter((a) => a.styles?.includes(this.style))
    return styled.length && this.rand() < 0.7 ? styled : cand
  }

  /**
   * 浴室转角架（直角在局部左后）：从细分类型 bath-corner-shelf 的所有款式里挑（三角、扇形、圆角三角、L 形、靠角矩形、深篮、吸盘、
   * 带毛巾杆 / 挂钩、伸缩杆落地款），放进房间的阳角里，背面和左侧各贴一面墙（L 形两臂各贴一面，矩形款背贴墙、左端顶到侧墙）。
   * 壁挂款避开门窗前方、淋浴、已挂的东西、洗面台 / 马桶上方；浴缸上方的墙角排在洗身区墙角之后。
   * 伸缩杆款落地顶到天花板：墙角不能压到任何设备（含浴缸内部）、淋浴、门前通道、已挂的东西和已摆的家具，优先浴缸外侧的墙角。
   * 这一款放不进就换别的款再试两次，都不行返回 null（由调用方改放普通置物架）。
   */
  bathCorner(room: Room) {
    const all = ASSETS.filter((a) => a.type === 'bath-corner-shelf')
    if (!all.length) return null
    const shower = showerBoxes(this.plan, room)
    // 门窗前（含腰窗）、楼梯口
    const guards = this.occ.zoneBoxes(room, [OPENING_ZONES, STAIR_ZONES], { windows: true })
    const fixtures = this.plan.fixtures.filter((f) => pointInPolygon(f, room.points))
    const mounted = this.mountedIn(room).map(fixtureBox)
    const tubs = fixtures.filter((f) => f.kind === 'bathtub').map(fixtureBox)
    const tried = new Set<string>()
    for (let k = 0; k < 3; k++) {
      const pool = all.filter((a) => !tried.has(a.id))
      if (!pool.length) break
      const def = this.styledPick(pool)
      tried.add(def.id)
      const base = cornerSpots(this.plan, room, def.w, def.d)
        .filter((s) => this.inside(s.box, room))
        .filter((s) => ![...shower, ...guards, ...mounted].some((b) => boxOverlaps(b, s.box)))
      let spots: { s: (typeof base)[number]; score: number }[]
      if (def.mount) {
        // 浴缸上方的墙角可以挂，但整个架子要高过浴缸边沿（淋浴房的玻璃隔断更高），不能有一层伸进浴缸里
        const over = (f: Fixture) => f.kind === 'bathtub' && (def.mount ?? 0) >= Math.max(...fixtureSpans(f).map(([, , hi]) => hi)) + 2
        spots = base
          .filter((s) => !fixtures.some((f) => !over(f) && boxOverlaps(fixtureBox(f), s.box)) && this.canPlace(def.id, s.x, s.y, s.rot))
          .map((s) => ({ s, score: (tubs.some((b) => boxOverlaps(b, s.box)) ? 10 : 0) + this.rand() }))
      } else {
        // 落地的伸缩杆：整块占地都要空着（设备、浴缸、已摆的落地家具都不能压），靠着浴缸外侧的墙角优先
        const solid = this.occ.solids(room)
        const near = (b: Box) => tubs.some((t) => b.x0 < t.x1 + 15 && b.x1 > t.x0 - 15 && b.y0 < t.y1 + 15 && b.y1 > t.y0 - 15)
        spots = base
          .filter((s) => ![...fixtures.map(fixtureBox), ...solid].some((b) => boxOverlaps(b, s.box)) && this.canPlace(def.id, s.x, s.y, s.rot))
          .map((s) => ({ s, score: (near(s.box) ? 0 : 5) + this.rand() }))
      }
      spots.sort((a, b) => a.score - b.score)
      const best = spots[0]?.s
      if (best && this.allow(def.id, best)) return this.push(def.id, best.x, best.y, best.rot, !!def.mount)
    }
    return null
  }

  /**
   * 横跨摆到浴缸边沿上，位置和手动摆放的吸附一致（tubTop.tubTopPose）：横向居中，lx 为沿浴缸长边的目标位置（夹到两端之间、靠近端头就顶到端头），
   * lrot 为想要的相对浴缸的转角（放不下时换和浴缸平行 / 垂直的另一种）
   */
  onTub(tub: Fixture, asset: string, lx: number, lrot = 0) {
    const def = ASSET_MAP.get(asset)
    const s = def ? tubTopPose(tub, asset, toWorld(tub, lx, 0), tub.rot + lrot) : null
    if (!def || !s) return null
    const f: Furniture = { id: uid('u'), asset: s.asset, x: s.x, y: s.y, rot: s.rot, color: this.colorFor(def), z: s.z }
    if (!this.canPlace(s.asset, f.x, f.y, f.rot, s.z, { parent: tub.id })) return null
    this.out.push(f)
    this.flat.add(f.id)
    this.parentOf.set(f.id, tub.id)
    return f
  }

  /**
   * 浴缸盖：约四成盖着（卷帘 / 组合板，按浴缸尺寸挑规格），三成多卷起或叠好放在浴缸一端（离淋浴远的那端），其余不放。
   */
  bathLid(tub: Fixture) {
    // 浴缸盖是日式浴缸（保温）才有的；淋浴房没有浴缸
    if (tub.shower || this.region !== 'jp') return
    const d = tub.d ?? 75
    const r = this.rand()
    const size = lidSizeFor(tub.w, d)
    if (r < 0.4 && size) {
      const id = `bx-lid-${this.rand() < 0.55 ? 'roll' : 'panel'}-${size.w}x${size.d}`
      if (ASSET_MAP.has(id) && this.onTub(tub, id, 0)) return
    }
    if (r < 0.78) {
      // 淋浴在哪一侧：放在另一端
      const s = showerSpot(this.plan, tub)
      const a = (tub.rot * Math.PI) / 180
      const side = s ? Math.sign((s.p.x - tub.x) * Math.cos(a) + (s.p.y - tub.y) * Math.sin(a)) || 1 : 1
      const end = s?.mode === 'over' ? side : -side
      const opts = ['wet-bath-lid-rolled', 'bx-lid-rolled-60', 'bx-lid-zigzag', 'wet-bath-lid-folded']
      // 目标点给到浴缸外，tubTopPose 夹到这一端（端头留 1cm）
      for (const id of opts.sort(() => this.rand() - 0.5)) if (ASSET_MAP.has(id) && this.onTub(tub, id, end * tub.w, 90)) return
    }
  }

  /** 挂到挂钩层上：挂点吸附同手动摆放（snapToHook），z = 挂钩层高度 */
  hangOn(parent: Furniture, asset: string) {
    const pd = ASSET_MAP.get(parent.asset)
    const def = ASSET_MAP.get(asset)
    const hooks = (pd?.surfaces ?? []).filter((l) => l.kind === 'hook' && l.shape?.length)
    if (!pd || !def || !hooks.length) return null
    // 每一层的每个钩子；衣帽架这类钩子在框架里面的，两头的钩子挂不了宽衣服（会穿过边柱）
    const framed = isWallOwner(parent.asset) && !pd.mount
    const spots = hooks.flatMap((lv) => lv.shape!.map((poly) => ({ lv, poly }))).filter(({ poly }) => !framed || Math.abs(poly.reduce((s, q) => s + q[0], 0) / poly.length) + def.w / 2 <= pd.w / 2 - 3)
    // 随机挑的那个钩子挂不下（毛巾垂到下面的东西上、横着伸进墙角），就换别的钩子
    for (const { lv, poly } of this.shuffle(spots)) {
      const cx = poly.reduce((s, q) => s + q[0], 0) / poly.length
      const cz = poly.reduce((s, q) => s + q[1], 0) / poly.length
      const s = snapToHook({ ...parent, wall: isWallOwner(parent.asset) }, poly, toWorld(parent, cx, cz))
      const z = (parent.z ?? 0) + lv.y
      // 比钩子下面的净空还长：下摆会穿过衣帽架的伞圈、底座
      if (def.h > (lv.h ?? Infinity)) continue
      if (!this.hangFits(asset, s.x, s.y, s.rot, z, parent.id)) continue
      const f: Furniture = { id: uid('u'), asset, x: s.x, y: s.y, rot: s.rot, color: this.colorFor(def), z }
      this.out.push(f)
      this.flat.add(f.id)
      this.parentOf.set(f.id, parent.id)
      return f
    }
    return null
  }

  /**
   * 挂起的东西（毛巾、袋子、衣服）垂下来的范围：不碰到下面的家具、台面上的东西、设备、窗帘，也不横着穿进墙里。
   * parentId（挂在谁身上）不算，可以是家具也可以是设备（壁内收纳的挂衣杆）。规则见 Occupancy.canPlace 的挂件一条。
   */
  hangFits(asset: string, x: number, y: number, rot: number, z: number, parentId: string) {
    const room = this.plan.rooms.find((r) => pointInPolygon({ x, y }, r.points))
    return this.canPlace(asset, x, y, rot, z, { parent: parentId, hang: true, room })
  }

  /**
   * 扁平的小东西（体重秤、地垫）放在设备正前方的两侧：门的开合范围、设备前方的活动空间都可以踩，
   * 只避开真正立着的东西（家具、设备本体）和已经铺着的垫子。放下之后算实物：后来的脏衣篮之类不能压在上面。
   */
  flatNear(room: Room, asset: string, near: Fixture[]) {
    const def = ASSET_MAP.get(asset)
    if (!def) return null
    const solid = [...this.hardIn(room), ...this.rugBoxes()]
    for (const fx of this.shuffle(near)) {
      const side = this.rand() < 0.5 ? 1 : -1
      // 先贴着两侧，不行往前、往外挪（正前方铺着浴室地垫时）
      for (const dz of [6, 0, 20, 40, 60])
        for (const k of [1, -1, 0, 2, -2]) {
          const p = toWorld(fx, (side * k * (fx.w - def.w)) / 2, fixtureDepth(fx) / 2 + def.d / 2 + dz)
          const fp = footprint(asset, p.x, p.y, fx.rot)
          if (!this.inside(fp, room) || solid.some((o) => boxOverlaps(o, fp)) || !this.canPlace(asset, p.x, p.y, fx.rot)) continue
          return this.push(asset, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, fx.rot)
        }
    }
    // 旁边都放不下：整间找一块空地
    const b = bbox(room.points)
    const at = near[0] ?? centroid(room.points)
    let best: Vec | null = null
    for (let x = b.x0 + def.w / 2; x < b.x1; x += 5)
      for (let y = b.y0 + def.d / 2; y < b.y1; y += 5) {
        const p = { x: Math.round(x), y: Math.round(y) }
        const fp = footprint(asset, p.x, p.y, 0)
        if ((best && dist(p, at) >= dist(best, at)) || !this.inside(fp, room) || solid.some((o) => boxOverlaps(o, fp)) || !this.canPlace(asset, p.x, p.y, 0)) continue
        best = p
      }
    return best && this.push(asset, best.x, best.y, 0)
  }

  /**
   * 电脑工位（见 workstation.ts）：台式主机全部收走、按想要主机的房间重新分到书桌座位上（每人最多一台），
   * 有主机就一定配显示器（单 / 双 / 三屏、竖屏、横竖组合，按职业兴趣挑、桌宽不够减屏），主机放桌上一侧或桌下；
   * 其余办公椅、电竞椅前的桌子补笔记本或主机；夹式 / 条形摄像头夹到显示器、电视的顶边。
   */
  computersForChairs() {
    workstations({ d: this, plan: this.plan, rand: this.rand, household: this.household })
  }

  /** 挂到某件家具的挂钩层上、沿杆的 lx 位置（局部坐标） */
  hangAt(parent: Furniture, asset: string, lx: number) {
    const pd = ASSET_MAP.get(parent.asset)
    const def = ASSET_MAP.get(asset)
    const lv = pd?.surfaces?.find((l) => l.kind === 'hook' && l.shape?.length)
    if (!pd || !def || !lv) return null
    // 一根杆被立柱分成几段的：挂到 lx 所在的那段
    const span = lv.shape!.find((q) => lx >= Math.min(...q.map((c) => c[0])) && lx <= Math.max(...q.map((c) => c[0]))) ?? lv.shape![0]
    const s = snapToHook({ ...parent, wall: isWallOwner(parent.asset) }, span, toWorld(parent, lx, 1))
    if (!this.hangFits(asset, s.x, s.y, s.rot, (parent.z ?? 0) + lv.y, parent.id)) return null
    const f: Furniture = { id: uid('u'), asset, x: s.x, y: s.y, rot: s.rot, color: this.colorFor(def), z: (parent.z ?? 0) + lv.y }
    this.out.push(f)
    this.flat.add(f.id)
    this.parentOf.set(f.id, parent.id)
    return f
  }

  /** 晾衣架上随手晾几件：T 恤、裤子、毛巾、夹着袜子的夹架……件数和位置都随机，不排得太整齐 */
  laundryOn(stand: Furniture) {
    const pd = ASSET_MAP.get(stand.asset)
    const lv = pd?.surfaces?.find((l) => l.kind === 'hook' && l.shape?.length)
    if (!pd || !lv || this.rand() < 0.15) return
    // 杆的可挂范围（立柱把杆分成几段的，每段各算各的，衣服不跨立柱）
    const spans = lv.shape!.map((s) => s.map((q) => q[0])).map((xs) => [Math.min(...xs), Math.max(...xs)])
    const x0 = spans[0][0]
    const clothes = this.find('line-dry', (a) => a.form === 'hanging' && a.h <= lv.h! - 5)
    const towels = this.find('over-bar', (a) => a.h <= lv.h! - 5)
    const pinch = this.find(/^laundry-pinch-full$/)
    // 先抽类型再挑款式：夹着袜子的夹架几乎家家都有，毛巾其次，其余是衣服
    const kind = () => {
      const r = this.rand()
      const list = r < 0.3 && pinch.length ? pinch : r < 0.5 && towels.length ? towels : clothes
      return list.length ? this.pick(list) : null
    }
    let x = x0 + this.rand() * 12
    const n = 2 + Math.floor(this.rand() * 3)
    let pinched = false
    for (let k = 0; k < n; k++) {
      let a = kind()
      // 夹架一个就够
      if (a && pinch.includes(a) && pinched) a = clothes.length ? this.pick(clothes) : null
      if (!a) continue
      if (pinch.includes(a)) pinched = true
      const w = Math.max(a.w, 14)
      const span = spans.find((s) => Math.max(x, s[0]) + w <= s[1])
      if (!span) break
      x = Math.max(x, span[0])
      this.hangAt(stand, a.id, x + w / 2)
      x += w + 2 + this.rand() * 10
    }
  }

  /** 浴室门（非窗的开口）和门外一侧：into = 从浴室指向门外的单位法线 */
  private bathDoors(bath: Room) {
    return openingsOn(bath, this.plan)
      .filter(({ o }) => o.kind !== 'window')
      .map(({ o, e, center }) => {
        const into = pointInPolygon(add(center, mul(e.out, 5)), bath.points) ? mul(e.out, -1) : e.out
        const half = wallThicknessAt(this.plan, center, into, bath) / 2
        const outside = this.plan.rooms.find((r) => r.id !== bath.id && pointInPolygon(add(center, mul(into, half + 15)), r.points))
        return { o, e, center, into, half, outside }
      })
      .filter((d) => !!d.outside)
  }

  /** 浴室门外正前方的地垫（硅藻土 / 毛巾地垫…）：贴着门洞，避开设备，放不下就沿墙挪一点 */
  bathMat(bath: Room) {
    const mats = this.find('bath-mat', (a) => !!a.prop && a.h < 4)
    if (!mats.length) return
    const diatom = mats.filter((a) => hasTag(a, 'diatomite'))
    for (const door of this.bathDoors(bath)) {
      const room = door.outside!
      const fixtures = [...this.hardIn(room), ...this.rugBoxes()]
      const pool = diatom.length && this.rand() < 0.5 ? diatom : mats
      const order = [this.pick(pool), ...mats.sort((a, b) => a.w * a.d - b.w * b.d)]
      const rot = rotFacingWall(mul(door.into, -1))
      placed: for (const def of order) {
        const base = add(door.center, mul(door.into, door.half + def.d / 2 + 1))
        for (const k of [0, 5, -5, 10, -10, 15, -15, 20, -20, 30, -30]) {
          const p = add(base, mul(door.e.dir, k))
          const fp = footprint(def.id, p.x, p.y, rot)
          if (!this.inside(fp, room) || fixtures.some((b) => boxOverlaps(b, fp)) || !this.canPlace(def.id, p.x, p.y, rot)) continue
          this.push(def.id, p.x, p.y, rot, true)
          break placed
        }
      }
    }
  }

  /** 浴室门外（洗面所一侧）门边的毛巾挂钩 / 毛巾环，挂一条毛巾 */
  towelHookByBath(bath: Room) {
    const hooks = this.find('towel-hook', (a) => !!a.mount)
    if (!hooks.length) return
    for (const door of this.bathDoors(bath)) {
      const room = door.outside!
      if (room.kind !== 'wash') continue
      const h = this.mountAvoiding(room, this.pick(hooks).id, [], door.center, door.o.width / 2 + 90)
      if (!h) continue
      const towels = this.find('towel', (a) => a.form === 'hanging' && !hasTag(a, 'over-bar'))
      if (towels.length && this.rand() < 0.85) this.hangOn(h, this.pick(towels).id)
    }
  }

  /**
   * 马桶旁边地上的东西：马桶刷（必备）、搋子、卫生桶、备用卷纸，都挨着马桶侧面靠墙放。
   * 马桶刷旁边实在放不下才退回到房间里别处贴墙（检查清单要求一定有）；其余放不下就不放。
   */
  toiletFloor(room: Room, fx: Fixture) {
    const small = (a: AssetMeta) => !a.mount && !a.stick && a.form !== 'hanging' && Math.max(a.w, a.d) < 40
    // 重摆（validate / clearPassages 挪动时）照样摆回马桶边
    const place = (id: string, must: boolean): Furniture | null => this.remember(this.besideToilet(room, fx, id) ?? (must ? this.nearToilet(room, fx, id) : null), () => place(id, must))
    const one = (sel: Sel, filter: (a: AssetMeta) => boolean = () => true, must = false) => {
      const cand = this.find(sel, (a) => small(a) && filter(a))
      return cand.length ? place(this.pick(cand).id, must) : null
    }
    const own = room.kind === 'toilet'
    if (!one('toilet-brush', undefined, true)) {
      const cand = this.find('toilet-brush', (a) => !a.mount && a.form !== 'hanging' && Math.max(a.w, a.d) < 70)
      if (cand.length) this.wall(room, this.styledPick(cand).id)
    }
    if (this.rand() < (this.region === 'jp' ? 0.55 : 0.35)) one('plunger')
    // 卫生桶：独立厕所里多半有；三件套卫浴里少一些。窄身款优先（宽的垃圾桶塞不进马桶边）
    if (this.rand() < (own ? 0.7 : 0.4)) one('sanitary-bin', (a) => Math.min(a.w, a.d) <= 22)
    // 备用卷纸叠放 / 整袋放在马桶边地上
    if (own && this.rand() < 0.3) one('toilet-paper', (a) => a.h > 15)
  }

  /** 浴室里：浴缸盖、浴室毛巾杆（挂面巾）、淋浴台面上的小东西 */
  bathExtras(room: Room) {
    const shower = showerBoxes(this.plan, room)
    for (const tub of this.plan.fixtures.filter((f) => f.kind === 'bathtub' && pointInPolygon(f, room.points))) {
      this.bathLid(tub)
      const s = showerSpot(this.plan, tub)
      if (s?.mode === 'side' && s.full) {
        // 台面（离地 60.4）靠淋浴滑杆一侧，避开水栓
        const along = { x: s.n.y * s.sx, y: -s.n.x * s.sx }
        const items = ['wet-face-wash', 'wet-bath-pouf', 'wet-razor', 'wet-conditioner'].filter((id) => ASSET_MAP.has(id)).sort(() => this.rand() - 0.5)
        const n = this.rand() < 0.5 ? 1 : 2
        // 从台面靠浴缸的一头排起：第一件在水栓左边，后面的要矮过水栓底（SHOWER_SHELF.under）；另一头是软管和滑杆
        let at = SHOWER_SHELF.x0
        let k = 0
        for (const id of items) {
          const a = ASSET_MAP.get(id)!
          if (k >= n) break
          if (at + a.w > SHOWER_SHELF.x1 || (at + a.w > SHOWER_SHELF.mixer && SHOWER_SHELF.y + a.h > SHOWER_SHELF.under)) continue
          const p = add(add(s.p, mul(along, at + a.w / 2)), mul(s.n, 7))
          const rot = rotFacingWall(mul(s.n, -1))
          if (!this.canPlace(id, p.x, p.y, rot, SHOWER_SHELF.y, { parent: showerId(tub.id), ignore: new Set([tub.id]) })) continue
          const f = this.push(id, p.x, p.y, rot, true)
          f.x = Math.round(p.x * 10) / 10
          f.y = Math.round(p.y * 10) / 10
          f.z = SHOWER_SHELF.y
          this.parentOf.set(f.id, showerId(tub.id))
          at += a.w + 1
          k++
        }
      }
    }
    if (this.rand() < 0.6) {
      const bars = this.find('towel-bar', (a) => !!a.mount)
      const bar = bars.length ? this.mountAvoiding(room, this.styledPick(bars).id, shower) : null
      if (bar && this.rand() < 0.7) this.hangOn(bar, 'bx-face-towel-hanging')
    }
  }

  /**
   * 卫浴的固定位置：spot-tub 横跨浴缸（置物架），spot-shower 淋浴旁（折叠凳挂墙、木地台铺在浴缸前），spot-basin 洗面台旁（墙上的吹风机架、滚筒毛巾架，地上的泡脚桶）。
   * 各自小概率、每间每处最多一件；放不下就不放
   */
  private bathSpots(room: Room) {
    const fixtures = this.plan.fixtures.filter((f) => pointInPolygon(f, room.points))
    const elder = this.household?.members.some((m) => m.role === 'elder' || m.age >= 60) ?? false
    const pickOf = (tag: Tag, ok: (a: AssetMeta) => boolean) => {
      const cand = this.find(tag, ok)
      return cand.length ? this.styledPick(cand).id : null
    }
    const mounted = (a: AssetMeta) => !!a.mount
    const standing = (a: AssetMeta) => !a.mount && !a.prop
    const shower = showerBoxes(this.plan, room)
    for (const tub of fixtures.filter((f) => f.kind === 'bathtub')) {
      // 盖着盖子、已经放了东西的浴缸不再架东西
      const tray = isRimTub(tub) && this.rand() < 0.3 && !this.out.some((o) => this.parentOf.get(o.id) === tub.id) ? pickOf('spot-tub', (a) => !!a.prop) : null
      if (tray) this.onTub(tub, tray, 0, 90)
      const s = showerSpot(this.plan, tub)
      const seat = s && this.rand() < (elder ? 0.4 : 0.12) ? pickOf('spot-shower', mounted) : null
      if (s && seat) this.mountAvoiding(room, seat, shower, s.p, 180)
      const deck = this.rand() < 0.2 ? pickOf('spot-shower', standing) : null
      if (deck) this.freePush(room, deck, tub.rot, toWorld(tub, 0, fixtureDepth(tub) / 2 + ASSET_MAP.get(deck)!.d / 2 + 2))
    }
    for (const basin of fixtures.filter((f) => f.kind === 'basin')) {
      const rack = this.rand() < 0.18 ? pickOf('spot-basin', mounted) : null
      if (rack) this.mountAvoiding(room, rack, shower, basin, basin.w / 2 + 110)
      const tub = this.rand() < (elder ? 0.25 : 0.06) ? pickOf('spot-basin', standing) : null
      if (tub) this.freePush(room, tub, basin.rot, toWorld(basin, basin.w / 2 + ASSET_MAP.get(tub)!.w / 2 + 3, 0))
    }
  }

  /** 卫浴、洗衣：设备台面上的日用品 + 墙上的卷纸架、毛巾杆等 */
  wetDress(room: Room) {
    const fixtures = this.plan.fixtures.filter((f) => pointInPolygon(f, room.points))
    const put = (fx: Fixture, sels: Sel[]) => {
      for (const sel of sels) {
        const cand = this.find(sel, (a) => !!a.prop && a.form !== 'hanging')
        if (!cand.length) continue
        const a = this.pick(cand)
        const d = fx.kind === 'kitchen' ? 65 : (fx.d ?? 50)
        for (let t = 0; t < 10; t++) if (this.onFixture(fx, a.id, (this.rand() - 0.5) * (fx.w - a.w - 4), (this.rand() - 0.5) * Math.max(0, d - a.d - 4))) break
      }
    }
    for (const fx of fixtures) {
      if (fx.kind === 'basin') put(fx, ['toothbrush', 'hand-soap', 'skincare'])
      if (fx.kind === 'toilet') put(fx, ['toilet-paper', 'air-freshener'])
    }
    // 洗衣机上方置物架先摆：洗衣机顶上只放得下比架子最低一层矮的东西
    if (room.kind === 'wash') this.rackOverWasher(room)
    // 洗衣液、柔软剂放在洗衣机（家具）顶上
    const washers = this.washersIn(room)
    if (washers.length) for (const sel of ['detergent', 'softener'] as const) this.onWasher(washers[0], sel)
    const mountOne = (sel: Sel) => {
      const cand = this.find(sel, (a) => !!a.mount)
      if (cand.length) this.mount(room, this.styledPick(cand).id)
    }
    const floorOne = (sel: Sel) => {
      const cand = this.find(sel, (a) => !a.mount && a.form !== 'hanging' && Math.max(a.w, a.d) < 70)
      if (cand.length) this.wall(room, this.styledPick(cand).id)
    }
    const toilet = fixtures.find((f) => f.kind === 'toilet')
    if (room.kind === 'toilet') {
      if (toilet) this.toiletFloor(room, toilet)
      else floorOne('toilet-brush')
    } else if (room.kind === 'bath') {
      // 浴室墙上的收纳：转角架（多种造型）/ 普通壁挂置物架 / 不放（bathStorage）
      this.bathStorage(room)
      if (this.region === 'jp') {
        floorOne('bath-stool')
        // 洗澡用的小桶（洗面桶 / 風呂桶）；别挑到拖把水桶、爆米花桶这类同样叫 bucket 的东西
        if (this.rand() < 0.6) floorOne('bath-pail')
      } else {
        // 中式 / 欧美没有日式洗い場（浴凳、洗面桶）；马桶、洗手台和淋浴同在一间：补马桶刷、毛巾杆
        if (toilet) {
          this.toiletFloor(room, toilet)
          const tp = this.find('toilet-paper', (a) => !!a.prop && a.form !== 'hanging')
          if (tp.length && !this.out.some((o) => pointInPolygon(o, room.points) && hasTag(ASSET_MAP.get(o.asset), 'toilet-paper'))) this.must(room, this.pick(tp).id)
        }
        mountOne('towel-bar')
      }
      // 洗发水、沐浴露必备各一瓶（放浴室架上，没地方就靠墙放地上），护发素看运气
      const washes: Tag[] = ['shampoo', 'body-soap', ...(this.rand() < 0.6 ? (['conditioner'] as Tag[]) : [])]
      for (const kind of washes) {
        // 三瓶套装一件就都有了
        if (this.out.some((o) => pointInPolygon(o, room.points) && hasTag(ASSET_MAP.get(o.asset), kind))) continue
        const pool = this.find(kind, (a) => !!a.prop)
        if (pool.length) this.must(room, this.styledPick(pool).id)
      }
      // 浴缸盖、浴室毛巾杆、淋浴台面小物；门外一定铺浴室地垫，洗面所一侧门边挂毛巾挂钩
      this.bathExtras(room)
      this.bathMat(room)
      if (this.rand() < 0.75) this.towelHookByBath(room)
      this.bathSpots(room)
    } else if (room.kind === 'wash') {
      mountOne('towel-bar')
      // 体重秤：洗面所必备，靠墙放地上（同系列里挑一款；有婴儿时偶尔多一台婴儿秤）
      const scales = this.find('body-scale')
      if (scales.length) {
        const flat = scales.filter((d) => d.h < 10)
        // 带扶手的体组成计站着要占一块地方：宽敞的洗面所才放
        const first = this.pick(flat.length && area(room.points) / 10000 < 3.5 ? flat : scales)
        // 贴墙放不下就换扁平款、少留一点前方空间再试，最后在空地上找个角落
        const near = fixtures.filter((f) => f.kind === 'basin' || f.kind === 'washer')
        const scale = this.wall(room, first.id, { front: 20 }) ?? this.wall(room, this.pick(flat).id, { front: 0 }) ?? this.flatNear(room, this.pick(flat).id, near)
        // 两平米的洗面所被脏衣篮占满：先挪走脏衣篮，放好秤再看还有没有地方摆它（下面的 hamper）
        const hamper = scale ? undefined : this.out.find((o) => !o.z && hasTag(ASSET_MAP.get(o.asset), 'hamper', 'laundry-basket') && pointInPolygon(o, room.points))
        if (hamper) {
          this.removeTree(hamper)
          this.flatNear(room, this.pick(flat).id, near)
        }
      }
      if (this.household?.members.some((m) => m.age < 2) && this.rand() < 0.5) this.wall(room, 'scale-baby', { front: 20 })
      floorOne('hamper')
      this.bathSpots(room)
      this.scatter(room, this.find(['laundry-supply', 'towel'], (a) => !!a.prop && a.form !== 'hanging'), 3)
    }
  }

  /**
   * 按住户的职业和兴趣布置：兴趣家具（落地，phase = floor，和别的落地家具一起在挂墙之前摆），
   * 工作台上的设备、兴趣摆件（散放到台面 / 层板上）、墙上挂的东西（phase = items，在功能性的东西之后）。
   * 东西多少看性格（clutter）。
   */
  personalize(room: Room, phase: Phase) {
    const people = this.peopleIn(room)
    if (!people.length) return
    const k = this.clutter
    const items = phase === 'items'
    for (const m of people) {
      if (m.age < 3) continue
      const desk = this.out.find((o) => pointInPolygon(o, room.points) && hasTag(ASSET_MAP.get(o.asset), 'table') && ASSET_MAP.get(o.asset)?.surface)
      const deskProps = jobDeskProps(m.job)
      if (items && desk && deskProps.length) for (let i = 0; i < 2; i++) this.onLevel(desk, this.pick(deskProps).id, (this.rand() - 0.5) * 0.6, (this.rand() - 0.5) * 0.4, 0)
      // 等级套装和奖杯证书只摆一处：有自己的兴趣房 / 书房就摆在那里，卧室里不重复
      if (!this.ownsHobbyRoom(m, room)) {
        for (const it of m.interests) {
          const tiers = INTEREST_TIERS[it]
          if (tiers) this.tierItems(room, tiers.slice(0, levelOf(m, it) || 1), phase)
        }
        this.honors(room, m, phase)
      }
      // 益智小物：益智 / 棋牌爱好者、学生、程序员偶尔在桌上 / 架子上放一件
      if (items && !m.interests.includes('puzzles') && (m.interests.includes('boardgames') || ['student', 'schoolkid', 'programmer'].includes(m.job)) && this.rand() < 0.3) this.scatter(room, interestProps('puzzles'), 1)
      for (const it of m.interests) {
        const lv = levelOf(m, it) || 1
        if (!items) {
          const floor = interestFloor(it)
          if (floor.length && this.rand() < (0.45 + 0.15 * lv) * k) this.wall(room, this.pick(floor).id, { front: 40 })
          continue
        }
        const props = it === 'boardgames' ? this.regionalGames(interestProps(it)) : interestProps(it)
        if (props.length) this.scatter(room, props, Math.max(1, Math.round((0.5 + 0.5 * lv) * k)))
        const wall = interestWall(it)
        if (wall.length && this.rand() < 0.5 * k) this.mount(room, this.pick(wall).id)
        const stickers = interestStickers(it)
        if (stickers.length && this.rand() < 0.6 * k) this.stickWall(room, this.pick(stickers).id)
      }
    }
    // 墙上的装饰：挂钟、挂画（不按兴趣）
    if (items && this.rand() < 0.5 * k) {
      const deco = this.find(['wall-art', 'wall-decor', 'clock'], (a) => !!a.mount)
      if (deco.length) this.mount(room, this.pick(deco).id)
    }
  }

  /** 这个人另有一间兴趣房 / 书房（不住人），等级套装摆到那里 */
  ownsHobbyRoom(m: Member, room: Room) {
    for (const [rid, o] of this.studyOf)
      if (o === m && rid !== room.id && !this.occupants.get(rid)?.length && HOBBY_PURPOSES.includes(this.purposeOf.get(rid) ?? 'guest')) return true
    return false
  }

  /** 按等级套装摆：每一级的落地、摆件、壁挂各挑一件 */
  tierItems(room: Room, tiers: Tier[], phase: Phase = 'all') {
    // 住人的卧室里只放小件落地设备（主机、小防潮柜）；绿幕、机柜、大展示柜、钢琴这类大件要有专门的兴趣房
    const bedroom = !!this.occupants.get(room.id)?.length
    const small = (a: AssetMeta) => Math.max(a.w, a.d) <= 70 && a.h <= 120
    for (const t of tiers) {
      if (phase !== 'items')
        for (const sel of t.floor ?? []) {
          const f = this.floorOf(room, sel, { front: 40 }, bedroom ? (a) => small(a) || (hasTag(a, 'camera-case') && area(room.points) / 10000 >= 10) : undefined)
          // 相机展示柜 / 防潮柜：先把每一层每一格装满相机和镜头
          if (f && hasTag(ASSET_MAP.get(f.asset), 'camera-case')) this.fillCameras(f)
        }
      if (phase === 'floor') continue
      for (const sel of t.props ?? []) {
        const c = this.find(sel, (a) => !!a.prop && !a.stick && !a.form?.includes('hanging'))
        // 棋牌按地区加权（中式军旗 / 斗地主、日式花札 / 双六、欧美跳棋 / 拼字…）；其他素材权重都是 1，等同均匀挑
        const a = this.gamePick(this.styledPool(c.filter((x) => gameWeight(x.id, this.region) > 0)))
        if (a) this.scatter(room, [a], 1)
      }
      for (const sel of t.wall ?? []) {
        const c = this.find(sel, (a) => !!a.mount)
        if (c.length) this.mount(room, this.styledPick(c).id)
      }
    }
  }

  /** 布置展示柜时临时放开同类数量限制（一柜子相机，同款机身可以有好几台） */
  private noLimit = false
  /** 专用柜（相机展示柜 / 防潮柜）：只放 fillCameras 摆的东西，别的摆件不往里塞 */
  private reserved = new Set<string>()

  /**
   * 相机展示柜 / 防潮柜：每一层的每一格从左到右排满——机身优先（无反、单反、胶片机、运动相机），
   * 每隔两台点缀一支镜头或一台拍立得；格子太矮放不下机身时放镜头。不放无关的摆件。
   */
  fillCameras(cab: Furniture) {
    const pd = ASSET_MAP.get(cab.asset)
    if (!pd?.surfaces?.length) return
    const ok = (a: AssetMeta) => !!a.prop && !a.stick && a.form !== 'hanging'
    const bodies = this.find('camera-body', ok)
    const extras = this.find(['lens', 'camera'], (a) => ok(a) && !hasTag(a, 'camera-body'))
    this.reserved.add(cab.id)
    this.noLimit = true
    try {
      // 矮柜的顶面也摆一台
      if (pd.surface && pd.surface < 110 && bodies.length) this.onLevel(cab, this.pick(bodies).id, 0, 0, Math.round((this.rand() - 0.5) * 40))
      pd.surfaces.forEach((lv, i) => {
        if (lv.kind === 'hook') return
        const cells: Poly[] = lv.shape?.length ? lv.shape : [[[-pd.w / 2, -pd.d / 2], [pd.w / 2, -pd.d / 2], [pd.w / 2, pd.d / 2], [-pd.w / 2, pd.d / 2]]]
        for (const cell of cells) {
          const xs = cell.map((q) => q[0])
          const zs = cell.map((q) => q[1])
          const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
          const fits = (a: AssetMeta) => a.h <= (lv.h ?? 40) - 1 && a.d <= z1 - z0 - 1
          const n = Math.max(1, Math.floor((x1 - x0) / 15))
          for (let k = 0; k < n; k++) {
            const cx = x0 + ((x1 - x0) * (k + 0.5)) / n
            const pool = (k % 3 === 2 ? [...extras, ...bodies] : [...bodies, ...extras]).filter(fits)
            const first = this.shuffle(pool.filter((a) => (k % 3 === 2 ? extras : bodies).includes(a)))
            for (const a of [...first, ...this.shuffle(pool)]) if (this.onLevel(cab, a.id, cx / pd.w, (z0 + z1) / 2 / pd.d, 0, i)) break
          }
        }
      })
    } finally {
      this.noLimit = false
    }
  }

  /**
   * 荣誉展示：会拿奖的兴趣到了 Lv.3 / Lv.4，摆奖杯（多了先放一个展示柜）、奖牌、证书；
   * 上学的孩子常有奖状（中式更常见）；上过大学的大人偶尔把毕业证书挂起来，更多是收在证书夹 / 筒 / 盒里。
   */
  honors(room: Room, m: Member, phase: Phase = 'all') {
    const comp = m.interests.filter((it) => COMPETITIVE.includes(it) && levelOf(m, it) >= 3)
    const n = comp.reduce((a, it) => a + levelOf(m, it) - 2, 0)
    const walls = (sel: Sel) => this.find(sel, (a) => !!a.mount)
    // 落地的只有奖杯展示柜
    if (phase !== 'items' && n >= 2 && this.rand() < 0.6 && (!this.occupants.get(room.id)?.length || area(room.points) / 10000 >= 12)) this.floorOf(room, 'trophy-case', { front: 40 })
    if (phase === 'floor') return
    if (n) {
      const cups = this.find('trophy', (a) => !!a.prop)
      this.scatter(room, this.shuffle(cups).slice(0, n + 2), n + 1)
      if (comp.some((it) => ['sports', 'fitness', 'outdoor', 'boardgames', 'puzzles', 'gaming'].includes(it))) {
        if (this.rand() < 0.5) this.scatter(room, this.find('medal', (a) => !!a.prop), 1 + Math.floor(this.rand() * 2))
        else {
          const w = walls('medal')
          if (w.length) this.mount(room, this.pick(w).id)
        }
      }
      if (this.rand() < 0.5) {
        const c = walls('award-cert')
        if (c.length) this.mount(room, this.pick(c).id)
      }
    }
    if (m.age >= 6 && m.age < 18 && this.rand() < (this.region === 'cn' ? 0.7 : 0.3)) {
      const c = walls('award-cert')
      for (let i = 0; i < (this.region === 'cn' ? 2 : 1) && c.length; i++) this.mount(room, this.pick(c).id)
    }
    if (m.age >= 23 && ['programmer', 'engineer', 'designer', 'teacher', 'researcher', 'nurse', 'office', 'photographer'].includes(m.job) && this.rand() < 0.35) {
      if (this.rand() < (this.region === 'west' || this.style === 'classic' ? 0.6 : 0.3)) {
        const c = walls('diploma')
        if (c.length) this.mount(room, this.pick(c).id)
      } else {
        const c = this.find('diploma', (a) => !!a.prop)
        if (c.length) this.scatter(room, [this.pick(c)], 1)
      }
    }
  }

  /** 双人并排电竞台（两个人都爱打游戏：一个 Lv.3 以上、另一个至少 Lv.2）：两把电竞椅、各自一套外设，两台主机，墙上六边形灯板 */
  duoGaming(room: Room) {
    const gamers = (this.household?.members ?? []).filter((m) => levelOf(m, 'gaming') >= 2)
    if (gamers.length < 2 || !gamers.some((m) => levelOf(m, 'gaming') >= 3)) return null
    const before = this.out.length
    const duo = this.wall(room, 'hg-duo-gaming-desk', { front: 80 })
    if (!duo) return null
    if (!this.fitsFree(room, duo)) {
      this.out.splice(before)
      return null
    }
    const dd = ASSET_MAP.get(duo.asset)!
    const fd = frontDir(duo.rot)
    const side = { x: fd.y, y: -fd.x }
    const chairs = this.find('gaming-chair', (a) => !a.prop && a.category !== 'tabletop')
    const obs = this.occ.floorBlockers(room, { fronts: false, except: new Set([duo.id]) })
    for (const s of [-1, 1]) {
      const q = add(add({ x: duo.x, y: duo.y }, mul(fd, dd.d / 2 + 12)), mul(side, s * dd.w * 0.25))
      const chair = chairs.length ? this.pick(chairs).id : this.chairAsset()
      const rot = (duo.rot + 180) % 360
      const fp = footprint(chair, q.x, q.y, rot)
      if (this.inside(fp, room) && !obs.some((o) => boxOverlaps(o, fp)) && this.occ.fits(chair, q.x, q.y, rot)) this.push(chair, q.x, q.y, rot)
      for (const kind of ['monitor', 'keyboard', 'mouse', 'headset'] as Tag[]) {
        const c = this.find(kind, (a) => hasTag(a, 'gaming-gear') && !!a.prop && a.form !== 'hanging')
        if (c.length) this.onLevel(duo, this.pick(c).id, s * 0.25 + (this.rand() - 0.5) * 0.15, (this.rand() - 0.5) * 0.3, 0)
      }
    }
    for (let i = 0; i < 2; i++) this.floorOf(room, 'pc', { front: 30 }, (a) => hasTag(a, 'gaming-gear'))
    this.mount(room, 'hg-hex-lights')
    return duo
  }

  /** 摆好的家具整块在房间内，也不压着被褥、坐垫这类「软」的落地物（它们不参与常规碰撞） */
  fitsFree(room: Room, f: Furniture) {
    const fp = footprint(f.asset, f.x, f.y, f.rot)
    if (!this.inside(fp, room)) return false
    return !this.out.some((o) => {
      if (o === f || o.z || !this.flat.has(o.id)) return false
      const d = ASSET_MAP.get(o.asset)
      return !!d && d.h > 3 && !d.mount && !d.stick && boxOverlaps(fp, footprint(o.asset, o.x, o.y, o.rot))
    })
  }

  /** 房间中央找空地放一件（四周留 margin），压到软物就撤掉 */
  freeFit(room: Room, asset: string, margin: number) {
    this.style = this.styleFor(room)
    const before = this.out.length
    const f = this.freePush(room, asset, 0, centroid(room.points), margin)
    if (f && !this.fitsFree(room, f)) {
      this.out.splice(before)
      return null
    }
    return f
  }

  /** 椅子 / 坐垫围着桌子摆：sides 指定哪几边（0 正面、1 右、2 背面、3 左），放不下的边跳过 */
  seatAround(room: Room, table: Furniture, seat: string, sides = [0, 1, 2, 3], gap = 6, got: Furniture[] = []) {
    const td = ASSET_MAP.get(table.asset)!
    const sd = ASSET_MAP.get(seat)
    if (!sd) return 0
    const tb = footprint(table.asset, table.x, table.y, table.rot)
    const obs = this.obstacles(room).filter((o) => !boxOverlaps(o, tb))
    let n = 0
    for (const k of sides) {
      const dir = frontDir(table.rot + k * 90)
      const half = (k % 2 ? td.w : td.d) / 2
      const p = add({ x: table.x, y: table.y }, mul(dir, half + sd.d / 2 - 4 + gap))
      const rot = (table.rot + k * 90 + 180) % 360
      const fp = footprint(seat, p.x, p.y, rot)
      // canPlace 再查一遍楼梯口等留空区（它们可能登记在隔壁房间，不在 obstacles 里）
      if (!this.inside(fp, room) || obs.some((o) => boxOverlaps(o, fp)) || !this.canPlace(seat, p.x, p.y, rot)) continue
      const s = this.push(seat, p.x, p.y, rot)
      if (!this.fitsFree(room, s)) {
        this.out.pop()
        continue
      }
      got.push(s)
      n++
    }
    return n
  }

  /** 牌桌 / 棋桌：找空地（四周留出入座的空间），再围一圈座位；座位放不满两个就撤掉 */
  gameTable(room: Room, asset: string, seat: string, sides = [0, 1, 2, 3], margin = 50, dress?: (t: Furniture) => void) {
    this.style = this.styleFor(room)
    const before = this.out.length
    const t = this.freePush(room, asset, 0, centroid(room.points), margin)
    if (!t) return null
    const seats: Furniture[] = []
    if (!this.fitsFree(room, t) || this.seatAround(room, t, seat, sides, 6, seats) < Math.min(2, sides.length)) {
      this.out.splice(before)
      return null
    }
    // 手积 / 折叠麻将桌只是桌子（换款也可能换成它）：另铺上牌
    ;(dress ?? (hasTag(ASSET_MAP.get(t.asset), 'mahjong-table-bare') ? (x: Furniture) => this.mahjongSet(x) : undefined))?.(t)
    this.group(t, seats, () => this.gameTable(room, asset, seat, sides, margin, dress))
    return t
  }

  /** 摆一件符合 sel 的随机的款，放在台面 (fx, fz) 处 */
  onLevelAny(parent: Furniture, sel: Sel, fx = 0, fz = 0, lrot = 0) {
    for (const a of this.shuffle(this.find(sel, (d) => !!d.prop))) if (this.onLevel(parent, a.id, fx, fz, lrot)) return true
    return false
  }

  /** 围棋：棋盘居中，黑白两只棋罐放在棋盘两侧的对角（各在一位棋手一侧）；材质（木 / 藤编）成对 */
  goSet(table: Furniture) {
    if (!this.onLevelAny(table, 'go-board')) return
    const td = ASSET_MAP.get(table.asset)!
    const rattan = this.rand() < 0.35 ? 'rattan-' : ''
    const fx = Math.min(0.45, (45 / 2 + 7) / td.w)
    const fz = 0.3
    this.onLevel(table, `hg-go-bowl-${rattan}black`, fx, fz, 0)
    this.onLevel(table, `hg-go-bowl-${rattan}white`, -fx, -fz, 180)
  }

  /** 麻将：普通麻将桌上放牌墙 / 牌局（不带垫的放绒面桌，带垫的放普通桌） */
  mahjongSet(table: Furniture) {
    const felt = hasTag(ASSET_MAP.get(table.asset), 'mahjong-table-bare')
    this.onLevelAny(table, felt ? 'mahjong-tiles' : 'mahjong-mat')
  }

  /**
   * 落地小件（足付き碁盤旁的棋笥）：贴地放在 p，整块在房间内、不和任何落地物（含坐垫这类软物）重叠才放
   */
  floorBeside(room: Room, asset: string, p: Vec, rot: number) {
    if (!ASSET_MAP.has(asset)) return null
    const fp = footprint(asset, p.x, p.y, rot)
    if (!this.inside(fp, room)) return null
    const hit = this.out.some((o) => {
      if (o.z) return false
      const d = ASSET_MAP.get(o.asset)
      return !!d && !d.mount && !d.stick && d.h > 1 && boxOverlaps(fp, footprint(o.asset, o.x, o.y, o.rot))
    })
    if (hit || this.obstacles(room).some((o) => boxOverlaps(o, fp)) || !this.canPlace(asset, p.x, p.y, rot)) return null
    return this.push(asset, p.x, p.y, rot)
  }

  /** 足付き碁盤：两位棋手对坐（坐垫），棋笥放在各自右手边的榻榻米上 */
  goBanSet(ban: Furniture, room: Room) {
    const bd = ASSET_MAP.get(ban.asset)!
    const fd = frontDir(ban.rot)
    const side = { x: fd.y, y: -fd.x }
    for (const [s, stone] of [[1, 'black'], [-1, 'white']] as const) {
      const p = add(add({ x: ban.x, y: ban.y }, mul(side, s * (bd.w / 2 + 9))), mul(fd, s * (bd.d / 2 - 6)))
      this.floorBeside(room, `hg-go-bowl-${stone}`, p, (ban.rot + (s > 0 ? 0 : 180)) % 360)
    }
  }

  /** 牌桌的座位：和室坐垫，中式方凳 / 鼓凳，其余餐椅 */
  seatFor(room: Room) {
    if (room.kind === 'japanese') return 'zabuton'
    if (this.style === 'chinese') {
      const stools = this.find('side-stool')
      if (stools.length) return this.styledPick(stools).id
    }
    return this.vary('dining-chair')
  }

  /**
   * 地区特色：中式的自动麻将桌、围棋 / 象棋桌、茶台；日式和室的手积麻将桌、足付き碁盤 / 将棋盤、神棚；
   * 欧美的台球桌、飞镖盘、国际象棋桌。按地区和住户（长辈、棋牌等级、茶道…）概率出现，放不下就算了。
   */
  specialties() {
    const hh = this.household
    if (!hh) return
    const elder = hh.members.some((m) => m.role === 'elder' || m.age >= 60)
    const bg = topLevel(hh, 'boardgames')
    const big = (r: Room) => area(r.points) / 10000
    const ldk = this.plan.rooms.filter((r) => r.kind === 'ldk').sort((a, b) => big(b) - big(a))[0]
    const spare = this.plan.rooms.filter((r) => ['cards', 'hobby', 'guest', 'library', 'gaming', 'study'].includes(this.purposeOf.get(r.id) ?? ''))
    // 和室：没人住的优先
    const washitsu = this.plan.rooms.filter((r) => r.kind === 'japanese').sort((a, b) => Number(!!this.occupants.get(a.id)?.length) - Number(!!this.occupants.get(b.id)?.length))
    const hasCards = [...this.purposeOf.values()].includes('cards')
    const tryRooms = (rooms: (Room | undefined)[], fn: (r: Room) => unknown) => {
      for (const r of rooms) if (r && fn(r)) return true
      return false
    }
    const traditional = hh.members.some((m) => m.traits.includes('traditional'))
    if (this.region === 'cn') {
      // 自动麻将桌（棋牌室里已经有了就不再摆）；棋牌兴趣不高时多是折叠麻将桌
      if (!hasCards && this.rand() < 0.12 + (elder ? 0.3 : 0) + (bg >= 3 ? 0.35 : bg >= 2 ? 0.15 : 0) + (hh.kind === 'three-gen' ? 0.1 : 0)) {
        // 自动麻将机是一体机（成品）；折叠麻将桌只是桌子，牌另摆
        const fold = bg < 3 && this.rand() < 0.4
        const tables = fold ? ['hg-mj-fold'] : this.find('mahjong-table').map((a) => a.id)
        tryRooms([...spare, ldk && big(ldk) >= 15 ? ldk : undefined, ...this.plan.rooms.filter((r) => r.kind === 'dining' && big(r) >= 15)], (r) => this.gameTable(r, this.pick(tables), this.seatFor(r), [0, 1, 2, 3], 50))
      }
      // 围棋 / 象棋：中式方桌，两人对坐
      if (this.rand() < 0.08 + (elder ? 0.3 : 0) + (bg >= 2 ? 0.25 : 0)) {
        // 中式方桌式棋桌 + 平板棋盘（围棋带一对棋罐 / 象棋），两人对坐
        // 不是围棋时：一半象棋，一半军旗 / 五子棋 / 斗兽棋 / 跳棋
        const go = this.rand() < 0.5
        tryRooms([...spare, ldk], (r) => this.gameTable(r, 'hg-qizhuo', this.seatFor(r), [0, 2], 40, (t) => (go ? this.goSet(t) : this.rand() < 0.5 ? this.onLevelAny(t, 'xiangqi') : this.onLevelAny(t, 'cn-board'))))
      }
      // 斗地主 / 掼蛋：方桌四面坐人，桌上一局扑克
      if (this.rand() < 0.05 + (bg >= 2 ? 0.2 : 0) + (elder ? 0.05 : 0)) tryRooms([...spare, ldk], (r) => this.gameTable(r, 'hg-qizhuo', this.seatFor(r), [0, 1, 2, 3], 45, (t) => this.onLevelAny(t, 'cn-poker')))
      // 茶台
      if (ldk && this.rand() < 0.1 + (topLevel(hh, 'tea') ? 0.35 : 0) + (elder ? 0.15 : 0) + (hh.style === 'chinese' ? 0.2 : 0)) {
        this.style = this.styleFor(ldk)
        this.wall(ldk, 'sw-cn-chatai', { front: 90 })
      }
    } else if (this.region === 'jp') {
      if (this.rand() < 0.06 + (bg >= 3 ? 0.4 : 0) + (elder ? 0.12 : 0)) tryRooms(washitsu, (r) => this.gameTable(r, 'hg-jantaku', 'zabuton', [0, 1, 2, 3], 40))
      // 足付き碁盤 / 将棋盤：直接放在榻榻米上，两人对坐
      if (this.rand() < 0.08 + (elder ? 0.3 : 0) + (bg >= 2 ? 0.25 : 0)) {
        const go = this.rand() < 0.55
        tryRooms(washitsu, (r) => this.gameTable(r, go ? 'hg-go-ban' : 'hg-shogi-ban', 'zabuton', [0, 2], 30, go ? (t) => this.goBanSet(t, r) : undefined))
      }
      // 花札：和室榻榻米上铺一块座布团对局，两人对坐
      if (this.rand() < 0.05 + (bg >= 2 ? 0.2 : 0) + (elder ? 0.1 : 0)) tryRooms([...washitsu, ldk], (r) => this.gameTable(r, 'bg-hanafuda-mat', 'zabuton', [0, 2], 30))
      if (this.rand() < 0.12 + (elder || traditional ? 0.35 : 0)) {
        const r = washitsu[0] ?? ldk
        if (r) {
          this.style = this.styleFor(r)
          this.mount(r, 'ss-kamidana')
        }
      }
    } else {
      const sporty = Math.max(bg, topLevel(hh, 'sports'), topLevel(hh, 'gaming'))
      if (this.rand() < 0.15 + (bg >= 3 || topLevel(hh, 'sports') >= 3 ? 0.3 : 0)) {
        tryRooms([...spare.filter((r) => big(r) >= 13), ldk && big(ldk) >= 40 ? ldk : undefined], (r) => {
          this.style = this.styleFor(r)
          return this.freeFit(r, 'hg-pool-table', 60)
        })
      }
      if (this.rand() < 0.15 + (sporty >= 2 ? 0.25 : 0)) {
        const id = this.rand() < 0.5 ? 'hg-dartboard' : 'hg-dart-cabinet'
        tryRooms([...spare.filter((r) => ['gaming', 'hobby', 'cards'].includes(this.purposeOf.get(r.id) ?? '')), ldk], (r) => {
          this.style = this.styleFor(r)
          return this.mount(r, id)
        })
      }
      if (this.rand() < 0.1 + (bg >= 2 ? 0.3 : 0) + (elder ? 0.15 : 0)) tryRooms([...spare.filter((r) => this.purposeOf.get(r.id) === 'library'), ldk], (r) => this.gameTable(r, 'hg-game-table-round', this.vary('dining-chair'), [0, 2], 40, (t) => (this.rand() < 0.55 ? this.onLevelAny(t, 'chess') : this.onLevelAny(t, 'west-board'))))
    }
    this.gameNight()
    this.style = this.baseStyle
  }

  /**
   * 桌游之夜：爱玩棋牌的人家（Lv.2 起）偶尔在餐桌 / 被炉 / 矮桌上摊着一局（座位就是桌边原有的椅子 / 坐垫），
   * 按地区挑：中式斗地主 / 掼蛋 / 飞行棋 / 军旗，日式黑白棋 / 双六 / 花札，欧美地产桌游 / 拼字 / 德州扑克 / 多米诺。
   */
  gameNight() {
    const bg = topLevel(this.household, 'boardgames')
    if (bg < 2 || this.rand() >= 0.2 + (bg >= 3 ? 0.2 : 0)) return
    const tables = this.shuffle(
      this.out.filter((o) => {
        const d = ASSET_MAP.get(o.asset)
        return !o.z && !!d?.surface && !d.prop && hasTag(d, 'dining-table', 'low-table')
      }),
    )
    const pool = this.find('game-in-play', (a) => !!a.prop)
    for (const t of tables.slice(0, 2)) {
      this.style = this.styleFor(this.plan.rooms.find((r) => pointInPolygon(t, r.points)) ?? this.plan.rooms[0])
      for (let k = 0; k < 4; k++) {
        const a = this.gamePick(pool)
        if (a && this.onLevel(t, a.id, 0, 0, 0)) return
      }
    }
  }

  /** 全家共同的兴趣放在客厅：养猫、园艺、水族、乐器、鸟笼 / 小动物笼（笼子全屋限一只，主人房间里已经有了就不再摆） */
  shared(room: Room, phase: Phase) {
    const hh = this.household
    if (!hh) return
    const all = new Set<InterestId>(hh.members.flatMap((m) => m.interests))
    // 茶几 / 电视柜上的益智小物
    if (phase === 'items') {
      if ((all.has('puzzles') || all.has('boardgames')) && this.rand() < 0.3) this.scatter(room, interestProps('puzzles'), 1)
      return
    }
    for (const it of ['cats', 'dogs', 'plants', 'aquarium', 'music', 'birds', 'smallpets'] as InterestId[]) {
      if (!all.has(it)) continue
      if ((it === 'birds' || it === 'smallpets') && this.rand() < 0.4) continue
      // 会走动的宠物本体（walking-pet）不进随机池，下面单独放一只
      const floor = interestFloor(it).filter((a) => a.actor?.role !== 'body')
      if (floor.length) this.wall(room, this.pick(floor).id, { front: 50 })
      if (it === 'cats' || it === 'dogs') {
        const pets = ASSETS.filter((a) => hasTag(a, 'walking-pet') && a.actor?.role === 'body' && a.actor.kind === (it === 'cats' ? 'cat' : 'dog'))
        if (pets.length) this.wall(room, this.pick(pets).id, { front: 30 })
      }
    }
  }

  /** 餐桌周围补餐椅，补到 n 把 */
  chairsUpTo(room: Room, n: number) {
    // 一张桌子周围的椅子是同一款（换款只换一次）
    const chairId = this.vary('dining-chair')
    const table = this.out.find((f) => pointInPolygon(f, room.points) && hasTag(ASSET_MAP.get(f.asset), 'dining-table'))
    if (!table) return
    const def = ASSET_MAP.get(table.asset)!
    const fd = frontDir(table.rot)
    const side = { x: fd.y, y: -fd.x }
    const isChair = (f: Furniture) => hasTag(ASSET_MAP.get(f.asset), 'chair') && dist(f, table) < Math.max(def.w, def.d)
    let have = this.out.filter(isChair).length
    const per = def.w > 140 ? 3 : 2
    const obs = this.obstacles(room).filter((o) => !boxOverlaps(o, footprint(table.asset, table.x, table.y, table.rot)))
    for (const s of [-1, 1])
      for (let i = 0; i < per && have < n; i++) {
        const along = (i - (per - 1) / 2) * 52
        const rot = s > 0 ? (table.rot + 180) % 360 : table.rot
        const p0 = add(add({ x: table.x, y: table.y }, mul(fd, s * (def.d / 2 + 6))), mul(side, along))
        const p = add(p0, mul(fd, s * this.pullOut(table, chairId, [{ p: p0, dir: mul(fd, s), rot }])))
        if (this.out.some((f) => isChair(f) && dist(f, p) < 36)) continue
        const fp = footprint(chairId, p.x, p.y, rot)
        if (!this.inside(fp, room) || obs.some((o) => boxOverlaps(o, fp)) || !this.occ.fits(chairId, p.x, p.y, rot)) continue
        this.push(chairId, p.x, p.y, rot)
        have++
      }
  }

  /** 补一张床：按住户 / 面积挑规格、按床的打分规则挑位置（放不下就换小一号），床头柜跟着床 */
  bedIn(room: Room) {
    const [bed] = this.major(room, [this.bedSlot(room, 30)])
    if (bed) this.bedPlaced(room, bed)
    return !!bed
  }

  /** 床上的毛绒玩偶：不是必有；有的话从各种玩偶里随机挑 1–3 只，位置、朝向都随意，别摆得太规整 */
  plushOnBed(bed: Furniture, people: Member[]) {
    const def = ASSET_MAP.get(bed.asset)
    if (!def?.surface) return
    const young = people.some((m) => m.age < 30)
    const chance = 0.2 + (this.style === 'cute' ? 0.3 : 0) + (young ? 0.15 : 0)
    if (this.rand() > chance) return
    const pool = this.find('plush', (a) => hasTag(a, 'toy') && bedOk(a) && a.w <= def.w * 0.8)
    const n = 1 + Math.floor(this.rand() * this.rand() * 3)
    for (const a of this.shuffle(pool).slice(0, n))
      for (let k = 0; k < 4; k++) if (this.onLevel(bed, a.id, (this.rand() - 0.5) * 0.7, this.rand() * 0.45, Math.round(this.rand() * 360))) break
  }

  shuffle<T>(a: T[]) {
    const b = [...a]
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1))
      ;[b[i], b[j]] = [b[j], b[i]]
    }
    return b
  }

  /** 补书桌 + 椅子 */
  deskIn(room: Room) {
    const desk = this.wall(room, 'desk', { front: 60 })
    if (!desk) return false
    this.seatAt(room, desk, this.chairAsset(), 38)
    return true
  }

  /**
   * 书桌前放椅子（离桌子中心 dist，面朝桌子）：不压别的家具和设备、不嵌进墙里、不堵门（门的开合范围、门前通道、落地窗前）。
   * 扶手比桌板低的能塞进去，高的只能停在桌沿外，桌下一侧是抽屉柜的就往空的一侧让：按两件的真实模型试，
   * 从「正中、塞到 dist」开始往外拉、往两侧挪、往里塞，取挪得最少的那个位置；都不行就不放。
   */
  seatAt(room: Room, desk: Furniture, chair: string, dist: number) {
    const fd = frontDir(desk.rot)
    const side = { x: fd.y, y: -fd.x }
    const rot = (desk.rot + 180) % 360
    const dw = ASSET_MAP.get(desk.asset)!.w
    const lat = Math.max(0, dw / 2 - ASSET_MAP.get(chair)!.w / 2)
    // 设备本体、已摆的家具（书桌本身除外）、门窗前和楼梯口；设备前方的使用空间可以占
    const obs = this.occ.floorBlockers(room, { fronts: false, except: new Set([desk.id]) })
    for (const [out, along] of SEAT_TRIES) {
      if (along && Math.abs(along) > lat) continue
      const p = add(add({ x: desk.x, y: desk.y }, mul(fd, dist + out)), mul(side, along))
      const at = { asset: chair, x: Math.round(p.x), y: Math.round(p.y), rot }
      const fp = footprint(chair, at.x, at.y, rot)
      if (!this.inside(fp, room) || obs.some((o) => boxOverlaps(o, fp)) || !this.canPlace(chair, at.x, at.y, rot) || modelsMeet(at, desk)) continue
      return this.push(chair, at.x, at.y, rot)
    }
    return null
  }

  /**
   * 餐椅从「塞进桌下」的位置 at 往外拉多少，扶手、椅面才不插进桌板、牙条、桌腿里（按真实模型，每 2cm 试一次）。
   * 同一张桌子的椅子用同一个数，拉得一样齐
   */
  pullOut(table: Furniture, seat: string, at: { p: Vec; dir: Vec; rot: number }[]) {
    for (let out = 0; out <= 44; out += 2) {
      const meet = at.some(({ p, dir, rot }) => {
        const q = add(p, mul(dir, out))
        return modelsMeet({ asset: seat, x: Math.round(q.x), y: Math.round(q.y), rot }, table)
      })
      if (!meet) return out
    }
    return 0
  }

  /** 书桌椅：可爱风用猫耳椅，其余风格挑朴素的办公椅 / 书桌椅 */
  chairAsset() {
    // 家里有在家办公的人：多半配一把人体工学椅（网背 / 带头枕 / 带脚托 / 简约网椅），优先同风格配色的款式
    const wfh = this.household?.members.some((m) => m.role !== 'child' && JOBS[m.job]?.wfh) ?? false
    if (wfh && this.rand() < 0.65) {
      const ergo = this.find('ergonomic-chair', (a) => !a.prop && a.category === 'study' && a.form !== 'closed')
      const fit = ergo.filter((a) => (a.styles ?? []).includes(this.style))
      if (ergo.length) return this.pick(fit.length ? fit : ergo).id
    }
    if (this.style === 'cute' && this.rand() < 0.6) return 'desk-chair'
    const plain = this.find('office-chair', (a) => !a.prop && (a.category === 'study' || a.category === 'dining') && a.id !== 'desk-chair' && (a.styles ?? []).includes(this.style))
    const any = plain.length ? plain : this.find('office-chair', (a) => !a.prop && a.id !== 'desk-chair')
    return any.length ? this.pick(any).id : 'dining-chair'
  }

  /** 贴到墙上（海报、照片）：靠墙找个空位，贴在离地约 150 的高度 */
  stickWall(room: Room, asset: string): Furniture | null {
    return this.remember(this.stickWallOnce(room, asset), () => this.stickWall(room, asset))
  }

  private stickWallOnce(room: Room, asset: string) {
    const def = ASSET_MAP.get(asset)
    if (!def?.stick) return null
    const mounted = this.out.filter((o) => (ASSET_MAP.get(o.asset)?.mount || ASSET_MAP.get(o.asset)?.stick) && pointInPolygon(o, room.points)).map(asFixture)
    const c = placeCandidates(room, { ...this.plan, fixtures: mounted }, { kind: 'ps', lengths: [def.w], depth: Math.max(1, def.d), front: 0, centered: this.rand() < 0.5 })
    // 原点在背面中心：中心高度 150（大海报再高一点，避免碰到家具）
    const z = Math.max(150, def.h / 2 + 100)
    const ok: Fixture[] = []
    for (const q of c) {
      if (this.canPlace(asset, q.x, q.y, q.rot, z, { walls: true })) ok.push(q)
      if (ok.length >= 4) break
    }
    const f = ok[Math.floor(this.rand() * ok.length)]
    if (!f || !this.allow(asset, f)) return null
    const out = this.push(asset, f.x, f.y, f.rot, true)
    out.z = z
    return out
  }

  /** 冰箱（家具）门上的冰箱贴、便签、照片：东西多的人家贴得多 */
  fridgeMagnets(fr: Furniture) {
    const fd = ASSET_MAP.get(fr.asset)
    if (!fd) return
    const cand = this.find('fridge-door', (a) => !!a.stick)
    if (!cand.length) return
    const kids = this.household?.members.some((m) => m.role === 'child' && m.age < 12) ?? false
    const n = Math.round((1 + this.rand() * 3) * this.clutter)
    const placed: Furniture[] = []
    for (let i = 0; i < n; i++) {
      const pool = kids ? cand : cand.filter((c) => !hasTag(c, 'for-kids'))
      const def = this.pick(pool.length ? pool : cand)
      const p = fridgeSpot(fr, def, placed, this.rand)
      if (!p) continue
      // 冰箱紧挨着窗：帘子垂在门面边上，这一块贴不了
      const [b, lo, hi] = [footprint(def.id, p.x, p.y, fr.rot), p.z - def.h / 2, p.z + def.h / 2]
      if (this.occ.curtains.some(([c, c0, c1]) => boxesOverlap(b, c) && Math.min(hi, c1) > Math.max(lo, c0))) continue
      const f = this.push(def.id, p.x, p.y, fr.rot, true)
      // push 会把坐标取整：贴附物要精确贴在门面上
      Object.assign(f, p)
      placed.push(f)
    }
  }

  // ---------- 冰箱、洗衣机（家具，摆在冰箱位 / 洗衣机位上） ----------

  /** 按地区加权挑一件棋牌（gameWeight；非棋牌权重 1） */
  gamePick(c: AssetMeta[]) {
    return this.weighted(c.map((a) => [a, gameWeight(a.id, this.region)] as [AssetMeta, number]))
  }
  /** 随机池里去掉这个地区少见的棋牌（权重 < 1 的），只剩本地常见的和通用的 */
  regionalGames(c: AssetMeta[]) {
    return c.filter((a) => gameWeight(a.id, this.region) >= 1)
  }

  /** 按权重随机挑一个 */
  weighted<T>(items: [T, number][]): T | undefined {
    const ok = items.filter(([, w]) => w > 0)
    let r = this.rand() * ok.reduce((s, [, w]) => s + w, 0)
    for (const [v, w] of ok) if ((r -= w) <= 0) return v
    return ok[ok.length - 1]?.[0]
  }

  /** 全屋面积（㎡，不含阳台）：小户型挑小冰箱、小洗衣机 */
  get homeArea() {
    return this.plan.rooms.filter((r) => r.kind !== 'balcony').reduce((s, r) => s + area(r.points), 0) / 10000
  }

  /** 宽度 maxW 以内放得下的素材（id 存在且不比位宽） */
  private fits(ids: [string, number][], maxW: number): [string, number][] {
    return ids.filter(([id]) => {
      const d = ASSET_MAP.get(id)
      return !!d && d.w <= maxW + 1
    })
  }

  /** 冰箱款式：日式小户型两门 / 单门，大户型三门 / 法式六门；中式法式、对开门为主；欧美对开门 / 法式；复古、可爱风偏爱复古圆角 */
  fridgeFor(maxW: number) {
    const small = this.homeArea < 35 || (this.household?.members.length ?? 2) <= 1
    const w: [string, number][] =
      this.region === 'west'
        ? [['ap2-fridge-side', 3], ['ap2-fridge-french', 2], ['ap2-fridge-3door', 0.5]]
        : this.region === 'cn'
          ? this.homeArea > 90
            ? [['ap2-fridge-french', 2], ['ap2-fridge-side', 1], ['ap2-fridge-3door', 1]]
            : [['ap2-fridge-3door', 2], ['ap2-fridge-french', 1], ['ap2-fridge-2door', 1]]
          : small
            ? [['ap2-fridge-2door', 6], ['ap2-fridge-3door', 2], ['ap2-fridge-mini', 1], ['ap2-fridge-retro', 1]]
            : [['ap2-fridge-3door', 4], ['ap2-fridge-french', 3], ['ap2-fridge-retro', 0.6], ['ap2-fridge-side', 0.8], ['ap2-fridge-2door', 0.4]]
    const boost = this.style === 'retro' ? 6 : this.style === 'cute' || this.style === 'farmhouse' ? 2 : 1
    const ok = this.fits(
      w.map(([id, k]): [string, number] => [id, id === 'ap2-fridge-retro' ? k * boost : k]),
      maxW,
    )
    // 位太窄：挑两门小冰箱，再不行用单门迷你冰箱
    return this.weighted(ok) ?? (this.fits([['ap2-fridge-2door', 1]], maxW).length ? 'ap2-fridge-2door' : 'ap2-fridge-mini')
  }

  /** 洗衣机（可能是两台：并排的洗衣机 + 烘干机）：返回 [素材, 沿位宽度的偏移] */
  washersFor(maxW: number): [string, number][] {
    if (this.region === 'west') {
      // 欧美洗衣房：宽的位并排放洗衣机 + 烘干机，窄的放叠放款
      // 大容量美式和 60 宽滚筒两种，带当前风格的优先，都带就美式多一些；干衣机挑和洗衣机一样宽、一样高的款
      const fit = (['ap2-washer-us', 'ap2-washer-drum'] as const).map((id) => ASSET_MAP.get(id)!).filter((a) => maxW >= a.w * 2 + 2)
      const washer = this.weighted(this.styledPool(fit).map((a) => [a, a.id === 'ap2-washer-us' ? 3 : 1] as [AssetMeta, number]))
      if (washer) {
        const dryers = this.find('dryer', (a) => !a.prop && Math.abs(a.w - washer.w) <= 1 && Math.abs(a.h - washer.h) <= 5)
        if (dryers.length) return [[washer.id, -(washer.w / 2 + 1)], [this.styledPick(dryers).id, washer.w / 2 + 1]]
      }
      return [[this.fits([['ap2-washer-stack', 1]], maxW).length ? 'ap2-washer-stack' : 'ap2-washer-compact', 0]]
    }
    const small = this.homeArea < 35 || (this.household?.members.length ?? 2) <= 1
    const w: [string, number][] =
      this.region === 'cn'
        ? [['ap2-washer-drum', 2], ['ap2-washer-top', 1], ['ap2-washer-twin', this.style === 'retro' ? 0.6 : 0.1]]
        : small
          ? [['ap2-washer-compact', 5], ['ap2-washer-top', 3], ['ap2-washer-drum', 1.5], ['ap2-washer-twin', 0.3]]
          : [['ap2-washer-drum', 4], ['ap2-washer-top', 4], ['ap2-washer-stack', 1], ['ap2-washer-twin', 0.3]]
    return [[this.weighted(this.fits(w, maxW)) ?? (maxW >= 52 ? 'ap2-washer-compact' : 'ap2-washer-mini'), 0]]
  }

  /** 冰箱位 / 洗衣机位上放的机器 */
  appliancesFor(fx: Fixture): [string, number][] {
    return fx.kind === 'fridge' ? [[this.fridgeFor(fx.w), 0]] : this.washersFor(fx.w)
  }

  /**
   * 冰箱、洗衣机：每个空着的冰箱位 / 洗衣机位上放一台（按户型大小、住户风格挑款式和配色）；
   * 全屋没有位（用户自己画的户型）就在厨房旁 / 洗面所（阳台、浴室）靠墙找个地方放一台。
   */
  appliances(only?: SpotKind) {
    const base = this.style
    for (const kind of ['fridge', 'washer'] as const) {
      if (only && only !== kind) continue
      const spots = this.plan.fixtures.filter((f) => f.kind === kind)
      for (const fx of spots) {
        if (appliancesOn(this.out, fx).length) continue
        const room = this.plan.rooms.find((r) => pointInPolygon(fx, r.points))
        this.style = room ? this.styleFor(room) : base
        const picks = this.appliancesFor(fx)
        if (kind === 'fridge' && room) picks[0] = this.offIsland(fx, room, picks[0][0])
        if (room) this.offNeighbors(fx, room, picks, kind)
        // 同一处的几台（洗衣机 + 烘干机）用同一套颜色
        const color = this.colorFor(ASSET_MAP.get(picks[0][0])!)
        for (const [id, lx] of picks) {
          const def = ASSET_MAP.get(id)!
          this.out.push({ id: uid('u'), asset: id, ...offThickWall(this.plan, room, poseOnSpot(fx, id, lx), def.w, def.d), color })
        }
      }
      if (spots.length || this.out.some((f) => isApplianceOf(f, kind))) continue
      // 全户一台：别的楼层有这种位或已经放了一台，这一层就不靠墙另放
      if (this.house?.fixtures?.some((f) => f.kind === kind) || this.prior.some((f) => isApplianceOf(f, kind))) continue
      // 没有位：冰箱贴着厨房，洗衣机放洗面所（中式生活阳台、浴室、阳台）
      if (kind === 'fridge') {
        const k = this.plan.fixtures.find((f) => f.kind === 'kitchen')
        const room = k && this.plan.rooms.find((r) => pointInPolygon(k, r.points))
        if (!k || !room) continue
        this.style = this.styleFor(room)
        this.wall(room, this.fridgeFor(90), { near: { x: k.x, y: k.y }, nearMax: k.w / 2 + 250, front: 50 })
      } else {
        const rs = this.plan.rooms
        const room = rs.find((r) => r.kind === 'wash') ?? rs.find((r) => r.kind === 'balcony' && r.name === '生活阳台') ?? rs.find((r) => r.kind === 'bath') ?? rs.find((r) => r.kind === 'balcony')
        if (!room) continue
        this.style = this.styleFor(room)
        this.wall(room, this.washersFor(70)[0][0], { front: 45 })
      }
    }
    this.style = base
  }

  /**
   * 冰箱、洗衣机比位宽、旁边紧挨着马桶、洗面台、厨房台面或开着的门扇（把手凸得更多）时：整排沿墙让开几厘米，不咬进它们；
   * 两边的空当比机器还窄就换窄一点的同类，都不行才照原样放。直接改 picks 里的素材和偏移
   */
  private offNeighbors(fx: Fixture, room: Room, picks: [string, number][], kind: SpotKind) {
    const others = this.plan.fixtures.filter((f) => f.id !== fx.id && pointInPolygon(f, room.points)).map((f) => fixtureBox(solidFixture(f))).concat(this.occ.openLeaves.map(([b]) => b))
    const boxAt = ([a, lx]: [string, number], k: number) => {
      const def = ASSET_MAP.get(a)!
      const p = offThickWall(this.plan, room, poseOnSpot(fx, a, lx + k), def.w, def.d)
      return footprint(a, p.x, p.y, p.rot)
    }
    // boxesOverlap 有 0.5 的容差；要挪就挪到一点都不压（设备的实际模型还会再凸一点），所以试位置时补回来
    // 台面、把手比设备声明的占地还凸一点：按立体块再量一遍，咬进去超过 1 的也要让（-0.5 加上 boxesOverlap 自带的 0.5）
    const solid = this.occ.fixtureBlocks.filter(([, , , id]) => id !== fx.id)
    const hit = (ps: [string, number][], k: number, pad = 0.5) =>
      ps.some((p) => {
        const b = boxAt(p, k)
        const h = ASSET_MAP.get(p[0])!.h
        return others.some((o) => boxesOverlap(grow(b, pad), o)) || solid.some(([o, lo]) => lo < h && boxesOverlap(grow(b, -0.5), o))
      })
    if (!hit(picks, 0, 0)) return
    const w = ASSET_MAP.get(picks[0][0])!.w
    const narrower = picks.length > 1 ? [] : this.find(kind, (a) => isMainAppliance(a, kind) && a.w < w).sort((a, b) => b.w - a.w)
    for (const ps of [picks, ...narrower.map((a): [string, number][] => [[a.id, 0]])])
      for (let k = 0; k <= 6; k += 0.5)
        for (const s of k ? [k, -k] : [0])
          if (!hit(ps, s) && ps.every((p) => this.inside(boxAt(p, s), room))) {
            picks.splice(0, picks.length, ...ps.map(([id, lx]): [string, number] => [id, lx + s]))
            return
          }
  }

  /**
   * 冰箱位紧挨着中岛时，中岛朝房间一侧的台面外挑 22cm（设备占地里没有这一块），冰箱会顶进台面：
   * 沿墙往旁边让，让不开（旁边是墙、门）就换窄一点的冰箱，都不行才照原样放。返回 [素材, 沿位宽方向偏多少]
   */
  private offIsland(fx: Fixture, room: Room, id: string): [string, number] {
    const tops = this.plan.fixtures
      .filter((k) => k.kind === 'kitchen' && k.variant === 'facing' && k.island)
      .map((k) => bbox([-1, 1].flatMap((s) => [0, 22].map((z) => toWorld(k, s * (k.w / 2 + 1), fixtureDepth(k) / 2 + z)))))
    const boxAt = (a: string, lx: number) => {
      const p = poseOnSpot(fx, a, lx)
      return footprint(a, p.x, p.y, p.rot)
    }
    const hit = (a: string, lx: number) => tops.some((t) => boxesOverlap(boxAt(a, lx), t))
    if (!hit(id, 0)) return [id, 0]
    const home = boxAt(id, 0)
    // 原位就压着的（冰箱位自己、门前通道的边）不算新的妨碍
    const others = this.occ
      .zones(room)
      .filter((z) => z.id !== fx.id && !boxesOverlap(z.box, home))
      .map((z) => z.box)
    const w = ASSET_MAP.get(id)!.w
    const narrower = this.find('fridge', (a) => isMainAppliance(a, 'fridge') && a.w < w).sort((a, b) => b.w - a.w)
    for (const a of [id, ...narrower.map((d) => d.id)])
      for (let k = 0; k <= 24; k++)
        for (const lx of k ? [k, -k] : [0]) {
          const b = boxAt(a, lx)
          if (!hit(a, lx) && this.inside(b, room) && !others.some((o) => boxesOverlap(o, b))) return [a, lx]
        }
    return [id, 0]
  }

  /** 收纳位上的柜子：每个空着的鞋柜位 / 衣柜位 / 食品柜位放一件尺寸合适的（款式按地区、风格挑） */
  cabinets(only?: Fixture['builtinType']) {
    cabinetsOnSpots({ d: this, plan: this.plan, rand: this.rand }, only)
  }

  /** 正在往柜子里收东西（stowAll）：放开「门里的层不能放」和同类数量限制 */
  private isStowing = false
  stowing<T>(fn: () => T): T {
    const [a, b] = [this.isStowing, this.noLimit]
    this.isStowing = true
    this.noLimit = true
    try {
      return fn()
    } finally {
      this.isStowing = a
      this.noLimit = b
    }
  }

  /** 房间里的洗衣机（家具，不含干衣机） */
  washersIn(room: Room) {
    return this.out.filter((f) => !f.z && isMainAppliance(ASSET_MAP.get(f.asset), 'washer') && pointInPolygon(f, room.points))
  }

  /** 洗衣机顶上摆一件（洗衣液、柔软剂） */
  onWasher(washer: Furniture, sel: Sel) {
    const cand = this.find(sel, (a) => !!a.prop && a.form !== 'hanging')
    if (!cand.length) return null
    const rack = this.out.find((f) => !f.z && hasTag(ASSET_MAP.get(f.asset), 'washer-rack') && dist(f, washer) < 60)
    // 上方架着置物架：高瓶子顶到架子的就放到架子上
    for (const a of this.shuffle([...cand]).slice(0, rack ? 4 : 1))
      for (let t = 0; t < 10; t++) {
        const f = this.onLevel(washer, a.id, (this.rand() - 0.5) * 0.7, (this.rand() - 0.5) * 0.6)
        if (f) return f
      }
    if (rack) {
      const n = ASSET_MAP.get(rack.asset)!.surfaces?.filter((l) => l.kind !== 'hook' && !l.inside).length ?? 0
      for (let t = 0; t < 10 && n; t++) {
        const f = this.onLevel(rack, this.pick(cand).id, (this.rand() - 0.5) * 0.7, 0, 0, t % n)
        if (f) return f
      }
    }
    return null
  }

  /** 洗衣机上方置物架：跨在洗衣机（家具）上，背面贴墙；架子要比洗衣机宽、最低一层高过洗衣机 */
  rackOverWasher(room: Room) {
    const washer = this.washersIn(room)[0]
    const wd = washer && ASSET_MAP.get(washer.asset)
    if (!washer || !wd) return null
    const lowest = (a: AssetMeta) => Math.min(a.surface ?? Infinity, ...(a.surfaces ?? []).map((l) => l.y))
    // 最低一层往下还有板厚、横杆、斜撑，离洗衣机顶不能只差几厘米；能用的几款里按风格挑
    const racks = this.find('washer-rack', (a) => !a.prop && !a.mount && a.w >= wd.w + 6 && lowest(a) > wd.h + 8)
    const styled = racks.filter((a) => (a.styles ?? []).includes(this.style))
    for (const rack of this.shuffle([...(styled.length ? styled : racks)])) {
      const f = this.rackOver(room, washer, wd, rack)
      if (f) return f
    }
    return null
  }

  private rackOver(room: Room, washer: Furniture, wd: AssetMeta, rack: AssetMeta) {
    // 架子比洗衣机宽：洗衣机在墙角时往外挪，两侧都不能伸进墙里、压到旁边的设备（洗面台、管道井）
    const others = this.plan.fixtures.filter((f) => f.kind !== 'washer').map((f) => fixtureBox(solidFixture(f)))
    const slack = (rack.w - wd.w) / 2
    const wide = Math.abs(Math.sin((washer.rot * Math.PI) / 180)) < 0.5 ? { x: 0.8, y: 0 } : { x: 0, y: 0.8 }
    // slack + 1：正好贴着侧墙时坐标取整会嵌进去一点，再往外让 1
    for (const lx of [0, slack, -slack, slack + 1, -slack - 1, slack / 2, -slack / 2]) {
      const q = toWorld(washer, lx, -wd.d / 2 + rack.d / 2)
      const p = { x: Math.round(q.x), y: Math.round(q.y) }
      const fp = furnitureBox(rack.id, p.x, p.y, washer.rot)
      if (!this.inside({ x0: fp.x0 - wide.x, y0: fp.y0 - wide.y, x1: fp.x1 + wide.x, y1: fp.y1 + wide.y }, room)) continue
      if (others.some((b) => boxesOverlap(b, fp))) continue
      // 旁边已经摆着的洗衣篮之类（洗衣机、烘干机本来就在架子下面）
      if (this.out.some((o) => !o.z && !this.flat.has(o.id) && !isApplianceOf(o, 'washer') && boxesOverlap(fp, footprint(o.asset, o.x, o.y, o.rot)))) continue
      // 架脚不踩进洗衣机、并排的烘干机里（一排两台时架子只跨得住一台，中间那条腿没地方落）
      const at = { asset: rack.id, ...p, rot: washer.rot }
      if (this.out.some((o) => !o.z && isApplianceOf(o, 'washer') && dist(o, p) < 160 && modelsMeet(at, o, 0.3))) continue
      // 架子高：不顶到墙上挂的东西、不插进窗帘
      if (!this.canPlace(rack.id, p.x, p.y, washer.rot)) continue
      return this.push(rack.id, p.x, p.y, washer.rot)
    }
    return null
  }

  /** 角落小物：盆栽、猫爬架 */
  corner(room: Room, assets: string[]) {
    return this.wall(room, this.pick(assets), { centered: false })
  }

  // ---------- 各类房间 ----------

  ldk(room: Room) {
    const kitchen = this.plan.fixtures.find((f) => f.kind === 'kitchen' && pointInPolygon({ x: f.x, y: f.y }, room.points))
    const kc = kitchen ? { x: kitchen.x, y: kitchen.y } : undefined
    const size = this.household?.members.length ?? 2
    const big = area(room.points) / 10000 > 14 || size >= 3
    // 专属造型风格（中式 / 古典 / 乡村）换成本风格的沙发；换上了就不再优先 L 形转角沙发
    const mainSofa = this.vary(big ? 'sofa3' : 'sofa2')
    const smallSofa = big ? this.vary('sofa2') : mainSofa
    const own = mainSofa !== (big ? 'sofa3' : 'sofa2')
    // 欧美客厅：L 形转角沙发（sectional）优先
    const sectional = this.region === 'west' && !own ? this.shuffle(['lm-corner-sofa-l', 'lm-corner-sofa-r', 'lv-sofa-l-left', 'lv-sofa-l-right'].filter((id) => ASSET_MAP.has(id))) : []
    // 沙发和电视柜一起挑位置（arrange.ts）：沙发背靠墙、离厨房远，电视柜和沙发相对、隔 2–3m、中间不被大件挡住
    const sofas: Slot['options'] = [
      ...sectional.map((id, i) => ({ asset: id, spec: { front: 120 }, bias: -i })),
      { asset: mainSofa, spec: { front: 150 }, bias: sectional.length ? -10 : 0 },
      { asset: smallSofa, spec: { front: 110 }, bias: -15 },
    ]
    const [sofa, tv] = this.major(room, [
      { kind: 'sofa', options: sofas, far: kc, miss: 150 },
      { kind: 'tv', options: [{ asset: this.vary('tv-board'), spec: { front: 120, centered: true } }], miss: 90 },
    ])
    if (sofa) {
      const fd = frontDir(sofa.rot)
      const def = ASSET_MAP.get(sofa.asset)!
      // 茶几、地毯在沙发前 60；电视柜正对着、离得近时放在两者之间
      let ahead = 60
      if (tv && Math.round(Math.abs(tv.rot - sofa.rot)) === 180) {
        const gap = Math.abs((tv.x - sofa.x) * fd.x + (tv.y - sofa.y) * fd.y) - def.d / 2 - ASSET_MAP.get(tv.asset)!.d / 2
        ahead = Math.min(60, Math.max(35, gap * 0.4))
      }
      const tableAt = add({ x: sofa.x, y: sofa.y }, mul(fd, def.d / 2 + ahead))
      const rugAsset = this.rand() < 0.5 ? 'rug-round' : 'rug'
      // 地毯铺在茶几位置；贴到墙边时往房间里挪，不让边缘压进墙里；门扇离地只有 1，扫过的地方也不铺
      const rug = this.vary(rugAsset)
      const mid = centroid(room.points)
      // 也不压到厨房、中岛的踢脚（毯子比踢脚的缝厚）和垂到地面的窗帘；原来那款铺不下就换小一号的
      const swings = [...this.occ.zoneBoxes(room, [SWING_ZONES]), ...this.plan.fixtures.filter((f) => pointInPolygon(f, room.points)).map(fixtureBox), ...this.occ.curtains.filter(([, lo]) => lo < 3).map(([b]) => b)]
      const size = (a: AssetMeta) => a.w * a.d
      const rd = ASSET_MAP.get(rug)!
      const smaller = this.find('rug', (a) => a.type === rd.type && a.h <= 3 && size(a) < size(rd) && Math.min(a.w, a.d) >= 80).sort((a, b) => size(b) - size(a))
      const lay = (id: string) => {
        for (let k = 0; k <= 100; k += 5) {
          const t = Math.min(1, k / Math.max(1, dist(tableAt, mid)))
          const p = add(tableAt, mul(add(mid, mul(tableAt, -1)), t))
          const fp = footprint(id, Math.round(p.x), Math.round(p.y), sofa.rot)
          if (this.inside(fp, room) && !swings.some((b) => boxesOverlap(b, fp)) && this.occ.fits(id, p.x, p.y, sofa.rot)) return this.push(id, p.x, p.y, sofa.rot, true)
        }
        return null
      }
      if (!lay(rug)) smaller.some((a) => lay(a.id))
      this.freePush(room, 'coffee-table', 0, tableAt, 10)
      if (this.rand() < 0.7) this.loungeSeat(room, tableAt, { x: fd.y, y: -fd.x })
      // 沙发旁的落地灯：贴着沙发扶手、靠墙（锚在沙发上），两侧都放不下才在附近靠墙找
      if (this.rand() < 0.55) {
        const s = this.rand() < 0.5 ? 1 : -1
        const lamp = this.vary('floor-lamp')
        const ld = ASSET_MAP.get(lamp)!
        const back = add({ x: sofa.x, y: sofa.y }, mul(fd, -def.d / 2 + ld.d / 2 + 1))
        const side = { x: fd.y, y: -fd.x }
        const at = (k: number) => add(back, mul(side, k * (def.w / 2 + ld.w / 2 + 4)))
        if (!this.anchored(room, lamp, at(s).x, at(s).y, sofa.rot) && !this.anchored(room, lamp, at(-s).x, at(-s).y, sofa.rot))
          this.wall(room, 'floor-lamp', { near: add({ x: sofa.x, y: sofa.y }, mul(side, s * (def.w / 2 + 25))), nearMax: 90, centered: false })
      }
    }
    // 中式 / 欧美有独立的餐厅（客餐厅一体但分区）：餐桌摆在餐厅里
    if (!this.plan.rooms.some((r) => r.kind === 'dining')) this.dining(room, kitchen)
    const cats = this.household?.members.some((m) => m.interests.includes('cats')) ?? false
    this.corner(room, ['monstera', 'monstera', 'floor-lamp', ...(cats ? ['cat-tower'] : [])])
    if (this.rand() < 0.6) this.corner(room, ['bookshelf', 'monstera'])
    // 专属造型风格：再摆一件本风格的标志性落地件（中式屏风、古典落地座钟 / 壁炉、乡村砖石壁炉…）
    const st = this.style
    if (SHAPE_STYLES.has(st) && this.rand() < 0.5) this.floorOf(room, ['clock', 'partition', 'heater'], { front: 60 }, (a) => isNativeTo(a, st))
  }

  dining(room: Room, kitchen?: Fixture, small = false, want?: string): Furniture | null {
    // 一张桌子周围的椅子是同一款（换款只换一次）
    let chairId = this.vary('dining-chair')
    let target: Vec
    let rot = 0
    if (kitchen) {
      const kd = kitchen.kind === 'kitchen' && kitchen.variant === 'facing' ? 200 : 65
      const fd = frontDir(kitchen.rot)
      target = add({ x: kitchen.x, y: kitchen.y }, mul(fd, kd / 2 + 110))
      rot = kitchen.rot % 180
    } else {
      const b = bbox(room.points)
      target = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }
    }
    const size = this.household?.members.length ?? (small ? 2 : 4)
    const asset = want ?? (size > 4 ? 'dining-table-l' : 'dining-table')
    // 四周留 45 的走道；放不下（落地窗前、门口都要留通道）就换标准尺寸、再把走道收窄到 30
    const table =
      this.freePush(room, asset, rot, target, 45) ?? (asset !== 'dining-table' ? this.freePush(room, 'dining-table', rot, target, 45) : null) ?? this.freePush(room, 'dining-table', rot, target, 30) ?? this.freePush(room, 'dining-table', (rot + 90) % 180, target, 30)
    if (!table) return null
    const chairs: Furniture[] = []
    const def = ASSET_MAP.get(table.asset)!
    // 长边两侧各两把椅子，椅背朝外（按家里人数，最多每边 3 把）
    const fd = frontDir(table.rot)
    const side = { x: fd.y, y: -fd.x }
    const obs = this.obstacles(room).filter((o) => !boxOverlaps(o, footprint(table.asset, table.x, table.y, table.rot)))
    const n = Math.max(1, Math.min(def.w > 140 ? 3 : 2, Math.ceil(size / 2)))
    // 宽椅面 / 带扶手的代表造型（比默认餐椅宽，尺寸相当的换款里挑不到）：桌边排得下时偶尔用
    const wide = HALF_SHAPE_STYLES.has(this.style) ? this.find('dining-chair', (a) => signature(a, this.style) && a.w > 52 && a.w <= 60 && a.d <= 55 && n * (a.w + 4) <= def.w) : []
    if (wide.length && this.rand() < 0.4) chairId = this.pick(wide).id
    const pitch = Math.max(52, ASSET_MAP.get(chairId)!.w + 4)
    const spots: { p: Vec; dir: Vec; rot: number }[] = []
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        if (s > 0 && i >= size - n && size > 1 && n * 2 > size) continue
        const along = n === 1 ? 0 : (i - (n - 1) / 2) * pitch
        spots.push({ p: add(add({ x: table.x, y: table.y }, mul(fd, s * (def.d / 2 + 6))), mul(side, along)), dir: mul(fd, s), rot: s > 0 ? (table.rot + 180) % 360 : table.rot })
      }
    const out = this.pullOut(table, chairId, spots)
    for (const { p: p0, dir, rot } of spots) {
      const p = add(p0, mul(dir, out))
      const fp = footprint(chairId, p.x, p.y, rot)
      if (!this.inside(fp, room) || obs.some((o) => boxOverlaps(o, fp)) || !this.occ.fits(chairId, p.x, p.y, rot)) continue
      chairs.push(this.push(chairId, p.x, p.y, rot))
    }
    // 桌子和椅子是一组：校验时整组换个位置重摆
    this.group(table, chairs, () => this.dining(room, kitchen, small, want))
    return table
  }

  /** 落地放一件：按选择器在素材里挑（不含摆件、壁挂） */
  floorOf(room: Room, sel: Sel, opts: Partial<PlaceSpec> = {}, filter: (a: AssetMeta) => boolean = () => true) {
    const cand = this.find(sel, (a) => !a.prop && !a.mount && !a.stick && !a.fixture && Math.max(a.w, a.d) <= 240 && filter(a))
    // 先试带当前风格的款
    const styled = this.shuffle(this.styledPool(cand))
    for (const a of [...styled, ...this.shuffle(cand.filter((c) => !styled.includes(c)))].slice(0, 4)) {
      const f = this.wall(room, a.id, opts)
      if (f) return f
    }
    return null
  }

  /** 摆件撒在房间里的台面 / 层板上 */
  propsOf(room: Room, sel: Sel, n: number) {
    this.scatter(room, this.find(sel, (a) => !!a.prop && !a.stick && !a.form?.includes('hanging')), n)
  }

  /** 功能房：按用途布置；房主的职业 / 兴趣摆件之后由 personalize 补上 */
  funcRoom(room: Room) {
    const p = this.purposeOf.get(room.id) ?? 'study'
    const owner = this.studyOf.get(room.id)
    const b = bbox(room.points)
    const c = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }
    const seat = (desk: Furniture | null, gaming = false) => {
      if (!desk) return
      const g = gaming ? this.find('gaming-chair', (a) => !a.prop && a.category !== 'tabletop') : []
      this.seatAt(room, desk, g.length ? this.pick(g).id : this.chairAsset(), ASSET_MAP.get(desk.asset)!.d / 2 + 12)
    }
    switch (p) {
      case 'study':
        return this.study(room)
      case 'library':
        this.study(room)
        this.floorOf(room, 'bookshelf', { front: 40 })
        this.floorOf(room, 'bookshelf', { front: 40 })
        this.floorOf(room, 'armchair', { front: 50 })
        this.freePush(room, 'floor-lamp', 0, c, 0)
        this.propsOf(room, ['book', 'manga'], 6)
        break
      case 'gaming': {
        // 两个人都爱打游戏（一个 Lv.3 以上、另一个至少 Lv.2）：双人并排电竞台，两把电竞椅
        const duo = this.duoGaming(room)
        const desk = duo ?? this.floorOf(room, 'gaming-desk', { front: 80 }) ?? this.wall(room, 'desk', { front: 70 })
        if (!duo) seat(desk, true)
        if (desk && !duo) {
          for (const sel of ['monitor', 'keyboard', 'mouse', 'headset'] as const)
            for (const a of this.shuffle(this.find(sel, (a) => !!a.prop && a.form !== 'hanging')).slice(0, 2)) if (this.onLevel(desk, a.id, (this.rand() - 0.5) * 0.6, (this.rand() - 0.5) * 0.3, 0)) break
        }
        this.floorOf(room, 'pc', { front: 30 })
        this.floorOf(room, 'tv-stand', { front: 80 })
        this.freePush(room, this.pick(['beanbag', 'beanbag', 'rug-round']), 0, c, 20, true)
        this.floorOf(room, ['display-cabinet', 'figure'], { front: 40 })
        this.propsOf(room, ['video-game', 'figure'], 5)
        break
      }
      case 'music': {
        const owned = owner?.interests.includes('music') ? interestFloor('music') : []
        for (const a of this.shuffle(owned).slice(0, 3)) this.wall(room, a.id, { front: 60 })
        this.floorOf(room, 'music-stand', { front: 40 })
        this.floorOf(room, 'guitar', { front: 30 })
        this.floorOf(room, 'stool', { front: 30 })
        this.floorOf(room, ['bookshelf', 'record-shelf'], { front: 40 })
        this.propsOf(room, ['music-accessory', 'record', 'headset'], 4)
        break
      }
      case 'theater': {
        // 沙发和电视柜 / 音响相对摆（同客厅的打分规则）
        const sofaIds = this.shuffle(this.find('sofa', (a) => !a.prop && !a.mount && !a.stick && !a.fixture && a.w <= 200)).slice(0, 3)
        const tvIds = this.shuffle(this.find(['tv-stand', 'hifi'], (a) => !a.prop && !a.mount && !a.stick && !a.fixture && Math.max(a.w, a.d) <= 240)).slice(0, 2)
        const [sofa] = this.major(room, [
          { kind: 'sofa', options: sofaIds.map((a, i) => ({ asset: a.id, spec: { front: 120 }, bias: -i })), miss: 60 },
          { kind: 'tv', options: tvIds.map((a, i) => ({ asset: a.id, spec: { front: 120 }, bias: -i })), miss: 30 },
        ])
        const screen = this.find('projector-screen', (a) => !!a.mount)
        if (screen.length) this.mount(room, this.pick(screen).id)
        if (sofa) this.freePush(room, this.pick(['coffee-table', 'rug-round']), 0, c, 10, true)
        this.floorOf(room, ['record-shelf', 'bookshelf'], { front: 40 })
        this.propsOf(room, 'home-theater', 4)
        break
      }
      case 'hobby': {
        const it = owner?.interests.find((i) => ['maker', 'models', 'crafts', 'collecting', 'otaku', 'boardgames', 'photo'].includes(i))
        const desk = this.floorOf(room, it === 'maker' ? 'workbench' : ['desk', 'workbench'], { front: 70, underWindow: true })
        seat(desk)
        if (it) for (const a of this.shuffle(interestFloor(it)).slice(0, 3)) this.wall(room, a.id, { front: 40 })
        this.floorOf(room, 'shelving', { front: 40 })
        // 棋牌按地区（regionalGames 对非棋牌不起作用）
        const pool = it ? this.regionalGames(interestProps(it)) : []
        if (it && desk) for (const a of this.shuffle(pool).slice(0, 4)) this.onLevel(desk, a.id, (this.rand() - 0.5) * 0.7, (this.rand() - 0.5) * 0.4, Math.round((this.rand() - 0.5) * 40))
        if (it) this.scatter(room, pool, 4)
        break
      }
      case 'cards': {
        // 棋牌室：按地区摆牌桌 / 棋桌 + 四个座位，边上茶台、落地灯，柜子上撒棋牌
        const ids =
          this.region === 'cn'
            ? [...this.find('mahjong-table').map((a) => a.id), 'hg-mj-fold']
            : this.region === 'jp'
              ? [room.kind === 'japanese' ? 'hg-jantaku' : 'int-mahjong-table']
              : ['hg-pool-table', 'hg-game-table-round']
        for (const id of this.shuffle(ids)) {
          const ok =
            id === 'hg-pool-table'
              ? this.freeFit(room, id, 60)
              : id === 'hg-game-table-round'
                ? this.gameTable(room, id, this.seatFor(room), [0, 2], 40, (t) => this.onLevelAny(t, 'chess'))
                : this.gameTable(room, id, this.seatFor(room), [0, 1, 2, 3], 50)
          if (ok) break
        }
        if (this.region === 'cn') this.floorOf(room, /^sw-cn-chatai$/, { front: 60 })
        this.floorOf(room, 'shelving', { front: 40 })
        this.freePush(room, 'floor-lamp', 0, c, 0)
        this.scatter(room, this.regionalGames(this.find('tabletop-game', (a) => !!a.prop)), 4)
        break
      }
      case 'gym': {
        // 成套的家庭健身房：一台有氧器械（跑步机 / 动感单车 / 划船机 / 椭圆机）+ 一件力量器械（卧推凳 / 深蹲架，房间小不放深蹲架）
        // + 哑铃架，墙边一面落地镜，地上铺瑜伽垫或拼接地垫；房间大再加瑜伽球 / 瑜伽垫架、拳击沙袋。哑铃、毛巾、水壶撒在架子上
        const m2 = area(room.points) / 10000
        const fit = (a: AssetMeta) => !a.mount && Math.max(a.w, a.d) <= 220
        this.floorOf(room, 'cardio', { front: 50 }, fit)
        this.floorOf(room, 'strength', { front: 60 }, (a) => fit(a) && (m2 >= 12 || Math.max(a.w, a.d) <= 130))
        this.floorOf(room, 'weights', { front: 50 }, (a) => fit(a) && !!a.surface)
        this.floorOf(room, 'floor-mirror', { front: 40 })
        const mats = this.find(['yoga-mat', 'play-mat'], (a) => a.h <= 3 && hasTag(a, 'sports-gear'))
        this.freePush(room, mats.length ? this.pick(mats).id : 'rug-round', 0, c, 10, true)
        if (this.rand() < 0.6) this.floorOf(room, 'yoga', { front: 30 }, (a) => fit(a) && a.h > 3)
        if (m2 >= 9 && this.rand() < 0.3) this.floorOf(room, /^fit-punching-bag$/, { front: 60 })
        this.propsOf(room, ['weights', 'towel', 'water-bottle'], 4)
        break
      }
      case 'play': {
        // 儿童游戏室：中间铺地垫，靠墙玩具收纳柜 + 绘本架，一套儿童桌椅；再挑两三件大玩具（帐篷、滑梯、木马、球池、过家家厨房…），
        // 家里有婴儿才放游戏围栏、学步车这类
        const baby = !!this.household?.members.some((m) => m.age < 3)
        const mats = this.find(['play-mat', 'rug'], (a) => a.h <= 3 && (hasTag(a, 'play-mat') || a.category === 'kids') && !hasTag(a, 'sports-gear'))
        this.freePush(room, mats.length ? this.pick(mats).id : 'rug-round', 0, c, 0, true)
        this.floorOf(room, 'toy-storage', { front: 50 })
        if (this.rand() < 0.7) this.floorOf(room, 'book-sling', { front: 40 })
        if (!this.floorOf(room, /^lm-kids-table-set$/, { front: 50 }) && this.rand() < 0.6) {
          const desk = this.floorOf(room, 'desk', { front: 50 }, (a) => hasTag(a, 'for-kids'))
          if (desk) this.seatAt(room, desk, this.find('chair', (a) => hasTag(a, 'for-kids') && !a.prop && a.h <= 70)[0]?.id ?? this.chairAsset(), ASSET_MAP.get(desk.asset)!.d / 2 + 12)
        }
        // 婴儿专用的（for-baby：围栏、学步车、推车、床铃、婴儿摇椅…）家里有婴儿才摆
        const toys = ALL().filter((a) => a.category === 'kids' && hasTag(a, 'toy') && !a.prop && !a.mount && Math.max(a.w, a.d) <= 160 && (baby || !hasTag(a, 'for-baby')))
        let n = 2 + Math.floor(this.rand() * 2)
        for (const a of this.shuffle(toys)) {
          if (n <= 0) break
          if (this.wall(room, a.id, { front: 50 })) n--
        }
        this.propsOf(room, 'toy', 6)
        break
      }
      case 'guest': {
        let bed: Furniture | null = null
        if (room.kind === 'japanese') {
          // 和室打地铺：多半是布団，偶尔是待客的床垫（三折垫、充气床垫），铺不下再换布団
          const pads = this.find('bedding', (a) => hasTag(a, 'for-guests') && isSleepable(a))
          if (!(pads.length && this.rand() < 0.3 && this.wall(room, this.pick(pads).id, { front: 45 }))) this.wall(room, 'futon', { front: 20 })
        } else {
          // 客房的床：同样按床的规则挑位置，床头柜跟着床
          bed = this.major(room, [{ kind: 'bed', options: [{ asset: this.pick([this.vary('bed-single'), this.vary('bed-semi-double'), 'lv-sofa-bed']), spec: { front: 45 } }, { asset: 'bed-semi-single', spec: { front: 30 }, bias: -30 }], miss: BED_MISS }])[0]
          if (bed) this.bedPlaced(room, bed)
        }
        if (room.kind === 'japanese') this.wall(room, 'nightstand', { front: 30 })
        // 客人用的：立着的旅行箱 / 摊开箱子的行李架，挂外套的衣帽架 / 挂衣架，床尾叠好的一套毛巾；地方大放一把单人椅
        this.floorOf(room, 'luggage', { front: 30 }, (a) => a.form === 'standing' || hasTag(a, 'for-guests'))
        const rail = this.floorOf(room, ['clothes-rail', 'coat-rack'], { front: 40 }, (a) => !hasTag(a, 'wardrobe', 'seat'))
        const rd = rail && ASSET_MAP.get(rail.asset)
        if (rail && hasTag(rd, 'coat-rack') && !hasTag(rd, 'clothes-rail')) this.coatsOn(rail, 1 + Math.floor(this.rand() * 2))
        if (bed && this.rand() < 0.6) {
          const towels = this.find('towel', (a) => !!a.prop && (a.form === 'stacked' || (a.form === 'folded' && hasTag(a, 'wet-supply'))))
          if (towels.length) this.onLevel(bed, this.pick(towels).id, (this.rand() - 0.5) * 0.4, 0.3)
        }
        if (area(room.points) / 10000 >= 8 && this.rand() < 0.4) this.floorOf(room, 'armchair', { front: 50 }, (a) => a.w <= 90)
        break
      }
      case 'closet': {
        // 衣帽间：一两个衣柜（大房间两个）+ 一排落地挂衣杆（wearDress 挂满衣服），斗柜、落地镜，偶尔一棵衣帽架；收纳箱、帽子、包撒在柜顶
        const m2 = area(room.points) / 10000
        const notHall = (a: AssetMeta) => a.category !== 'entrance'
        for (let i = 0; i < (m2 >= 9 ? 2 : 1); i++) this.floorOf(room, 'wardrobe', { front: 60 }, notHall)
        this.floorOf(room, 'garment-rail', { front: 50 })
        this.floorOf(room, 'dresser', { front: 50 })
        this.floorOf(room, 'floor-mirror', { front: 40 })
        if (this.rand() < 0.35) this.coatTree(room)
        this.propsOf(room, ['storage-box', 'hat', 'bag'], 4)
        break
      }
    }
    if (room.kind === 'western' && this.rand() < 0.6) this.corner(room, ['monstera', 'floor-lamp', 'beanbag'])
  }

  /** 书房 / 兴趣房：没有床，大书桌 + 椅子 + 书架 */
  study(room: Room) {
    const desks = this.find('big-desk', (a) => !a.prop)
    const deskAny = this.vary('desk')
    // 书桌和书架一起挑位置（书桌靠窗 / 侧对窗、背后不对门；书架占完整的墙段）
    const [desk] = this.major(room, [
      {
        kind: 'desk',
        options: [
          { asset: desks.length ? this.vary(this.pick(desks).id) : deskAny, spec: { front: 80, underWindow: true } },
          { asset: deskAny, spec: { front: 70 }, bias: -5 },
          { asset: deskAny, spec: { front: 45, underWindow: true }, bias: -10 },
        ],
        miss: 100,
      },
      { kind: 'cabinet', options: [{ asset: this.vary(this.pick(['bookshelf', 'bookshelf', 'dresser'])), spec: { front: 50 } }], miss: 20 },
    ])
    if (desk) {
      const owner = this.studyOf.get(room.id)
      const gaming = owner?.interests.includes('gaming') ? this.find('gaming-chair', (a) => !a.prop) : []
      this.seatAt(room, desk, gaming.length ? this.pick(gaming).id : this.chairAsset(), ASSET_MAP.get(desk.asset)!.d / 2 + 12)
    }
  }

  western(room: Room) {
    if (this.studyOf.has(room.id) && !this.occupants.get(room.id)?.length) return this.funcRoom(room)
    const m2 = area(room.points) / 10000
    const people = this.occupants.get(room.id) ?? []
    const kid = people.length === 1 && people[0].role === 'child' ? people[0] : null
    // 中式 / 欧美的卧室没有日式的押入れ / クローゼット：没有嵌入式衣柜和衣帽间时要放衣柜
    const hasCloset = this.plan.fixtures.some((x) => x.kind === 'builtin' && x.builtinType === 'closet' && pointInPolygon(x, room.points)) || this.plan.rooms.some((o) => o.kind === 'storage' && edgesOf(room.points).some((e) => sharedIntervals(e, o).length > 0))
    const earlyWardrobe = this.region !== 'jp' && !hasCloset
    const needsDesk = !people.length || people.some((m) => JOBS[m.job].wfh || m.job === 'student' || m.job === 'schoolkid') || this.rand() < 0.4
    const kidDesk = kid && kid.age >= 6 && kid.age < 13 && ASSET_MAP.has('kid-desk')
    const deskId = this.vary(kidDesk ? 'kid-desk' : 'desk')
    const slots: Slot[] = [this.bedSlot(room)]
    // 两个人住：双人床、并排的两张都放不下（或放了会堵门）、只放得下一张单人床时，再找个地方放第二张单人床，各睡各的
    const second = this.sharedRoom(room) ? this.secondBedSlot() : null
    if (second) slots.push(second)
    if (earlyWardrobe)
      slots.push({
        kind: 'cabinet',
        options: [
          { asset: this.vary('wardrobe'), spec: { front: 60 } },
          { asset: this.vary('dresser'), spec: { front: 50 }, bias: -8 },
          { asset: this.vary('wardrobe'), spec: { front: 0 }, bias: -15 },
        ],
        miss: 40,
      })
    // 房间挤（落地窗前、门的开合范围都不能占）：桌前少留一点空间也行，椅子照样放得下
    if (needsDesk && !(kid && kid.age < 6))
      slots.push({
        kind: 'desk',
        options: [
          { asset: deskId, spec: { front: 70, underWindow: true } },
          { asset: deskId, spec: { front: 45, underWindow: true }, bias: -6 },
        ],
        miss: 110,
      })
    if (!earlyWardrobe && m2 >= 7.5) slots.push({ kind: 'cabinet', options: [{ asset: this.vary(this.pick(['wardrobe', 'dresser', 'bookshelf'])), spec: { front: 60 } }], miss: 15 })
    const got = this.major(room, slots)
    const bed = got[0]
    const desk = got[slots.findIndex((x) => x.kind === 'desk')] ?? null
    const bed2 = second ? got[slots.indexOf(second)] : null
    // 四面墙都被门窗占着、哪儿都靠不了床的小洋室：日式人家铺被褥睡（白天也就这么铺着），几个人住铺几床
    if (!bed && this.region === 'jp' && people.length) this.futons(room, Math.min(2, people.length))
    if (bed2 && second) this.bedPlaced(room, bed2, second)
    if (bed) {
      this.bedPlaced(room, bed, slots[0])
      const def = ASSET_MAP.get(bed.asset)!
      const head = add({ x: bed.x, y: bed.y }, mul(frontDir(bed.rot), -def.d / 2))
      if (this.rand() < 0.6) this.wall(room, 'bear', { near: head, nearMax: def.w / 2 + 80 })
    }
    if (desk) {
      const gamer = people.some((m) => m.interests.includes('gaming'))
      const gaming = gamer ? this.find('gaming-chair', (a) => !a.prop) : []
      this.seatAt(room, desk, kidDesk && ASSET_MAP.has('kid-chair') ? this.vary('kid-chair') : gaming.length ? this.pick(gaming).id : this.chairAsset(), 38)
    }
    const b = bbox(room.points)
    this.freePush(room, 'rug-round', 0, { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }, 0, true)
    // 猫爬架只给养猫的人家（猫本身由会动的角色负责，不再随手摆不会动的猫摆件）
    const cats = this.household?.members.some((m) => m.interests.includes('cats')) ?? false
    this.corner(room, ['monstera', 'stand-mirror', ...(cats ? ['cat-tower'] : []), 'beanbag', 'floor-lamp'])
  }

  /** 第二张单人床（只在第一张是单人床时才放，见 Slot.afterSingle） */
  secondBedSlot(): Slot {
    const options: Slot['options'] = [this.vary('bed-single'), this.vary('bed-semi-single')].flatMap((id, i) => [
      { asset: id, spec: { front: 45 }, bias: -10 * i },
      { asset: id, spec: { front: 45 }, bias: -10 * i - 15, side: true },
      { asset: id, spec: { front: 10 }, bias: -10 * i - 25 },
    ])
    return { kind: 'bed', options, miss: 60, afterSingle: true }
  }

  /** 在房间中间的空地上并排铺 n 床被褥（找不到地方就少铺） */
  futons(room: Room, n: number) {
    const def = ASSET_MAP.get('futon')
    if (!def) return
    const c = centroid(room.points)
    for (const rot of [0, 90]) {
      const first = this.freePush(room, 'futon', rot, c, 0)
      if (!first) continue
      this.fixed.add(first.id)
      const side = frontDir(rot + 90)
      for (let k = 1; k < n; k++)
        for (const s of [1, -1]) {
          const p = add({ x: first.x, y: first.y }, mul(side, s * k * (def.w + 4)))
          const f = this.anchored(room, 'futon', p.x, p.y, rot)
          if (f) {
            this.fixed.add(f.id)
            break
          }
        }
      return
    }
  }

  /** 每个居室的床（之后挂床头壁灯、摆床上的玩偶用） */
  beds = new Map<string, Furniture>()

  /** 床的位置（并排的两张床按合起来的那一块记）：床边留空、床头柜按它算 */
  private bedPick = new Map<string, Pick>()

  /** 两个人住的房间（夫妻、两人同住）：双人床一侧靠墙也行，放不下双人床先考虑两张单人床并排 */
  sharedRoom(room: Room) {
    return (this.occupants.get(room.id)?.length ?? 0) >= 2
  }

  /** 床的那一格：备选见 bedOptions */
  bedSlot(room: Room, front?: number): Slot {
    const options = this.bedOptions(room).map((o) => (front === undefined ? o : { ...o, spec: { ...o.spec, front } }))
    return { kind: 'bed', options, miss: BED_MISS, shared: this.sharedRoom(room) }
  }

  /**
   * 床的备选：按住户和面积挑规格（夫妻 double / queen，小孩婴儿床 / 儿童床，其余按面积），越往后扣分越多：
   *   两个人住：双人床（两侧都能下床优先，arrange 里一侧靠墙也行）→ 双人床长边贴墙（床头顶墙角）→ 双人床床尾少留空间 → 两张单人床并排 → 单人床；
   *   一个人住：放不下就换小一号（双人床两侧都要能下床），再不行单人床长边贴墙。
   * 最后是少留床前空间的小单人床
   */
  bedOptions(room: Room): Slot['options'] {
    const m2 = area(room.points) / 10000
    const people = this.occupants.get(room.id) ?? []
    const couple = people.filter((m) => m.role === 'self' || m.role === 'partner').length >= 2
    const kid = people.length === 1 && people[0].role === 'child' ? people[0] : null
    const sizes = ['bed-semi-single', 'bed-single', 'bed-semi-double', 'bed-double', 'bed-queen'].map((id) => this.vary(id))
    let want = m2 < 7 ? 0 : m2 < 9 ? 1 : m2 < 11 ? 2 : m2 < 13.5 ? 3 : 4
    if (couple) want = Math.max(this.region === 'west' ? 4 : 3, want)
    else if (people.length) want = Math.min(want, this.region === 'west' ? 3 : 2)
    const beds: Slot['options'] = []
    // 婴儿床 / 儿童床有多种款式：同系列里随便挑几款
    if (kid && kid.age < 3) for (const v of this.shuffle(sameType('kid-crib')).slice(0, 3)) beds.push({ asset: v, spec: { front: 40 } })
    if (kid && kid.age < 10) for (const v of this.shuffle(sameType('kid-bed')).slice(0, 3)) beds.push({ asset: v, spec: { front: 40 }, bias: -5 })
    const pre = beds.length ? 10 : 0
    if (this.sharedRoom(room) && want >= 2) {
      for (let i = want; i >= 2; i--) beds.push({ asset: sizes[i], spec: { front: 45 }, bias: -12 * (want - i) - pre })
      for (let i = want; i >= 2; i--) beds.push({ asset: sizes[i], spec: { front: 45 }, bias: -12 * (want - i) - 15 - pre, side: true })
      // 床尾少留一点（两侧能下床就行）
      for (let i = want; i >= 2; i--) beds.push({ asset: sizes[i], spec: { front: 10 }, bias: -12 * (want - i) - 25 - pre })
      for (const id of [sizes[1], sizes[0]]) beds.push({ asset: id, spec: { front: 45 }, bias: -45 - pre, twin: true })
      for (let i = 1; i >= 0; i--) beds.push({ asset: sizes[i], spec: { front: 45 }, bias: -80 - 12 * (1 - i) - pre })
    } else {
      for (let i = want; i >= 0; i--) beds.push({ asset: sizes[i], spec: { front: 45 }, bias: -12 * (want - i) - pre })
      for (let i = Math.min(want, 1); i >= 0; i--) beds.push({ asset: sizes[i], spec: { front: 45 }, bias: -30 - 12 * (want - i) - pre, side: true })
    }
    beds.push({ asset: 'bed-semi-single', spec: { front: 30 }, bias: -100 })
    beds.push({ asset: 'bed-semi-single', spec: { front: 30 }, bias: -110, side: true })
    return beds
  }

  /**
   * 床摆好之后：记下来、登记下床的空间（双人床两侧，单人床空着的那一侧），床头柜跟着床放。
   * 校验时床挡了通道，就按同样的备选和打分在这个房间里另挑一个位置（床头柜跟着走）
   */
  bedPlaced(room: Room, bed: Furniture, slot?: Slot) {
    this.beds.set(room.id, bed)
    if (slot) {
      // 挪床时不换成更窄的床（夫妻的双人床不会因为让通道变成单人床）：挪不开就放回原处
      const w = pickWidth(this.bedPick.get(bed.id) ?? bed)
      const same = { ...slot, options: slot.options.filter((o) => (ASSET_MAP.get(o.asset)?.w ?? 0) * (o.twin ? 2 : 1) >= w - 1) }
      this.recipes.set(bed.id, () => {
        const [b] = this.major(room, [same])
        if (b) this.bedPlaced(room, b, slot)
        return b
      })
    }
    const hard = this.hardIn(room)
    const pick = this.bedPick.get(bed.id) ?? bed
    // 空着的那几侧登记成下床的空间（双人床在一个人住的房间里两侧都空着，两个人住的房间里至少一侧）
    for (const b of bedSides(pick).filter((b) => this.inside(b, room) && !hard.some((h) => boxesOverlap(h, b)))) this.occ.hold(room, b, 'bedside', bed.id)
    this.nightstands(room, bed, pick)
  }

  /**
   * 大件按「候选 + 打分」摆（arrange.ts）：几样大件一起挑位置，返回和 slots 对应的家具（放不下的为 null）。
   */
  major(room: Room, slots: Slot[]): (Furniture | null)[] {
    const g = this.useGrid(room)
    const asFurniture = (p: Pick): Furniture[] => (p.twin ? twinCenters(p) : [p]).map((c, i) => ({ id: `pick-${i}`, asset: p.asset, x: c.x, y: c.y, rot: p.rot, color: 0 }))
    const unreached = (ps: Pick[]) => g?.misses([...this.out, ...ps.flatMap(asFurniture)]).length ?? 0
    const picks = arrange({ plan: this.plan, room, occ: this.occ, rand: this.rand, ctx: this.ctx(), canPlace: (a, x, y, r) => this.canPlace(a, x, y, r), fronts: this.openFronts(room), openZone, unreached }, slots)
    return picks.map((p, i) => {
      if (p?.twin) {
        // 两张单人床并排：第一张当「这张床」，第二张跟着它（一起挪、一起拿掉）
        const [a, b] = twinCenters(p)
        const f = this.push(p.asset, a.x, a.y, p.rot)
        const g = this.push(p.asset, b.x, b.y, p.rot)
        this.groupOf.set(g.id, f.id)
        this.fixed.add(f.id)
        this.fixed.add(g.id)
        this.bedPick.set(f.id, p)
        return f
      }
      // 床不走同款数量限制（两个人住的房间可以有两张同款单人床）
      const f = p && (slots[i].kind === 'bed' || this.allow(p.asset, p)) ? this.push(p.asset, p.x, p.y, p.rot) : null
      if (f) this.fixed.add(f.id)
      // 衣柜 / 大柜：校验时可以按同样的规则在这个房间里另挑位置（床由 bedPlaced 另设；书桌、沙发、电视柜上摆着电脑、电视，不挪）
      if (f && slots[i].kind === 'cabinet') this.recipes.set(f.id, () => this.major(room, [slots[i]])[0])
      return f
    })
  }

  /**
   * 床头柜跟着床：贴着床头那面墙放在床的一侧（离门远的一侧优先），双人床两侧各一个（放得下的话）。
   * 两侧都放不下才退回在床头附近靠墙找空位。
   */
  nightstands(room: Room, bed: Furniture, pick: Pick = bed) {
    const def = { ...ASSET_MAP.get(bed.asset)!, w: pickWidth(pick) }
    const f = frontDir(bed.rot)
    const side = { x: f.y, y: -f.x }
    const back = add({ x: pick.x, y: pick.y }, mul(f, -def.d / 2))
    const door = firstDoorCenter(room, this.plan)
    const order = [-1, 1].sort((a, b) => (door ? dist(add(back, mul(side, b * def.w)), door) - dist(add(back, mul(side, a * def.w)), door) : 0))
    const id = this.vary('nightstand')
    const nd = ASSET_MAP.get(id)!
    const want = (def.w >= 120 && !hasTag(def, 'crib')) || pick.twin ? 2 : 1
    let n = 0
    for (const k of order) {
      if (n >= want) break
      const p = add(add(back, mul(f, nd.d / 2 + 1)), mul(side, k * (def.w / 2 + nd.w / 2 + 3)))
      const ns = this.anchored(room, id, p.x, p.y, bed.rot)
      if (ns) {
        this.groupOf.set(ns.id, bed.id)
        n++
      }
    }
    if (!n) {
      const ns = this.wall(room, 'nightstand', { near: back, nearMax: def.w / 2 + 40 })
      if (ns) this.groupOf.set(ns.id, bed.id)
    }
  }

  /**
   * 跟着主件放的配套件：在 (x, y, rot) 这个锚点放 asset，要整块在房间里、不压禁放区（门窗前、设备和它的使用空间、楼梯口）和已摆的家具，
   * 立体上不冲突、数量限制允许。放下了返回家具。
   */
  anchored(room: Room, asset: string, x: number, y: number, rot: number) {
    const fp = footprint(asset, x, y, rot)
    if (!this.inside(fp, room) || this.obstacles(room).some((o) => boxOverlaps(o, fp))) return null
    if (!this.canPlace(asset, x, y, rot) || !this.allow(asset, { x, y })) return null
    return this.push(asset, x, y, rot)
  }

  japanese(room: Room) {
    const pp = this.purposeOf.get(room.id)
    if (this.studyOf.has(room.id) && !this.occupants.get(room.id)?.length && pp && pp !== 'guest' && pp !== 'study' && pp !== 'library') return this.funcRoom(room)
    // 住人的和室：铺被褥
    if (this.occupants.get(room.id)?.length) this.wall(room, 'futon', { front: 20 })
    this.lowTable(room, this.rand() < 0.65)
    // 和室的落地灯：多半挑和风的款（行灯、角行灯、障子灯、石灯笼…）
    const st = this.style
    if (this.rand() < 0.7) this.style = 'japanese'
    this.corner(room, ['andon'])
    this.style = st
    if (this.rand() < 0.5) this.corner(room, ['cactus'])
  }

  /** 和室的被炉 / 座卓 + 坐垫（一组） */
  lowTable(room: Room, kotatsu: boolean): Furniture | null {
    const b = bbox(room.points)
    const c = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }
    const table = this.freePush(room, kotatsu ? 'kotatsu' : 'chabudai', 0, c, 30)
    if (!table) return null
    const def = ASSET_MAP.get(table.asset)!
    const seats: [Vec, number][] = [
      [{ x: 0, y: 1 }, 180],
      [{ x: 0, y: -1 }, 0],
      [{ x: 1, y: 0 }, 90],
    ]
    const got: Furniture[] = []
    for (const [d, rot] of seats.slice(0, kotatsu ? 2 : 3)) {
      // 坐垫挨着被炉垂到地上的被子边放，不从被子里穿出来
      const p0 = add({ x: table.x, y: table.y }, mul(d, def.w / 2 + (kotatsu ? 10 : 20)))
      const p = add(p0, mul(d, this.pullOut(table, 'zabuton', [{ p: p0, dir: d, rot }])))
      const fp = footprint('zabuton', p.x, p.y, 0)
      if (this.inside(fp, room) && this.occ.fits('zabuton', p.x, p.y, rot)) got.push(this.push('zabuton', p.x, p.y, rot))
    }
    this.group(table, got, () => this.lowTable(room, kotatsu))
    return table
  }

  kitchen(room: Room) {
    const kitchen = this.plan.fixtures.find((f) => f.kind === 'kitchen' && pointInPolygon({ x: f.x, y: f.y }, room.points))
    if (this.plan.rooms.some((r) => r.kind === 'dining')) {
      // 有独立餐厅：厨房里不摆餐桌；中岛朝房间一侧摆吧凳
      if (kitchen?.island) this.islandStools(room, kitchen)
      return
    }
    if (area(room.points) / 10000 >= 7) this.dining(room, kitchen, area(room.points) / 10000 < 9)
  }

  /** 地区：jp 日式 / cn 中式 / west 欧美 */
  get region(): Region {
    return regionOf(this.plan)
  }

  /** 独立餐厅（中式 / 欧美）：中式常见圆桌，欧美六人长桌 */
  diningRoom(room: Room) {
    const size = this.household?.members.length ?? 4
    const opts =
      this.region === 'west'
        ? ['tbl-dining-180', 'dining-table-l', 'dining-table']
        : size <= 4 && this.rand() < 0.5
          ? ['tbl-dining-round-110', 'tbl-dining-round-90', 'dining-table']
          : [size > 4 ? 'dining-table-l' : 'tbl-dining-135', 'dining-table']
    const before = this.out.length
    for (const id of opts.filter((x) => ASSET_MAP.has(x))) {
      this.dining(room, undefined, false, id)
      if (this.out.length > before) break
    }
    if (this.rand() < 0.5) this.corner(room, ['monstera', 'bookshelf'])
  }

  /** 中岛吧凳：岛台出挑一侧（厨房模型的房间一侧）排 2–3 把 */
  islandStools(room: Room, k: Fixture) {
    const stools = this.find('counter-stool')
    if (!stools.length) return
    const id = this.styledPick(stools).id
    const fd = frontDir(k.rot)
    const side = { x: fd.y, y: -fd.x }
    const n = k.w >= 240 ? 3 : 2
    const obs = this.obstacles(room).filter((o) => !boxOverlaps(o, fixtureBox(k)))
    for (let i = 0; i < n; i++) {
      const along = (i - (n - 1) / 2) * 55
      const p = add(add({ x: k.x, y: k.y }, mul(fd, fixtureDepth(k) / 2 + 22)), mul(side, along))
      const rot = (k.rot + 180) % 360
      const fp = footprint(id, p.x, p.y, rot)
      if (!this.inside(fp, room) || obs.some((o) => boxOverlaps(o, fp)) || !this.occ.fits(id, p.x, p.y, rot)) continue
      this.push(id, p.x, p.y, rot)
    }
  }

  /** 欧美入口（Foyer）：室内穿鞋，放一张窄边桌 / 穿鞋长凳 / 挂衣柜 / 矮鞋柜，伞架看运气 */
  foyer(room: Room) {
    const from = this.out.length
    let main: Furniture | null = null
    for (const id of this.shuffle(['tbl-console', 'tbl-console', 'fm-genkan-bench', 'sf-hall-tree', 'shoe-cabinet']).filter((x) => ASSET_MAP.has(x))) if ((main = this.wall(room, id, { front: 50 }))) break
    if (this.rand() < 0.5) this.wall(room, 'umbrella-stand')
    if (this.rand() < 0.4) this.corner(room, ['monstera', 'floor-lamp'])
    if (this.rand() < 0.35) this.mountAvoiding(room, this.lampPick('wall-lamp'), this.tallBoxes(room))
    // 进门的脚垫；窄边桌上方挂一面镜子（钥匙盘、花在 dress 里摆），挂衣柜上挂外套，长凳上方装一排挂钩
    if (this.rand() < 0.8) this.doormat(room)
    const md = main && ASSET_MAP.get(main.asset)
    if (main && md && hasTag(md, 'table') && this.rand() < 0.6) this.mirrorAbove(room, main)
    if (main && md && hasTag(md, 'clothes-rail')) this.coatsOn(main, 1 + Math.floor(this.rand() * 3))
    else if (main && md && hasTag(md, 'seat') && this.rand() < 0.6) {
      const rail = this.mountAvoiding(room, this.pick(this.find('hook-rack', (a) => !!a.mount && a.series === 'hook-rail')).id, this.tallBoxes(room), main, 40)
      if (rail) this.coatsOn(rail, 1 + Math.floor(this.rand() * 3))
    }
    // 宽敞的入口：一棵衣帽架、一个矮鞋架（摆上常穿的鞋），偶尔一个运动装备架
    if (this.rand() < 0.35) this.coatTree(room)
    if (this.rand() < 0.3) this.shoeRack(room)
    if (area(room.points) / 10000 >= 5 && this.rand() < 0.2) this.floorOf(room, /^gr-gear-rack$/, { front: 50 })
    this.entryClear(room, from, main)
  }

  /** 日式 / 中式玄关：鞋柜、伞架、穿鞋凳、壁灯，门内脚垫、壁镜、钥匙挂架 / 挂钩排（挂外套、帽子、包），宽敞的再放矮鞋架或衣帽架 */
  genkan(room: Room) {
    const from = this.out.length
    // 有造作鞋柜就不再放鞋柜家具
    const cabinet = this.plan.fixtures.some((x) => x.kind === 'builtin' && spotInRoom(x, room.points)) ? null : this.wall(room, 'shoe-cabinet')
    if (this.rand() < 0.7) this.wall(room, 'umbrella-stand')
    // 偶尔放一张小穿鞋凳（放不下 wall 会自动跳过）
    if (this.rand() < 0.35 && ASSET_MAP.has('c2-shoe-bench-60')) this.wall(room, 'c2-shoe-bench-60', { front: 40 })
    if (this.rand() < 0.3) this.mountAvoiding(room, this.lampPick('wall-lamp'), this.tallBoxes(room))
    if (this.rand() < 0.75) this.doormat(room)
    // 中式入户大多比日式玄关宽敞：矮鞋架、衣帽架
    const m2 = area(room.points) / 10000
    if (m2 >= 2.2 && this.rand() < (this.region === 'cn' ? 0.4 : 0.25)) this.shoeRack(room)
    if (m2 >= 2.4 && this.rand() < (this.region === 'cn' ? 0.35 : 0.2)) this.coatTree(room)
    // 墙上：出门前照一下的镜子、钥匙挂架、挂外套 / 帽子 / 包的挂钩排
    const tall = this.tallBoxes(room)
    const mirrors = this.find('mirror', (a) => !!a.mount && !hasTag(a, 'wet-supply') && a.w <= 80)
    if (mirrors.length && this.rand() < 0.35) this.mountAvoiding(room, this.styledPick(mirrors).id, tall)
    if (this.rand() < 0.3 && ASSET_MAP.has('wall-key-rack')) this.mountAvoiding(room, 'wall-key-rack', tall)
    if (this.rand() < 0.3) {
      const rail = this.mountAvoiding(room, this.pick(this.find('hook-rack', (a) => !!a.mount && a.series === 'hook-rail' && a.w <= 60)).id, tall)
      if (rail) this.coatsOn(rail, 1 + Math.floor(this.rand() * 2))
    }
    this.entryClear(room, from, cabinet)
  }

  /**
   * 玄关 / 入口留出宽 2 × ENTRY_R 的通道（大门 → 各个内门、敞开的出口）：全屋的主要通道只要求宽 40，玄关两侧都摆了东西时还是挤不过去。
   * 堵住时按后摆先撤的顺序拿掉这一步摆的落地小件（连同上面挂的、摆的），鞋柜 / 主家具不撤；玄关窄到宽 60 留不出来时至少留宽 40，
   * 全撤了也走不通就不撤
   */
  private entryClear(room: Room, from: number, keep: Furniture | null) {
    const keys: Vec[] = []
    for (const { o, e, center } of openingsOn(room, this.plan)) {
      if (o.kind === 'window') continue
      const into = pointInPolygon(add(center, mul(e.out, 10)), room.points) ? e.out : mul(e.out, -1)
      keys.push(add(center, mul(into, 30)))
    }
    // 和客厅 / 走廊之间常常是敞开的（没有门洞）：敞开那一段的中点往玄关里 25 也算出口（对面可能正摆着餐桌，只管玄关里走不走得通）
    for (const e of edgesOf(room.points))
      for (const other of this.plan.rooms) {
        if (other === room || !isOpenBetween(room, other)) continue
        for (const [lo, hi] of sharedIntervals(e, other)) {
          if (hi - lo < 60) continue
          const mid = add(e.a, mul(e.dir, (lo + hi) / 2))
          const into = pointInPolygon(add(mid, mul(e.out, 10)), room.points) ? e.out : mul(e.out, -1)
          keys.push(add(mid, mul(into, 25)))
        }
      }
    if (keys.length < 2) return
    // 只撤玄关里的落地小件：鞋柜 / 主家具（keep、固定的、鞋柜类）不撤
    const loose = this.out.slice(from).filter((f) => {
      const d = ASSET_MAP.get(f.asset)
      return f !== keep && !!d && !f.z && !d.mount && !d.stick && d.h >= 3 && !this.fixed.has(f.id) && !hasTag(d, 'shoe-storage') && pointInPolygon(f, room.points)
    })
    // 每个出口各自定宽：小件全撤了也留不出宽 60 的出口（敞开边对面摆着餐桌、门挤在窄角落）只要求宽 40，其余照样要宽 60。
    // 以前只要有一个出口留不出 60，所有出口就一起降成 40，穿鞋凳会把本来留得出 60 的大门 → 内门那条路挤窄
    const narrow = new Set(this.unreachable(keys, loose, ENTRY_R))
    const wide = narrow.size < keys.length - 1
    const ks: PassageKey[] = wide ? keys.map((k) => (narrow.has(k) ? { ...k, r: PASSAGE_R } : k)) : keys
    const r = wide ? ENTRY_R : PASSAGE_R
    if (this.unreachable(ks, loose, r).length || !this.unreachable(ks, [], r).length) return
    for (const f of loose.reverse()) {
      this.removeTree(f)
      if (!this.unreachable(ks, [], r).length) return
    }
  }

  /** 大门（外墙上的门）内侧居中铺一块门口脚垫：避开设备和立着的家具，放不下就不铺 */
  doormat(room: Room) {
    const mats = this.find('rug', (a) => a.category === 'entrance')
    if (!mats.length) return null
    const def = this.styledPick(mats)
    for (const { o, e, center } of openingsOn(room, this.plan)) {
      if (o.kind !== 'door' || o.width < def.w + 4) continue
      const t = wallThicknessAt(this.plan, center, e.out, room)
      if (t < this.plan.wallOuter) continue
      // 门洞可能记在隔壁房间的墙上（法线朝隔壁外侧）：一律朝本房间一侧
      const into = pointInPolygon(add(center, mul(e.out, 10)), room.points) ? e.out : mul(e.out, -1)
      const p = add(center, mul(into, t / 2 + def.d / 2 + 2))
      const rot = rotFacingWall(mul(into, -1))
      const fp = footprint(def.id, p.x, p.y, rot)
      if (!this.inside(fp, room) || this.hardIn(room).some((b) => boxOverlaps(b, fp)) || !this.canPlace(def.id, p.x, p.y, rot)) continue
      // 不叠在别的地毯 / 地垫上
      if (this.out.some((f) => this.flat.has(f.id) && !f.z && (ASSET_MAP.get(f.asset)?.h ?? 9) <= 3 && boxOverlaps(fp, footprint(f.asset, f.x, f.y, f.rot)))) continue
      if (!this.allow(def.id, p)) return null
      return this.push(def.id, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, rot, true)
    }
    return null
  }

  /** 桌子正上方的墙上挂一面镜子（窄边桌背面要贴墙） */
  mirrorAbove(room: Room, table: Furniture) {
    const td = ASSET_MAP.get(table.asset)
    const mirrors = this.find('mirror', (a) => !!a.mount && !hasTag(a, 'wet-supply') && !!td && a.w <= td.w - 10)
    if (!td || !mirrors.length) return null
    const back = add({ x: table.x, y: table.y }, mul(frontDir(table.rot), -td.d / 2))
    return this.mountAvoiding(room, this.styledPick(mirrors).id, this.tallBoxes(room), back, 30)
  }

  /** 挂钩排 / 衣帽架 / 挂衣柜上挂几样出门用的：外套、雨衣、围巾、帽子、包 */
  coatsOn(parent: Furniture, n: number) {
    // 墙上的挂钩排离墙很近：只挂贴着墙垂下来的薄东西（外套、围巾、托特包），帽子、鼓的包会顶进墙里
    const onWall = !!ASSET_MAP.get(parent.asset)?.mount
    const pool = this.find(['outerwear', 'hat', 'bag'], (a) => !!a.prop && a.form === 'hanging' && (!onWall || a.d <= 8))
    let k = 0
    for (let t = 0; t < n * 3 && k < n && pool.length; t++) if (this.hangOn(parent, this.pick(pool).id)) k++
    return k
  }

  /** 靠墙一棵衣帽架，挂上外套、帽子 */
  coatTree(room: Room) {
    // 立式衣帽架（梯子形挂衣架靠在墙上，挂钩朝墙，不算）
    const trees = this.find('coat-rack', (a) => !a.prop && !a.mount && !hasTag(a, 'clothes-rail') && Math.max(a.w, a.d) <= 55)
    for (const a of this.shuffle(trees).slice(0, 2)) {
      const f = this.wall(room, a.id, { front: 30, centered: false })
      if (f) {
        this.coatsOn(f, 1 + Math.floor(this.rand() * 3))
        return f
      }
    }
    return null
  }

  /** 开放的矮鞋架：每层摆上一两双常穿的鞋 */
  shoeRack(room: Room) {
    const rack = this.floorOf(room, 'open-shoe-rack', { front: 40 })
    if (rack) this.shoesOn(rack)
    return rack
  }

  /** 开放鞋架的每一层（含顶面）随手摆几双鞋：按住户挑男 / 女 / 儿童鞋，没有住户就随便挑 */
  shoesOn(rack: Furniture) {
    const def = ASSET_MAP.get(rack.asset)
    if (!def) return
    const hh = this.household?.members ?? []
    const want = [...new Set<Tag>(hh.length ? hh.map((m) => (m.age < 12 ? 'kids-shoe' : this.femaleOf(m) ? 'womens-shoe' : 'mens-shoe')) : ['mens-shoe', 'womens-shoe', 'kids-shoe'])]
    const shoes = this.find(want, (a) => !!a.prop && a.form !== 'hanging')
    if (!shoes.length) return
    const levels = [...(def.surface ? [undefined] : []), ...(def.surfaces ?? []).flatMap((l, i) => (l.kind === 'hook' || l.inside ? [] : [i]))]
    for (const lv of levels) {
      const n = 1 + Math.floor(this.rand() * 3)
      for (let k = 0, t = 0; k < n && t < 8; t++) if (this.onLevel(rack, this.pick(shoes).id, -0.35 + (k + this.rand() * 0.3) * 0.33, 0, 0, lv)) k++
    }
  }

  /** 走廊宽度（房间包围盒的短边减去墙厚）：L 形走廊按包围盒算会偏大，主要通道最后由校验兜底 */
  private passWidth(room: Room) {
    const b = bbox(room.points)
    return Math.min(b.x1 - b.x0, b.y1 - b.y0) - this.plan.wall
  }

  /**
   * 底层的走廊：主要通道（宽 75 以上）一定留出来。够宽的走廊靠墙放一张窄边桌 / 矮薄柜；
   * 长地毯、挂画、壁灯在装饰那一步（passDecor）。
   */
  hall(room: Room) {
    const m2 = area(room.points) / 10000
    if (m2 < 2.5 || this.passWidth(room) < 115 || this.rand() > 0.55) return
    const pool = this.find(['table', 'storage-cabinet', 'bookshelf', 'shelving'], (d) => !d.prop && !d.mount && !d.stick && !hasTag(d, 'desk', 'dining-table', 'coffee-table', 'for-kids') && d.d <= 32 && d.w >= 40 && d.w <= 110 && d.h >= 55 && d.h <= 100)
    const styled = pool.filter((d) => d.styles?.includes(this.style))
    for (const d of this.shuffle(styled.length >= 3 ? styled : pool).slice(0, 4)) if (this.wall(room, d.id, { front: 80 })) return
  }

  /**
   * 走廊 / 欧美入口的装饰：长走廊顺着铺一条长地毯，墙上挂一两件小画 / 照片，偶尔一盏壁灯。
   * 地毯只避开设备、楼梯口和立着的家具，不叠在浴室门外的地垫上；挂画的规则同居室（artFree）。
   */
  passDecor(room: Room) {
    const b = bbox(room.points)
    const long = Math.max(b.x1 - b.x0, b.y1 - b.y0) - this.plan.wall
    if (long >= 260 && this.passWidth(room) >= 85 && this.rand() < 0.45) this.runner(room)
    const art = this.find('wall-art', (a) => !!a.mount && a.w <= 70)
    const styled = art.filter((a) => a.styles?.includes(this.style))
    const n = this.rand() < 0.55 ? 1 + (long >= 500 && this.rand() < 0.4 ? 1 : 0) : 0
    for (let k = 0; k < n && art.length; k++) if (!this.artFree(room, styled.length >= 3 ? styled : art)) break
    if (long >= 300 && this.rand() < 0.25) this.mountAvoiding(room, this.lampPick('wall-lamp'), this.tallBoxes(room))
  }

  /** 顺着走廊的长边铺一条长地毯（离房间中心越近越好） */
  runner(room: Room) {
    const rugs = this.find('rug', (a) => a.h <= 3 && !a.prop && Math.max(a.w, a.d) >= Math.min(a.w, a.d) * 2.2)
    if (!rugs.length) return null
    const def = this.pick(rugs)
    const b = bbox(room.points)
    const rot = b.x1 - b.x0 > b.y1 - b.y0 ? 90 : 0
    const solid = this.hardIn(room)
    const flats = this.out.filter((f) => this.flat.has(f.id) && !f.z && (ASSET_MAP.get(f.asset)?.h ?? 9) <= 3 && pointInPolygon(f, room.points)).map((f) => footprint(f.asset, f.x, f.y, f.rot))
    const c = centroid(room.points)
    let best: Vec | null = null
    let bd = Infinity
    for (let x = b.x0; x <= b.x1; x += 10)
      for (let y = b.y0; y <= b.y1; y += 10) {
        const d = dist({ x, y }, c)
        if (d >= bd) continue
        const fp = footprint(def.id, x, y, rot)
        if (!this.inside(fp, room) || solid.some((o) => boxOverlaps(o, fp)) || flats.some((o) => boxOverlaps(o, fp)) || !this.canPlace(def.id, x, y, rot)) continue
        bd = d
        best = { x, y }
      }
    if (!best || !this.allow(def.id, best)) return null
    return this.push(def.id, best.x, best.y, rot, true)
  }

  /**
   * 洗面所的洗衣用品：靠墙立一块折起来的熨衣板，熨斗放在架子上；
   * 地方大（欧美的 laundry room）再放一个开放架摆洗衣用品和收纳篮。
   */
  laundryExtras(room: Room) {
    if (this.rand() < 0.35) {
      const boards = this.find(/^wet-ironing-board-folded$/)
      if (boards.length) this.wall(room, boards[0].id, { front: 0 })
    }
    if (this.rand() < 0.3) {
      const irons = this.find(/^wet-iron$/, (a) => !!a.prop)
      if (irons.length) this.scatter(room, irons, 1)
    }
    if (area(room.points) / 10000 >= 4.5 && this.rand() < 0.4) {
      const racks = this.find('open-rack', (a) => !a.prop && !a.mount && (a.surfaces?.length ?? 0) >= 2 && a.d <= 40 && a.w <= 90)
      for (const r of this.shuffle(racks).slice(0, 3)) {
        const f = this.wall(room, r.id, { front: 50 })
        if (!f) continue
        const items = this.find(['laundry-supply', 'detergent', 'softener', 'storage-box'], (a) => !!a.prop && a.form !== 'hanging' && a.form !== 'open' && (hasTag(a, 'storage-box') ? a.category === 'storage' : true))
        const def = ASSET_MAP.get(f.asset)!
        for (let i = -1; i < (def.surfaces?.length ?? 0); i++) for (let t = 0; t < 3; t++) if (items.length) this.onLevel(f, this.pick(items).id, (this.rand() - 0.5) * 0.6, 0, 0, i < 0 ? undefined : i)
        break
      }
    }
  }

  /**
   * 收纳间里挂杆、衣服之外的东西：
   *   シューズIN / 靴 / Mudroom：开放鞋架摆满鞋、伞架、运动装备架；
   *   納戸 / 储藏间 / Storage：旅行箱、纸箱、吸尘器、换季的电扇 / 取暖器、开放架上的收纳箱、清洁工具架（挑几样，放不下就算了）。
   */
  storageExtras(room: Room) {
    if (/シューズ|靴|下駄|Mud/.test(room.name)) {
      for (let i = 0; i < 3; i++) if (!this.shoeRack(room)) break
      if (this.rand() < 0.6) this.wall(room, 'umbrella-stand')
      if (this.rand() < 0.3) this.floorOf(room, /^gr-gear-rack$/, { front: 40 })
      return
    }
    if (!/納戸|储藏|Storage|物置/.test(room.name)) return
    const tries: (() => unknown)[] = [
      () => this.floorOf(room, 'luggage', { front: 0 }, (a) => a.form === 'standing'),
      () => this.floorOf(room, 'carton', { front: 0 }),
      () => this.floorOf(room, 'vacuum', { front: 0 }, (a) => !hasTag(a, 'robot') && a.h >= 60),
      () => this.floorOf(room, ['fan', 'heater'], { front: 0 }, (a) => Math.max(a.w, a.d) <= 60 && !hasTag(a, 'high-ok')),
      () => this.floorOf(room, /^chore-tool-rack$/, { front: 0 }),
      () => {
        const rack = this.floorOf(room, 'open-rack', { front: 40 }, (a) => (a.surfaces?.length ?? 0) >= 2 && a.d <= 50)
        if (!rack) return
        const boxes = this.find('storage-box', (a) => !!a.prop && a.category === 'storage' && a.form !== 'open' && a.form !== 'hanging')
        const def = ASSET_MAP.get(rack.asset)!
        for (let i = -1; i < (def.surfaces?.length ?? 0); i++) for (let t = 0; t < 2; t++) if (boxes.length) this.onLevel(rack, this.pick(boxes).id, (this.rand() - 0.5) * 0.6, 0, 0, i < 0 ? undefined : i)
      },
    ]
    const n = 2 + Math.floor(this.rand() * 3)
    for (const f of this.shuffle(tries).slice(0, n)) f()
  }

  /**
   * 阳台的小物件：花箱旁的浇水壶，深一点的阳台放一张小椅子 / 户外储物柜，偶尔一盆落地绿植。
   * 晾衣阳台（日式、中式生活阳台）和景观阳台都用。
   */
  balconyExtras(room: Room) {
    const b = bbox(room.points)
    const depth = Math.min(b.x1 - b.x0, b.y1 - b.y0) - this.plan.wall
    if (this.rand() < 0.45) {
      const cans = this.find('watering-can', (a) => !!a.prop)
      if (cans.length) this.wall(room, this.pick(cans).id, { front: 0 })
    }
    if (depth >= 120 && this.rand() < 0.3) this.floorOf(room, 'patio-chair', { front: 40 })
    const box = depth >= 150 && this.rand() < 0.25 ? this.floorOf(room, /^out-storage$/, { front: 50 }) : null
    if (box) {
      // 户外储物柜：不让收纳那一步往里塞屋里的日用品、也不让别的摆件占顶面；顶上放一两件园艺用品（浇水壶、喷壶、手套…）
      this.reserved.add(box.id)
      const tools = this.find('garden-tool', (a) => !!a.prop && a.form !== 'hanging')
      const k = 1 + Math.floor(this.rand() * 2)
      if (tools.length)
        this.stowing(() => {
          for (let i = 0, t = 0; i < k && t < 6; t++) if (this.onLevel(box, this.pick(tools).id, (this.rand() - 0.5) * 0.6, (this.rand() - 0.5) * 0.3)) i++
        })
    }
    if (this.rand() < 0.3) this.floorOf(room, 'plant', { front: 20 }, (a) => !hasTag(a, 'planter', 'curio-ok', 'curio-shelf') && Math.max(a.w, a.d) <= 50 && a.h >= 40)
  }

  /**
   * 中式 / 欧美的阳台：欧美 Patio 放户外桌椅、躺椅和花槽；中式景观阳台放休闲椅和绿植（有生活阳台时不在这里晾衣）。
   * 返回 false 表示照日式的晾衣阳台布置。
   */
  outdoorLiving(room: Room) {
    const service = this.plan.rooms.some((r) => r.kind === 'balcony' && r !== room && r.name === '生活阳台')
    if (this.region === 'cn' && (room.name === '生活阳台' || !service)) return false
    const sets = this.region === 'west' ? ['out-folding-set', 'ch-lounge', 'c2-camp-arm', 'mv-bean-outdoor'] : ['ch-lounge', 'c2-camp-arm', 'mv-bean-outdoor']
    // 带当前风格的排在前面
    const seats = this.shuffle(sets.flatMap((x) => ASSET_MAP.get(x) ?? []))
    const styled = this.styledPool(seats)
    for (const a of [...styled, ...seats.filter((s) => !styled.includes(s))].slice(0, 2)) this.wall(room, a.id, { front: 40 })
    this.wall(room, 'planter')
    if (this.rand() < 0.6) this.wall(room, 'planter')
    // 大露台：落地秋千椅；爱园艺的人家放一张园艺工作台
    const m2 = area(room.points) / 10000
    if (this.region === 'west' && m2 >= 12 && this.rand() < 0.2) this.floorOf(room, /^ch-swing$/, { front: 50 })
    if (m2 >= 8 && this.rand() < (this.household?.members.some((m) => m.interests.includes('plants')) ? 0.5 : 0.12)) this.floorOf(room, /^gd-potting-bench$/, { front: 60 })
    this.balconyExtras(room)
    return true
  }

  // ---------- 衣物（garments.ts）：收纳间 / 壁内收纳 / 挂衣杆上一排排衣服、毛巾、化妆台、内衣柜 ----------

  /** 推测一个人穿女装还是男装：爱美妆的偏女装，其余按名字和种子定；伴侣大多和户主相反 */
  femaleOf(m: Member): boolean {
    const hh = this.household
    if (m.interests.includes('beauty')) return true
    if (m.role === 'partner' && hh) {
      const self = hh.members.find((x) => x.role === 'self')
      if (self && h01(`${hh.seed}|${m.name}`) < 0.85) return !this.femaleOf(self)
    }
    return h01(`${hh?.seed ?? 7}|${m.id}|${m.name}`) < 0.5
  }

  /** 一个人的衣柜主题 */
  wardrobeOf(m: Member): Wardrobe {
    if (m.age < 13) return 'kids'
    if (m.age < 23 && h01(m.id + m.name) < 0.4) return 'casual'
    return this.femaleOf(m) ? 'women' : 'men'
  }

  /** 收纳间该挂谁的衣服：没有住户设定时随便混搭 */
  wardrobesFor(people?: Member[]): Wardrobe[] {
    const ms = people ?? this.household?.members ?? []
    const out = [...new Set(ms.map((m) => this.wardrobeOf(m)))]
    return out.length ? out : (['women', 'men', 'casual'] as Wardrobe[]).sort(() => this.rand() - 0.5).slice(0, 2)
  }

  /**
   * 沿一根杆挂满一排排衣服（「一排衣服」素材首尾相接）：owner 为杆所属的家具 / 设备的位姿，杆在局部 (cx, cz)、沿局部 x，长 len；
   * hookZ 为挂钩层高度（相对房间地面），maxH / maxD 为杆下净空和可用进深。返回挂上去的排。
   */
  hangRows(owner: { id: string; x: number; y: number; rot: number }, cx: number, cz: number, len: number, hookZ: number, wds: Wardrobe[], maxH: number, maxD: number, room?: Room) {
    const lens = [...ROW_LENGTHS].sort((a, b) => b - a)
    // 衣服垂下来的范围不碰别的东西（规则见 Occupancy.canPlace 的挂件一条）：落地挂衣杆的衣服比杆架宽，不能碰到旁边的家具、
    // 墙上挂的东西，也不能穿墙（给了 room 才查墙）；柜子里挂衣服时，下摆不能垂到柜子里已经放好的收纳箱、鞋盒上。
    // 碰到了就换短一点的衣服，都不行这段就空着
    const placed: Furniture[] = []
    let x = -len / 2
    let k = Math.floor(this.rand() * wds.length)
    for (;;) {
      const rest = len / 2 - x
      const L = lens.find((l) => l <= rest)
      if (!L) break
      // 同一个人的衣服挂一段，再换下一个人；挂不下（太长 / 太宽）就换休闲款、童装
      const fallback: Wardrobe[] = [wds[k % wds.length], 'casual', 'kids']
      const p = toWorld(owner, cx + x + L / 2, cz)
      const def = fallback
        .map((wd) => ASSET_MAP.get(`gm-row-${wd}-${L}-hanging`))
        .find((d) => !!d && d.h <= maxH && d.d <= maxD && this.canPlace(d.id, p.x, p.y, owner.rot, hookZ, { parent: owner.id, hang: true, room }))
      if (def) {
        const f: Furniture = { id: uid('u'), asset: def.id, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, rot: owner.rot, color: this.colorFor(def), z: hookZ }
        this.out.push(f)
        this.flat.add(f.id)
        this.parentOf.set(f.id, owner.id)
        placed.push(f)
      }
      x += L + 1
      if (this.rand() < 0.6 || L >= 90) k++
    }
    return placed
  }

  /** 挂杆下面放收纳箱 / 抽屉柜：只放在这一排衣服最低处以下，贴墙（owner 局部 z = wallZ） */
  underRows(room: Room, owner: Furniture, rows: Furniture[], wallZ: number) {
    const cands = this.find('closet-ok', (a) => !a.mount)
    const obs = this.obstacles(room)
    const taken: Box[] = []
    for (const row of rows) {
      const rd = ASSET_MAP.get(row.asset)!
      const clear = (row.z ?? 0) - 0.5 - rd.h - 3
      const fit = cands.filter((a) => a.h <= clear && a.w <= rd.w).sort((a, b) => b.h - a.h)
      if (!fit.length || this.rand() < 0.25) continue
      // 尽量用满高度：和第二高的差不到 4 的都算，里面偏向当前风格的（只取最高两款的话，每个衣帽间都是同一两种箱子）
      const a = this.styledPick(fit.filter((x) => x.h > fit[Math.min(1, fit.length - 1)].h - 4))
      const lr = toLocalXY(owner, row)
      const n = Math.max(1, Math.floor((rd.w - 2) / (a.w + 2)))
      for (let i = 0; i < n; i++) {
        const lx = lr.x - rd.w / 2 + (rd.w / n) * (i + 0.5)
        const p = toWorld(owner, lx, wallZ + a.d / 2 + 1)
        const fp = furnitureBox(a.id, p.x, p.y, owner.rot)
        if (!this.inside(fp, room) || obs.some((o) => boxOverlaps(o, fp)) || taken.some((t) => boxesOverlap(t, fp)) || !this.occ.fits(a.id, p.x, p.y, owner.rot)) continue
        taken.push(fp)
        this.push(a.id, p.x, p.y, owner.rot)
      }
    }
  }

  /** 收纳间（WIC / クローゼット / 収納 / 押入）：靠墙装枕棚挂杆，挂满一排排衣服，枕棚上叠衣服，杆下放收纳箱；リネン庫 / 太浅的放架子 */
  closetDress(room: Room) {
    if (/シューズ|靴|下駄|Pantry|食品/.test(room.name)) return
    const b = bbox(room.points)
    const short = Math.min(b.x1 - b.x0, b.y1 - b.y0) - this.plan.wall
    if (/リネン|^Linen/.test(room.name) || short < PIPE.d - 0.5) return this.linenDress(room)
    const couple = this.household?.members.filter((m) => m.role === 'self' || m.role === 'partner')
    const wic = /WIC|Walk-in|衣帽间/.test(room.name)
    const wds = this.wardrobesFor(wic && couple?.length ? couple : undefined)
    const two = wic && short >= PIPE.d * 2 + 50
    for (let n = 0; n < (two ? 2 : 1); n++) {
      const pipe = this.mountPipe(room)
      if (!pipe) break
      const pd = ASSET_MAP.get(pipe.asset)!
      const hook = pd.surfaces!.find((s) => s.kind === 'hook')!
      const rows = this.hangRows(pipe, 0, 0, pd.w - 8, hook.y, wds, hook.y - 0.5 - 2, PIPE.d)
      // 枕棚上：叠好的衣服一排 + 收纳盒
      const fl = [...ROW_LENGTHS].reverse().find((l) => l <= pd.w - 30) ?? 30
      const zf = (-PIPE.d / 2 + PIPE.shelfD / 2) / PIPE.d
      if (this.onLevel(pipe, `gm-row-${this.pick(wds)}-${fl}-folded`, (-pd.w / 2 + 3 + fl / 2) / pd.w, zf) && pd.w - fl > 45) {
        const box = this.find('closet-ok', (a) => !!a.prop && a.h < 28)
        if (box.length) this.onLevel(pipe, this.pick(box).id, (pd.w / 2 - 22) / pd.w, zf)
      }
      this.underRows(room, pipe, rows, -PIPE.d / 2)
    }
  }

  /**
   * 收纳间里装一根枕棚挂杆：贴一面没有门的墙、居中、尽量长。
   * 收纳间的推拉门 / 折门几乎占满一面墙，门前的通行空间就是挂衣服的地方，所以不走 placeCandidates 的门前避让，
   * 只避开门所在的墙、嵌进来的设备（玄关鞋柜的柜体）和已经装好的挂杆。
   */
  mountPipe(room: Room) {
    const doors = openingsOn(room, this.plan).map((d) => d.center)
    // 开向收纳间里的门扇（平开门 / 折门）扫过的范围：挂杆和衣服不能挡着门
    const swings = this.occ.zoneBoxes(room, [SWING_ZONES])
    const blocks: Box[] = [
      ...this.plan.fixtures.filter((f) => boxOverlaps(fixtureBox(f), bbox(room.points))).map((f) => {
        const b = fixtureBox(f)
        return { x0: b.x0 - 6, y0: b.y0 - 6, x1: b.x1 + 6, y1: b.y1 + 6 }
      }),
      ...this.out.filter((o) => hasTag(ASSET_MAP.get(o.asset), 'closet-pipe') && pointInPolygon(o, room.points)).map((o) => furnitureBox(o.asset, o.x, o.y, o.rot)),
      ...swings,
    ]
    const sides = edgesOf(room.points)
      .filter((e) => Math.abs(e.dir.x) < 1e-6 || Math.abs(e.dir.y) < 1e-6)
      .filter((e) => !doors.some((c) => projectToSegment(c, e.a, e.b).d < 5))
      .sort((a, b) => b.length - a.length)
    for (const e of sides) {
      const inward = mul(e.out, -1)
      const a = (Math.atan2(-inward.x, inward.y) * 180) / Math.PI
      const rot = Math.round((a + 360) % 360)
      // 背面贴墙面：按这面墙的实际墙厚内缩（外墙比内墙厚）
      const inset = wallThicknessAt(this.plan, add(e.a, mul(e.dir, e.length / 2)), e.out, room) / 2
      for (const { id, w } of this.find('closet-pipe').sort((p, q) => q.w - p.w)) {
        if (w > e.length - this.plan.wall - 1) continue
        // 居中优先，放不下（被门扇挡住）就沿墙往两边挪
        const slack = Math.max(0, (e.length - this.plan.wallOuter - w) / 2)
        const offs = [0, ...Array.from({ length: Math.floor(slack / 10) }, (_, k) => [(k + 1) * 10, -(k + 1) * 10]).flat()]
        for (const off of offs) {
          const c = add(add(e.a, mul(e.dir, e.length / 2 + off)), mul(inward, inset + PIPE.d / 2))
          const fp = furnitureBox(id, c.x, c.y, rot)
          // canPlace：隔壁开过来的门扇开到底时比扫过的范围还往这边凸出半个门厚，窗帘、开关面板也要让开
          if (!this.inside(fp, room) || blocks.some((b) => boxOverlaps(b, fp)) || !this.canPlace(id, c.x, c.y, rot)) continue
          return this.push(id, c.x, c.y, rot, true)
        }
      }
    }
    return null
  }

  /** リネン庫 / 浅的収納：开放架子上摆叠好的毛巾、叠好的衣服 */
  linenDress(room: Room) {
    const racks = this.find('open-rack', (a) => !a.prop && !a.mount && (a.surfaces?.length ?? 0) >= 2 && a.d <= 50)
    let rack: Furniture | null = null
    for (const r of racks.slice().sort(() => this.rand() - 0.5)) if ((rack = this.wall(room, r.id))) break
    if (!rack) return
    const def = ASSET_MAP.get(rack.asset)!
    const linen = /リネン|^Linen/.test(room.name)
    const towels = this.foldedTowelPool()
    const rows = [30, 45].map((l) => `gm-row-${this.pick(this.wardrobesFor())}-${l}-folded`)
    for (let i = -1; i < (def.surfaces?.length ?? 0); i++) {
      for (let t = 0; t < 4; t++) {
        const a = linen || this.rand() < 0.4 ? this.pick(towels).id : this.pick(rows)
        this.onLevel(rack, a, (this.rand() - 0.5) * 0.6, 0, 0, i < 0 ? undefined : i)
      }
    }
  }

  /** 已经摆好的挂衣杆 / 衣桁 / 壁内收纳挂满衣服；毛巾杆上搭毛巾（还没挂东西的才挂） */
  wearDress() {
    // 柜门里的挂衣杆（衣柜）由 stowAll 挂衣服
    for (const f of [...this.out]) {
      const def = ASSET_MAP.get(f.asset)
      const hooks = (def?.surfaces ?? []).filter((l) => l.kind === 'hook' && l.shape?.length && !l.inside)
      if (!def || !hooks.length || this.out.some((o) => this.parentOf.get(o.id) === f.id && ASSET_MAP.get(o.asset)?.form === 'hanging')) continue
      const room = this.plan.rooms.find((r) => pointInPolygon(f, r.points))
      if (hasTag(def, 'kimono-rack')) {
        const ki = this.find('kimono', (a) => a.form === 'hanging')
        if (ki.length) this.hangOn(f, this.pick(ki).id)
      } else if (hasTag(def, 'garment-rail')) {
        // 落地挂衣杆：杆在局部 z = 0；衣服的进深受背后的墙限制
        const lv = hooks[0]
        const xs = lv.shape![0].map((q) => q[0])
        const back = room ? this.backRoom(room, f) : def.d / 2
        const hookZ = (f.z ?? 0) + lv.y
        // 下层板上已经摆了东西：衣服下摆不能碰到它们
        const below = this.out.filter((o) => this.parentOf.get(o.id) === f.id).map((o) => (o.z ?? 0) + (ASSET_MAP.get(o.asset)?.h ?? 0))
        const maxH = Math.min(lv.h ?? 150, hookZ - 0.5 - Math.max(0, ...below) - 1)
        this.hangRows(f, (Math.max(...xs) + Math.min(...xs)) / 2, 0, Math.max(...xs) - Math.min(...xs), hookZ, this.wardrobesFor(room ? this.peopleIn(room) : undefined), maxH, Math.min(back, 40) * 2, room)
      } else if (room && hasTag(def, 'towel-rail')) this.towelsOn(f, hooks)
    }
  }

  /** 家具背后（局部 -z）到墙面的距离：从中心往背后探测房间边界 */
  backRoom(room: Room, f: Furniture) {
    for (let k = 0; k < 80; k += 1) if (!pointInPolygon(toWorld(f, 0, -k), room.points)) return Math.max(0, k - this.plan.wall / 2 - 1)
    return 80
  }

  /** 毛巾杆 / 毛巾架的每根杆：长的搭浴巾、中等的搭面巾，短的（毛巾环、挂钩）吊擦手巾 */
  towelsOn(f: Furniture, hooks: NonNullable<AssetMeta['surfaces']>) {
    const placed: Box[] = []
    for (const lv of hooks)
      for (const poly of lv.shape!) {
        const xs = poly.map((q) => q[0])
        const zs = poly.map((q) => q[1])
        const L = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))
        const size = L >= 46 ? 'bath-towel' : L >= 26 ? 'face-towel' : 'hand-towel'
        const cand = this.find(size, (a) => a.form === 'hanging' && hasTag(a, 'over-bar') === L >= 18)
        if (!cand.length || this.rand() < 0.15) continue
        const a = this.pick(cand)
        const cx = xs.reduce((s, q) => s + q, 0) / xs.length
        const cz = zs.reduce((s, q) => s + q, 0) / zs.length
        const s = snapToHook({ ...f, wall: isWallOwner(f.asset) }, poly, toWorld(f, cx, cz))
        const z = (f.z ?? 0) + lv.y
        const box = furnitureBox(a.id, s.x, s.y, s.rot)
        // 下面的杆被上面垂下来的毛巾挡住、或这里已经挂了东西就跳过
        if (placed.some((b) => boxesOverlap(b, box)) || this.out.some((o) => Math.abs((o.z ?? 0) - z) < 1 && dist(o, s) < 10)) continue
        if (!this.hangFits(a.id, s.x, s.y, s.rot, z, f.id)) continue
        placed.push(box)
        const t: Furniture = { id: uid('u'), asset: a.id, x: s.x, y: s.y, rot: s.rot, color: this.colorFor(a), z }
        this.out.push(t)
        this.flat.add(t.id)
        this.parentOf.set(t.id, f.id)
      }
  }

  /** 叠好、摞好的毛巾 */
  private foldedTowelPool() {
    return this.find('towel', (a) => !!a.prop && (a.form === 'stacked' || a.form === 'folded'))
  }

  /** 洗面所 / 浴室的层板上叠放毛巾 */
  foldedTowels(room: Room) {
    // 毛巾放高处（洗衣机上方的架子）也很自然，不走 scatter 的高处限制
    const towels = this.foldedTowelPool()
    const parents = this.surfacesIn(room)
    let n = Math.max(1, Math.round(2 * this.clutter))
    for (let t = 0; t < 12 && n > 0 && towels.length && parents.length; t++) {
      const p = this.pick(parents)
      const pd = ASSET_MAP.get(p.asset)!
      const levels = [...(pd.surface ? [undefined] : []), ...(pd.surfaces ?? []).flatMap((l, i) => (l.kind === 'hook' || (l.inside && !l.glass) ? [] : [i]))]
      if (levels.length && this.onLevel(p, this.pick(towels).id, (this.rand() - 0.5) * 0.6, (this.rand() - 0.5) * 0.3, 0, this.pick(levels))) n--
    }
  }

  /** 卧室：化妆台（爱美妆、女性；长辈 / 和室用鏡台）+ 化妆凳 + 化妆品；内衣柜。面积不够就省略 */
  bedroomExtras(room: Room, phase: Phase) {
    if (phase === 'items') return this.vanityDress(room)
    const people = this.occupants.get(room.id) ?? []
    const m2 = area(room.points) / 10000
    if (!people.length || m2 < 6) return
    const grown = people.filter((m) => m.age >= 13)
    const beauty = grown.some((m) => m.interests.includes('beauty'))
    const female = grown.some((m) => this.femaleOf(m))
    const elder = people.some((m) => m.role === 'elder' || m.traits.includes('traditional'))
    const vanityP = beauty ? 0.95 : female ? 0.55 : 0.08
    if (m2 >= 7 && this.rand() < vanityP) {
      const byStyle: Record<StyleTag, string[]> = {
        cute: ['be-vanity-hollywood', 'be-vanity-tri', 'be-vanity-fold-open', 'bd-vanity'],
        nordic: ['be-vanity-wall', 'be-vanity-fold-open'],
        modern: ['be-vanity-fold-open', 'be-vanity-hollywood', 'be-vanity-wall'],
        japanese: ['be-kyodai', 'be-vanity-wall'],
        industrial: ['be-vanity-fold-closed', 'be-vanity-wall'],
        retro: ['be-vanity-tri', 'be-kyodai'],
        chinese: ['be-vanity-wall', 'be-vanity-fold-closed'],
        classic: ['be-vanity-tri', 'be-vanity-hollywood', 'be-vanity-wall'],
        farmhouse: ['be-vanity-wall', 'be-vanity-tri'],
      }
      // 靠造型认风格的（中式 / 古典 / 乡村）：带这个风格原生配色的梳妆台排在通用款前面，八成先试
      const native = SHAPE_STYLES.has(this.style) && this.rand() < 0.8 ? this.shuffle(this.find('vanity', (a) => !a.prop && !a.mount && isNativeTo(a, this.style))).map((a) => a.id) : []
      const list = (room.kind === 'japanese' || elder ? ['be-kyodai'] : byStyle[this.style]).filter((id) => ASSET_MAP.has(id))
      // 喜欢的款放不下就换小一点的（北欧圆镜小桌 / 和风鏡台最省地方）
      let v: Furniture | null = null
      for (const id of [...(room.kind === 'japanese' ? [] : native), ...list.sort(() => this.rand() - 0.5), ...(room.kind === 'japanese' || this.style === 'japanese' ? ['be-kyodai'] : ['be-vanity-wall'])]) if (ASSET_MAP.has(id) && (v = this.wall(room, id, { front: 50 }))) break
      if (v) {
        const vd = ASSET_MAP.get(v.asset)!
        const stools = v.asset !== 'be-kyodai' ? this.find('vanity-stool') : []
        if (stools.length) {
          const stool = this.styledPick(stools)
          const p = add({ x: v.x, y: v.y }, mul(frontDir(v.rot), vd.d / 2 + stool.d / 2))
          const fp = footprint(stool.id, p.x, p.y, v.rot)
          if (this.inside(fp, room) && !this.obstacles(room).some((o) => boxOverlaps(o, fp)) && this.occ.fits(stool.id, p.x, p.y, (v.rot + 180) % 360)) this.push(stool.id, p.x, p.y, (v.rot + 180) % 360)
        }
        this.vanities.set(room.id, { v, beauty })
      }
    }
    // 落地挂衣杆（衣服多的人）：离墙挪出一点，侧挂的衣服不顶墙；衣服在 wearDress 里挂
    if (m2 >= 8 && grown.length && this.rand() < 0.25 * this.clutter) {
      const rail = this.find('garment-rail', (a) => a.category === 'storage').sort((a, b) => b.w - a.w).find((a) => this.wall(room, a.id, { front: 50 }))
      const f = rail && this.out[this.out.length - 1]
      if (f && f.asset === rail.id) {
        const p = add({ x: f.x, y: f.y }, mul(frontDir(f.rot), 6))
        const fp = footprint(f.asset, p.x, p.y, f.rot)
        const obs = this.obstacles(room).filter((o) => !boxOverlaps(o, footprint(f.asset, f.x, f.y, f.rot)))
        if (this.inside(fp, room) && !obs.some((o) => boxOverlaps(o, fp))) Object.assign(f, { x: Math.round(p.x), y: Math.round(p.y) })
      }
    }
    // 内衣柜：窄高，靠墙
    if (m2 >= 6.5 && grown.length && this.rand() < (female ? 0.6 : 0.3)) {
      // 抽屉开合由 stowAll 统一决定（少数开着）
      const opts = this.find('lingerie-chest', (a) => a.form !== 'open')
      if (opts.length) this.wall(room, this.pick(opts).id, { front: 45 })
    }
  }

  /** 每个居室的化妆台（化妆品在个人物件那一步再摆） */
  vanities = new Map<string, { v: Furniture; beauty: boolean }>()

  /** 化妆台上的化妆品、小抽屉 */
  vanityDress(room: Room) {
    const got = this.vanities.get(room.id)
    if (!got) return
    const { v, beauty } = got
    const cos = this.find('cosmetics', (a) => !!a.prop && a.form !== 'hanging' && a.category === 'toiletry')
    let n = Math.round((beauty ? 5 : 3) * this.clutter)
    for (let i = 0; i < 20 && n > 0 && cos.length; i++) if (this.onLevel(v, this.pick(cos).id, (this.rand() - 0.5) * 0.8, 0.05 + this.rand() * 0.3, Math.round((this.rand() - 0.5) * 30))) n--
    if (this.rand() < 0.4) this.onLevel(v, this.pick(['be-mini-drawers-3-closed', 'be-mini-drawers-3-open']), (this.rand() < 0.5 ? -1 : 1) * 0.3, 0.1)
  }

  // ---------- 购物袋（packs/shopping-bags.ts） ----------

  shoppingBags() {
    if (!ASSET_MAP.has('bag-set-mag-eco')) return
    for (const r of this.plan.rooms) {
      if (r.kind === 'entrance' && this.rand() < 0.5) this.bagOnEntranceDoor(r)
      if ((r.kind === 'ldk' || r.kind === 'kitchen') && this.plan.fixtures.some((f) => f.kind === 'kitchen' && pointInPolygon(f, r.points)) && this.rand() < 0.4) this.kitchenBag(r)
    }
  }

  /**
   * 玄关大门门扇内侧（关门时朝屋里的那一面）贴一个挂着环保袋的磁吸挂钩。
   * 门扇几何和 house.ts 的 buildOpenings 一致：铰链端 + 往开启方向偏 2，开到 62°，扇宽 w - 4、厚 3.6、y 从 1 到 197（世界高度）。
   */
  bagOnEntranceDoor(room: Room) {
    for (const o of this.plan.openings) {
      if (o.kind !== 'door' || o.roomId !== room.id) continue
      const g = openingGeom(this.plan.rooms, o)
      if (!g) continue
      const { e } = g
      // 门洞中心：同 house.ts 的 openingInfos（宽度不超过边长，中心夹在边内）
      const w = Math.min(o.width, e.length)
      const c = e.length <= w ? e.length / 2 : Math.max(w / 2, Math.min(e.length - w / 2, o.offset))
      const center = add(e.a, mul(e.dir, c))
      // 只要户外门（外墙上的门）
      if (wallThicknessAt(this.plan, center, e.out, room) < this.plan.wallOuter) continue
      const id = this.rand() < 0.8 ? 'bag-set-mag-eco' : 'bag-set-mag-regi'
      const def = ASSET_MAP.get(id)
      if (!def || w - 4 < def.w + 8) continue
      if (o.swing !== 'in') {
        // 外开门：门扇画在室外，挂钩改贴在门把手一侧、门框旁边的室内墙上
        const latch = o.hinge === 'start' ? 1 : -1
        const along = c + latch * (w / 2 + def.w / 2 + 8)
        // 两端让开相邻墙的半个墙厚（贴在墙角里会伸进侧墙）
        const side = this.plan.wallOuter / 2 + 1
        if (along - def.w / 2 < side || along + def.w / 2 > e.length - side) continue
        const half = wallThicknessAt(this.plan, center, e.out, room) / 2
        const p = add(add(e.a, mul(e.dir, along)), mul(e.out, -(half + 0.05)))
        const n = mul(e.out, -1)
        const z = Math.round((155 - def.h / 2) * 10) / 10
        const rot = Math.round((Math.atan2(-n.x, n.y) * 180) / Math.PI + 360) % 360
        if (!this.canPlace(id, p.x, p.y, rot, z, { walls: true })) continue
        const f: Furniture = { id: uid('u'), asset: id, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, rot, color: this.colorFor(def), z }
        this.out.push(f)
        this.flat.add(f.id)
        return f
      }
      const hinge = add(center, mul(e.dir, ((o.hinge === 'start' ? -1 : 1) * w) / 2))
      const u = o.hinge === 'start' ? e.dir : mul(e.dir, -1)
      const sw = o.swing === 'in' ? mul(e.out, -1) : e.out
      const a = (62 * Math.PI) / 180
      const d = add(mul(u, Math.cos(a)), mul(sw, Math.sin(a)))
      // 内侧面的法线：关门时是 -out，跟着门扇一起转
      const k = o.swing === 'in' ? 1 : -1
      const n = mul(add(mul(u, -Math.sin(a)), mul(sw, Math.cos(a))), k)
      const p = add(add(add(hinge, mul(sw, 2)), mul(d, (w - 4) / 2)), mul(n, 1.8 + 0.05))
      // 挂钩顶离土间地面约 155：世界高度 = 玄関地面 + 155；贴附物的 z 是中心高度、相对贴附点所在处的地面
      const top = floorY(room) + 155
      const z = Math.round((top - def.h / 2 - floorY(roomAt(this.plan, p))) * 10) / 10
      const rot = Math.round((Math.atan2(-n.x, n.y) * 180) / Math.PI + 360) % 360
      const f: Furniture = { id: uid('u'), asset: id, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, rot, color: this.colorFor(def), z }
      this.out.push(f)
      this.flat.add(f.id)
      return f
    }
    return null
  }

  /** 厨房 / LDK：冰箱旁边地上放一个装着东西的购物袋，或者在厨房附近的墙上挂钩里挂一个袋中袋 */
  kitchenBag(room: Room) {
    const kitchen = this.plan.fixtures.find((f) => f.kind === 'kitchen' && pointInPolygon(f, room.points))
    if (!kitchen) return
    // 冰箱（家具）旁边；没有冰箱就放厨房旁边
    const fridge = this.out.find((f) => !f.z && isMainAppliance(ASSET_MAP.get(f.asset), 'fridge') && pointInPolygon(f, room.points))
    const fridgeDef = fridge && ASSET_MAP.get(fridge.asset)
    if (this.rand() < 0.6) {
      const bags = this.find('shopping-bag', (a) => !!a.prop && !a.stick && (a.form === 'open' || a.form === 'closed' || a.form === 'standing') && Math.max(a.w, a.d) <= 40)
      if (!bags.length) return
      const def = this.pick(bags)
      const base = fridge && fridgeDef ? fridge : kitchen
      const half = (fridgeDef ? fridgeDef.w : kitchen.w) / 2
      const depth = fridgeDef ? fridgeDef.d : fixtureDepth(kitchen)
      const side = this.rand() < 0.5 ? -1 : 1
      // 靠墙（冰箱 / 设备背面那堵墙）贴着侧面
      const target = toWorld(base, side * (half + def.w / 2 + 4), -depth / 2 + def.d / 2 + 2)
      const at = this.free(room, def.id, base.rot, target)
      if (at && dist(at, target) < 60) this.push(def.id, at.x, at.y, base.rot)
      return
    }
    const stock = this.find('grocery-bag', (a) => a.form === 'hanging')
    if (!stock.length || !ASSET_MAP.has('bx-towel-hook')) return
    // 高的设备（冰箱、造作收纳）前面的墙不挂
    const tall = [
      ...this.plan.fixtures.filter((f) => (f.kind === 'fridge' || f.kind === 'builtin') && pointInPolygon(f, room.points)).map(fixtureBox),
      ...this.out.filter((f) => !f.z && isApplianceOf(f, 'fridge') && pointInPolygon(f, room.points)).map((f) => furnitureBox(f.asset, f.x, f.y, f.rot)),
    ]
    const hook = this.mountAvoiding(room, 'bx-towel-hook', tall, { x: kitchen.x, y: kitchen.y }, kitchen.w / 2 + 120)
    if (hook) this.hangOn(hook, this.pick(stock).id)
  }

  // ---------- 墙上的艺术品（more-variety 包：装饰画 / 照片墙 / 立体壁饰） ----------

  /**
   * 居室 / LDK 的墙上挂 1–3 件艺术品（东西多的人家多挂，现代简约少挂）：
   * 先在沙发 / 床 / 书桌正上方居中挂一幅大画，剩下的照片墙、壁饰、小画挂在空墙上。
   * 避开门窗、设备、已有的壁挂 / 贴墙物和高家具（有台面的家具按之后会摆上东西的高度算）。
   */
  artWall(room: Room) {
    const all = this.find(['wall-art', 'wall-decor'], (a) => !!a.mount)
    if (!all.length) return
    // 这个风格的画多半先挂；只有寥寥几幅的风格（中式、法式、农舍）混着通用的挂，不至于家家同一幅
    const styled = (xs: AssetMeta[]) => {
      const f = xs.filter((a) => (a.styles ?? []).includes(this.style))
      return f.length >= 6 ? f : f.length ? [...f, ...f, ...f, ...xs] : xs
    }
    const inRoom = (o: Furniture) => pointInPolygon(o, room.points)
    const have = this.out.filter((o) => inRoom(o) && hasTag(ASSET_MAP.get(o.asset), 'wall-art')).length
    const want = Math.max(1, Math.min(3, Math.round((0.8 + this.rand() * 1.7) * this.clutter - (this.style === 'modern' ? 0.5 : 0))))
    let n = Math.max(0, Math.min(want - have, 3))
    if (!n && !have) n = 1
    if (!n) return
    // 1. 大画挂在沙发 / 床 / 书桌上方（婴儿床上方不挂）
    const rank = (d: AssetMeta) => (hasTag(d, 'sofa') && d.type !== 'floor-cushion' ? 0 : isBed(d) && d.type !== 'crib' ? 1 : isDeskish(d) && d.surface ? 2 : -1)
    const anchors = this.out
      .filter((o) => inRoom(o) && !this.flat.has(o.id) && !ASSET_MAP.get(o.asset)?.prop && rank(ASSET_MAP.get(o.asset)!) >= 0)
      .sort((a, b) => rank(ASSET_MAP.get(a.asset)!) - rank(ASSET_MAP.get(b.asset)!))
    const big = styled(all.filter((a) => a.w >= 45 && a.d <= 6))
    for (const anc of anchors.slice(0, 2)) {
      if (n <= 0) break
      if (this.artAbove(room, anc, big)) n--
    }
    // 2. 照片墙 / 壁饰 / 小画挂在空墙上
    const free = styled(all.filter((a) => a.w <= 125))
    for (let k = 0; k < n; k++) if (!this.artFree(room, free)) break
  }

  /** 挂在 anchor 正上方的墙上居中：anchor 的背面要贴着墙，画的宽度不超过 anchor */
  private artAbove(room: Room, anchor: Furniture, pool: AssetMeta[]) {
    const ad = ASSET_MAP.get(anchor.asset)!
    const fd = frontDir(anchor.rot)
    const back = add({ x: anchor.x, y: anchor.y }, mul(fd, -ad.d / 2))
    const edge = edgesOf(room.points).find((e) => e.out.x * -fd.x + e.out.y * -fd.y > 0.99 && projectToSegment(back, e.a, e.b).d < this.plan.wallOuter / 2 + 6)
    if (!edge) return null
    // 从墙面量起，不从家具背面量：家具坐标取过整，背面可能差墙面半厘米多
    // 一面墙可能半截外墙半截内墙：按画的两端里厚的那头算
    const foot = projectToSegment(back, edge.a, edge.b).point
    const onEdge = dot(add(edge.a, mul(back, -1)), edge.out)
    const t = dot(add(foot, mul(edge.a, -1)), edge.dir)
    const half = wallHalf(this.plan, room, edge)
    const wall = (w: number) => add(back, mul(edge.out, onEdge - half(t - w / 2, t + w / 2)))
    const top = Math.max(ad.h, ad.surface ? ad.surface + (isBed(ad) ? 35 : 60) : 0)
    const fits = pool.filter((a) => a.w <= ad.w - 10 && (a.mount ?? 0) >= top + 8 && (a.mount ?? 0) + a.h <= 215)
    for (const a of this.shuffle(fits).slice(0, 8)) {
      const q = add(wall(a.w), mul(fd, a.d / 2))
      const p = { x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10 }
      if (!this.allow(a.id, p) || !this.artClear(room, a.id, p.x, p.y, anchor.rot)) continue
      // push 会把坐标取整，挂画要贴着墙面
      return Object.assign(this.push(a.id, p.x, p.y, anchor.rot, true), p)
    }
    return null
  }

  /** 在空墙上找位置挂一件：前几个立面上不冲突的候选里随机挑 */
  private artFree(room: Room, pool: AssetMeta[]) {
    for (const a of this.shuffle(pool).slice(0, 8)) {
      const c = placeCandidates(room, { ...this.plan, fixtures: [] }, { kind: 'ps', lengths: [a.w], depth: a.d, front: 0, centered: this.rand() < 0.6 })
      const ok: Fixture[] = []
      for (const f of c) {
        if (this.artClear(room, a.id, f.x, f.y, f.rot)) ok.push(f)
        if (ok.length >= 3) break
      }
      const f = ok.length ? this.pick(ok) : null
      if (!f || !this.allow(a.id, f)) continue
      return this.push(a.id, f.x, f.y, f.rot, true)
    }
    return null
  }

  /**
   * 挂画能不能挂在 (x, y, rot)：平面上重叠的东西在立面上也要错开 3cm（有台面的家具按以后会摆上东西的高度算），
   * 不挂在设备上方，离门窗两侧各留 15（规则见 Occupancy.canPlace）
   */
  private artClear(room: Room, asset: string, x: number, y: number, rot: number) {
    return this.canPlace(asset, x, y, rot, undefined, { walls: true, reserve: true, gap: 3, room, inside: false, fixtureFree: true, openings: 15 })
  }

  /**
   * 楼梯下敞开的储物角（楼梯 under = 'open'）：顺着储物角摆两三件矮柜 / 收纳箱，正面朝开口那一侧
   * （开口外 30cm 在同一个房间里的那一侧）。楼梯是设备、平常摆家具时是障碍，这里直接按储物角的矩形摆。
   */
  underStairs() {
    for (const f of this.plan.fixtures) {
      if (f.kind !== 'stairs' || f.under !== 'open' || f.ghost) continue
      const z = stairUnderZone(f, riseOf(this.plan, floorOf(this.plan, f)))
      if (!z) continue
      const w = stairToWorld(f)
      const mid = { x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2 }
      const home = this.plan.rooms.find((r) => pointInPolygon(w(mid), r.points))
      if (!home) continue
      // 开口外侧 30cm 要在同一个房间里，且没被设备（冰箱位、厨房…）挡住
      const others = this.plan.fixtures.filter((x) => x !== f && x.kind !== 'ps' && !x.ghost).map(fixtureBox)
      const open = (q: Vec) => pointInPolygon(q, home.points) && !others.some((b) => q.x > b.x0 && q.x < b.x1 && q.y > b.y0 && q.y < b.y1)
      const n = z.fronts.find((q) => {
        const edge = q.x > 0 ? z.x1 : z.x0
        return [mid.y, z.y0 + 10, z.y1 - 10].every((y) => open(w({ x: edge + q.x * 30, y })))
      })
      if (!n) continue
      const depthMax = z.x1 - z.x0 - 4
      const pool = this.shuffle(this.find('under-stair-ok', (d) => d.h <= z.clear && d.d <= depthMax))
      if (!pool.length) continue
      this.style = this.styleFor(home)
      // 世界坐标里的开口方向 → 家具朝向（正面 = 局部 +y）
      const o = w({ x: 0, y: 0 })
      const nw = { x: w(n).x - o.x, y: w(n).y - o.y }
      const rot = (Math.round((Math.atan2(-nw.x, nw.y) * 180) / Math.PI / 90) * 90 + 360) % 360
      const edge = n.x > 0 ? z.x1 : z.x0
      let y = z.y0 + 3
      let k = 0
      for (const d of pool) {
        if (k >= 3) break
        if (y + d.w > z.y1 - 3) continue
        const p = w({ x: edge - n.x * (d.d / 2 + 2), y: y + d.w / 2 })
        this.push(d.id, p.x, p.y, rot)
        y += d.w + 4
        k++
      }
      this.style = this.baseStyle
    }
  }

  /** 多层户型上层的走廊：靠墙一件薄的收纳柜 / 书架（留出 70 的通道） */
  upperHall(room: Room) {
    if (area(room.points) / 10000 < 3 || this.rand() > 0.75) return
    const pool = this.find(['storage-cabinet', 'bookshelf', 'storage-box'], (d) => !d.prop && !d.mount && !d.stick && d.d <= 32 && d.w >= 40 && d.w <= 120 && d.h <= 130 && d.h >= 50)
    for (const d of this.shuffle(pool).slice(0, 4)) if (this.wall(room, d.id, { front: 70 })) return
  }

  /** 另起一条随机序列跑 fn（按已摆的东西定种子）：中途插进来的补充步骤不打乱后面各步的随机数 */
  private aside(fn: () => void) {
    const main = this.rand
    this.rand = rng(fnv1a(this.out.map((f) => `${f.asset}@${f.x},${f.y}`).join('|')))
    try {
      fn()
    } finally {
      this.rand = main
    }
  }

  /**
   * 自然位置（见 SPOTS）：这类地方还有富余的空墙时，从带对应 spot-* 标签的素材里挑一件补上。
   * 只给用得上的人家：儿童用品要有 2～9 岁的孩子，猫 / 狗用品、兴趣器材要有对应的兴趣，运动器材要有健身兴趣或健身房。
   * 不往挤的地方塞：素材正面留够空间（rule.front），摆上之后房间的落地占地不超过 rule.fill，主要通道照样走得通，否则撤回。
   */
  spots() {
    const tagOf = (f: Furniture) => ASSET_MAP.get(f.asset)
    for (const rule of SPOTS) {
      const has = (f: Furniture) => hasTag(tagOf(f), rule.tag)
      let left = rule.max - this.prior.filter(has).length - this.out.filter(has).length
      for (const room of this.shuffle(this.plan.rooms)) {
        if (left <= 0) break
        const at = this.spotAt(rule.tag, room)
        if (!at || this.rand() >= rule.p) continue
        this.style = this.styleFor(room)
        const pool = this.find(rule.tag, (a) => !a.prop || a.category === 'entrance').filter((a) => this.wanted(a, room) && ![...this.prior, ...this.out].some((o) => o.asset === a.id))
        const styled = pool.filter((a) => a.styles?.includes(this.style))
        // 大件多半先试（放得下的机会少），放不下再换小的
        const order = (styled.length >= 2 ? styled : pool).map((a) => ({ a, k: a.w * a.d * (0.15 + this.rand()) })).sort((x, y) => y.k - x.k)
        for (const { a } of order.slice(0, 5)) {
          if (!this.spotWall(room, a.id, { front: rule.front, ...at }, rule.fill)) continue
          left--
          break
        }
      }
    }
    this.besideSofa()
    this.forGuests()
    this.style = this.baseStyle
  }

  /**
   * 书房、阅读室兼客房：没人住、也没有床的房间，偶尔铺一张待客的床垫、边上摆行李架，或者只是把折好的客床垫靠墙收着。
   * 全屋一处；和 spots 一样不挤占使用空间、主要通道照样走得通，放不宽裕就不放。
   */
  private forGuests() {
    const guests = (f: Furniture) => hasTag(ASSET_MAP.get(f.asset), 'for-guests')
    const pads = this.find('bedding', (a) => !a.prop && hasTag(a, 'for-guests'))
    if (!pads.length || [...this.prior, ...this.out].some(guests)) return
    for (const room of this.shuffle(this.plan.rooms)) {
      if (this.occupants.get(room.id)?.length || !['study', 'library', 'guest'].includes(this.purposeOf.get(room.id) ?? '') || area(room.points) / 10000 < 7) continue
      if (this.out.some((f) => pointInPolygon(f, room.points) && hasTag(ASSET_MAP.get(f.asset), 'bed', 'bedding'))) continue
      if (this.rand() >= 0.6) continue
      this.style = this.styleFor(room)
      const put = (ps: AssetMeta[], front: number, fill: number) => this.shuffle(ps).some((a) => this.spotWall(room, a.id, { front }, fill))
      if (this.rand() < 0.5 && put(pads.filter(isSleepable), 30, 0.56)) {
        put(this.find('luggage', (a) => !a.prop && hasTag(a, 'for-guests')), 30, 0.6)
        return
      }
      if (put(pads.filter((a) => !isSleepable(a)), 30, 0.5)) return
    }
  }

  /** 沙发边的软装篮子（毛毯篮），客厅地上偶尔一只拆到一半的快递盒；全屋各一件，放不宽裕就不放 */
  private besideSofa() {
    const used = (pool: AssetMeta[]) => [...this.prior, ...this.out].some((o) => pool.some((a) => a.id === o.asset))
    const baskets = this.find('storage-box', (a) => !a.prop && !a.mount && hasTag(a, 'decor'))
    const parcels = this.find('sundries', (a) => !!a.prop && Math.min(a.w, a.d) >= 35)
    for (const sofa of this.out.filter((f) => !f.z && ASSET_MAP.get(f.asset)?.type === 'sofa')) {
      const room = this.plan.rooms.find((r) => r.kind === 'ldk' && pointInPolygon(sofa, r.points))
      if (!room) continue
      this.style = this.styleFor(room)
      const reach = ASSET_MAP.get(sofa.asset)!.w / 2 + 110
      if (baskets.length && !used(baskets) && this.rand() < 0.3) this.spotWall(room, this.pick(baskets).id, { front: 30, near: sofa, nearMax: reach }, 0.36)
      if (parcels.length && !used(parcels) && this.rand() < 0.12) this.spotWall(room, this.pick(parcels).id, { front: 30 }, 0.36)
    }
  }

  /** 这间房是不是 spot 说的那种地方：不是返回 null，是就返回找位置时的附加条件（厨房电器要靠近灶台） */
  private spotAt(tag: Tag, room: Room): Partial<PlaceSpec> | null {
    const m2 = area(room.points) / 10000
    const people = this.occupants.get(room.id) ?? []
    const purpose = people.length ? undefined : this.purposeOf.get(room.id)
    const yes = (ok: boolean) => (ok ? {} : null)
    switch (tag) {
      case 'spot-kitchen': {
        const k = this.plan.fixtures.find((f) => f.kind === 'kitchen' && pointInPolygon(f, room.points))
        return k && (room.kind === 'kitchen' || m2 >= 12) ? { near: { x: k.x, y: k.y }, nearMax: k.w / 2 + 170 } : null
      }
      case 'spot-dining':
        return yes(room.kind === 'dining' || (room.kind === 'ldk' && m2 >= 16))
      case 'spot-entry':
        return yes(room.kind === 'entrance' && m2 >= 2.4)
      case 'spot-laundry':
        return yes(room.kind === 'wash' && m2 >= 3)
      case 'spot-utility':
        return yes((room.kind === 'storage' && m2 >= 2 && !this.dressing(room)) || (room.kind === 'hall' && m2 >= 4 && this.passWidth(room) >= 130))
      case 'spot-patio':
        return yes(room.kind === 'balcony' && m2 >= 5)
      case 'spot-living':
        return yes(room.kind === 'ldk' && m2 >= 16)
      case 'spot-play':
        return yes(purpose === 'play' || (people.length > 0 && people.every((m) => m.age >= 2 && m.age <= 9) && m2 >= 8) || (room.kind === 'ldk' && m2 >= 20))
      case 'spot-bedroom':
        return yes((room.kind === 'western' || room.kind === 'japanese') && people.some((m) => m.age >= 18) && m2 >= 10)
      case 'spot-workroom':
        return yes((!!purpose && ['study', 'library', 'hobby', 'gym'].includes(purpose)) || (room.kind === 'ldk' && m2 >= 22))
    }
    return null
  }

  /** 收纳间已经当衣帽间 / 鞋帽间用了：里面装了挂衣杆或摆了鞋架 */
  private dressing(room: Room) {
    return this.out.some((f) => hasTag(ASSET_MAP.get(f.asset), 'wardrobe', 'shoe-storage') && pointInPolygon(f, room.points))
  }

  /** 这户人家用不用得上（只看标签）：儿童用品、宠物用品、兴趣器材、运动器材各要有对应的人 */
  private wanted(a: AssetMeta, room: Room) {
    const ms = this.household?.members ?? []
    const likes = (...its: InterestId[]) => ms.some((m) => m.interests.some((i) => its.includes(i)))
    if (hasTag(a, 'for-kids')) return ms.some((m) => m.age >= 2 && m.age <= 9)
    if (hasTag(a, 'cat', 'dog')) return (hasTag(a, 'cat') && likes('cats')) || (hasTag(a, 'dog') && likes('dogs'))
    const gym = this.purposeOf.get(room.id) === 'gym'
    if (hasTag(a, 'sports-gear')) return gym
    if (gym) return false
    const hobbies = (a.tags ?? []).filter((t) => t.startsWith('hobby:')).map((t) => t.slice(6) as InterestId)
    // 客厅里只补兴趣用的那几件，写字柜这类通用的留给书房（会占掉电视墙）
    if (!hobbies.length) return !(room.kind === 'ldk' && hasTag(a, 'spot-workroom'))
    return likes(...hobbies)
  }

  /** 贴墙补一件，条件比 wall 严：不挤占使用空间（没有 squeeze 兜底）、不换款，占地和通道不合格就撤回 */
  private spotWall(room: Room, asset: string, opts: Partial<PlaceSpec>, fill: number): Furniture | null {
    const def = ASSET_MAP.get(asset)!
    const again = () => this.spotWall(room, asset, opts, fill)
    if (def.mount) return this.remember(this.mountAvoidingOnce(room, asset, []), again)
    const used = this.out.reduce((s, f) => {
      const d = ASSET_MAP.get(f.asset)
      return !d || f.z || d.mount || d.stick || d.h <= 3 || !pointInPolygon(f, room.points) ? s : s + d.w * d.d
    }, 0)
    if (used + def.w * def.d > area(room.points) * fill) return null
    const spec: PlaceSpec = { kind: 'ps', lengths: [def.w], depth: def.d, front: 0, sash: true, guardFront: true, ...opts }
    // 可有可无的一件：堵着别的柜门、或者自己的门打不开，就不放
    const keep = [...this.rugBoxes(), ...(def.h > 8 ? this.openFronts(room) : [])]
    const stops = def.openable ? this.doorStops(room) : []
    const at = this.pickClear(
      placeCandidates(room, this.ctx(), spec).filter((p) => !keep.some((o) => boxOverlaps(o, footprint(asset, p.x, p.y, p.rot))) && !this.frontBlocked(room, asset, p, stops)),
      asset,
      3,
    )
    if (!at || !this.allow(asset, at)) return null
    const keys = this.passageKeys()
    const blocked = this.unreachable(keys).length
    const f = this.push(asset, at.x, at.y, at.rot)
    if (this.unreachable(keys).length > blocked) {
      this.removeTree(f)
      return null
    }
    return this.remember(f, again)
  }

  /** 台面上的小摆件（spot-shelf）和厨房台面小电器（spot-counter）：全屋各补一两件 */
  spotProps() {
    const fresh = (tag: Tag) => this.find(tag, (a) => !!a.prop && ![...this.prior, ...this.out].some((o) => o.asset === a.id))
    const rooms = this.shuffle(this.plan.rooms.filter((r) => r.kind === 'ldk' || r.kind === 'western' || r.kind === 'japanese'))
    let left = 2
    for (const room of rooms) {
      if (left <= 0) break
      const pool = fresh('spot-shelf')
      if (!pool.length || this.rand() >= 0.35) continue
      const n = this.out.length
      this.scatter(room, [this.pick(pool)], 1)
      if (this.out.length > n) left--
    }
    const cooks = this.household?.members.some((m) => m.interests.includes('cooking') || m.interests.includes('coffee')) ?? false
    // 冰箱顶上的收纳盒：到成人眼睛以上、伸手够得着的高度才放
    const tops = this.find('storage-box', (a) => !!a.prop && hasTag(a, 'kitchenware'))
    for (const fr of this.out.filter((f) => !f.z && isMainAppliance(ASSET_MAP.get(f.asset), 'fridge'))) {
      const top = ASSET_MAP.get(fr.asset)!.surface ?? 0
      if (tops.length && top >= 110 && top <= 185 && this.rand() < 0.3) this.onLevel(fr, this.pick(tops).id, 0, 0)
    }
    const k = this.plan.fixtures.find((f) => f.kind === 'kitchen')
    if (!k) return
    const pool = fresh('spot-counter')
    if (pool.length && this.rand() < (cooks ? 0.45 : 0.15)) this.kitchenPut(k, this.pick(pool))
    // 台面上发着芽的菜头、水培葱姜
    const sprouts = this.find('kitchenware', (a) => !!a.prop && hasTag(a, 'leafy'))
    if (sprouts.length && this.rand() < (cooks ? 0.3 : 0.12)) this.kitchenPut(k, this.pick(sprouts))
  }

  /** 餐桌正中的成组菜（spot-table：铜锅、海鲜饭、塔吉锅、茶炊…）：低概率，全屋最多一件；桌上放不下就不放 */
  tableDish() {
    const cooks = this.household?.members.some((m) => m.interests.includes('cooking')) ?? false
    if (this.rand() >= (cooks ? 0.35 : 0.18)) return
    if ([...this.prior, ...this.out].some((o) => hasTag(ASSET_MAP.get(o.asset), 'spot-table'))) return
    const tables = this.out.filter((o) => {
      const d = ASSET_MAP.get(o.asset)
      return !o.z && !!d?.surface && !d.prop && hasTag(d, 'dining-table') && !hasTag(d, 'for-kids')
    })
    for (const t of this.shuffle(tables)) {
      const room = this.plan.rooms.find((r) => pointInPolygon(t, r.points))
      this.style = room ? this.styleFor(room) : this.baseStyle
      const td = ASSET_MAP.get(t.asset)!
      // 四周至少各留 15 摆碗筷
      const pool = this.find('spot-table', (a) => !!a.prop && a.w + 30 <= td.w && a.d + 30 <= td.d)
      const styled = pool.filter((a) => a.styles?.includes(this.style))
      if (pool.length && this.onLevel(t, this.pick(styled.length ? styled : pool).id, 0, 0)) break
    }
    this.style = this.baseStyle
  }

  /** 多层户型：每层至少一个垃圾桶（这一层还没有就放到走廊或最大的居室里） */
  floorTrash() {
    const has = this.out.some((f) => hasTag(ASSET_MAP.get(f.asset), 'trash-bin') && this.plan.rooms.some((r) => pointInPolygon(f, r.points)))
    if (has) return
    const rooms = this.plan.rooms.filter((r) => r.kind === 'hall' || r.kind === 'western' || r.kind === 'japanese' || r.kind === 'ldk').sort((a, b) => Number(b.kind === 'hall') - Number(a.kind === 'hall') || area(b.points) - area(a.points))
    const bins = this.find('trash-bin', (a) => !a.prop && !a.mount && Math.max(a.w, a.d) <= 28 && a.h <= 35)
    if (!bins.length) return
    for (const r of rooms) for (let t = 0; t < 3; t++) if (this.wall(r, this.styledPick(bins).id, { front: 30 })) return
  }

  /**
   * 一键布置的流程：
   *   0. 冰箱 / 洗衣机、收纳位上的柜子、楼梯下储物角（后面的东西都要避开它们）；
   *   1. 每个房间的落地家具：大件按候选 + 打分一起挑位置（arrange.ts），配套件跟着主件放，再放其他落地的；
   *   2. 墙上的东西（空调、床头壁灯）；3. 功能性的小件；4. 个人和兴趣物件；5. 装饰；6. 柜内收纳、便签。
   */
  run() {
    this.assign()
    // 冰箱、洗衣机先放：后面的冰箱贴、洗衣液、置物架、购物袋都要找它们
    this.appliances()
    // 收纳位上的柜子（鞋柜、衣柜、食品柜）也先放：后面靠墙的家具要避开它们
    this.cabinets()
    // 楼梯下敞开的储物角
    this.underStairs()
    for (const f of this.out) this.fixed.add(f.id)
    for (const r of this.plan.rooms) {
      this.style = this.styleFor(r)
      switch (r.kind) {
        case 'ldk':
          this.ldk(r)
          break
        case 'kitchen':
          this.kitchen(r)
          break
        case 'dining':
          this.diningRoom(r)
          break
        case 'western':
          this.western(r)
          break
        case 'japanese':
          this.japanese(r)
          break
        case 'entrance':
          if (this.region === 'west') {
            this.foyer(r)
            break
          }
          this.genkan(r)
          break
        case 'wash':
          this.wall(r, 'laundry-basket')
          this.wetDress(r)
          this.laundryExtras(r)
          break
        case 'hall':
          if (this.upper) this.upperHall(r)
          else this.hall(r)
          break
        case 'toilet':
        case 'bath':
          this.wetDress(r)
          break
        case 'balcony': {
          if (this.region !== 'jp' && this.outdoorLiving(r)) break
          let stand = this.wall(r, 'laundry-stand')
          if (!stand && this.region === 'cn') for (const o of this.plan.rooms.filter((x) => x.kind === 'balcony' && x !== r)) if ((stand = this.wall(o, 'laundry-stand'))) break
          if (stand) this.laundryOn(stand)
          this.wall(r, 'planter')
          if (this.rand() < 0.5) this.wall(r, 'planter')
          this.balconyExtras(r)
          break
        }
      }
      // 衣物：收纳间装挂杆挂满衣服；卧室的化妆台、挂衣杆、内衣柜；兴趣家具；客厅的宠物用品
      if (r.kind === 'storage') {
        this.closetDress(r)
        this.storageExtras(r)
      }
      if (r.kind === 'western' || r.kind === 'japanese') this.bedroomExtras(r, 'floor')
      if (r.kind === 'western' || r.kind === 'japanese') this.personalize(r, 'floor')
      if (r.kind === 'ldk') this.shared(r, 'floor')
    }
    this.style = this.baseStyle
    if (isMultiFloor(this.plan)) this.floorTrash()
    // 地区特色：牌桌、棋桌、茶台、神棚…
    this.specialties()
    // 该有的都摆好之后，还有富余空墙的地方补一两件（洗碗机、挂衣墙板、秋千椅…）
    this.aside(() => this.spots())
    this.slideClosets()

    // 2. 落地的都定好之后再挂墙上的东西：空调（欧美住宅多是中央空调，不挂壁挂机）、床头壁灯。
    //    空调在占用表里连同下方到 170 的空间一起登记，之后不会再有高家具摆到它下面
    for (const r of this.plan.rooms) {
      this.style = this.styleFor(r)
      if ((r.kind === 'ldk' || r.kind === 'western' || r.kind === 'japanese') && this.region !== 'west') this.aircon(r)
      const bed = this.beds.get(r.id)
      // 床头两侧的壁灯：古典 / 和 / 中式 / 乡村 / 复古多一些
      if (bed && this.rand() < (SCONCE_STYLES.has(this.style) ? 0.4 : 0.22)) this.bedSconces(r, bed)
    }
    this.style = this.baseStyle

    // 3. 功能性的小件：书桌上的电脑（在别的摆件之前，免得桌面先被占满）、厨房吊柜 / 搁板和厨具、马桶上方的搁板、
    //    桌柜上的主角（电视、台灯、笔记本…）、挂衣杆上的衣服 / 毛巾杆上的毛巾、层板上叠放的毛巾
    this.computersForChairs()
    for (const fx of this.plan.fixtures) if (fx.kind === 'kitchen') this.kitchenWall(fx)
    for (const fx of this.plan.fixtures) if (fx.kind === 'toilet') this.toiletWall(fx)
    for (const fx of this.plan.fixtures) if (fx.kind === 'kitchen') this.kitchenDress(fx)
    // 餐桌正中的成组菜要在桌面摆设之前放：先占住正中，花瓶、果盘再绕开它
    this.aside(() => this.tableDish())
    this.dress()
    this.wearDress()
    for (const r of this.plan.rooms) if (r.kind === 'wash' || r.kind === 'bath') this.foldedTowels(r)

    // 4. 个人和兴趣物件：职业 / 兴趣摆件、等级套装、奖杯证书、墙上的兴趣挂件和贴纸、化妆品、全家共同的小物，机器人、摄像头
    for (const r of this.plan.rooms) {
      this.style = this.styleFor(r)
      if (r.kind === 'western' || r.kind === 'japanese') {
        this.bedroomExtras(r, 'items')
        this.personalize(r, 'items')
      }
      if (r.kind === 'ldk') this.shared(r, 'items')
    }
    this.style = this.baseStyle
    this.aside(() => this.spotProps())
    this.robots()
    // 摄像头：宠物区的宠物摄像头、婴儿床边的婴儿监视器、玄关 / 客厅的安防摄像头、门口的可视门铃 / 猫眼
    homeCams({ d: this, plan: this.plan, rand: this.rand, household: this.household })
    // 兴趣摆件里新出现的主机交给书桌、夹式摄像头夹到屏幕顶边
    settleDesks({ d: this, plan: this.plan, rand: this.rand, household: this.household })

    // 5. 装饰：墙上的艺术品、床上的玩偶、冰箱贴、购物袋，开放格子每一格补一件
    for (const r of this.plan.rooms) {
      this.style = this.styleFor(r)
      if (r.kind === 'ldk' || r.kind === 'western' || r.kind === 'japanese') this.artWall(r)
      // 走廊 / 欧美入口：长地毯、挂画、壁灯（浴室门外的地垫、垃圾桶都摆好之后）
      if (r.kind === 'hall' || (r.kind === 'entrance' && this.region === 'west')) this.passDecor(r)
      const bed = this.beds.get(r.id)
      if (bed && this.out.includes(bed)) this.plushOnBed(bed, this.occupants.get(r.id) ?? [])
    }
    this.style = this.baseStyle
    for (const fr of this.out.filter((f) => !f.z && isMainAppliance(ASSET_MAP.get(f.asset), 'fridge'))) if (this.rand() < 0.4 + 0.4 * this.clutter) this.fridgeMagnets(fr)
    // 购物袋：玄关门扇内侧的磁吸挂钩 + 环保袋，厨房地上的购物袋 / 墙上挂钩里的袋中袋
    this.shoppingBags()
    // 多宝格、书架、展示柜这类开放格子：最后补一遍，每一格都至少放一件
    this.fillCompartments()

    // 6. 柜门里 / 抽屉里收东西（外面的摆设都放完之后，只收日常用品）；少数柜子开着门。最后贴便签
    stowAll({ d: this, plan: this.plan, rand: this.rand }, (f) => this.reserved.has(f.id))
    deskExtras({ d: this, plan: this.plan, rand: this.rand, household: this.household })

    // 7. 统一校验：有问题的那件换个位置重摆，实在放不下才删
    this.validate()
    // 校验会挪动落地的东西：挪到开着的柜门、抽屉跟前的，把柜子关上
    for (const f of this.out) if (f.open && ASSET_MAP.get(f.asset)?.openable && !canOpen({ d: this, plan: this.plan, rand: this.rand }, f)) setOpen({ furniture: this.out }, f, false)
    // 挪走重摆的书桌留下的主机、显示器、摄像头收拾一遍
    tidyDesks({ d: this, plan: this.plan, rand: this.rand, household: this.household })
    // 宠物区被挪走后，对着空地方的宠物摄像头拿掉
    for (const c of strayPetCams(this.out)) this.removeTree(c)
    this.untangle()
    this.assignArt()
    this.tiltStuck()
    return this.out
  }

  /**
   * 无人机 / 机器人：住户里有数码、电子手工、游戏、摄影爱好或工程师类职业的，按概率摆一两样——
   * 航拍无人机（收纳箱放地上，或客厅里一块停机坪垫，预览时会有无人机从上面起飞）、桌面机器人小玩意、
   * 工作台 / 书桌上的机械臂、口袋云台；全家偶尔有一只机器狗（充电座）或陪伴机器人（充电窝）。
   */
  robots() {
    const hh = this.household
    if (!hh) return
    const FANS: InterestId[] = ['tech', 'maker', 'gaming', 'photo']
    const ENG = ['engineer', 'programmer', 'researcher']
    const fans = hh.members.filter((m) => m.age >= 8 && (m.interests.some((i) => FANS.includes(i)) || ENG.includes(m.job)))
    if (!fans.length) return
    const living = this.plan.rooms.filter((r) => r.kind === 'ldk').sort((a, b) => area(b.points) - area(a.points))[0]
    // 房间在别的楼层的人：那一层布置时再摆
    const roomOf = (m: Member) => {
      const h = this.homeOf(m)
      return h === null ? undefined : (h ?? living)
    }
    const desksIn = (room: Room) => this.out.filter((o) => !o.z && pointInPolygon(o, room.points) && !!ASSET_MAP.get(o.asset)?.surface && isDeskish(ASSET_MAP.get(o.asset)!))
    const onDesk = (room: Room, ids: string[]) => {
      for (const d of desksIn(room)) for (let t = 0; t < 4; t++) if (this.onLevel(d, this.pick(ids), (this.rand() - 0.5) * 0.7, (this.rand() - 0.5) * 0.4, Math.round((this.rand() - 0.5) * 40))) return true
      return false
    }
    const scatterOne = (room: Room, id: string) => ASSET_MAP.has(id) && this.scatter(room, [ASSET_MAP.get(id)!], 1)
    let drone = false
    for (const m of fans.slice(0, 2)) {
      const room = roomOf(m)
      if (!room) continue
      const it = new Set(m.interests)
      // 航拍无人机：摄影爱好者多半有一台
      if (!drone && this.rand() < (it.has('photo') ? 0.7 : 0.3)) {
        drone = true
        if (this.rand() < 0.5 || !living) this.wall(room, this.rand() < 0.5 ? 'rb-drone-case' : 'rb-drone-case-closed', { front: 30 })
        else if (this.freePush(living, 'rb-drone-pad', 0, centroid(living.points), 30, true) && this.rand() < 0.6) scatterOne(room, 'rb-drone-rc')
        if (this.rand() < 0.5) scatterOne(room, 'rb-drone-charger')
      }
      // 桌面机器人小玩意
      if (this.rand() < (it.has('tech') || it.has('gaming') ? 0.6 : 0.35)) onDesk(room, ['rb-emo-bot', 'rb-code-car', 'rb-transform', 'rb-tin', 'rb-drone-selfie'])
      // 机械臂：电子手工 / 硬件工程师
      if ((it.has('maker') || m.job === 'engineer') && this.rand() < 0.55) onDesk(room, ['rb-arm'])
      if (it.has('photo') && this.rand() < 0.5) onDesk(room, ['rb-gimbal'])
    }
    // 全家一只机器狗（客厅里的充电座，预览时它会起来到处走）；偶尔是陪伴机器人
    if (living && this.rand() < 0.3) this.wall(living, this.rand() < 0.65 ? 'rb-dog-dock' : 'rb-companion-nest', { front: 60 })
  }

  /** 摆到 parent 的某一层：level 为 surfaces 的下标，不给就是顶面；层板净高不够的东西放不进去 */
  onLevel(parent: Furniture, asset: string, fx: number, fz: number, lrot = 0, level?: number) {
    const type = ASSET_MAP.get(asset)?.type
    if (type && LAMP_TYPES[type]) {
      // 灯：挑中的款放不下（台面太小、层板太矮）就换一款再试，最后退回原款
      for (let k = 0; k < 4; k++) {
        const f = this.onLevelAs(parent, this.vary(asset), fx, fz, lrot, level)
        if (f) return f
      }
      return this.onLevelAs(parent, asset, fx, fz, lrot, level)
    }
    return this.onLevelAs(parent, this.vary(asset), fx, fz, lrot, level)
  }

  /** onLevel 本体：不换款 */
  private onLevelAs(parent: Furniture, asset: string, fx: number, fz: number, lrot = 0, level?: number) {
    const pd = ASSET_MAP.get(parent.asset)
    const def = ASSET_MAP.get(asset)
    if (!pd || !def) return null
    if (this.reserved.has(parent.id) && !this.noLimit) return null
    const lv: { y: number; h?: number; inside?: boolean; glass?: boolean } | undefined = level === undefined ? (pd.surface ? { y: pd.surface, h: Infinity } : pd.surfaces?.[0]) : pd.surfaces?.[level]
    if (!lv || def.h > (lv.h ?? Infinity)) return null
    // 柜门里 / 抽屉里：只有收纳那一步（stowAll）往里放日常用品，别的摆设都放在外面看得到的地方
    if (lv.inside && !lv.glass && !this.isStowing) return null
    // 漫画全套这类成排的整套只放柜架的层板
    if (hasTag(def, 'shelf-only') && !shelfOnlyOk(pd, level)) return null
    // 床垫上：只放随手放的东西（bedOk），最多 BED_PROPS_MAX 件；除了玩偶都不压到枕头那头（床头往里三成）
    if (isSleepLevel(pd, level)) {
      if (!bedOk(def)) return null
      if (this.out.filter((o) => this.parentOf.get(o.id) === parent.id && Math.abs((o.z ?? 0) - ((parent.z ?? 0) + lv.y)) < 0.5).length >= BED_PROPS_MAX) return null
      const a = (lrot * Math.PI) / 180
      const half = Math.abs(Math.cos(a)) * (def.d / 2) + Math.abs(Math.sin(a)) * (def.w / 2)
      if (!hasTag(def, 'plush') && fz * pd.d - half < -pd.d / 2 + pd.d * 0.3) return null
    }
    const p = toWorld(parent, fx * pd.w, fz * pd.d)
    if (!this.allow(asset, p, parent.id)) return null
    const f: Furniture = { id: uid('u'), asset, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, rot: (parent.rot + lrot + 360) % 360, color: this.colorFor(def), z: (parent.z ?? 0) + lv.y }
    // 整个占地在台面内
    if (!fitsOnSurface(parent, f.z!, asset, f.x, f.y, f.rot)) return null
    // 落点要在门外的层上：电视柜这类开放格和门里的格常常同高，位置是按整件的宽深随机取的，会落进旁边门里的那格
    if (!this.isStowing && !onOpenLevel(parent, lv.y, f)) return null
    // 立体上不冲突（Occupancy.canPlace）：不顶到天花板、不和同一台面上已摆的东西重叠、不顶到上方墙上挂的东西、
    // 不顶进设备本体（抽油烟机、吊柜…；支撑链上的设备除外）、不插进窗帘
    if (!this.canPlace(asset, f.x, f.y, f.rot, f.z, { parent: parent.id })) return null
    // 床上：不骑在被头翻边、床尾盖毯的棱上（那几道比被面高出一截，东西会半边陷进去）
    // 东西放上去会把被子压下去一点（bedding.ts），跟着沉下去之后（再多留 0.7：被面本来就有起伏）也不能陷进翻边、枕头这些压不动的地方
    if (isSleepLevel(pd, level) && (modelsMeet({ ...f, z: f.z! + BED_RIDGE }, parent, 0.3) || modelsMeet({ ...f, z: f.z! - dentDepth(def.w, def.d, def.h) - 0.7 }, parent, 0.3, true))) return null
    // 柜架的格子里斜着放的：四角都在格内，边沿仍可能蹭到隔板、护栏、门扇（占地只取四个角，L 形层板的内角也漏），按真实三角面查一遍
    if (lrot % 90 !== 0 && Number.isFinite(lv.h ?? Infinity) && modelsMeet(f, parent, 1)) return null
    // 洗衣机上方架着置物架：高的东西会顶到架子的层板、挂杆
    if (hasTag(pd, 'washer') && this.out.some((o) => !o.z && hasTag(ASSET_MAP.get(o.asset), 'washer-rack') && dist(o, parent) < 60 && modelsMeet(f, o, 0.3))) return null
    this.out.push(f)
    this.flat.add(f.id)
    this.parentOf.set(f.id, parent.id)
    return f
  }

  /**
   * 开放格子不留空：多宝格、书架、展示柜、开放搁架的每一层（每一格）至少放一件。
   * 已经有东西的格子跳过；按家具挑合适的东西——多宝格放瓷器、茶具、盆景、奇石，书架放书和小摆件，其他放收纳盒、绿植、相框。
   */
  fillCompartments() {
    const ok = (a: AssetMeta) => !!a.prop && !a.mount && !a.stick && a.form !== 'hanging'
    const pools = {
      chinese: this.find('curio-ok', ok),
      books: this.find(['book', 'manga', 'magazine'], ok),
      // 棋牌（花札盒之类）按地区：中式 / 欧美的格子里不塞花札
      // 厕所、浴室、洗衣用品（除臭盒、洗剂……）不进柜架格子
      deco: this.regionalGames(this.find('high-ok', (a) => ok(a) && !hasTag(a, 'wet-supply'))),
      // 展示柜、收藏柜：放收藏品，不放收纳盒、牌盒
      collection: this.find('collectible', ok),
    }
    for (const parent of [...this.out]) {
      const pd = ASSET_MAP.get(parent.asset)
      if (!pd || pd.prop || !pd.surfaces?.length || parent.z) continue
      // 相机展示柜这类专用柜由 fillCameras 摆满，这里不碰
      if (!isOpenShelf(pd) || this.reserved.has(parent.id)) continue
      const kids = this.out.filter((o) => this.parentOf.get(o.id) === parent.id)
      const chineseShelf = hasTag(pd, 'curio-shelf')
      const collectionShelf = hasTag(pd, 'collection-shelf')
      // 收藏柜像相机展示柜一样放开同类数量限制：同类收藏品可以摆好几件
      this.noLimit = collectionShelf
      pd.surfaces.forEach((lv, i) => {
        // 挂钩、柜门里的层（关着门看不见，不要求放满）不管
        if (lv.kind === 'hook' || (lv.inside && !lv.glass)) return
        const z = (parent.z ?? 0) + lv.y
        // 这一层的每个格子（shape 里的每个多边形；没有 shape 就是整层）
        const cells: Poly[] = lv.shape?.length ? lv.shape : [[[-pd.w / 2, -pd.d / 2], [pd.w / 2, -pd.d / 2], [pd.w / 2, pd.d / 2], [-pd.w / 2, pd.d / 2]]]
        for (const cell of cells) {
          const xs = cell.map((q) => q[0])
          const zs = cell.map((q) => q[1])
          const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
          const inCell = (o: Furniture) => {
            if (Math.abs((o.z ?? 0) - z) > 0.5) return false
            const l = toLocal(parent, o)
            return l.x >= x0 - 1 && l.x <= x1 + 1 && l.y >= z0 - 1 && l.y <= z1 + 1
          }
          if (kids.some(inCell) || this.out.some((o) => o.z !== undefined && this.parentOf.get(o.id) === parent.id && inCell(o))) continue
          const roomH = lv.h ?? 40
          const fits = (a: AssetMeta) => a.h <= roomH - 1.5 && a.w <= x1 - x0 - 1 && a.d <= z1 - z0 - 1
          const pool = (
            chineseShelf && this.rand() < 0.8
              ? pools.chinese
              : collectionShelf
                ? pools.collection
                : hasTag(pd, 'bookshelf') && this.rand() < 0.65
                  ? pools.books
                  : pools.deco
          ).filter(fits)
          // 收藏柜：先收藏品，再是小摆件、书；收纳盒、牌盒 / 桌游盒这类「盒子」不进展示柜（放不下就空着）
          const fallback = (collectionShelf ? [...this.shuffle(pools.collection), ...this.shuffle(pools.deco.filter((a) => !hasTag(a, 'storage-box', 'tabletop-game'))), ...this.shuffle(pools.books)] : [...pools.deco, ...pools.books]).filter(fits)
          let n = x1 - x0 > 45 && this.rand() < 0.5 + 0.3 * this.clutter ? 2 : 1
          let placed = 0
          // 同一件柜子里同款只放一次（小格子多的柜子不会被同一样东西塞满）；实在没有别的放得下才重复
          const used = new Set(kids.map((k) => k.asset))
          let cands = [...this.shuffle(pool), ...(collectionShelf ? fallback : this.shuffle(fallback))]
          // 并排放两件时各占半格：比半格宽的会插进侧板；没有够窄的就只放一件
          if (n > 1) {
            const slim = cands.filter((a) => a.w <= (x1 - x0) / 2 - 1)
            if (slim.length) cands = slim
            else n = 1
          }
          // 收藏柜：重复只在收藏品里重复（一格一辆小汽车、一个手办都自然），不重复牌盒之类
          const repeats = cands.filter((c) => used.has(c.id) && (!collectionShelf || pools.collection.includes(c)))
          for (const a of [...cands.filter((c) => !used.has(c.id)), ...repeats]) {
            if (placed >= n) break
            const cx = (x0 + x1) / 2 + (n > 1 ? (placed ? 0.25 : -0.25) * (x1 - x0) : (this.rand() - 0.5) * 0.3 * (x1 - x0 - a.w))
            const cz = (z0 + z1) / 2
            // 格子中间被旁边斜放的东西占了一角：再试贴着格子四角放
            const ex = Math.max(0, (x1 - x0 - a.w) / 2 - 0.5)
            const ez = Math.max(0, (z1 - z0 - a.d) / 2 - 0.5)
            const spots: [number, number][] = placed || n > 1 ? [[cx, cz]] : [[cx, cz], [(x0 + x1) / 2 + ex, cz - ez], [(x0 + x1) / 2 - ex, cz - ez], [(x0 + x1) / 2 + ex, cz + ez], [(x0 + x1) / 2 - ex, cz + ez]]
            let f: Furniture | null = null
            for (const [sx, sz] of spots) if ((f = this.onLevel(parent, a.id, sx / pd.w, sz / pd.d, 0, i))) break
            if (f) {
              kids.push(f)
              placed++
            }
          }
        }
      })
    }
    this.noLimit = false
  }

  /** 给桌、柜摆上东西 */
  dress() {
    const base = this.style
    for (const f of [...this.out]) {
      const def = ASSET_MAP.get(f.asset)
      if (!def?.surface || def.prop) continue
      const rules = DRESS[f.asset] ?? dressFor(def)
      if (!rules) continue
      // 按家具所在房间的风格挑款、配色（卧室的床头灯跟着房间主人的风格）
      const room = this.plan.rooms.find((r) => pointInPolygon(f, r.points))
      this.style = room ? this.styleFor(room) : base
      // 每组的第一件是主角（电视、笔记本、台灯…）必摆，其余随机点缀；床头柜的台灯八成五的概率摆
      const list = typeof rules === 'function' ? rules(def) : rules
      list.forEach(([asset, fx, fz, rot, must], i) => {
        const lead = i === 0 && !(def.type === 'nightstand' && this.rand() >= 0.85)
        if (!(lead || (i > 0 && (must || this.rand() < 0.8)))) return
        if (typeof asset === 'string') return this.onLevel(f, asset, fx, fz, rot)
        // 按标签挑的：先试带当前风格的，摆不下换一款
        const cand = this.find(asset.tag, (a) => !!a.prop && !a.stick && a.h <= (asset.maxH ?? Infinity) && !hasTag(a, 'spot-table'))
        const first = this.shuffle(this.styledPool(cand))
        for (const a of [...first, ...cand.filter((c) => !first.includes(c))].slice(0, 3)) if (this.onLevel(f, a.id, fx, fz, rot)) return
      })
    }
    this.style = base
  }
}

/** 开放格子的柜架（多宝格、书架、展示柜、开放搁架）：一键布置会保证每一格都放了东西。鞋柜、厨卫、衣物、宠物等有专门的摆法，不算 */
export function isOpenShelf(d: AssetMeta) {
  return !d.prop && !!d.surfaces?.length && hasTag(d, 'open-shelf')
}

/**
 * 同类数量规则：[分组, 标签, 范围, 上限]（按顺序取第一条命中的）。同一分组按功能归类（不同款的电饭煲算一类）。
 * 上限为 0 表示「按住户人数 + 1」（杯子）。没匹配上的不限（书、绿植、手办、鞋、贴纸…）。
 */
const LIMITS: [string, Tag | Tag[], 'house' | 'room' | 'surface', number][] = [
  // 餐桌正中的成组菜排在前面：茶炊、铜锅不再按水壶、锅具另算
  ['table-dish', 'spot-table', 'house', 1],
  ['tv', 'tv', 'room', 1],
  ['console', 'game-console', 'house', 2],
  ['rice-cooker', 'rice-cooker', 'house', 1],
  ['kettle', 'kettle', 'house', 1],
  ['microwave', ['microwave', 'steam-oven'], 'house', 1],
  ['toaster', 'toaster', 'house', 1],
  ['coffee', 'coffee-maker', 'house', 1],
  ['air-fryer', 'air-fryer', 'house', 1],
  ['pressure', 'pressure-cooker', 'house', 1],
  ['blender', 'blender', 'house', 1],
  ['vacuum', 'vacuum', 'house', 1],
  ['router', 'router', 'house', 1],
  ['nas', 'nas', 'house', 1],
  ['piano', 'piano', 'house', 1],
  ['drums', 'drums', 'house', 1],
  ['aquarium', 'aquarium', 'house', 1],
  ['clock', 'clock', 'room', 1],
  ['floor-mirror', 'floor-mirror', 'room', 1],
  ['humidifier', 'humidifier', 'room', 1],
  ['purifier', 'purifier', 'room', 1],
  ['dehumidifier', 'dehumidifier', 'room', 1],
  ['trash', 'trash-bin', 'room', 1],
  ['laptop', 'laptop', 'surface', 1],
  ['desk-lamp', 'desk-lamp', 'surface', 1],
  ['table-lamp', 'table-lamp', 'surface', 1],
  ['monitor', 'monitor', 'surface', 1],
  ['tea-set', 'tea-set', 'surface', 1],
  ['fruit', 'fruit-bowl', 'surface', 1],
  ['vase', 'vase', 'surface', 1],
  ['key-tray', 'key-tray', 'surface', 1],
  ['makeup-mirror', 'makeup-mirror', 'surface', 1],
  ['keyboard', 'keyboard', 'surface', 1],
  ['cup', 'cup', 'house', 0],
]

/**
 * 自然位置：哪类地方（spot-* 标签，房间条件见 Decorator.spotAt）按多大概率补一件，全屋最多几件，
 * 素材正面至少留多宽（cm），摆上之后房间里落地家具占地最多占几成。
 */
const SPOTS: { tag: Tag; p: number; max: number; front: number; fill: number }[] = [
  { tag: 'spot-kitchen', p: 0.5, max: 1, front: 70, fill: 0.36 },
  { tag: 'spot-entry', p: 0.4, max: 1, front: 70, fill: 0.36 },
  { tag: 'spot-laundry', p: 0.45, max: 1, front: 65, fill: 0.36 },
  { tag: 'spot-utility', p: 0.4, max: 1, front: 75, fill: 0.36 },
  { tag: 'spot-patio', p: 0.5, max: 1, front: 50, fill: 0.45 },
  { tag: 'spot-play', p: 0.45, max: 1, front: 60, fill: 0.36 },
  { tag: 'spot-workroom', p: 0.55, max: 1, front: 60, fill: 0.4 },
  { tag: 'spot-living', p: 0.35, max: 1, front: 60, fill: 0.34 },
  { tag: 'spot-dining', p: 0.25, max: 1, front: 70, fill: 0.34 },
  { tag: 'spot-bedroom', p: 0.25, max: 1, front: 65, fill: 0.4 },
]

/** 居室里放不下床的扣分：比通道堵住（每个出入口 150 + 30）扣得还多，床一定要摆，通道交给校验再挪别的东西 */
const BED_MISS = 1000

/** 被面本身的起伏在这个高度以内（cm）；再往上还碰得到的就是翻边、盖毯的棱 */
const BED_RIDGE = 1.2
/** 书桌椅依次试的位置 [往外拉（负数往里塞）, 往旁边挪]：按离原位的远近排，往旁边挪比往外拉多算一点 */
const SEAT_TRIES: [number, number][] = [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, -6, -12]
  .flatMap((out) => [0, 6, -6, 12, -12, 18, -18, 24, -24, 30, -30].map((along): [number, number] => [out, along]))
  .sort((a, b) => Math.hypot(a[0], a[1] * 0.6) - Math.hypot(b[0], b[1] * 0.6))

/** 主要通道检查的房间（起居的地方，加上进出家门的玄关、去浴室要穿过的洗面所）和通道半宽（宽 40 的人能侧身走过） */
const PASSAGE_ROOMS = new Set(['ldk', 'western', 'japanese', 'hall', 'kitchen', 'dining', 'entrance', 'wash'])
const PASSAGE_R = 20
/** 比这矮的落地东西（体重秤、拖鞋、地垫）不算堵路（cm） */
const STEP_OVER = 10
/** 通往阳台的落地窗前（常是和床之间的窄缝）的通道半宽：侧身挤得过去 */
const SASH_R = 12
/** 玄关里的端点的通道半宽：窄玄关摆了鞋柜只剩五十来公分，侧身过 */
const ENTRY_KEY_R = 15
/** 主要通道的端点；r：这一处的通道半宽（不给 = PASSAGE_R） */
/** 摆件中心落在 parent 高度 y 的某个门外（不在柜门 / 抽屉里）的层上 */
function onOpenLevel(parent: Furniture, y: number, f: Furniture) {
  const p = toLocal(parent, f)
  return levelsOf(parent.asset).some((l) => Math.abs(l.y - y) < 0.5 && !l.inside && l.polys.some((pl) => pointInPolygon(p, pl.map(([x, z]) => ({ x, y: z })))))
}

type PassageKey = Vec & { r?: number }
/** 玄关 / 入口的通道半宽（宽 60：正面走过去，不用侧身） */
const ENTRY_R = 30

/** 分步布置：floor = 落地家具那一步，items = 摆件 / 壁挂那一步，all = 一步做完（检查清单补齐等单独调用） */
type Phase = 'floor' | 'items' | 'all'

/** 兴趣类的功能房：主人的等级套装、奖杯证书摆在这里 */
const HOBBY_PURPOSES: RoomPurpose[] = ['study', 'library', 'gaming', 'music', 'theater', 'hobby', 'gym', 'cards']
export const PURPOSE_LABELS: Record<RoomPurpose, string> = {
  study: '书房',
  library: '书房 · 阅读室',
  gaming: '电竞房',
  music: '音乐室',
  theater: '影音室',
  hobby: '手作 / 兴趣室',
  gym: '健身房',
  play: '儿童游戏室',
  guest: '客房',
  closet: '衣帽间',
  cards: '棋牌室',
}

/** 床（含儿童床、婴儿床） */
const isBed = (d: AssetMeta) => hasTag(d, 'bed')

/** 一张床的床垫上最多随手放几件（玩偶、在看的书、手机……） */
export const BED_PROPS_MAX = 3

/**
 * 能随手放到床垫上的：标了 bed-ok 的摆件。成套部件、只放柜架的（漫画全套）、收藏摆件（毛绒玩偶除外）、
 * 挂着的形态、高过 50 的都不放。
 */
export function bedOk(d: AssetMeta) {
  return !!d.prop && hasTag(d, 'bed-ok') && !hasTag(d, 'set-piece', 'shelf-only') && !(hasTag(d, 'collectible') && !hasTag(d, 'plush')) && !d.form?.includes('hanging') && d.h <= 50
}

/**
 * 床的这一层是不是睡觉的那一面（床垫）：level 同 onLevel（undefined = 顶面 surface）。
 * 柜门里的层、占地不到四成的层（高架床下的书桌 / 层板、床头板上的搁板）不算。
 */
export function isSleepLevel(d: AssetMeta, level: number | undefined) {
  if (!isBed(d)) return false
  const lv = level === undefined ? (d.surface ? { shape: d.surfaceShape, inside: false } : d.surfaces?.[0]) : d.surfaces?.[level]
  if (!lv || lv.inside || ('kind' in lv && lv.kind && lv.kind !== 'shelf')) return false
  const area = (pl: Poly) => Math.abs(pl.reduce((s, [x, z], i) => s + x * pl[(i + 1) % pl.length][1] - pl[(i + 1) % pl.length][0] * z, 0)) / 2
  const a = lv.shape?.length ? lv.shape.reduce((s, pl) => s + area(pl), 0) : d.w * d.d
  return a >= 0.4 * d.w * d.d
}

/** 只放柜架的东西（shelf-only，漫画全套）能不能放在 parent 的这一层：书架 / 唱片架 / 展示柜类的任一层，或柜子里面的层板（柜顶、床、桌都不行） */
export function shelfOnlyOk(pd: AssetMeta, level: number | undefined) {
  if (pd.prop || isBed(pd)) return false
  if (hasTag(pd, 'bookshelf', 'record-shelf', 'shelving', 'display-cabinet', 'curio-cabinet')) return true
  return hasTag(pd, 'cabinet', 'storage-cabinet') && level !== undefined
}

/** 同款系列（同一造型的各尺寸）的成员，不含挂起形态；没有系列就只有自己 */
function seriesIds(id: string) {
  const s = ASSET_MAP.get(id)?.series
  return s ? ASSETS.filter((a) => a.series === s && !a.form?.includes('hanging')).map((a) => a.id) : []
}
/** 同一细分类型的各款各尺寸（婴儿床的各种造型、小一号的衣柜…），不含挂起形态；没有类型就只有自己 */
function sameType(id: string) {
  const t = ASSET_MAP.get(id)?.type
  return t ? ASSETS.filter((a) => a.type === t && !a.fixture && !a.form?.includes('hanging')).map((a) => a.id) : ASSET_MAP.has(id) ? [id] : []
}

/**
 * 灯具：换款时从哪些细分类型里挑（书桌上也可以摆普通台灯）、占地上限（太大的不随机挑），以及同类数量上限。
 */
const LAMP_TYPES: Partial<Record<Tag, { pool: Tag[]; maxSide: number; scope: 'room' | 'surface'; max: number }>> = {
  'floor-lamp': { pool: ['floor-lamp'], maxSide: 62, scope: 'room', max: 1 },
  'table-lamp': { pool: ['table-lamp'], maxSide: 40, scope: 'surface', max: 1 },
  'desk-lamp': { pool: ['desk-lamp', 'table-lamp'], maxSide: 40, scope: 'surface', max: 1 },
  'wall-lamp': { pool: ['wall-lamp'], maxSide: 40, scope: 'room', max: 2 },
}

/** 爱在床头挂壁灯的风格 */
const SCONCE_STYLES = new Set<StyleTag>(['classic', 'japanese', 'chinese', 'farmhouse', 'retro'])

/**
 * 靠造型认风格的风格：新中式、欧式古典、美式乡村换个颜色还是现代家具的样子，主力家具要换成专属造型（见 Decorator.ownShape），
 * 客厅还会多摆一件这个风格的标志性落地件（屏风、落地座钟、壁炉…）。
 */
const SHAPE_STYLES = new Set<StyleTag>(['chinese', 'classic', 'farmhouse'])
/** 默认款换个配色也认得出、但有自己代表造型的风格（除靠造型认的三种以外都是）：一部分主力家具换成代表造型 */
const HALF_SHAPE_STYLES = new Set<StyleTag>(['retro', 'industrial', 'japanese', 'nordic', 'modern', 'cute'])
/** 素材的原生配色覆盖了哪些风格 */
const stylesOf = (def: AssetMeta) => new Set(def.palettes.map((_, i) => paletteStyle(def, i)))
/** 这个风格的代表造型：第一套配色就是它，而且只属于少数几个风格（什么风格都有配色的是通用款） */
const signature = (def: AssetMeta, st: StyleTag) => paletteStyle(def, 0) === st && stylesOf(def).size <= 3

/**
 * 杂项类型：同类里装着用途完全不同的东西（appliance 有酒柜、三脚架、服务器机柜、烤箱灶），类型相同不等于能互相顶替
 */
const MIXED_TYPES = new Set<Tag>(['appliance', 'electronics', 'kitchenware', 'cookware', 'cleaning', 'personal-care', 'sundries', 'tool', 'garden-tool', 'pet-supply', 'instrument', 'sports-gear', 'outdoor-gear', 'craft-tool', 'science-kit', 'decor', 'audio', 'office-machine', 'model', 'puzzle', 'toy'])

/**
 * a 能不能顶替 def 的位置换个造型（一键布置按风格换款、家具「只换风格」共用）：同细分类型、同形态，都是落地大件
 * （不是摆件 / 壁挂 / 贴附物 / 设备），牌桌棋桌不参与，儿童款只和儿童款换；床按宽度分档（单人、双人不混），
 * 其余宽深差 25% 以内、高度不差太多
 */
export function sameShapeSlot(def: AssetMeta, a: AssetMeta) {
  if (a.id === def.id || a.type !== def.type || a.form !== def.form || !a.type || MIXED_TYPES.has(a.type)) return false
  if (a.prop || a.mount || a.stick || a.fixture || hasTag(a, 'game-table') || hasTag(def, 'game-table')) return false
  if (hasTag(a, 'no-swap') || hasTag(def, 'no-swap')) return false
  if (hasTag(a, 'for-kids') !== hasTag(def, 'for-kids')) return false
  const near = (x: number, y: number, k: number, c = 0) => Math.abs(x - y) <= y * k + c
  const size = def.type === 'bed' ? near(a.w, def.w, 0.06, 2) && near(a.d, def.d, 0.15, 5) : near(a.w, def.w, 0.25) && near(a.d, def.d, 0.25)
  // 高度也要相近：矮脚踏不顶替换鞋凳，高柜不顶替矮柜
  return size && a.h >= def.h * 0.7 && a.h <= def.h * 1.6 + 10
}

/** 换风格时可以换造型的小摆件（桌上的电器、灯、花瓶、杯子…）：同一细分类型就是同一种用途的 */
const SWAP_PROPS = new Set<Tag>(['laptop', 'mirror', 'table-lamp', 'desk-lamp', 'game-console', 'tea-set', 'vase', 'fruit-bowl', 'key-tray', 'perfume', 'mug', 'coffee-cup'])

/**
 * 摆件 a 能不能在原地顶替 def（家具「只换风格」用）：同细分类型、同形态（打开着用的笔记本互相算同形态），
 * 三边都不比原来大（旁边、头顶的东西不会碰上），也不小太多
 */
export function samePropSlot(def: AssetMeta, a: AssetMeta) {
  if (a.id === def.id || !def.type || a.type !== def.type || !SWAP_PROPS.has(def.type)) return false
  if (!def.prop || !a.prop || a.mount || a.stick || a.fixture || hasTag(a, 'set-piece', 'retired', 'spot-table')) return false
  if (a.form !== def.form && !(hasTag(a, 'open-laptop') && hasTag(def, 'open-laptop'))) return false
  const fits = (x: number, y: number) => x <= y + 0.5 && x >= y * 0.5
  return fits(a.w, def.w) && fits(a.d, def.d) && fits(a.h, def.h)
}

/** 素材有没有这个风格的原生配色（不算派生配色） */
const isNativeTo = (def: AssetMeta, st: StyleTag) => def.palettes.some((_, i) => paletteStyle(def, i) === st)

/**
 * 常换款的细分类型：摆到这一类的默认款（sizeLabel「标准」的那件，代码里点名的 'bookshelf'、'prop-mug' 这类）时，
 * 在同类型、尺寸几乎一样的各款里换一个造型；always 的类型不论摆的是哪一款都换（餐椅、床头柜、伞架…每次都不一样）。
 * 不在表里的（书桌、床、餐桌这类按尺寸挑的，或者洗发水 / 护发素这类功能不同的）不换；特意挑中的某一款也不换
 */
const VARY_TYPES = new Set<Tag>([
  'coffee-table', 'rug', 'bookshelf', 'plant', 'dresser', 'laundry-basket', 'shoe-storage', 'planter', 'aircon', 'trash-bin', 'book', 'mug', 'coffee-cup',
  'vase', 'fruit-bowl', 'key-tray', 'electric-kettle', 'perfume', 'toothbrush', 'knife-block', 'storage-box', 'toilet-brush', 'hamper', 'washer-rack', 'bath-pail',
])
const ALWAYS_VARY = new Set<Tag>(['dining-chair', 'body-scale', 'bath-mat', 'kid-bed', 'crib', 'umbrella-stand', 'floor-cushion', 'nightstand', 'laundry-stand', 'plush'])

/** 书桌 / 工作台 */
const isDeskish = (d: AssetMeta) => hasTag(d, 'desk', 'workbench')

/** 家具顶面高度（相对地面）；没有顶面返回 -1 */
function surfaceTopOf(f: Furniture) {
  const d = ASSET_MAP.get(f.asset)
  return d?.surface ? (f.z ?? 0) + d.surface : -1
}

/** 桌柜上摆什么：[prop id 或按标签挑（偏向当前风格）, x 比例, z 比例, 相对旋转, 必摆] —— 第一件和标了必摆的一定摆，其余随机点缀 */
type Dress = [string | { tag: Tag; maxH?: number }, number, number, number?, boolean?][]
const DESK: Dress = [
  [{ tag: 'open-laptop' }, -0.12, 0.08],
  ['prop-mug', 0.22, 0.22, 0, true],
  ['prop-desk-lamp', 0.36, -0.22],
]
const NIGHTSTAND: Dress = [['prop-table-lamp', 0, -0.08]]
const DINING: Dress = [
  ['prop-vase-flowers', 0, 0],
  ['prop-coffee-cup', -0.28, 0.22, 0, true],
  ['prop-coffee-cup', 0.28, -0.22, 180, true],
  ['prop-fruit-bowl', 0.26, 0.12],
]
const COFFEE: Dress = [
  ['prop-mug', 0.2, 0.15, 0, true],
  ['prop-book-stack', -0.18, -0.12, 20],
]
const CONSOLE: Dress = [
  ['prop-key-tray', -0.3, 0],
  ['prop-vase-flowers', 0.28, 0],
]
function tvDress(def: AssetMeta): Dress {
  return [
    [def.w >= 160 ? 'prop-tv-55' : 'prop-tv-43', 0, -0.12],
    [{ tag: 'game-console', maxH: 16 }, -0.36, 0.15],
  ]
}
const DRESS: Record<string, Dress | ((def: AssetMeta) => Dress)> = {
  desk: DESK,
  'coffee-table': COFFEE,
  'dining-table': DINING,
  'dining-table-l': DINING,
  nightstand: NIGHTSTAND,
  'tv-board': tvDress,
  chabudai: [[{ tag: 'tea-set', maxH: 16 }, 0, 0]],
  kotatsu: [['prop-mikan-basket', 0, 0]],
  'shoe-cabinet': [
    ['prop-key-tray', -0.24, 0],
    ['prop-vase-flowers', 0.28, 0],
  ],
  dresser: [
    [{ tag: 'makeup-mirror' }, -0.2, -0.12],
    ['prop-perfume', 0.25, 0.05],
  ],
  'tbl-console': CONSOLE,
}
/** 素材包里新加的桌柜：按标签套用 */
function dressFor(def: AssetMeta): Dress | null {
  if (hasTag(def, 'nightstand')) return NIGHTSTAND
  if (hasTag(def, 'tv-stand', 'tv')) return tvDress(def)
  if (def.category === 'study' && hasTag(def, 'table')) return DESK
  if (def.category === 'dining' && hasTag(def, 'table')) return DINING
  if (hasTag(def, 'coffee-table')) return COFFEE
  // 入口 / 走廊的窄边桌：钥匙盘、花
  if (def.category === 'entrance' && hasTag(def, 'table')) return CONSOLE
  // 玄关的矮鞋柜：台面上放钥匙盘、花
  if (hasTag(def, 'shoe-storage') && def.surface && def.surface >= 80 && def.surface <= 125) return DRESS['shoe-cabinet'] as Dress
  return null
}

/** 每个居室主人的风格（按住户分配房间后）：自动墙纸用 */
export function roomStyles(plan: Plan, household?: Household) {
  const d = new Decorator({ ...plan, furniture: [] }, Math.random, household?.style ?? 'nordic', household)
  d.assign()
  const out = new Map<string, StyleTag>()
  for (const r of plan.rooms) if (d.occupants.get(r.id)?.length || d.studyOf.has(r.id)) out.set(r.id, d.styleFor(r))
  return out
}

/**
 * 检查清单补齐：在现有家具基础上只补缺的东西（不动已经摆好的）。
 */
export function applyFixes(plan: Plan, items: CheckItem[], household?: Household, seed = Date.now(), house?: HouseCtx): Furniture[] {
  const rand = rng(seed)
  const d = new Decorator({ ...plan, furniture: [] }, rand, household?.style ?? 'cute', household, house)
  d.out = plan.furniture.map((f) => ({ ...f }))
  const before = new Set(d.out.map((f) => f.id))
  for (const f of d.out) {
    const def = ASSET_MAP.get(f.asset)
    if (!def || f.z || def.mount || def.prop || def.h <= 3) d.flat.add(f.id)
  }
  d.assign()
  for (const f of d.out) {
    if (!f.z) continue
    const parent = d.out.find((o) => o !== f && Math.abs(surfaceTopOf(o) - (f.z ?? 0)) < 0.6 && dist(o, f) < Math.max(ASSET_MAP.get(o.asset)?.w ?? 0, ASSET_MAP.get(o.asset)?.d ?? 0))
    if (parent) d.parentOf.set(f.id, parent.id)
  }
  const roomOf = (id: string | null) => (id ? plan.rooms.find((r) => r.id === id) : undefined)
  for (const it of items) {
    const fix = it.fix
    if (!fix) continue
    const room = roomOf(it.roomId)
    if (room) d.style = d.styleFor(room)
    switch (fix.how) {
      case 'wall': {
        const base = d.find(fix.sel, (a) => !a.mount)
        const target = room ?? plan.rooms.find((r) => r.kind === 'ldk') ?? plan.rooms.find((r) => r.kind === 'western')
        if (!base.length || !target) break
        // 同一细分类型的其他款（小一号的衣柜、单人沙发、两人餐桌…）也算数
        const ids = [...new Set(base.flatMap((a) => sameType(a.id)))].map((id) => ASSET_MAP.get(id)!).filter((a) => !a.mount && !a.form?.includes('hanging'))
        const bySize = [...ids].sort((a, b) => a.w * a.d - b.w * b.d)
        const tries = [d.pick(base), ...d.shuffle(ids).slice(0, 3), ...bySize]
        let done = false
        for (const a of tries) if ((done = !!(d.wall(target, a.id, { front: 30 }) ?? d.wall(target, a.id, { front: 0 })))) break
        if (!done) for (const a of bySize.slice(0, 3)) if ((done = !!d.squeeze(target, a.id))) break
        // 玄关太小：伞架、鞋架放到相邻的走廊里（进门就能拿到）
        if (!done && target.kind === 'entrance') {
          const hall = plan.rooms.find((o) => o.kind === 'hall' && edgesOf(target.points).some((e) => sharedIntervals(e, o).length > 0))
          if (hall) for (const a of bySize.slice(0, 3)) if (d.wall(hall, a.id, { front: 0 }) ?? d.squeeze(hall, a.id)) break
        }
        break
      }
      case 'mount':
        if (room) {
          const cand = d.find(fix.sel, (a) => !!a.mount)
          if (cand.length) d.mount(room, d.pick(cand).id)
        }
        break
      case 'scatter':
        if (room) {
          const cand = d.find(fix.sel, (a) => !!a.prop && a.form !== 'hanging')
          if (cand.length) d.must(room, d.pick(cand).id)
        }
        break
      case 'fixture': {
        if (fix.fixture === 'washer') {
          // 洗衣用品放在洗衣机（家具）顶上；房间里没有洗衣机就放到房间里的台面 / 地上
          const washer = room ? d.washersIn(room)[0] : undefined
          if (!(washer && d.onWasher(washer, fix.sel)) && room) {
            const cand = d.find(fix.sel, (a) => !!a.prop && a.form !== 'hanging')
            if (cand.length) d.must(room, d.pick(cand).id)
          }
          break
        }
        const fxs = plan.fixtures.filter((f) => f.kind === fix.fixture && (!room || fix.fixture === 'kitchen' || pointInPolygon(f, room.points)))
        const fx = fxs[0]
        if (!fx) break
        if (fx.kind === 'kitchen') {
          const before = d.out.length
          d.kitchenDress(fx, [fix.sel])
          // 台面放满了：放到厨房里别的台面 / 层板（微波炉架、食器柜、冰箱顶）上，再不行放地上
          if (d.out.length === before) {
            const cand = d.find(fix.sel, (a) => !!a.prop && a.form !== 'hanging')
            const kr = plan.rooms.find((r) => pointInPolygon(fx, r.points))
            if (cand.length && kr) d.must(kr, d.pick(cand).id)
          }
        } else {
          const cand = d.find(fix.sel, (a) => !!a.prop && a.form !== 'hanging')
          if (!cand.length) break
          const a = d.pick(cand)
          const dd = fixtureDepth(fx)
          let ok = false
          for (let t = 0; t < 12 && !ok; t++) ok = !!d.onFixture(fx, a.id, (rand() - 0.5) * (fx.w - a.w - 4), (rand() - 0.5) * Math.max(0, dd - a.d - 4))
          const fr = plan.rooms.find((r) => pointInPolygon(fx, r.points))
          if (!ok && fr) d.must(fr, a.id)
        }
        break
      }
      case 'aircon':
        if (room) d.aircon(room)
        break
      case 'appliance':
        // 冰箱 / 洗衣机：补到空着的位上，没有位就靠墙放
        d.appliances(fix.kind)
        break
      case 'spot':
        // 柜子：放到空着的收纳位上
        d.cabinets(fix.type)
        break
      case 'chairs':
        for (const r of plan.rooms.filter((r) => r.kind === 'ldk' || r.kind === 'kitchen' || r.kind === 'dining')) d.chairsUpTo(r, household?.members.length ?? 4)
        break
      case 'bed':
        for (const r of plan.rooms.filter((r) => (r.kind === 'western' || r.kind === 'japanese') && (d.occupants.get(r.id)?.length ?? 0) > 0)) {
          const hasBed = d.out.some((f) => pointInPolygon(f, r.points) && isSleepable(ASSET_MAP.get(f.asset)))
          if (!hasBed) d.bedIn(r)
        }
        break
      case 'desk':
        for (const r of plan.rooms.filter((r) => r.kind === 'western' || r.kind === 'japanese')) {
          const people = d.peopleIn(r)
          if (!people.some((m) => JOBS[m.job].wfh || m.job === 'student' || m.job === 'schoolkid')) continue
          if (!d.out.some((f) => pointInPolygon(f, r.points) && hasTag(ASSET_MAP.get(f.asset), 'desk'))) d.deskIn(r)
        }
        break
    }
  }
  const added = new Set(d.out.filter((f) => !before.has(f.id)).map((f) => f.id))
  d.assignArt(added)
  d.tiltStuck(added)
  seatOnBeams(plan, d.out)
  return d.out
}

/**
 * style：'auto' = 跟随住户设定（没有住户时随机）；'random' = 随机挑一个；或指定风格（公共空间和各房间统一用它）。
 * household：住户设定，决定房间分配、床、餐椅数、职业工作台、兴趣家具和摆件。
 */
export function decorate(plan: Plan, seed = Date.now(), style: StyleTag | 'random' | 'auto' = 'auto', household?: Household, house?: HouseCtx): Furniture[] {
  const rand = rng(seed)
  const styles = Object.keys(STYLE_LABELS) as StyleTag[]
  const st = style === 'auto' ? (household?.style ?? styles[Math.floor(rand() * styles.length)]) : style === 'random' ? styles[Math.floor(rand() * styles.length)] : style
  // 指定了风格就全屋统一；跟随住户时各房间用各自主人的风格
  const hh = household && style !== 'auto' ? { ...household, members: household.members.map((m) => ({ ...m, style: st })) } : household
  // 指定了统一风格时，全户分配里的成员也换成改过风格的那份（按 id 对上）
  const alloc = house?.alloc && hh && hh !== household ? remapAlloc(house.alloc, hh) : house?.alloc
  const out = new Decorator({ ...plan, furniture: [] }, rand, st, hh, house && { ...house, alloc }).run()
  // 碰到内收柱（梁）的空调等挂到梁正面
  seatOnBeams(plan, out)
  return out
}

/** 分配表里的成员换成另一份住户里同 id 的成员 */
function remapAlloc(a: Allocation, hh: Household): Allocation {
  const by = new Map(hh.members.map((m) => [m.id, m]))
  const sw = (m: Member) => by.get(m.id) ?? m
  return {
    occupants: new Map([...a.occupants].map(([k, ms]) => [k, ms.map(sw)])),
    studyOf: new Map([...a.studyOf].map(([k, m]) => [k, sw(m)])),
    purposeOf: a.purposeOf,
  }
}

/**
 * 多层户型的一键布置：按楼层从下往上逐层布置（每层当作一份子户型，楼梯洞口和楼梯口留空的地方当障碍），
 * 房间分配全户统一，全户限量的东西算上已经布置好的楼层。家具打上所在楼层。单层户型就是 decorate。
 * seedFor：每层的种子（缺省最底层用 seed，其余加上楼层的 elevation）。
 */
export function decorateHouse(plan: Plan, seed = Date.now(), style: StyleTag | 'random' | 'auto' = 'auto', household?: Household): Furniture[] {
  if (!isMultiFloor(plan)) return decorate(plan, seed, style, household)
  const alloc = household ? allocateRooms(plan, household) : undefined
  const base = baseFloorId(plan)
  const out: Furniture[] = []
  for (const { floor, view } of floorViews(plan)) {
    const v = withStairKeepout(plan, view, floor.id)
    // 楼梯口和各房间门口之间走不走得通，由每层布置最后的统一校验（Decorator.validate）负责
    const fs = decorate(v, floor.id === base ? seed : seed + Math.round(floor.elevation), style, household, { alloc, prior: out, fixtures: plan.fixtures, plan, floorId: floor.id })
    for (const f of fs) out.push(stampFloor(plan, f, floor.id))
  }
  return out
}

/**
 * 多层户型的检查清单补齐：每个条目交给 fixFloor 指定的那层（房间条目 → 房间所在层，每层的条目 → 那层，
 * 床 / 书桌 → 每层，其余全户条目 → 最底层），房间分配全户统一。单层户型就是 applyFixes。
 */
export function applyFixesHouse(plan: Plan, items: CheckItem[], household?: Household, seed = Date.now()): Furniture[] {
  if (!isMultiFloor(plan)) return applyFixes(plan, items, household, seed)
  const alloc = household ? allocateRooms(plan, household) : undefined
  const done = new Map<string, Furniture[]>()
  for (const { floor, view } of floorViews(plan)) {
    const mine = items.filter((it) => {
      const t = fixFloor(plan, it)
      return t === '*' || t === floor.id
    })
    if (!mine.length) {
      done.set(floor.id, view.furniture)
      continue
    }
    // 别的楼层的家具（已经补过的用补过的）：全户限量的东西算上它们
    const prior = floorViews(plan)
      .filter((x) => x.floor.id !== floor.id)
      .flatMap((x) => done.get(x.floor.id) ?? x.view.furniture)
    const fs = applyFixes(withStairKeepout(plan, view, floor.id), mine, household, seed + Math.round(floor.elevation), { alloc, prior, fixtures: plan.fixtures })
    done.set(floor.id, fs.map((f) => stampFloor(plan, f, floor.id)))
  }
  return floorViews(plan).flatMap(({ floor }) => done.get(floor.id) ?? [])
}

/** 字符串 → [0, 1) 的稳定小随机数（推测衣柜主题用） */
function h01(s: string) {
  return fnv1a(s) / 4294967296
}

/** 平面坐标 → 某个位姿的局部坐标（x, 局部 z 记作 y） */
function toLocalXY(pose: { x: number; y: number; rot: number }, p: Vec) {
  const a = (pose.rot * Math.PI) / 180
  const dx = p.x - pose.x
  const dy = p.y - pose.y
  return { x: dx * Math.cos(a) + dy * Math.sin(a), y: -dx * Math.sin(a) + dy * Math.cos(a) }
}
