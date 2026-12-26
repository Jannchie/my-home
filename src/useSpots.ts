// 房间里的「使用位置」：床边（双人床只算两侧，别的床连床尾也算）、衣柜 / 斗柜门前、书桌椅旁、通往阳台的落地窗前。
// 一键布置用它判断家具有没有把房间隔成几块（decorate.ts clearUses），scripts/reach-scan.mts 和测试用同一套统计。

import { add, bbox, edgesOf, mul, openingsOn, pointInPolygon, type Box, type Furniture, type Plan, type Room, type Vec } from './model'
import { bedSides, isDoubleBed } from './arrange'
import { isSashWindow } from './place'
import { toLocal, toWorld } from './surface'
import { ASSET_MAP } from './three/assetIndex'
import { hasTag } from './three/tags'
import { furnitureBox } from './snap'
import { isOpenBetween, sharedIntervals } from './walls'
import { NavGrid } from './nav'

export type UseKind = 'bed' | 'cabinet' | 'desk' | 'sash'

export interface UseSpot {
  kind: UseKind
  /** 哪件家具（落地窗没有） */
  f?: Furniture
  /** 站到其中任何一处就算用得上 */
  at: Vec[]
}

/** 起居房间：这些房间里查使用位置 */
export const USE_ROOMS = new Set<Room['kind']>(['ldk', 'western', 'japanese', 'dining'])
/** 走到使用位置的通道半宽：侧身挤得过去（和落地窗前同一标准） */
export const USE_R = 12
/** 使用位置站不下时就近挪多少还算（cm） */
export const USE_NEAR = 15
/** 人站在家具跟前，离家具边多远 */
const STAND = 25

/** 比这矮的落地东西（体重秤、拖鞋、地垫）一步跨过去，不算障碍 */
export const STEP_OVER = 10

/** 落地、占地的一件（摆件、壁挂、贴附的不算） */
const onFloor = (f: Furniture) => {
  const d = ASSET_MAP.get(f.asset)
  return !!d && !d.prop && !f.z && !d.mount && !d.stick
}

/** 绕着走的一件：站在地上，又高得跨不过去 */
export const blocksWalking = (f: Furniture) => {
  const d = ASSET_MAP.get(f.asset)
  return !!d && !f.z && !d.mount && !d.stick && d.h >= STEP_OVER
}

/** 一件家具的使用位置；没有要走到跟前的用法时返回 null */
export function useSpotOf(f: Furniture, inRoom: Furniture[]): UseSpot | null {
  const d = ASSET_MAP.get(f.asset)
  if (!d || !onFloor(f)) return null
  if (hasTag(d, 'bed') && !hasTag(d, 'crib')) {
    // 下床的那一条：靠床头、中间、靠床尾三处
    const at = bedSides(f).flatMap((b) => {
      const long = b.x1 - b.x0 > b.y1 - b.y0
      return [0.2, 0.5, 0.8].map((t) => (long ? { x: b.x0 + (b.x1 - b.x0) * t, y: (b.y0 + b.y1) / 2 } : { x: (b.x0 + b.x1) / 2, y: b.y0 + (b.y1 - b.y0) * t }))
    })
    if (!isDoubleBed(f.asset)) at.push(toWorld(f, 0, d.d / 2 + STAND))
    return { kind: 'bed', f, at }
  }
  // 正面跟前：中间、偏左、偏右三处
  const front = () => [0, -0.25, 0.25].map((k) => toWorld(f, d.w * k, d.d / 2 + STAND))
  if (hasTag(d, 'wardrobe', 'dresser') && d.openable) return { kind: 'cabinet', f, at: front() }
  if (hasTag(d, 'desk')) {
    // 有椅子：走到椅子旁边或后面就能坐下；没有椅子：桌子正面
    const chair = inRoom.find((o) => {
      if (o === f || !onFloor(o) || !hasTag(ASSET_MAP.get(o.asset), 'chair', 'stool')) return false
      const p = toLocal(f, o)
      return Math.abs(p.x) < d.w / 2 && p.y > 0 && p.y < d.d / 2 + 60
    })
    if (!chair) return { kind: 'desk', f, at: front() }
    const c = ASSET_MAP.get(chair.asset)!
    return { kind: 'desk', f, at: [toWorld(chair, c.w / 2 + STAND, 0), toWorld(chair, -c.w / 2 - STAND, 0), toWorld(chair, 0, -c.d / 2 - STAND)] }
  }
  return null
}

/** 一个房间里的全部使用位置（只留在房间里的点；一个点都不在房间里的——两边都贴墙——也照样列出来，算走不到） */
export function useSpots(plan: Plan, room: Room, furniture = plan.furniture): UseSpot[] {
  const mine = furniture.filter((f) => pointInPolygon(f, room.points))
  const out = mine.flatMap((f) => useSpotOf(f, mine) ?? [])
  for (const { o, owner, e, center } of openingsOn(room, plan)) {
    if (o.kind !== 'window' || !isSashWindow(plan, owner, e, center, o)) continue
    const into = pointInPolygon(add(center, mul(e.out, 10)), room.points) ? 1 : -1
    out.push({ kind: 'sash', at: [0, -0.25, 0.25].map((k) => add(add(center, mul(e.dir, o.width * k)), mul(e.out, into * 30))) })
  }
  for (const u of out) u.at = u.at.filter((p) => pointInPolygon(p, room.points))
  return out
}

/** 走进房间的起点：门口（门内 30）；没有门的房间（和走廊、客厅敞开相连）用敞开那一段的中点 */
export function roomDoors(plan: Plan, room: Room): Vec[] {
  const doors = openingsOn(room, plan)
    .filter(({ o }) => o.kind !== 'window')
    .map(({ e, center }) => add(center, mul(e.out, pointInPolygon(add(center, mul(e.out, 10)), room.points) ? 30 : -30)))
  if (doors.length) return doors
  return edgesOf(room.points).flatMap((e) =>
    plan.rooms
      .filter((o) => o !== room && isOpenBetween(room, o))
      .flatMap((o) => sharedIntervals(e, o))
      .filter(([lo, hi]) => hi - lo >= 60)
      .map(([lo, hi]) => {
        const mid = add(e.a, mul(e.dir, (lo + hi) / 2))
        return add(mid, mul(e.out, pointInPolygon(add(mid, mul(e.out, 10)), room.points) ? 30 : -30))
      }),
  )
}

/** 从 from 任何一处出发，走不走得到某一点 */
function reachFrom(g: NavGrid, from: Vec[], r: number): (p: Vec) => boolean {
  const reach = from.flatMap((p) => {
    const at = g.nearest('pet', p, r, 40)
    return at ? [g.reach('pet', at, r)] : []
  })
  return (p) => reach.some((ok) => ok(p))
}

/** 房间里能站的格子数、其中从 from 走得到的格子数 */
export function reachShare(g: NavGrid, room: Room, from: Vec[], r = USE_R): { stand: number; reached: number } {
  const ok = reachFrom(g, from, r)
  let stand = 0
  let reached = 0
  for (let j = 0; j < g.ny; j++)
    for (let i = 0; i < g.nx; i++) {
      const p = g.center(i, j)
      if (!g.canStand('pet', p, r) || !pointInPolygon(p, room.points)) continue
      stand++
      if (ok(p)) reached++
    }
  return { stand, reached }
}

/** 从 from（任何一处）出发走不到的使用位置 */
export function unreachedUses(g: NavGrid, from: Vec[], spots: UseSpot[], r = USE_R): UseSpot[] {
  const ok = reachFrom(g, from, r)
  return spots.filter(
    (s) =>
      !s.at.some((p) => {
        const q = g.nearest('pet', p, r, USE_NEAR)
        return !!q && ok(q)
      }),
  )
}

/**
 * 只看一个房间的小格子：布置时每试一个位置都要问一遍「还走不走得到」，整层的 NavGrid 太慢。
 * 墙、门洞、设备从没有家具的 NavGrid（bare）抄过来，家具按同样的规则栅格化；通道半宽固定是 USE_R：
 * 10cm 的格子上，净空 ≥ 12 就是自己和周围 8 格都空着，和 NavGrid 的结论一致。
 */
export class UseGrid {
  private x0: number
  private y0: number
  private nx: number
  private ny: number
  private bare: Uint8Array
  private from: Vec[]
  /** 落地窗前：和家具无关，只算一次 */
  private sash: UseSpot[]

  constructor(
    bare: NavGrid,
    plan: Plan,
    private room: Room,
  ) {
    const C = bare.cell
    const b = bbox(room.points)
    // 四周多留两格：门洞里也站得了人
    const i0 = Math.max(0, Math.floor((b.x0 - bare.x0) / C) - 2)
    const j0 = Math.max(0, Math.floor((b.y0 - bare.y0) / C) - 2)
    this.x0 = bare.x0 + i0 * C
    this.y0 = bare.y0 + j0 * C
    this.nx = Math.min(bare.nx, Math.ceil((b.x1 - bare.x0) / C) + 2) - i0
    this.ny = Math.min(bare.ny, Math.ceil((b.y1 - bare.y0) / C) + 2) - j0
    this.bare = new Uint8Array(this.nx * this.ny)
    for (let j = 0; j < this.ny; j++) for (let i = 0; i < this.nx; i++) if (bare.clearAt('pet', this.center(i, j)) > 0) this.bare[j * this.nx + i] = 1
    this.from = roomDoors(plan, room)
    this.sash = useSpots(plan, room, [])
  }

  private center(i: number, j: number): Vec {
    return { x: this.x0 + (i + 0.5) * 10, y: this.y0 + (j + 0.5) * 10 }
  }

  /** 落在这块格子里的落地家具：接连试很多种摆法时先筛一遍，不用每次从整层里挑 */
  around(furniture: readonly Furniture[]): Furniture[] {
    return furniture.filter((f) => this.boxOf(f))
  }

  /** 落地家具的占地；壁挂、摆在别的东西上、够不着这块格子的返回 null */
  private boxOf(f: Furniture): Box | null {
    const d = ASSET_MAP.get(f.asset)
    if (!d || f.z || d.mount || d.stick) return null
    const b = furnitureBox(f.asset, f.x, f.y, f.rot)
    return b.x1 < this.x0 || b.y1 < this.y0 || b.x0 > this.x0 + this.nx * 10 || b.y0 > this.y0 + this.ny * 10 ? null : b
  }

  /** 摆着这些家具时，走不到的使用位置 */
  misses(furniture: readonly Furniture[]): UseSpot[] {
    if (!this.from.length) return []
    const { nx, ny } = this
    const open = this.bare.slice()
    const mine: Furniture[] = []
    for (const f of furniture) {
      const b = this.boxOf(f)
      if (!b) continue
      if (pointInPolygon(f, this.room.points)) mine.push(f)
      if (!blocksWalking(f)) continue
      // 和盒子有重叠的格子都算占用（同 NavGrid.box）
      const i1 = Math.min(nx - 1, Math.ceil((b.x1 - this.x0) / 10) - 1)
      const j1 = Math.min(ny - 1, Math.ceil((b.y1 - this.y0) / 10) - 1)
      for (let j = Math.max(0, Math.floor((b.y0 - this.y0) / 10)); j <= j1; j++) for (let i = Math.max(0, Math.floor((b.x0 - this.x0) / 10)); i <= i1; i++) open[j * nx + i] = 0
    }
    const spots = [...mine.flatMap((f) => useSpotOf(f, mine) ?? []), ...this.sash]
    if (!spots.length) return []
    // 站得下：自己和周围 8 格都空着
    const stand = new Uint8Array(nx * ny)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i
        if (open[k] && open[k - 1] && open[k + 1] && open[k - nx] && open[k + nx] && open[k - nx - 1] && open[k - nx + 1] && open[k + nx - 1] && open[k + nx + 1]) stand[k] = 1
      }
    const seen = new Uint8Array(nx * ny)
    const stack: number[] = []
    for (const p of this.from) {
      const k = this.near(stand, p, 40)
      if (k >= 0 && !seen[k]) (seen[k] = 1), stack.push(k)
    }
    while (stack.length) {
      const k = stack.pop()!
      for (const q of [k - 1, k + 1, k - nx, k + nx]) if (stand[q] && !seen[q]) (seen[q] = 1), stack.push(q)
      // 斜走不切角：能斜着走的，直着也走得到，不用另查
    }
    return spots.filter(
      (s) =>
        !s.at.some((p) => {
          if (!pointInPolygon(p, this.room.points)) return false
          const k = this.near(stand, p, USE_NEAR)
          return k >= 0 && seen[k] === 1
        }),
    )
  }

  /** 离 p 最近的能站的格子（max 以内），没有返回 -1 */
  private near(stand: Uint8Array, p: Vec, max: number) {
    const ci = Math.floor((p.x - this.x0) / 10)
    const cj = Math.floor((p.y - this.y0) / 10)
    if (ci >= 0 && cj >= 0 && ci < this.nx && cj < this.ny && stand[cj * this.nx + ci]) return cj * this.nx + ci
    const R = Math.ceil(max / 10)
    let best = -1
    let bd = max + 1e-6
    for (let j = Math.max(0, cj - R); j <= Math.min(this.ny - 1, cj + R); j++)
      for (let i = Math.max(0, ci - R); i <= Math.min(this.nx - 1, ci + R); i++) {
        if (!stand[j * this.nx + i]) continue
        const c = this.center(i, j)
        const d = Math.hypot(c.x - p.x, c.y - p.y)
        if (d < bd) (bd = d), (best = j * this.nx + i)
      }
    return best
  }
}
