import type { WebGLProgramParametersWithUniforms } from 'three'
import { injectLightMask } from '../src/three/lightMask'
import { describe, expect, it } from 'vitest'
import { profiles, renderRatio, savedLook } from '../src/three/graphics'
import { POOL_HIGH } from '../src/three/lights'
import { LOOKS, resolveLook } from '../src/three/post'
import { DynRes } from '../src/three/dynRes'

describe('graphics settings', () => {
  it('restores every selectable style and migrates retired presets', () => {
    expect(LOOKS).toHaveLength(8)
    expect(LOOKS.some(look => look.id === 'none')).toBe(false)
    expect(savedLook('none')).toBe('anime')
    for (const look of LOOKS) expect(savedLook(look.id)).toBe(look.id)
    expect(savedLook('manga-hatch')).toBe('manga')
    expect(savedLook('tiltshift')).toBe('figure')
    expect(savedLook('obsolete')).toBe('anime')
    expect(resolveLook('none', { tilt: true }).tilt?.max).toBe(12)
  })

  it('uses the same room mask for shadowed and ordinary lamps', () => {
    const shader = {
      uniforms: {},
      vertexShader: '',
      fragmentShader: '#include <lights_fragment_begin>',
    } as WebGLProgramParametersWithUniforms
    injectLightMask(shader)
    expect(shader.fragmentShader).toContain('lmPass( lmLight[ lightIndex ]')
    expect(shader.fragmentShader).toContain('lightIndex == UNROLLED_LOOP_INDEX')
    expect(shader.fragmentShader).not.toContain('\\n')
  })

  it('keeps every quality tier within the fixed light pool', () => {
    for (const p of Object.values(profiles)) expect(p.lights).toBeLessThanOrEqual(POOL_HIGH)
  })

  it('limits physical pixels even at rest on large or dense displays', () => {
    for (const area of [800 * 600, 3840 * 2160]) {
      const ratio = renderRatio('low', 3, area)
      expect(ratio).toBeLessThanOrEqual(1)
      expect(area * ratio ** 2).toBeLessThanOrEqual(1_200_001)
    }
    expect(renderRatio('high', 2, 1920 * 1080)).toBe(2)
  })

  it('responds to sustained 50 fps on a standard display without immediately bouncing back', () => {
    const res = new DynRes()
    for (let i = 1; i <= 12; i++) res.update(i * 20, 20, true)
    expect(renderRatio('high', 1, 1280 * 720, res.scale)).toBe(0.875)
    for (let i = 1; i <= 20; i++) res.update(240 + i * 16, 16, true)
    expect(res.scale).toBe(0.875)
    expect(res.update(900, 16, false)).toBe(1)
  })
})
