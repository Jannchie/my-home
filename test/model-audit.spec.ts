// 素材几何体检（src/three/modelAudit.ts）：悬空零件、看得见的共面闪烁、沉到地下、纯黑零件、差一点没贴上的零件（含落地件离地）、可摆层和模型对不上、build 出错。
// 新素材、改模型时这些问题一律不许出现；已核实不是缺陷的个例记在 KNOWN 里（写明原因，修好了就删掉）。
// 面数偏多只在脚本里报（scripts/audit-models.mts），不进测试：笼子、网格这类靠大量细丝撑起来的造型面数高是正常的。
import { beforeAll, describe, expect, test } from 'vitest'
import * as THREE from 'three'
import { ASSETS } from '/src/three/assets'
import { rbox } from '/src/three/toon'
import type { AssetDef } from '/src/three/kit'
import { PROBLEM, auditAsset, type AuditCheck, type AuditReport } from '/src/three/modelAudit'

type Checked = Exclude<AuditCheck, 'heavy'>
const LABEL: Record<Checked, string> = { island: '没有悬空的零件', zfight: '没有看得见的共面闪烁', sink: '落地素材不沉到地下', black: '默认配色没有纯黑零件', near: '没有差一点没贴上的零件，落地素材不离地', level: '可摆层和模型对得上（净空里没有自己的零件、下面有板托着）' }

/** 已核实的个例：检查项 → id → 为什么不算缺陷 */
const KNOWN: Record<Checked, Record<string, string>> = { island: {}, zfight: {}, sink: {}, black: {}, near: {}, level: {} }

const CHECKS = Object.keys(KNOWN) as Checked[]
const reports = new Map<string, AuditReport>()

beforeAll(() => {
  const checks = new Set<AuditCheck>(CHECKS)
  for (const def of ASSETS) reports.set(def.id, auditAsset(def, { checks }))
}, 600_000)

describe('素材几何体检', () => {
  test('build 不出错', () => {
    expect([...reports.values()].filter((r) => r.error).map((r) => `${r.id}: ${r.error}`)).toEqual([])
  })
  for (const k of CHECKS)
    test(LABEL[k], () => {
      expect([...reports.values()].filter((r) => PROBLEM[k](r) && !(r.id in KNOWN[k])).map((r) => r.id)).toEqual([])
    })
  test('白名单里的个例仍然存在、仍然有这个问题（修好了就删掉）', () => {
    const stale = CHECKS.flatMap((k) => Object.keys(KNOWN[k]).filter((id) => !reports.has(id) || !PROBLEM[k](reports.get(id)!)).map((id) => `${k}: ${id}`))
    expect(stale).toEqual([])
  })
})

describe('可摆层检查认得出问题', () => {
  /** 60×30×60 的两层架：两块侧板 + 底、中、顶三块板；extra 往里加零件，y 改中间那层声明的高度 */
  const rack = (extra: (g: THREE.Group) => void = () => {}, y = 30) => {
    const def = {
      id: 'test-rack', name: '', category: 'storage', w: 60, d: 30, h: 60, palettes: [['#ffffff']], surface: 60, surfaces: [{ y, shape: [[[-27, -14], [27, -14], [27, 14], [-27, 14]]], h: 26 }],
      build: () => {
        const g = new THREE.Group()
        for (const s of [-1, 1]) g.add(rbox(2, 58, 30, '#ffffff', { x: s * 29 }, 0.2))
        for (const top of [2, 30, 60]) g.add(rbox(60, 2, 30, '#ffffff', { y: top - 2 }, 0.2))
        extra(g)
        return g
      },
    } as unknown as AssetDef
    return (auditAsset(def, { checks: new Set<AuditCheck>(['level']) }).levels ?? []).map((l) => l.kind)
  }
  test('没问题的不报', () => expect(rack()).toEqual([]))
  test('层中间立着一根柱子', () => expect(rack((g) => g.add(rbox(3, 28, 3, '#ffffff', { y: 30 }, 0.2)))).toEqual(['block']))
  test('声明的层比板高，东西会悬空', () => expect(rack(undefined, 34)).toContain('float'))
})
