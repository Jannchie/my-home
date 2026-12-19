const styles = ['anime', 'real', 'illust', 'figure', 'watercolor', 'sketch', 'manga', 'pixel'] as const
type Preset = typeof styles[number]
export type LookId = Preset | 'none'

/** Retired presets and the style that replaced each one */
const RETIRED = new Map<string | null, Preset>([
  ['comic', 'manga'],
  ['manga-coarse', 'manga'],
  ['manga-hatch', 'manga'],
  ['manga-ink', 'manga'],
  ['tiltshift', 'figure'],
  ['mono', 'sketch'],
  ['sepia', 'sketch'],
  ['pastel', 'watercolor'],
])

const isPreset = (id: string | null): id is Preset => (styles as readonly (string | null)[]).includes(id)

export function savedLook(id: string | null): Preset {
  return isPreset(id) ? id : RETIRED.get(id) ?? 'anime'
}

export type RenderQuality = 'low' | 'balanced' | 'high'

/**
 * 每档画质能做什么。渲染代码只读这里的能力，不按档位名判断：
 * 加一档、或把某个效果挪到另一档，只改这张表
 */
export interface QualityProfile {
  /** 像素比上限 */
  dpr: number
  /** 物理像素总数上限（大屏、高像素比屏不按满分辨率画） */
  pixels: number
  /** 太阳阴影贴图边长 */
  shadow: number
  /** 动态分辨率的最低缩放（dynRes.ts） */
  min: number
  /** 画布开 MSAA（建好后改不了，切档时由 fxaa 兜底） */
  msaa: boolean
  /** 各向异性过滤上限（再受显卡上限约束） */
  anisotropy: number
  /** 始终走后处理、目标不开多重采样，末尾一遍 FXAA */
  fxaa: boolean
  /** 环境光遮蔽的采样数（GTAO、降噪）；null = 不开 */
  ao: { samples: number; denoise: number } | null
  /** 泛光（效果自带的、入夜灯光的） */
  bloom: boolean
  /** 转折线 */
  crease: boolean
  /** 体积光 */
  volumetric: boolean
  /** 浮尘 */
  dust: boolean
  /** 大气雾 */
  fog: boolean
  /** 间接光（gi.ts） */
  gi: boolean
  /** 静止后多帧累积 */
  accum: boolean
  /** 调色阶段的细节增强 */
  detail: boolean
  /** 按色相调色的 3D LUT */
  lut: boolean
  /** 漫游时的自动曝光（adapt.ts：每帧多几遍很小的图，镜头停下后还要接着画几秒让眼睛适应完） */
  exposure: boolean
  /** 写实效果的长绒毛层（关掉时一律纯色绒面） */
  fur: boolean
  /** 写实效果的磨砂玻璃透射（每帧多画一遍场景；关掉时用原来的半透明玻璃） */
  transmission: boolean
  /** 地面、镜子的实时反射 */
  reflections: boolean
  /** 动画天空的体积云 */
  volumeClouds: boolean
  /** 空闲时预编译各个效果的着色器 */
  prewarm: boolean
  /** 室内灯池大小（lights.ts，不超过 POOL_HIGH） */
  lights: number
  /** 省电节奏：动画最多 30fps，剖切、选中框的过渡放慢 */
  powerSave: boolean
}

const FULL = {
  msaa: true,
  anisotropy: 16,
  bloom: true,
  crease: true,
  volumetric: true,
  dust: true,
  fog: true,
  gi: true,
  accum: true,
  detail: true,
  lut: true,
  exposure: true,
  fur: true,
  transmission: true,
  reflections: true,
  volumeClouds: true,
  prewarm: true,
  lights: 16,
  powerSave: false,
} as const

export const profiles: Record<RenderQuality, QualityProfile> = {
  low: {
    dpr: 1,
    pixels: 1_200_000,
    shadow: 1024,
    min: 0.625,
    msaa: false,
    anisotropy: 4,
    fxaa: true,
    ao: null,
    bloom: false,
    crease: false,
    volumetric: false,
    dust: false,
    fog: false,
    gi: false,
    accum: false,
    detail: false,
    lut: false,
    exposure: false,
    fur: false,
    transmission: false,
    reflections: false,
    volumeClouds: false,
    prewarm: false,
    lights: 6,
    powerSave: true,
  },
  balanced: { ...FULL, dpr: 1.5, pixels: 2_500_000, shadow: 2048, min: 0.75, fxaa: true, ao: { samples: 12, denoise: 16 } },
  high: { ...FULL, dpr: 2, pixels: 8_300_000, shadow: 2048, min: 0.875, fxaa: false, ao: { samples: 24, denoise: 32 } },
}

export function renderRatio(quality: RenderQuality, dpr: number, area: number, scale = 1) {
  const p = profiles[quality]
  const base = Math.min(dpr, p.dpr, Math.sqrt(p.pixels / Math.max(area, 1)))
  return Math.min(base, Math.max(p.min, base * scale))
}
