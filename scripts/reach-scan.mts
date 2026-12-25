// 房间内动线统计：一键布置若干套户型，每间起居房间里的使用位置（床边、衣柜 / 斗柜门前、书桌椅旁、落地窗前）能不能从门口走到，
// 以及能站的格子里有多少从门口走得到。判断和布置器同一套（src/useSpots.ts，通道半宽 12）。
// 用法：vite-node scripts/reach-scan.mts [--seeds 1-40] [--regions jp,cn,west] [--kinds flat,house] [--list] [--out <json>]
//   --list：逐个列出走不到的；--out：把汇总写成 JSON，改前改后对比用
import '../test/setup/stubdom'
import fs from 'node:fs'
import { decorateHouse } from '/src/decorate'
import { floorViews } from '/src/floors'
import { generateHousehold } from '/src/household'
import { generatePlan } from '/src/generate-region'
import { pointInPolygon, type Region } from '/src/model'
import { HouseNav } from '/src/nav'
import { ASSET_MAP } from '/src/three/assets'
import { hasTag } from '/src/three/tags'
import { roomDoors, unreachedUses, USE_R, USE_ROOMS, useSpots } from '/src/useSpots'

const argv = process.argv.slice(2)
const arg = (k: string) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined)
const [s0, s1 = s0] = (arg('--seeds') ?? '1-40').split('-').map(Number)
const regions = (arg('--regions') ?? 'jp,cn,west').split(',') as Region[]
const kinds = (arg('--kinds') ?? 'flat,house').split(',')
const OPTS = { type: 'random', style: 'random', corner: 'random', access: 'random', minArea: null, maxArea: null } as const

for (const kind of kinds) {
  const total: Record<string, [number, number]> = { bed: [0, 0], cabinet: [0, 0], desk: [0, 0], sash: [0, 0] }
  const count = { items: 0, floor: 0, bed: 0, wardrobe: 0, dresser: 0, desk: 0, seat: 0 }
  let rooms = 0
  let split = 0
  let cells = 0
  let reached = 0
  let ms = 0
  const lines: string[] = []
  for (const region of regions)
    for (let seed = s0; seed <= s1; seed++) {
      const plan = generatePlan({ seed, ...OPTS, region, ...(kind === 'house' ? { dwelling: 'house' as const } : {}) }).plan
      const hh = generateHousehold(plan, seed)
      plan.household = hh
      const t = performance.now()
      plan.furniture = decorateHouse(plan, seed, 'auto', hh)
      ms += performance.now() - t
      for (const f of plan.furniture) {
        const d = ASSET_MAP.get(f.asset)!
        count.items++
        if (!f.z && !d.mount && !d.stick && !d.prop) count.floor++
        if (hasTag(d, 'bed')) count.bed++
        if (d.prop || f.z) continue
        for (const k of ['wardrobe', 'dresser', 'desk', 'seat'] as const) if (hasTag(d, k)) count[k]++
      }
      const nav = new HouseNav(plan, { stepOver: 10 })
      // 各层平面坐标是叠着的：门窗、家具都从这一层的 view 里取
      for (const { floor, view } of floorViews(plan)) {
        const g = nav.grid(floor.id)
        for (const room of view.rooms) {
          if (!USE_ROOMS.has(room.kind)) continue
          const spots = useSpots(view, room)
          const doors = roomDoors(view, room)
          const from = doors.length ? doors : view.rooms.flatMap((r) => roomDoors(view, r))
          const miss = unreachedUses(g, from, spots)
          rooms++
          for (const s of spots) total[s.kind][1]++
          for (const s of miss) total[s.kind][0]++
          const starts = from.flatMap((p) => {
            const at = g.nearest('pet', p, USE_R, 40)
            return at ? [g.reach('pet', at, USE_R)] : []
          })
          let n = 0
          let m = 0
          for (let j = 0; j < g.ny; j++)
            for (let i = 0; i < g.nx; i++) {
              const p = g.center(i, j)
              if (!g.canStand('pet', p, USE_R) || !pointInPolygon(p, room.points)) continue
              n++
              if (starts.some((ok) => ok(p))) m++
            }
          cells += n
          reached += m
          if (n && m < n * 0.6) split++
          if (miss.length) lines.push(`${kind} ${region}#${seed} ${floor.id} ${room.name}(${room.kind}) ${m}/${n} 格：${miss.map((s) => `${s.kind}${s.f ? ` ${s.f.asset}` : ''}`).join('，')}`)
        }
      }
    }
  const miss = Object.values(total).reduce((a, [x]) => a + x, 0)
  const all = Object.values(total).reduce((a, [, x]) => a + x, 0)
  if (argv.includes('--list')) console.log(lines.join('\n'))
  console.log(`[${kind}] ${rooms} 间：走不到 ${miss}/${all}（床 ${total.bed.join('/')}，柜 ${total.cabinet.join('/')}，书桌 ${total.desk.join('/')}，落地窗 ${total.sash.join('/')}），走得到不足六成的房间 ${split}，能站的格子走得到 ${((reached / cells) * 100).toFixed(1)}%`)
  console.log(`  件数 ${JSON.stringify(count)}，布置 ${(ms / 1000).toFixed(1)}s`)
  if (arg('--out')) fs.writeFileSync(`${arg('--out')}.${kind}.json`, JSON.stringify({ rooms, total, split, count, lines }, null, 1))
}
