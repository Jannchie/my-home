// 3D 沙盘的「时间与太阳」：按 时刻 + 日期 + 经纬度 + 户型朝向 算出太阳方位，再连续地调出
// 太阳光 / 月光、天光、背景渐变和「入夜程度」（灯具、屏幕、窗户亮起来）。
//
// 太阳位置用 SunCalc 的近似公式（赤纬、时角 → 高度角、方位角），精度在 1° 以内，对布光足够。
// 时刻按所选城市的标准时（不含夏令时）理解；手动输入经纬度时时区取 round(经度 / 15)。

import * as THREE from 'three'

export { CITIES, DEFAULT_GEO, type Geo } from './cities'
import type { Geo } from './cities'

// ---------- 太阳位置（SunCalc） ----------

const RAD = Math.PI / 180
const DAY_MS = 86400000
const J1970 = 2440588
const J2000 = 2451545

/**
 * 太阳的高度角与方位角（弧度）。
 * azimuth 按 SunCalc 的约定：从正南起算，向西为正；换成「从正北顺时针」的方位要 + π。
 */
export function sunPosition(utcMs: number, lat: number, lon: number) {
  const d = utcMs / DAY_MS - 0.5 + J1970 - J2000
  const M = RAD * (357.5291 + 0.98560028 * d) // 平近点角
  const C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) // 中心差
  const L = M + C + RAD * 102.9372 + Math.PI // 黄经
  const e = RAD * 23.4397 // 黄赤交角
  const dec = Math.asin(Math.sin(e) * Math.sin(L)) // 赤纬
  const ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L)) // 赤经
  const phi = RAD * lat
  const H = RAD * (280.16 + 360.9856235 * d) + RAD * lon - ra // 时角 = 恒星时 - 赤经
  const altitude = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H))
  const azimuth = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi))
  return { altitude, azimuth }
}

/** 所选城市当地时刻对应的 UTC 毫秒（年份固定，只看月日） */
export function localToUtc(time: number, month: number, day: number, geo: Geo) {
  return Date.UTC(2026, month - 1, day) + (time - geo.tz) * 3600000
}

// ---------- 光照 ----------

export interface SkyState {
  /** 太阳（或月亮）所在方向，世界坐标单位向量，指向光源 */
  lightDir: THREE.Vector3
  lightColor: THREE.Color
  lightIntensity: number
  hemiSky: THREE.Color
  hemiGround: THREE.Color
  hemiIntensity: number
  /** 背景径向渐变：中心 / 中段 / 边缘（sRGB hex） */
  bg: [string, string, string]
  /** 入夜程度 0（白天）~ 1（深夜）：灯具、屏幕、窗户亮起来，泛光加强 */
  night: number
  /** 太阳高度角（度），用于界面显示 */
  altitude: number
  /** 太阳方位（度，从正北顺时针） */
  bearing: number
  /** 这个时段的调色（叠加到效果自己的调色上）：暗部 / 亮部的色偏（加到 RGB 上）、饱和度的倍率增量 */
  grade: SkyGrade
}

export interface SkyGrade {
  shadow: [number, number, number]
  high: [number, number, number]
  saturation: number
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

interface SkyKey {
  bg: [string, string, string]
  sky: string
  ground: string
  hemi: number
  /** 太阳光：贴地平线 / 金色时刻里的颜色（白天统一是 SUN_DAY） */
  sunLow: string
  sunGold: string
  grade: SkyGrade
}

/** 白天的阳光 */
const SUN_DAY = '#fff3df'

/**
 * 关键状态（调色师按时段手调的几组参数，中间按太阳高度插值）：白天 / 金色时刻 / 蓝调时刻 / 夜晚。
 * 金色时刻分清晨和傍晚两份：清晨空气干净，偏粉、偏淡紫，光是浅杏色；傍晚偏橙，暗部推向紫，冷暖拉得最开。
 * 两份按太阳在东边还是西边混合（正午、午夜金色时刻的权重是 0，切换看不出来）
 */
const KEYS: Record<'day' | 'dawn' | 'dusk' | 'blue' | 'night', SkyKey> = {
  day: {
    bg: ['#fdfdfb', '#f1f3ef', '#e3e9e5'], sky: '#fff6e8', ground: '#e8dfd2', hemi: 1.5, sunLow: SUN_DAY, sunGold: SUN_DAY,
    grade: { shadow: [-0.002, 0, 0.008], high: [0.004, 0.002, -0.003], saturation: 0 },
  },
  dawn: {
    bg: ['#fdf7f4', '#f5e6e6', '#dcd6e8'], sky: '#f6e6ee', ground: '#dccfd2', hemi: 1.35, sunLow: '#ff9c86', sunGold: '#ffd0a8',
    grade: { shadow: [-0.004, -0.002, 0.022], high: [0.014, 0.006, 0.002], saturation: 0.02 },
  },
  dusk: {
    bg: ['#fff5ea', '#fbe3cf', '#ecc9b9'], sky: '#ffe4c8', ground: '#dcc4b2', hemi: 1.3, sunLow: '#ff7a4a', sunGold: '#ffb070',
    grade: { shadow: [0.002, -0.008, 0.026], high: [0.02, 0.006, -0.016], saturation: 0.05 },
  },
  blue: {
    bg: ['#d6d2e6', '#aeb0cf', '#7f88ad'], sky: '#9c9cc4', ground: '#5c5c74', hemi: 0.8, sunLow: '#ff7a4a', sunGold: '#ffb070',
    grade: { shadow: [-0.008, -0.004, 0.03], high: [0.01, 0.002, -0.004], saturation: -0.04 },
  },
  night: {
    bg: ['#2d3a57', '#1f2840', '#141a2b'], sky: '#56669a', ground: '#262c40', hemi: 0.5, sunLow: '#ff7a4a', sunGold: '#ffb070',
    grade: { shadow: [-0.014, -0.004, 0.034], high: [0.016, 0.005, -0.012], saturation: -0.03 },
  },
}

function mixHex(a: string, b: string, t: number) {
  return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()
}

/** 世界坐标里「正北」「正东」的水平方向。平面图 y 对应 3D z；north 为平面图上北方相对「上方」顺时针的角度 */
export function compassAxes(northDeg: number) {
  const a = northDeg * RAD
  return { n: new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)), e: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)) }
}

/** 构图光：太阳偏到视线哪一侧（弧度）。正对镜头或背对镜头都平，侧前方才有明暗面和斜着落下的影子 */
const KEY_SIDE = 55 * RAD
/** 高于这个高度的太阳往下压（正午的顶光把家具压成一块块，影子缩在脚下） */
const KEY_KNEE = 38 * RAD
const KEY_KNEE_K = 0.4

/** 构图光的摆法：sideAngle = 偏离参考方向的水平角；minAlt / maxAlt = 太阳在地平线以上时的高度范围（弧度） */
export interface KeyRig {
  sideAngle: number
  minAlt: number
  maxAlt: number
}
/** 鸟瞰：参考方向是视线，从侧前方照 */
export const KEY_ORBIT: KeyRig = { sideAngle: KEY_SIDE, minAlt: 0, maxAlt: Math.PI / 2 }
/** 漫游：参考方向是当前房间外窗的朝外方向，阳光斜着从窗户照进来，光斑铺进房间深处（压低到 34° 以下） */
export const KEY_WINDOW: KeyRig = { sideAngle: 30 * RAD, minAlt: 20 * RAD, maxAlt: 34 * RAD }

/**
 * 构图光（灯光师的做法：主光按画面摆，不跟着罗盘）：
 * 太阳的水平方位改成参考方向（鸟瞰 = 视角焦点 → 镜头；漫游 = 房间外窗朝外）转 rig.sideAngle，留在真实太阳所在的那一侧
 * （上午、下午的光还是从两边来）；高度保留真实的低角度（清晨、傍晚），太高的压到膝点以上缓升。
 * side = 上一次用的那一侧（真实太阳几乎正对 / 背对参考方向时不来回翻）
 */
export function composeSun(dir: THREE.Vector3, view: THREE.Vector3, side: number, out = new THREE.Vector3(), rig: KeyRig = KEY_ORBIT) {
  const vLen = Math.hypot(view.x, view.z)
  const dLen = Math.hypot(dir.x, dir.z)
  if (vLen < 1e-6) return { dir: out.copy(dir), side }
  const cross = dLen > 1e-6 ? (view.z * dir.x - view.x * dir.z) / (vLen * dLen) : 0
  if (Math.abs(cross) > 0.25) side = Math.sign(cross)
  const az = Math.atan2(view.x, view.z) + side * rig.sideAngle
  let alt = Math.atan2(dir.y, dLen)
  if (alt > 0) alt = Math.max(rig.minAlt, alt)
  if (alt > KEY_KNEE) alt = KEY_KNEE + (alt - KEY_KNEE) * KEY_KNEE_K
  alt = Math.min(rig.maxAlt, alt)
  out.set(Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt))
  return { dir: out, side }
}

export function skyState(time: number, month: number, day: number, geo: Geo, northDeg: number): SkyState {
  const { altitude, azimuth } = sunPosition(localToUtc(time, month, day, geo), geo.lat, geo.lon)
  const h = altitude / RAD
  const bearing = azimuth + Math.PI
  const { n, e } = compassAxes(northDeg)

  // 关键状态之间的权重：白天 ← 24°～4° → 金色 ← 1° → 蓝调 ← -6° → 夜晚 ← -12°
  const tDay = smooth(4, 24, h)
  const tGold = smooth(-6, 1, h)
  const tBlue = smooth(-12, -6, h)
  // 太阳在西边（下午、傍晚）的程度：方位角从正南起算向西为正
  const tDusk = smooth(-0.35, 0.35, Math.sin(azimuth))
  const pick = <T,>(f: (k: SkyKey) => T, mix: (a: T, b: T, t: number) => T) =>
    mix(mix(mix(f(KEYS.night), f(KEYS.blue), tBlue), mix(f(KEYS.dawn), f(KEYS.dusk), tDusk), tGold), f(KEYS.day), tDay)
  const lerpN = (a: number, b: number, t: number) => a + (b - a) * t
  const lerp3 = (a: [number, number, number], b: [number, number, number], t: number) => a.map((x, i) => lerpN(x, b[i], t)) as [number, number, number]
  const bg = [0, 1, 2].map((i) => pick((k) => k.bg[i], mixHex)) as [string, string, string]

  // 太阳在地平线以上（含一点暮光余量）用太阳，以下换成月亮；交接处两者强度都接近 0，看不出跳变
  const sunUp = h > -3
  let lightDir: THREE.Vector3
  let lightColor: THREE.Color
  let lightIntensity: number
  if (sunUp) {
    const alt = Math.max(altitude, 2 * RAD) // 贴地时别让阴影拉到无限长
    lightDir = n.clone().multiplyScalar(Math.cos(bearing)).addScaledVector(e, Math.sin(bearing)).multiplyScalar(Math.cos(alt)).setY(Math.sin(alt)).normalize()
    const low = mixHex(KEYS.dawn.sunLow, KEYS.dusk.sunLow, tDusk)
    const gold = mixHex(KEYS.dawn.sunGold, KEYS.dusk.sunGold, tDusk)
    lightColor = new THREE.Color(mixHex(mixHex(low, gold, smooth(-2, 4, h)), SUN_DAY, smooth(4, 28, h)))
    lightIntensity = 2.0 * smooth(-3, 12, h)
  } else {
    // 月光：简化成与太阳相对、固定 50° 高度的冷色弱光
    const alt = 50 * RAD
    const b = bearing + Math.PI
    lightDir = n.clone().multiplyScalar(Math.cos(b)).addScaledVector(e, Math.sin(b)).multiplyScalar(Math.cos(alt)).setY(Math.sin(alt)).normalize()
    lightColor = new THREE.Color('#a9b9ff')
    lightIntensity = 0.5 * (1 - smooth(-9, -3, h))
  }

  return {
    lightDir,
    lightColor,
    lightIntensity,
    hemiSky: new THREE.Color(pick((k) => k.sky, mixHex)),
    hemiGround: new THREE.Color(pick((k) => k.ground, mixHex)),
    hemiIntensity: pick((k) => k.hemi, lerpN),
    bg,
    night: 1 - smooth(-6, 3, h),
    altitude: h,
    bearing: ((bearing / RAD) % 360 + 360) % 360,
    grade: {
      shadow: pick((k) => k.grade.shadow, lerp3),
      high: pick((k) => k.grade.high, lerp3),
      saturation: pick((k) => k.grade.saturation, lerpN),
    },
  }
}

/** 一年里每月的天数（月日选择用，不考虑闰年） */
export const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
