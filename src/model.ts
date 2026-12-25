// 坐标单位：厘米。房间多边形按墙中心线定义。

import type { PatternSpec } from './three/patterns'
import type { Household } from './household'
import { lang, t } from './i18n'

export interface Vec {
  x: number
  y: number
}

export type RoomKind =
  | 'ldk'
  | 'kitchen'
  | 'dining'
  | 'western'
  | 'japanese'
  | 'wash'
  | 'bath'
  | 'toilet'
  | 'hall'
  | 'entrance'
  | 'storage'
  | 'balcony'
  | 'void'
  | 'other'

/** 铺木地板的房间（3D 里 house.ts floorMaterial 用木纹）：卫浴、玄关、阳台是瓷砖，和室是榻榻米 / 板，挑空没有地面 */
export const isWoodFloor = (k: RoomKind) => !['wash', 'bath', 'toilet', 'entrance', 'balcony', 'japanese', 'void'].includes(k)

export const ROOM_KINDS: Record<RoomKind, { label: string; fill: string }> = {
  ldk: { label: 'LDK', fill: '#f3e6cf' },
  kitchen: { label: 'キッチン', fill: '#f1e2c8' },
  dining: { label: '餐厅', fill: '#f2e4cc' },
  western: { label: '洋室', fill: '#e4ecf2' },
  japanese: { label: '和室', fill: '#e6edd5' },
  wash: { label: '洗面所', fill: '#dcefee' },
  bath: { label: '浴室', fill: '#cfe7ec' },
  toilet: { label: 'トイレ', fill: '#dcefee' },
  hall: { label: '廊下', fill: '#efebe4' },
  entrance: { label: '玄関', fill: '#e2ddd3' },
  storage: { label: '収納', fill: '#e9e4ea' },
  balcony: { label: 'バルコニー', fill: '#f4f2ee' },
  void: { label: '挑空', fill: '#f7f6f2' },
  other: { label: '其他', fill: '#eeeeee' },
}

export interface Room {
  id: string
  name: string
  kind: RoomKind
  points: Vec[]
  /** 内墙墙纸：纯色或花纹；不填用默认的米白墙 */
  wallpaper?: Wallpaper
  /** 窗帘颜色（窗帘随窗户自动生成，宽度跟窗走）；false = 不挂 */
  curtain?: string | false
  /** 仅阳台：外缘扶手墙的样式，不填 = mixed（旧存档的样子） */
  railing?: RailingKind
  /** 仅玄关：地面和室内齐平（中式 / 欧美的入户，不做日式土间的下沉） */
  flush?: boolean
  /** 敞开分组：同组的相邻房间之间不砌墙（中式客餐厅、欧美开放式 living / dining / kitchen） */
  openGroup?: string
  /** 房间灯：auto（缺省）= 跟随全局（入夜自动亮）；on / off 强制开关（3D 沙盘，见 three/lights.ts） */
  light?: 'auto' | 'on' | 'off'
  /** 房间灯色温（K），不填跟随全局 */
  lightK?: number
  /** 主灯（吸顶灯 / 吊灯）已经接管成灯具家具（three/lights.ts takeOverRoomLights）：不再自动摆，删光了就没有主灯 */
  ownLights?: true
  /** 所在楼层（Plan.floors 的 id）；不填 = 最底下那层（单层户型、旧存档都不写） */
  floor?: string
  /** 这间的地板（只对木地板房间有用），覆盖全屋的 Plan.flooring；不填 = 跟随全屋 */
  flooring?: Flooring
  /** 各面墙（按边号：points[i] → points[i+1]）单独的设置：墙纸覆盖、内收柱；没设的边是 null，全没设就不写（见 wallFace.ts） */
  walls?: (WallFace | null)[]
}

/**
 * 房间里某一面墙（房间的一条边朝里的那一面）单独的设置：
 *   wallpaper 这面墙自己的墙纸，覆盖房间 / 全屋的；不填 = 跟随房间
 *   beam      内收柱（梁）：沿墙顶部横着走、从天花往下垂、往室内突出的梁（日本公寓常见的「梁の出っ張り」）
 */
export interface WallFace {
  wallpaper?: Wallpaper
  beam?: WallBeam
}

/** 内收柱（梁）：w 沿墙方向的长、d 从墙面往室内突出的深、h 从天花往下垂的高（cm）；offset 梁中心到这条边起点的距离 */
export interface WallBeam {
  w: number
  d: number
  h: number
  offset: number
}

/** 木地板的色调：natural = 按房间类型的原木色（旧存档的样子） */
export type WoodTone = 'natural' | 'light' | 'white' | 'gray' | 'walnut' | 'dark'
export const WOOD_TONES: Record<WoodTone, { label: string; base: string; line: string }> = {
  natural: { label: '原木', base: '#ecc79b', line: '#cfa676' },
  light: { label: '浅橡木', base: '#f3e2c6', line: '#dcc3a0' },
  white: { label: '白橡', base: '#efe9e1', line: '#d9d0c4' },
  gray: { label: '灰木', base: '#cdc6bd', line: '#b2a99e' },
  walnut: { label: '胡桃木', base: '#a9774e', line: '#8a5d3a' },
  dark: { label: '深色', base: '#6e4a33', line: '#553724' },
}

/** 木地板：色调和光泽（打蜡的在漫游里倒影清楚，见 three/reflect.ts）；字段不填 = 原木色、哑光 */
export interface Flooring {
  tone?: WoodTone
  wax?: boolean
}

/**
 * 阳台扶手墙：concrete 混凝土腰墙（压顶 + 排水沟）；glass 磨砂玻璃面板 + 金属扶手；bars 竖条金属栏杆；
 * louver 百叶；mixed 混凝土腰墙 + 上部磨砂玻璃 + 扶手
 */
export type RailingKind = 'concrete' | 'glass' | 'bars' | 'louver' | 'mixed'
export const RAILING_KINDS: Record<RailingKind, string> = {
  concrete: '混凝土腰墙',
  glass: '磨砂玻璃 + 扶手',
  bars: '竖条金属栏杆',
  louver: '百叶式',
  mixed: '腰墙 + 玻璃扶手',
}

export interface Wallpaper {
  color: string
  pattern?: PatternSpec
  /** 墙面上下的边饰 */
  trim?: WallTrim
}

/**
 * 墙面边饰（沿房间内侧墙面一圈，门洞处断开）：
 *   base 踢脚线（幅木）；wainscot 腰壁（下半截护墙板 + 顶上一道压条，batten = 竖向压条板）；crown 顶角线（廻り縁）。
 */
export interface WallTrim {
  base?: { h: number; color: string }
  wainscot?: { h: number; color: string; kind: 'plain' | 'batten' }
  crown?: { h: number; color: string }
}

/** door = 开门；sliding = 引き戸 / 襖（两扇推拉）；folding = 折れ戸（收纳、浴室）；window = 窗 */
export type OpeningKind = 'door' | 'sliding' | 'folding' | 'window'

export const OPENING_LABELS: Record<OpeningKind, string> = {
  door: '开门',
  sliding: '引き戸（推拉）',
  folding: '折れ戸（折叠）',
  window: '窗',
}

export interface Opening {
  id: string
  kind: OpeningKind
  roomId: string
  /** 所在边：points[edge] → points[edge+1] */
  edge: number
  /** 开口中心到边起点的距离 */
  offset: number
  width: number
  /** 门铰链在开口的哪一端 */
  hinge: 'start' | 'end'
  /** in = 开向本房间内，out = 开向外侧 */
  swing: 'in' | 'out'
  /** 所在楼层：门窗跟着所在房间（roomId）走，这个字段只是冗余标记，读写都以房间为准（floors.ts openingFloor） */
  floor?: string
  // ---- 窗的款式（只对 kind = window 有意义；都不填 = 旧存档的样子：腰窗单片玻璃白框、朝阳台的落地推拉窗） ----
  /** 开启方式 / 形状 */
  windowStyle?: WindowStyle
  /** 窗框颜色，不填 = 白色 */
  frame?: WindowFrame
  /** 格条，不填 = 无 */
  grid?: WindowGrid
  /** 窗台高度预设；不填 = 按房间（居室腰窗、浴室高一点；朝阳台的是落地窗） */
  sill?: WindowSill
  /** 外墙一侧的百叶护窗板（欧美风） */
  shutters?: boolean
  // ---- 门的款式（只对 door / sliding / folding 有意义；都不填 = 旧存档的样子：木色平板门、入户门浅蓝、推拉门米色带浅色内框） ----
  /** 门扇的样式 */
  doorStyle?: DoorLeafStyle
  /** 门扇颜色（#rrggbb）；不填 = 按款式 / 门的种类的默认色 */
  doorColor?: string
  /** 把手；不填 = 按款式的默认把手 */
  doorHandle?: DoorHandle
  /** 把手颜色；不填 = 不锈钢银 */
  handleFinish?: HandleFinish
  /** 开门（door）旁的固定玻璃：side 侧窗（锁一侧）、top 门上亮子、both 两者都有 */
  doorLites?: DoorLites
  /** 折れ戸几扇：3 = 三折（一串折向铰链一侧），4 = 四折（两侧各一组两折、中间对开）；不填 = 两折 */
  foldLeaves?: FoldLeaves
  /** 门扇（带玻璃的款式）和侧窗 / 亮子的玻璃：clear 透明、frosted 磨砂；不填 = 旧存档的样子（卡通画面半透明、写实下磨砂） */
  doorGlass?: DoorGlass
}

/**
 * 门扇样式：
 *   flush 平板门、panel2 两格门、panel4 四格门、panel6 六格门（凸起的门芯板）、glassTop 上部玻璃门、glassFull 全玻璃格子门（法式门）、
 *   glassStrip 竖条玻璃门（门板正中一条竖向窄玻璃）、glassSlits 横条玻璃门（门板中间一列横向窄玻璃）、
 *   louver 百叶门、grooved 横纹门（现代风的入户门）、fusuma 襖（素色）、fusumaPattern 襖（花纹）、shoji 障子、barn 谷仓门（明装推拉）。
 */
export type DoorLeafStyle = 'flush' | 'panel2' | 'panel4' | 'panel6' | 'glassTop' | 'glassFull' | 'glassStrip' | 'glassSlits' | 'louver' | 'grooved' | 'fusuma' | 'fusumaPattern' | 'shoji' | 'barn'
export const DOOR_STYLES: Record<DoorLeafStyle, string> = {
  flush: '平板门',
  panel2: '两格门',
  panel4: '四格门',
  panel6: '六格门',
  glassTop: '上部玻璃门',
  glassFull: '玻璃格子门',
  glassStrip: '竖条玻璃门',
  glassSlits: '横条玻璃门',
  louver: '百叶门',
  grooved: '横纹门',
  fusuma: '襖（素色）',
  fusumaPattern: '襖（花纹）',
  shoji: '障子',
  barn: '谷仓门',
}
/** 把手：lever 执手、knob 球形把手、bar 长拉手、pull 嵌入式拉手（引手） */
export type DoorHandle = 'lever' | 'knob' | 'bar' | 'pull'
export const DOOR_HANDLES: Record<DoorHandle, string> = {
  lever: '执手',
  knob: '球形把手',
  bar: '长拉手',
  pull: '嵌入式拉手',
}
export type HandleFinish = 'silver' | 'black' | 'brass'
export const HANDLE_FINISHES: Record<HandleFinish, { label: string; color: string }> = {
  silver: { label: '不锈钢', color: '#c9ccd1' },
  black: { label: '黑色', color: '#2b2c2e' },
  brass: { label: '黄铜', color: '#c9a04a' },
}
export type DoorLites = 'side' | 'top' | 'both'
export type FoldLeaves = 3 | 4
export const FOLD_LEAVES: Record<2 | FoldLeaves, string> = {
  2: '两折',
  3: '三折',
  4: '四折（对开）',
}
export type DoorGlass = 'clear' | 'frosted'
export const DOOR_GLASS: Record<DoorGlass, string> = {
  clear: '透明玻璃',
  frosted: '磨砂玻璃',
}
export const DOOR_LITES: Record<DoorLites, string> = {
  side: '侧窗',
  top: '门上亮子',
  both: '侧窗 + 亮子',
}
/** 门的颜色预设（界面色块、生成户型都从这里取） */
export const DOOR_COLORS: { label: string; color: string }[] = [
  { label: '白色', color: '#f6f4ef' },
  { label: '象牙白', color: '#eee4d0' },
  { label: '浅木色', color: '#e2c49a' },
  { label: '中木色', color: '#b98757' },
  { label: '深木色', color: '#6f4b33' },
  { label: '黑色', color: '#2f3134' },
  { label: '灰色', color: '#8e949b' },
  { label: '藏青', color: '#2f4a6b' },
  { label: '灰绿', color: '#9cb39a' },
  { label: '砖红', color: '#9a4436' },
]

/**
 * 窗的款式：
 *   sliding 引き違い（两扇左右推拉）、casement 平开单扇、casement2 平开双扇、combo 固定 + 两侧平开的组合窗、
 *   doubleHung 上下提拉、fixed 固定景观窗、awning 上悬窗、louver 百叶窗（ジャロジー）、arched 拱顶窗、round 圆窗。
 */
export type WindowStyle = 'sliding' | 'casement' | 'casement2' | 'combo' | 'doubleHung' | 'fixed' | 'awning' | 'louver' | 'arched' | 'round'
export const WINDOW_STYLES: Record<WindowStyle, string> = {
  sliding: '推拉窗',
  casement: '平开窗',
  casement2: '双扇平开窗',
  combo: '组合窗',
  doubleHung: '上下提拉窗',
  fixed: '固定景观窗',
  awning: '上悬窗',
  louver: '百叶窗',
  arched: '拱顶窗',
  round: '圆窗',
}
export type WindowFrame = 'white' | 'black' | 'silver' | 'bronze' | 'wood'
export const WINDOW_FRAMES: Record<WindowFrame, { label: string; color: string }> = {
  white: { label: '白色', color: '#ffffff' },
  black: { label: '黑色', color: '#2f3134' },
  silver: { label: '铝合金银', color: '#b9bec4' },
  bronze: { label: '古铜色', color: '#6b5a4a' },
  wood: { label: '木色', color: '#b88a5c' },
}
/** 格条：cross 十字（田字格）、colonial 殖民风细格、shoji 和风细格（障子样）、top 只在上部一排小格 */
export type WindowGrid = 'none' | 'cross' | 'colonial' | 'shoji' | 'top'
export const WINDOW_GRIDS: Record<WindowGrid, string> = {
  none: '无格条',
  cross: '田字格',
  colonial: '殖民风格条',
  shoji: '和风细格',
  top: '上部小格',
}
/** 窗台高度：waist 腰窗（居室 90~190）、high 高窗、low 地窗（贴地的矮窗）、full 落地窗 */
export type WindowSill = 'waist' | 'high' | 'low' | 'full'
export const WINDOW_SILLS: Record<WindowSill, string> = {
  waist: '腰窗',
  high: '高窗',
  low: '地窗',
  full: '落地窗',
}

/**
 * 固定设备。x/y 为中心；局部坐标里「背面」朝 -y（贴墙一侧），
 * rot 为顺时针角度（0/90/180/270）。
 * washer / fridge 是「洗衣机位 / 冰箱位」：只是预留的空间（防水盘、冰箱的位置），机器本身是家具（type washer / fridge）。
 * builtin 是「收纳位」（鞋柜位 / 衣柜位 / 食品柜位）：嵌墙的是墙里留出的壁龛，不嵌墙的是靠墙预留的一块地方；
 * 柜子本身是家具（cabinet.ts、packs/cabinets.ts），一键布置按位的尺寸挑一件放上去。
 */
export type FixtureKind = 'kitchen' | 'bathtub' | 'toilet' | 'basin' | 'washer' | 'fridge' | 'ps' | 'outdoor' | 'builtin' | 'stairs'
/** 楼梯形式：直跑 / L 形（一个转角平台）/ U 形（两跑折返）/ 旋转 */
export type StairsVariant = 'straight' | 'l' | 'u' | 'spiral'
export const STAIRS_VARIANTS: Record<StairsVariant, string> = { straight: '直跑', l: 'L 形', u: 'U 形', spiral: '旋转' }
export type KitchenVariant = 'wall' | 'facing'
export type ToiletType = 'basic' | 'washlet' | 'tankless'
export type BuiltinType = 'shoe' | 'closet' | 'pantry'
export const BUILTIN_TYPES: Record<BuiltinType, string> = { shoe: '鞋柜位', closet: '衣柜位', pantry: '食品柜位' }
export const TOILET_TYPES: Record<ToiletType, string> = { basic: '普通（水箱）', washlet: '温水洗净', tankless: '无水箱一体（高级）' }

/** 占位用的伪设备：stair-clear 楼梯口 / 出梯口和通道的留空区；void-rail 挑空栏杆里侧；stair-hole 下层楼梯在这一层的洞口 */
export type GhostKind = 'stair-clear' | 'void-rail' | 'stair-hole'

export interface Fixture {
  id: string
  kind: FixtureKind
  /** 仅厨房使用 */
  variant?: KitchenVariant
  /** 仅厨房：灶头数，不填按台面长度（< 200cm 两口，否则三口） */
  burners?: 2 | 3
  /** 仅对面式厨房：做成中岛（靠墙一侧是带灶和吊柜的操作台，房间一侧是带水槽的岛台，出挑可放吧凳） */
  island?: boolean
  /** 仅厨房：台面下嵌洗碗机 */
  dishwasher?: boolean
  /** 仅厨房：电磁炉 / 电陶炉（黑色微晶面板），不填是燃气灶 */
  induction?: boolean
  /** 仅厨房：左右翻转（水槽和灶对调；面朝台面看，不填是水槽在左、灶在右） */
  flip?: boolean
  /** 仅浴缸：淋浴房（方形淋浴底盘 + 玻璃隔断，没有浴缸） */
  shower?: boolean
  /** 仅马桶：basic 普通水箱 / washlet 温水洗净（默认）/ tankless 无水箱一体 */
  toiletType?: ToiletType
  /** 仅空调外机：叠放在哪台外机上面（二段置き架台），不填就是放在地上 */
  stackOn?: string
  /**
   * @deprecated 旧存档：冰箱、洗衣机以前是带款式的设备（'2door' | '3door' | 'french' | 'side' | 'retro' / 'drum' | 'top' | 'compact' | 'stack' | 'twin' | 'pair'）。
   * 现在设备只是「冰箱位 / 洗衣机位」，机器是素材库里的家具；读档时 migrate.ts 把它换成同款家具后删掉这个字段。
   */
  style?: string
  /** @deprecated 旧存档：冰箱、洗衣机的机身颜色，迁移时转成家具的配色 */
  color?: string
  /** 仅收纳位：放什么柜子（鞋柜 / 衣柜 / 食品柜） */
  builtinType?: BuiltinType
  /** 仅收纳位：嵌在墙里的壁龛（柜子正面和墙面齐平，柜体伸进墙后的空间，不占房间） */
  recessed?: boolean
  /** @deprecated 旧存档：以前收纳位本身画柜子、带柜门开关；迁移时转成柜体家具的 open（cabinet.ts migrateCabinets） */
  open?: boolean
  /**
   * 仅楼梯：形式（缺省直跑）。楼梯放在下层，通到上面一层（floors.ts floorAbove）。
   * 局部坐标里起步在 +y 一端，往 -y 方向上楼；rot 决定整体朝向（见 stairs.ts stairLayout）
   */
  stairs?: StairsVariant
  /** 仅 L / U / 旋转楼梯：上楼时往哪边拐（缺省 left） */
  turn?: 'left' | 'right'
  /** 仅楼梯：外观样式 id（stairStyles.ts STAIR_STYLES，缺省经典实心） */
  stairStyle?: string
  /** 仅 L 形楼梯：梯段宽（缺省 90，不超过占地宽 / 深的一半） */
  run?: number
  /**
   * 仅直跑 / L 形楼梯：楼梯下方高处的空间怎么用（缺省 = 按外观样式：实心封死 / 楼梯下收纳的柜门 / 镂空）。
   * open 掏空成敞开的储物角（下面放矮柜、收纳箱，一键布置会摆）。见 stairs.ts stairUnderZone
   */
  under?: 'open'
  /** 所在楼层（Plan.floors 的 id）；不填 = 最底下那层 */
  floor?: string
  /** 不是实物，只在按层布置的子户型里占位（stairs.ts withStairKeepout），不写回户型。见 GhostKind */
  ghost?: GhostKind
  x: number
  y: number
  /** 沿墙长度 */
  w: number
  /** 进深；厨房由 variant 决定，其余缺省取 FIXTURES 默认值 */
  d?: number
  rot: number
}

/** front：正前方要留给人站立 / 开门的使用空间进深 */
export const FIXTURES: Record<FixtureKind, { label: string; w: number; d: number; front: number }> = {
  kitchen: { label: '厨房', w: 255, d: 65, front: 80 },
  bathtub: { label: '浴缸', w: 140, d: 75, front: 0 },
  toilet: { label: '马桶', w: 40, d: 70, front: 45 },
  basin: { label: '洗面台', w: 75, d: 55, front: 55 },
  washer: { label: '洗衣机位', w: 64, d: 64, front: 50 },
  fridge: { label: '冰箱位', w: 65, d: 65, front: 60 },
  ps: { label: 'PS 管道井', w: 50, d: 50, front: 0 },
  outdoor: { label: '空调外机', w: 80, d: 30, front: 0 },
  builtin: { label: '收纳位', w: 90, d: 38, front: 0 },
  stairs: { label: '楼梯', w: 90, d: 360, front: 0 },
}

/** 厨房各段进深：壁付け只有主台面；対面 = 背面食器棚 + 通道 + 主台面 */
export const KITCHEN = { counter: 65, back: 45, aisle: 90 }

/** 厨房水槽、灶的中心（设备局部 x，和 kitchenModel 一致）：水槽在台面三成处，灶离右端 48；翻转（flip）时左右对调 */
export function kitchenSlots(f: Pick<Fixture, 'w' | 'flip'>) {
  const m = f.flip ? -1 : 1
  return { sink: m * (-f.w / 2 + f.w * 0.3), hob: m * (f.w / 2 - 48) }
}

export function fixtureDepth(f: Pick<Fixture, 'kind' | 'variant' | 'd'>) {
  if (f.kind === 'kitchen') return f.variant === 'facing' ? KITCHEN.back + KITCHEN.aisle + KITCHEN.counter : KITCHEN.counter
  return f.d ?? FIXTURES[f.kind].d
}

/** 设备的世界坐标包围盒（rot 只取 90 的倍数） */
export function fixtureBox(f: Fixture) {
  const d = fixtureDepth(f)
  const vertical = Math.round(f.rot / 90) % 2 === 1
  const hw = (vertical ? d : f.w) / 2
  const hh = (vertical ? f.w : d) / 2
  return { x0: f.x - hw, y0: f.y - hh, x1: f.x + hw, y1: f.y + hh }
}

/** 使用空间进深：対面厨房的通道已经含在自身尺寸里 */
export function fixtureFront(f: Pick<Fixture, 'kind' | 'variant'>) {
  if (f.kind === 'kitchen' && f.variant === 'facing') return 0
  return FIXTURES[f.kind].front
}

/** 设备正前方的使用空间（世界坐标包围盒）；没有则为 null */
export function frontBox(f: Fixture) {
  const front = fixtureFront(f)
  if (front <= 0) return null
  const d = fixtureDepth(f)
  // 局部 +y 方向（离墙）旋转到世界坐标
  const a = (f.rot * Math.PI) / 180
  const fx = -Math.sin(a)
  const fy = Math.cos(a)
  const vertical = Math.round(f.rot / 90) % 2 === 1
  const half = f.w / 2
  const c = { x: f.x + fx * (d / 2 + front / 2), y: f.y + fy * (d / 2 + front / 2) }
  const hw = vertical ? front / 2 : half
  const hh = vertical ? half : front / 2
  return { x0: c.x - hw, y0: c.y - hh, x1: c.x + hw, y1: c.y + hh }
}

/** 背面朝向 out（单位轴向量）时的 rot */
export function rotFacingWall(out: Vec) {
  if (out.y > 0.5) return 180
  if (out.x > 0.5) return 90
  if (out.x < -0.5) return 270
  return 0
}

/**
 * 可移动家具（3D 沙盘用）。asset 对应素材库里的 id；x/y 为中心，
 * rot 为顺时针角度（任意值），局部坐标里背面朝 -y，和设备一致。
 */
export interface Furniture {
  id: string
  asset: string
  x: number
  y: number
  rot: number
  /** 配色方案序号 */
  color?: number
  /** 自定义配色：逐槽覆盖预设（[主色, 副色, 点缀色, …]），不填就用预设 */
  colors?: string[]
  /** 布艺花纹：按配色槽给（下标同 colors），null / 不填 = 纯色 */
  patterns?: (PatternSpec | null)[]
  /** 仅装饰画 / 海报 / 相框 / 挂轴等（artwork.ts ART_ASSETS）：画面「画种.种子」；不填 = 素材原来的画 */
  art?: string
  /** 仅有屏幕的（显示器、电视、笔记本、平板）：屏幕画面预设（three/screenContent.ts）；不填 = 素材自带的画面 */
  screen?: string
  /** 仅贴附物（便签、贴纸，AssetDef.stick）：在贴着的那个面里转的角度（度，绕面的法线）；rot 是贴在哪个朝向的面上 */
  spin?: number
  /** 离房间地面的高度：摆在桌面上的东西 = 桌面高度；地上的为 0 / 不填 */
  z?: number
  /** 仅灯具：强制开 / 关；不填 = 跟随所在房间的灯 */
  light?: 'on' | 'off'
  /** 仅可开合的柜子（素材 openable）：柜门 / 抽屉打开着；不填 = 关着 */
  open?: boolean
  /** 所在楼层（Plan.floors 的 id）；不填 = 最底下那层 */
  floor?: string
}

/**
 * 楼层。elevation：这一层地面（结构楼板顶面）离 1F 地面的高度；height：这一层的墙高（地面到天花）。
 * 上一层的楼板夹在两层之间：下层天花 = elevation + height，上层楼板底 = 上层 elevation - SLAB（floors.ts）。
 */
export interface Floor {
  id: string
  name: string
  elevation: number
  height: number
}

export interface Plan {
  version: 1
  /** 冰箱、洗衣机已经是家具（摆在冰箱位 / 洗衣机位上）。没有这个标记的是旧存档：读取时给每个位补上原来的默认款 */
  appliancesAsFurniture?: true
  /** 收纳位上的柜子已经是家具。没有这个标记的旧存档：读取时在每个收纳位上补一件同类柜子（cabinet.ts migrateCabinets） */
  cabinetsAsFurniture?: true
  /** 可视对讲、热水器 / 浴室遥控面板已经接管成挂墙家具（three/wallDevices.ts takeOverDevices）：不再按门自动摆 */
  devicesAsFurniture?: true
  /** 灯开关已经接管成挂墙家具（同上；开关多、每个门边都有，单独一个标记、单独接管）：不再按门自动摆 */
  switchesAsFurniture?: true
  name: string
  /** 户内隔墙厚 */
  wall: number
  /** 外墙 / 户境墙（躯体）厚 */
  wallOuter: number
  rooms: Room[]
  openings: Opening[]
  fixtures: Fixture[]
  furniture: Furniture[]
  /**
   * 楼层（按 elevation 从低到高）。不填 = 单层户型（旧存档都是）；房间 / 设备 / 家具的 floor 不填就是第一项（最底层）。
   * 只有一层时不写这个字段，存档和以前完全一样
   */
  floors?: Floor[]
  /** 住户设定：一键布置按它来分配房间、选风格和摆兴趣物品 */
  household?: Household
  /** 户型的地区风格：jp 日式（缺省，旧存档都是）/ cn 中式 / west 欧美；影响检查清单、一键布置和住户 */
  region?: Region
  /** 朝向：平面图上「北」相对画面上方顺时针转过的角度（度）；缺省 0 = 上北下南。3D 沙盘按它算太阳方位 */
  north?: number
  /** 这份户型来自「我的户型」里的哪份存档（打开 / 保存时写入；撤销到打开之前就没有了，避免误覆盖） */
  savedId?: string
  /** 户建的用地（院子、通道、围墙 / 绿篱、停车位）；公寓不填 */
  site?: Site
  /** 户建的外观（屋顶、外墙材质、雨棚）；公寓不填（不搭屋顶、外墙沿用默认的米白） */
  exterior?: Exterior
  /** 全屋墙纸：没设自己墙纸的房间都用它（浴室、收纳、阳台、挑空除外）；不填 = 默认的米白墙 */
  wallpaper?: Wallpaper
  /** 全屋木地板：没设自己地板的木地板房间都用它 */
  flooring?: Flooring
}

/** 跟随全屋墙纸的房间：浴室（整体浴室）、收纳、阳台、挑空不贴 */
export const takesHouseWallpaper = (r: Pick<Room, 'kind'>) => r.kind !== 'bath' && r.kind !== 'storage' && r.kind !== 'balcony' && r.kind !== 'void'
/** 房间实际用的墙纸：自己的优先，没有就用全屋的 */
export const roomWallpaper = (p: Pick<Plan, 'wallpaper'>, r: Room): Wallpaper | undefined => r.wallpaper ?? (takesHouseWallpaper(r) ? p.wallpaper : undefined)
/** 全屋的地板（字段补上缺省：原木色、哑光） */
export const houseFlooring = (p: Pick<Plan, 'flooring'>): Required<Flooring> => ({ tone: p.flooring?.tone ?? 'natural', wax: p.flooring?.wax ?? false })
/** 房间实际用的地板：全屋的和自己的按字段合并（自己的优先）；不是木地板的房间返回 null */
export const roomFlooring = (p: Pick<Plan, 'flooring'>, r: Room): Required<Flooring> | null =>
  isWoodFloor(r.kind) ? { ...houseFlooring(p), ...r.flooring } : null

/**
 * 户建四周的用地（平面坐标，和房间同一套坐标系，只属于最底层）。不是房间：不参与墙体推导、检查和面积。
 *   points 用地边界；fence 四周的围挡；gate 围挡上的出入口（一段边界，不装围挡）；
 *   paths 铺装的通道（玄关门到出入口）；parking 停车位（铺装 + 一辆车）。
 */
export interface Site {
  points: Vec[]
  fence: FenceKind
  /** 围挡的主色；不填 = 按款式的缺省色（FENCE_STYLE） */
  fenceColor?: string
  /** 围挡高度（cm）；不填 = 按款式的缺省高度 */
  fenceHeight?: number
  gates: [Vec, Vec][]
  paths: Vec[][]
  parking: ParkingSpot[]
}
/** 围挡：hedge 绿篱 / fence 木栅栏 / wall 抹灰矮墙 / block 混凝土砌块墙 / louver 铝百叶围栏 / brick 矮砖墙加铁艺栏杆 / picket 白色尖桩栅栏 / none */
export type FenceKind = 'hedge' | 'fence' | 'wall' | 'block' | 'louver' | 'brick' | 'picket' | 'none'
export const FENCE_KINDS: Record<FenceKind, string> = { hedge: '绿篱', fence: '木栅栏', wall: '矮墙', block: '砌块墙', louver: '百叶围栏', brick: '砖墙栏杆', picket: '白栅栏', none: '无围挡' }
/** 各款围挡的缺省主色和高度（旧存档不写 fenceColor / fenceHeight，按这里搭） */
export const FENCE_STYLE: Record<Exclude<FenceKind, 'none'>, { color: string; height: number }> = {
  hedge: { color: '#7fa86b', height: 80 },
  fence: { color: '#b48f68', height: 100 },
  wall: { color: '#d3cbbd', height: 105 },
  block: { color: '#b9bab4', height: 120 },
  louver: { color: '#4b4f55', height: 160 },
  brick: { color: '#a65a48', height: 110 },
  picket: { color: '#f4f1ea', height: 90 },
}
export const FENCE_HEIGHT_MIN = 40
export const FENCE_HEIGHT_MAX = 200
export interface ParkingSpot {
  /** 车位矩形（平面坐标） */
  points: Vec[]
  /** 车头朝向（度，顺时针；0 = 朝 -y） */
  rot: number
  /** 画一辆车 */
  car?: boolean
  /** 车的颜色 */
  carColor?: string
  /** 车型；不填 = compact（旧存档的那一款） */
  carKind?: CarKind
}
/** 车型：compact 小型两厢 / kei 轻型车（高顶小方盒）/ sedan 三厢轿车 / suv / minivan 厢式旅行车 */
export type CarKind = 'compact' | 'kei' | 'sedan' | 'suv' | 'minivan'
export const CAR_KINDS: Record<CarKind, string> = { compact: '小型车', kei: '轻型车', sedan: '轿车', suv: 'SUV', minivan: '厢式车' }
/** 入口门廊 */
export type PorchKind = 'canopy' | 'porch' | 'none'
export const PORCH_KINDS: Record<PorchKind, string> = { canopy: '雨棚', porch: '门廊', none: '无' }

/** 屋顶：gable 双坡（切妻）/ hip 四坡（寄棟）/ shed 单坡（片流れ）/ flat 平屋顶（带女儿墙） */
export type RoofKind = 'gable' | 'hip' | 'shed' | 'flat'
export const ROOF_KINDS: Record<RoofKind, string> = { gable: '双坡', hip: '四坡', shed: '单坡', flat: '平屋顶' }
/** 外墙材质：siding 横纹板材 / stucco 抹灰 / brick 砖 */
export type FacadeKind = 'siding' | 'stucco' | 'brick'
export const FACADE_KINDS: Record<FacadeKind, string> = { siding: '横纹板材', stucco: '抹灰', brick: '砖墙' }
/**
 * 屋面材料（和屋顶形式无关，只对合适的形式生效）。坡屋顶：kawara 和瓦（J 形桟瓦）/ spanish 西班牙瓦（S 形陶瓦）/ cement 平板瓦 /
 * shingle 沥青瓦 / slate 石板瓦（彩色石棉瓦）/ metal 金属板（立边咬合）；平屋顶：membrane 防水卷材 / gravel 碎石 / green 屋顶绿化。
 */
export type RoofCover = 'kawara' | 'spanish' | 'cement' | 'shingle' | 'slate' | 'metal' | 'membrane' | 'gravel' | 'green'
export const ROOF_COVERS: Record<RoofCover, string> = {
  kawara: '和瓦',
  spanish: '西班牙瓦',
  cement: '平板瓦',
  shingle: '沥青瓦',
  slate: '石板瓦',
  metal: '金属板',
  membrane: '防水卷材',
  gravel: '碎石',
  green: '屋顶绿化',
}

export interface Exterior {
  roof: RoofKind
  roofColor: string
  /** 坡度（升高 / 水平距离），缺省 0.45 */
  pitch?: number
  /** 屋檐出挑（cm，从外墙外皮算），缺省 45 */
  eave?: number
  facade: FacadeKind
  wallColor: string
  /** 窗套、雨棚等的点缀色 */
  trimColor: string
  /** 入口门廊：canopy 雨棚 / porch 带柱子的门廊 / none */
  porch?: PorchKind
  /** 屋面材料；不填 = 素面（旧存档的样子）。和屋顶形式对不上时（平屋顶配瓦等）也按素面搭 */
  roofCover?: RoofCover
}

export type Region = 'jp' | 'cn' | 'west'
export const REGION_LABELS: Record<Region, string> = { jp: '日式', cn: '中式', west: '欧美' }
export const regionOf = (p: Pick<Plan, 'region'>): Region => p.region ?? 'jp'

// 日本マンション常用：1帖 = 1.62㎡
export const JO = 1.62

let idSeq = 0
export function uid(prefix: string) {
  idSeq++
  return `${prefix}${Date.now().toString(36)}${idSeq.toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

// ---------- 几何 ----------

export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y })
export const mul = (a: Vec, k: number): Vec => ({ x: a.x * k, y: a.y * k })
export const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y
export const len = (a: Vec) => Math.hypot(a.x, a.y)
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y)
export const norm = (a: Vec): Vec => {
  const l = len(a) || 1
  return { x: a.x / l, y: a.y / l }
}

export function signedArea(pts: Vec[]) {
  let s = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    s += a.x * b.y - b.x * a.y
  }
  return s / 2
}

export const area = (pts: Vec[]) => Math.abs(signedArea(pts))

export function perimeter(pts: Vec[]) {
  let s = 0
  for (let i = 0; i < pts.length; i++) s += dist(pts[i], pts[(i + 1) % pts.length])
  return s
}

export function centroid(pts: Vec[]): Vec {
  const A = signedArea(pts)
  if (Math.abs(A) < 1e-6) {
    const s = pts.reduce((acc, p) => add(acc, p), { x: 0, y: 0 })
    return mul(s, 1 / pts.length)
  }
  let cx = 0
  let cy = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const f = a.x * b.y - b.x * a.y
    cx += (a.x + b.x) * f
    cy += (a.y + b.y) * f
  }
  return { x: cx / (6 * A), y: cy / (6 * A) }
}

export function pointInPolygon(p: Vec, pts: Vec[]) {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]
    const b = pts[j]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** 两个盒子是否重叠（贴边、1cm 以内的擦边不算） */
export const boxOverlaps = (a: Box, b: Box) => a.x0 < b.x1 - 1 && b.x0 < a.x1 - 1 && a.y0 < b.y1 - 1 && b.y0 < a.y1 - 1

export function boxDist(p: Vec, b: Box) {
  const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1)
  const dy = Math.max(b.y0 - p.y, 0, p.y - b.y1)
  return Math.hypot(dx, dy)
}

export const inBox = (p: Vec, b: Box) => p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1

export function bbox(pts: Vec[]): Box {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const p of pts) {
    x0 = Math.min(x0, p.x)
    y0 = Math.min(y0, p.y)
    x1 = Math.max(x1, p.x)
    y1 = Math.max(y1, p.y)
  }
  return { x0, y0, x1, y1 }
}

/** 房间标签位置：形心在内部就用形心，否则在包围盒中线上找内部最宽处的中点 */
export function labelPoint(pts: Vec[]): Vec {
  const c = centroid(pts)
  if (pointInPolygon(c, pts)) return c
  const b = bbox(pts)
  let best = c
  let bestW = -1
  for (let k = 1; k < 20; k++) {
    const y = b.y0 + ((b.y1 - b.y0) * k) / 20
    const xs: number[] = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]
      const q = pts[(i + 1) % pts.length]
      if (a.y > y !== q.y > y) xs.push(a.x + ((y - a.y) * (q.x - a.x)) / (q.y - a.y))
    }
    xs.sort((m, n) => m - n)
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const w = xs[i + 1] - xs[i]
      if (w > bestW) {
        bestW = w
        best = { x: (xs[i] + xs[i + 1]) / 2, y }
      }
    }
  }
  return best
}

/**
 * 避开障碍物的标签位置：在房间内网格采样，取离墙和障碍盒都最远的点。
 * 用于放了厨房等设备的房间。
 */
export function labelPointAvoiding(pts: Vec[], boxes: Box[]): Vec {
  const base = labelPoint(pts)
  if (!boxes.length) return base
  const b = bbox(pts)
  const obstacleDist = (p: Vec) => Math.min(...boxes.map((q) => boxDist(p, q)))
  const edgeDist = (p: Vec) => {
    let m = Infinity
    for (let i = 0; i < pts.length; i++) m = Math.min(m, projectToSegment(p, pts[i], pts[(i + 1) % pts.length]).d)
    return m
  }
  if (obstacleDist(base) > 40) return base
  let best = base
  let bestScore = -Infinity
  const N = 16
  for (let i = 1; i < N; i++)
    for (let j = 1; j < N; j++) {
      const p = { x: b.x0 + ((b.x1 - b.x0) * i) / N, y: b.y0 + ((b.y1 - b.y0) * j) / N }
      if (!pointInPolygon(p, pts)) continue
      // 文字是横向的，离墙距离加权，避免贴墙
      const score = Math.min(edgeDist(p) * 1.5, obstacleDist(p))
      if (score > bestScore) {
        bestScore = score
        best = p
      }
    }
  return best
}

export interface EdgeInfo {
  a: Vec
  b: Vec
  length: number
  /** 单位方向 a→b */
  dir: Vec
  /** 单位外法线 */
  out: Vec
}

/** s：多边形绕向（+1 / -1），决定外法线朝哪边 */
function edgeWithSign(pts: Vec[], i: number, s: number): EdgeInfo {
  const a = pts[i]
  const b = pts[(i + 1) % pts.length]
  const d = sub(b, a)
  const dir = norm(d)
  return { a, b, length: len(d), dir, out: { x: dir.y * s, y: -dir.x * s } }
}

const windingSign = (pts: Vec[]) => (signedArea(pts) >= 0 ? 1 : -1)

export function edgeInfo(pts: Vec[], i: number): EdgeInfo {
  return edgeWithSign(pts, i, windingSign(pts))
}

/** 一次取出所有边（绕向只算一次；遍历所有边时用它，别逐条调 edgeInfo） */
export function edgesOf(pts: Vec[]): EdgeInfo[] {
  const s = windingSign(pts)
  return pts.map((_, i) => edgeWithSign(pts, i, s))
}

export const isAxisEdge = (e: { dir: Vec }) => Math.abs(e.dir.x) > 0.999 || Math.abs(e.dir.y) > 0.999

/** 点是否在多边形边界上 */
export function onBoundary(pts: Vec[], p: Vec, tol = 1) {
  return edgesOf(pts).some((e) => projectToSegment(p, e.a, e.b).d < tol)
}

/** 门窗的几何：所在房间、所在边、中心点；数据失效时为 null */
export function openingGeom(rooms: Room[], o: Opening) {
  const owner = rooms.find((r) => r.id === o.roomId)
  if (!owner || o.edge >= owner.points.length) return null
  const e = edgeInfo(owner.points, o.edge)
  return { owner, e, center: add(e.a, mul(e.dir, o.offset)) }
}

/** 开在 room 边界上的所有门窗（含邻居挂在共用墙上的） */
export function openingsOn(room: Room, plan: Pick<Plan, 'rooms' | 'openings'>) {
  return plan.openings.flatMap((o) => {
    const g = openingGeom(plan.rooms, o)
    return g && onBoundary(room.points, g.center) ? [{ o, ...g }] : []
  })
}

/** SVG 路径：多边形或折线 */
export const polyPath = (pts: Vec[], closed = true) => 'M' + pts.map((p) => `${p.x},${p.y}`).join('L') + (closed ? 'Z' : '')

/** 点到线段投影：t 为沿线段的距离 */
export function projectToSegment(p: Vec, a: Vec, b: Vec) {
  const d = sub(b, a)
  const L = len(d)
  if (L < 1e-9) return { t: 0, d: dist(p, a), point: a }
  const u = mul(d, 1 / L)
  const t = Math.max(0, Math.min(L, dot(sub(p, a), u)))
  const point = add(a, mul(u, t))
  return { t, d: dist(p, point), point }
}

export function isAxisRect(pts: Vec[]) {
  if (pts.length !== 4) return false
  for (let i = 0; i < 4; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % 4]
    if (Math.abs(a.x - b.x) > 0.01 && Math.abs(a.y - b.y) > 0.01) return false
  }
  return true
}

export function rectPoints(x0: number, y0: number, x1: number, y1: number): Vec[] {
  return [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
}

export function fmtArea(cm2: number) {
  const m2 = cm2 / 10000
  return `${m2.toFixed(2)}㎡`
}

/** 房间面积的常用写法：日式按帖（中文界面写「叠」），中式 / 欧美按平方米 */
export function fmtRoomArea(cm2: number, region?: Plan['region']) {
  return !region || region === 'jp' ? fmtJo(cm2) : fmtArea(cm2)
}

export function fmtJo(cm2: number) {
  // 中文界面写「叠」（帖 / 畳 的中文说法），日文、英文走词典（帖 / jo）
  const n = (cm2 / 10000 / JO).toFixed(1)
  return lang.value === 'zh' ? `${n}叠` : t('{n}帖', { n })
}

export function emptyPlan(): Plan {
  return { version: 1, appliancesAsFurniture: true, cabinetsAsFurniture: true, name: t('未命名户型'), wall: 10, wallOuter: 18, rooms: [], openings: [], fixtures: [], furniture: [] }
}
