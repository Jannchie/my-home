// 只换风格、不动布局：把现有家具换成目标风格的同类款（或只换配色），位置、朝向、摆在上面的东西都不动。
//
// 每件家具：
//   - 素材本身的造型就适合目标风格（AssetMeta.styles 含它）：只换成这个风格的配色；
//   - 否则找造型适合目标风格的替代款（换款规则和一键布置共用，decorate.ts sameShapeSlot），
//     小摆件（笔记本、台灯、茶具…）换成不比原来大的同类款（samePropSlot）；从最接近的几款里随机挑一款。
//     宽深不一样又能调尺寸的（resize.ts），先调成和原来一样大：靠墙的还贴着墙，旁边的东西也不会碰上；
//   - 换上去要放得住：上面、柜里的每件东西在新款里还有同样高的一层托着（holds），
//     不顶进墙、设备、门窗、窗帘和旁边的东西（clashes：占用表 + 真实三角面）；原来就挨着的不算新冲突；
//   - 找不到就保留原款，只换配色（派生配色能覆盖大部分风格）；配色在这个风格的几套里随机挑一套。
// 自定义配色、布艺花纹清掉（它们是按原来的款配的）。设备、楼梯这些不是家具的不动。

import type { Box, Furniture, Plan, Room } from './model'
import { ASSETS, ASSET_MAP, type AssetMeta, type StyleTag } from './three/assetIndex'
import { paletteFor } from './three/catalog'
import { pickStyleColor } from './three/stylePalettes'
import { rng } from './three/assetMeta'
import { floorOf, floorView, isMultiFloor } from './floors'
import { roomAt } from './roomAt'
import { carriedBy, coversOn, levels, propsOn, restsOn } from './surface'
import { samePropSlot, sameShapeSlot } from './decorate'
import { hasTag } from './three/tags'
import { bodyOf, boxesOverlap, grow, Occupancy, type Body } from './occupancy'
import { boxInsideWalls } from './place'
import { modelsMeet, soupOf } from './three/meshclip'
import { resizedId } from './three/resizeMeta'

/** 层板高度最多差多少（cm）还算同一层：再多上面的东西就看得出悬空 / 陷进去 */
const LEVEL_TOL = 0.3
/** 宽深差出这么多（cm）就先调成原来的尺寸 */
const SIZE_TOL = 1
/** 平铺的毯子、垫子最厚多少；底板比毯面还低的矮东西（跳舞毯、停机坪、充电座）最高多少 */
const FLAT = 3
const LOW = 8
/** 占地往外扩 / 往里收多少之后还在墙面以内（墙自带 1cm 容差） */
const WALL_STEPS = [0.9, 0.6, 0.3, 0, -0.5, -1, -2, -3, -4, -6, -8, -10, -14]
/** 从最接近的几款里随机挑 */
const TOP = 3

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(1, b)

/** 造型适合 style 的替代款；patio = 在阳台、露台上：坐具桌子只换户外款；held = 上面摆着东西的小摆件不换 */
function alternatives(def: AssetMeta, style: StyleTag, held: boolean, patio: boolean) {
  return ASSETS.filter((b) => {
    if (!b.styles?.includes(style)) return false
    if (def.prop) return !held && samePropSlot(def, b)
    return sameShapeSlot(def, b) && !(patio && hasTag(def, 'seat', 'table') && b.category !== 'outdoor')
  })
}

/** 一层楼的占用情况：换款前后各查一遍，比出换上去新添的冲突 */
class Site {
  private parentOf = new Map<string, string>()
  private occ: Occupancy
  constructor(private view: Plan) {
    for (const f of view.furniture) for (const o of this.kids(f)) this.parentOf.set(o.id, f.id)
    this.occ = new Occupancy(view, () => view.furniture, new Set(), this.parentOf)
  }

  /** 直接摆在 f 上（含柜内各层）的东西 */
  kids(f: Furniture) {
    const lv = levels(f.asset, !!f.open)
    return lv.length ? this.view.furniture.filter((o) => lv.some((l) => restsOn(f, l, o))) : []
  }

  /** f 换成 b 之后，kids 每件都还有一层托着：高度一样、整块在这一层的区域里、净高够，柜门里外不变 */
  holds(f: Furniture, b: AssetMeta, kids: Furniture[]) {
    if (!kids.length) return true
    if (f.open && !b.openable) return false
    const was = levels(f.asset, !!f.open)
    const now = levels(b.id, !!f.open)
    return kids.every((o) => {
      const l0 = was.find((l) => restsOn(f, l, o))!
      // 挂着的东西：每款的杆、钩子粗细位置都不一样
      if (l0.kind === 'hook') return false
      const whole = coversOn(f, l0, o)
      const h = ASSET_MAP.get(o.asset)?.h ?? 0
      return now.some(
        (l) =>
          l.kind === l0.kind &&
          !!l.inside === !!l0.inside &&
          Math.abs((o.z ?? 0) - (f.z ?? 0) - l.y) <= LEVEL_TOL &&
          restsOn(f, l, o) &&
          (!whole || coversOn(f, l, o)) &&
          l.h >= Math.min(h, l0.h),
      )
    })
  }

  /**
   * f 现在和哪些东西冲突：占用表的校验、墙、挡住的窗，加上包围盒碰到的那些按真实三角面比。
   * 一条一条给出来，要建模型的排在后面：试候选款时碰到第一条新冲突就停，多数不用建模型
   */
  *clashes(f: Furniture, room: Room | undefined, kids: Furniture[]): Generator<string> {
    const me = bodyOf(f)
    if (!me) return
    const own = new Set([f.id, ...propsOn(this.view, f).map((o) => o.id)])
    for (const c of this.occ.audit(f)) yield `${c.reason}|${c.a === f.id ? (c.b ?? '') : c.a}`
    const v = this.occ.canPlace(f.asset, f.x, f.y, f.rot, f.z, { parent: this.parentOf.get(f.id), ignore: own, walls: true })
    if (!v.ok) yield `${v.reason}|${v.with ?? ''}`
    // 比原来高的不挡到窗前；窗框也比墙面凸一点
    for (const [i, [b, lo]] of this.occ.windowFrames.entries()) if (me.hi > lo + 2 && me.layer === 'floor' && boxesOverlap(grow(b, 8), me.box)) yield `window|${i}`
    const kid = new Set(kids.map((o) => o.id))
    const near: Body[] = []
    for (const o of this.occ.bodies()) {
      if (o.f === f || o.def.stick) continue
      // 毯子和别的薄垫、底板很矮的东西不叠着（会被淹掉）；家具压在毯子上是正常的
      if (Math.max(me.lo, o.lo) < 0.5 && Math.min(me.def.h, o.def.h) <= FLAT && Math.max(me.def.h, o.def.h) <= LOW && boxesOverlap(me.box, o.box)) yield `rug|${o.f.id}`
      if (hasTag(o.def, 'rug') || hasTag(me.def, 'rug') || !touching(me, o)) continue
      if (!own.has(o.f.id) || kid.has(o.f.id)) near.push(o)
    }
    // 墙：咬进去多深分档记（一档一条，越深条数越多），原来就贴着、挨着墙的不能换成咬得更深的
    if (room && me.layer !== 'hang') {
      const box = modelBox(f)
      for (const k of WALL_STEPS) {
        if (boxInsideWalls(grow(box, k), room, this.view)) break
        yield `wall|${k}`
      }
    }
    // 床上的东西压进被子里，不算
    for (const o of near) if (modelsMeet(o.f, f, 0.8, kid.has(o.f.id))) yield `body|${o.f.id}`
  }
}

/** 模型实际的平面占地：扶手、裙边会比声明的宽深凸出一点，贴着墙时要按它算 */
function modelBox(f: Furniture): Box {
  const t = soupOf(f.asset)
  const a = (f.rot * Math.PI) / 180
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (let i = 0; i < t.length; i += 3) {
    const x = f.x + t[i] * c - t[i + 2] * s
    const y = f.y + t[i] * s + t[i + 2] * c
    if (x < b.x0) b.x0 = x
    if (x > b.x1) b.x1 = x
    if (y < b.y0) b.y0 = y
    if (y > b.y1) b.y1 = y
  }
  return b
}

/** 三个方向上包围盒都碰到（挂件、把手会比声明的尺寸凸出一点，放宽 2） */
function touching(a: Body, b: Body) {
  return boxesOverlap(grow(a.box, 2), b.box) && Math.min(a.hi, b.hi) - Math.max(a.lo, b.lo) > 0.3
}

/**
 * 把 plan 里的家具换成某个风格（原地改 plan.furniture）。
 * styleOf(f) 给出这件家具要换成的风格（全屋一种、按房间各一种、只换某间都由调用方决定），返回 undefined 的不动。
 * 返回改动的件数。
 */
export function restyleFurniture(plan: Plan, styleOf: (f: Furniture) => StyleTag | undefined, seed = Date.now()) {
  const rand = rng(seed)
  // 在副本上试（沙盘里传进来的是响应式对象，反复读很慢），定下来再写回去
  const work = JSON.parse(JSON.stringify(plan)) as Plan
  const sites = new Map<string, Site>()
  const siteOf = (f: Furniture) => {
    const k = floorOf(work, f)
    return sites.get(k) ?? sites.set(k, new Site(floorView(work, k))).get(k)!
  }
  let changed = 0
  plan.furniture.forEach((f, i) => {
    const style = styleOf(f)
    const def = ASSET_MAP.get(f.asset)
    if (!style || !def || def.fixture) return
    let target = def
    if (!def.styles?.includes(style)) target = swapFor(work, siteOf(work.furniture[i]), work.furniture[i], def, style, rand) ?? def
    // 这个风格的几套配色里随机挑一套（同一个风格的家具不会全是一个颜色）
    const color = pickStyleColor(target, style, rand()) ?? paletteFor(target, style)
    if (target.id === f.asset && (f.color ?? 0) === color && !f.colors && !f.patterns) return
    f.asset = target.id
    if (color) f.color = color
    else delete f.color
    delete f.colors
    delete f.patterns
    changed++
  })
  return changed
}

/** 给 f 找一款适合 style、换上去放得住的；找到就把副本里的 f 换掉 */
function swapFor(work: Plan, site: Site, f: Furniture, def: AssetMeta, style: StyleTag, rand: () => number): AssetMeta | null {
  const room = furnitureRoom(work, f)
  // 侧面贴着东西的（冰箱门上的冰箱贴、便签）：换了门面就贴不住了
  if (carriedBy(work, f).some((o) => ASSET_MAP.get(o.asset)?.stick)) return null
  const kids = site.kids(f)
  const score = (b: AssetMeta) => rel(b.w, def.w) + rel(b.d, def.d) + 0.5 * rel(b.h, def.h)
  const alts = alternatives(def, style, kids.length > 0, room?.kind === 'balcony').sort((a, b) => score(a) - score(b))
  if (!alts.length) return null
  const old = f.asset
  let before: Set<string> | null = null
  const fits = (b: AssetMeta) => {
    if (!site.holds(f, b, kids)) return false
    // 毯子不能更厚：压在上面的矮家具会被淹掉
    if (hasTag(def, 'rug') && b.h > def.h) return false
    before ??= new Set(site.clashes(f, room, kids))
    f.asset = b.id
    let ok = true
    for (const k of site.clashes(f, room, kids)) if (!(ok = before.has(k))) break
    f.asset = old
    return ok
  }
  const ok: AssetMeta[] = []
  for (const b of alts) {
    const same = Math.abs(b.w - def.w) <= SIZE_TOL && Math.abs(b.d - def.d) <= SIZE_TOL
    const sized = same ? undefined : ASSET_MAP.get(resizedId(b, def.w, def.d))
    const hit = [sized, b].find((x) => !!x && fits(x))
    if (hit) ok.push(hit)
    if (ok.length >= TOP) break
  }
  if (!ok.length) return null
  const target = ok[Math.floor(rand() * ok.length)]
  f.asset = target.id
  return target
}

/** 家具所在的房间（同一楼层、中心落在房间里，户内优先；和沙盘选中、灯光用的是同一个口径） */
export function furnitureRoom(plan: Plan, f: Furniture) {
  return roomAt(plan, f, isMultiFloor(plan) ? (f.floor ?? null) : undefined)
}
