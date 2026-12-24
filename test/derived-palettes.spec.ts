// 派生配色（stylePalettes.ts recolor）：每件素材 × 每种风格都要能算出一套可用的颜色。
// 探针要 build 一次模型，全库算太慢：各组配色长度不一的全查，其余隔几件抽一件。
import { expect, test } from 'vitest'
import { ASSETS } from '/src/three/assets'
import { STYLE_ORDER, derivedCount, derivedPalette, toHsl } from '/src/three/stylePalettes'

test('派生配色都算得出来，长度够用、颜色有效', () => {
  const uneven = (a: (typeof ASSETS)[number]) => new Set(a.palettes.map((p) => p.length)).size > 1
  const bad: string[] = []
  for (const a of ASSETS.filter((a, i) => uneven(a) || i % 10 === 0)) {
    const n = Math.max(...a.palettes.map((p) => p.length))
    for (const st of STYLE_ORDER)
      for (let v = 0; v < derivedCount(a, st); v++) {
        try {
          const p = derivedPalette(a, st, v)
          if (p.length < n || p.some((c) => c && !toHsl(c))) bad.push(`${a.id} ${st}/${v} ${p.join()}`)
        } catch (e) {
          bad.push(`${a.id} ${st}/${v} ${(e as Error).message}`)
        }
      }
  }
  expect(bad).toEqual([])
})
