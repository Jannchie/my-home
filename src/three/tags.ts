// 素材语义标签：业务规则（一键布置、检查清单、兴趣、工位、摄像头、灯光、绿植…）按标签判断「这是什么、能放哪」，
// 名字只用于显示。改名、翻译不会改变布置结果。
//
// 词表是受控的（Tag 联合类型，写错编译报错）：
//   功能       这件东西是什么：细分（bed、desk、kettle、towel、plant…，业务规则按它们查）+ 粗分类（decor、food、tool…），每件素材至少一个
//   属性       for-kids、diatomite…
//   摆放       能放在哪 / 怎么摆（high-ok 可放 >140cm 高处、bed-ok 可放床上、shelf-only 只放柜架、fridge-door 可贴冰箱门、set-piece 成套专用…）
//   兴趣       hobby:<InterestId>：和 household.ts 的兴趣对应（落地 / 摆件 / 壁挂按素材本身的形态区分）
//
// 标签来源：已有素材的标签表 src/three/tagTable.ts（手工维护的数据，直接改）与 def.tags 合并。
// 新素材直接在 def 里写 tags；test/tags.spec.ts 会检查每件素材都有功能标签、只用词表里的值，
// 以及业务代码里没有按名字 / id 子串判断类别的正则（选择器只允许锚定在 id 开头的正则，用来点名具体素材或成套系列）。

import type { AssetMeta } from './assetMeta'
import type { InterestId } from '../household'

/** 功能：家具 */
export const FURNITURE_TAGS = [
  'bed', // 床（含儿童床、婴儿床）
  'bedding', // 地铺被褥（布団）
  'crib', // 婴儿床
  'kid-bed', // 儿童床
  'loft', // 阁楼床 / 上床下桌
  'sofa',
  'armchair', // 单人沙发、阅读椅、摇椅、躺椅
  'chair', // 椅子
  'seat', // 坐具（椅、凳）
  'stool',
  'floor-cushion', // 坐垫、座椅（和室）
  'dining-seat', // 餐桌边的坐具（餐椅、餐凳、卡座）
  'dining-chair', // 餐椅
  'bar-stool', // 吧凳、吧椅
  'floor-chair', // 座椅子（和室无腿椅）
  'office-chair',
  'ergonomic-chair',
  'gaming-chair',
  'desk', // 能放电脑的书桌 / 工作台
  'workbench', // 工作台（含园艺台、焊接台）
  'table', // 桌类（名字里是桌 / desk 的有台面的东西）
  'gaming-desk', // 适合当电竞桌的宽桌
  'duo-desk', // 双人并排桌
  'dining-table',
  'low-table', // 被炉、矮桌
  'coffee-table', // 茶几、边几
  'nightstand',
  'bookshelf',
  'record-shelf', // 唱片架、CD 架
  'shelving', // 带层板的柜架（书架、展示柜、收纳柜、搁架）
  'display-cabinet', // 展示柜
  'curio-cabinet', // 陈列柜、博古架
  'wardrobe',
  'dresser', // 斗柜、箪笥
  'clothes-rail', // 落地挂衣架
  'coat-rack', // 衣帽架
  'storage-cabinet', // 收纳柜、抽屉柜
  'cabinet', // 柜、架（泛指）
  'shoe-storage',
  'pantry', // 食品柜（パントリー収納）
  'washer-rack', // 洗衣机上方置物架
  'open-rack', // 开放式钢架（リネン庫）
  'tv-stand',
  'garment-rail', // 带挂杆的挂衣架（会挂一排衣服）
  'kimono-rack', // 衣桁
  'towel-rail', // 毛巾杆 / 毛巾架（有挂钩层）
  'towel-bar', // 壁挂毛巾杆
  'mirror',
  'floor-mirror',
  'umbrella-stand',
  'laundry-stand', // 晾衣架
  'hamper', // 脏衣篓
  'laundry-basket', // 洗衣篮
  'bath-corner-shelf', // 浴室转角架
  'bath-wall-shelf', // 浴室壁挂置物架
  'cat-tower',
  'pet-bowl', // 宠物食碗（预览时宠物会去吃饭）
  'litter-box',
  'aquarium',
  'luggage',
  'music-stand',
  'guitar',
  'piano',
  'drums',
  'e-keyboard', // 电子琴
  'weights', // 哑铃、壶铃、杠铃
  'yoga', // 瑜伽 / 普拉提用品
  'cardio', // 跑步机、动感单车、划船机
  'strength', // 卧推凳、深蹲架、哑铃架
  'yoga-mat',
  'play-mat',
  'bath-mat',
  'bath-stool',
  'bath-pail', // 洗面桶 / 風呂桶
  'projector-screen',
] as const

/** 功能：电器、数码 */
export const DEVICE_TAGS = [
  'aircon',
  'intercom', // 可视对讲室内机、门铃室内机
  'control-panel', // 墙上的热水器 / 浴室遥控面板
  'light-switch', // 墙上的灯开关
  'tv',
  'hifi',
  'pc', // 台式主机
  'aio-pc', // 一体机、复古电脑
  'monitor',
  'keyboard',
  'mouse',
  'headset', // 耳机、耳麦
  'laptop',
  'game-console',
  'video-game',
  'rice-cooker',
  'kettle',
  'electric-kettle', // 电水壶、电热水瓶（检查清单「电水壶」、厨房台面）
  'microwave',
  'steam-oven', // 蒸烤箱（和微波炉合算同类数量）
  'toaster',
  'coffee-maker',
  'air-fryer',
  'pressure-cooker',
  'blender',
  'stand-mixer',
  'vacuum',
  'router',
  'nas',
  'humidifier',
  'purifier',
  'dehumidifier',
  'hair-dryer',
  'body-scale', // 体重秤
  'camera',
  'lens',
  'webcam',
  'mic',
  'stream-gear',
  'audio-gear',
  'tablet',
  'microscope',
  'electronics-tool', // 电子手工工具（示波器、烙铁、开发板）
] as const

/** 功能：灯、绿植 */
export const LIGHT_PLANT_TAGS = [
  'light', // 会发光的灯具（灯光模块据此加光源）
  'floor-lamp',
  'wall-lamp',
  'ceiling-light', // 吸顶灯、吊灯（房间主灯）
  'lamp', // 灯（检查清单「照明」）
  'desk-lamp',
  'table-lamp',
  'plant', // 绿植（贴墙时枝叶弯曲）
  'planter', // 花箱
] as const

/** 功能：厨房、餐具 */
export const KITCHEN_TAGS = ['cutting-board', 'knife-block', 'dish-rack', 'spice', 'oil-bottle', 'paper-towel', 'coffee-gear', 'tea-set', 'fruit-bowl', 'cup', 'mug', 'coffee-cup', 'teacup'] as const

/** 功能：卫浴、洗衣、洗护 */
export const HYGIENE_TAGS = [
  'toothbrush',
  'oral-care',
  'hand-soap',
  'skincare',
  'cosmetics',
  'perfume',
  'makeup-mirror',
  'shampoo',
  'conditioner', // 护发素
  'body-soap',
  'toilet-paper',
  'toilet-brush',
  'sanitary-bin',
  'plunger', // 马桶搋子
  'sanitary', // 生理用品（卫生巾、护垫）
  'air-freshener',
  'towel',
  'detergent',
  'softener',
  'laundry-supply',
  'wet-supply', // 卫浴、洗衣用品（不进客厅的柜格）
] as const

/** 功能：其他日用、收藏、玩具 */
export const ITEM_TAGS = [
  'shoe',
  'book',
  'manga',
  'magazine',
  'pen', // 笔、笔筒、笔袋
  'storage-box', // 收纳箱 / 盒 / 篮
  'tabletop-game', // 桌游、棋、牌（含盒装）
  'line-dry', // 晾衣架上可以晾的日常衣物
  'plush',
  'figure',
  'acrylic-stand',
  'gacha',
  'toy',
  'clock',
  'vase',
  'key-tray',
  'trash-bin',
  'wall-art',
  'music-accessory', // 节拍器、乐谱
  'record', // 唱片、唱片机
  'home-theater', // 投影仪、播放机、碟片、爆米花机
  'water-bottle',
  'hat',
  'bag', // 包（挎包、手提包、双肩包）
  'trophy', // 奖杯
  'coin', // 硬币收藏
  'stamp', // 邮票收藏
  'mineral', // 矿石、化石、水晶标本
  'dog', // 狗用品（宠物分类）
  'cat', // 猫用品（宠物分类）
] as const

/**
 * 功能：粗分类。保证每件素材至少有一个「这是什么」；业务规则需要更细的判断时用上面的细分标签。
 */
export const COARSE_TAGS = [
  'rug', // 地毯、地垫、脚垫
  'audio', // 音响、收音机、播放器
  'home-camera', // 家用摄像头（宠物 / 安防 / 婴儿监视器 / 门铃）
  'robot',
  'drone',
  'model', // 模型（飞机、火车、高达）
  'puzzle', // 益智玩具、魔方、拼图
  'clothing',
  'stationery', // 文具、便签、日历、白板
  'office-machine', // 打印机、扫描仪、碎纸机
  'electronics', // 手机、移动电源、遥控器、数码小件
  'fan',
  'heater',
  'fridge',
  'washer', // 洗衣机
  'dryer', // 干衣机
  'appliance', // 其他家电
  'cleaning', // 清洁用品、资源回收
  'hook-rack', // 洞洞板、挂钩排、挂架
  'shopping-bag',
  'food',
  'drink',
  'tableware', // 餐具、餐垫、酒器
  'cookware', // 锅、炉、厨房小电器
  'kitchenware', // 其他厨房用品
  'personal-care', // 纸巾、湿巾、药、指甲剪
  'sundries', // 日用杂货（蚊香、钥匙、遥控器、线香…）
  'tool', // 工具
  'garden-tool',
  'pet-supply',
  'instrument', // 乐器
  'sports-gear', // 运动 / 健身用品
  'outdoor-gear', // 登山露营用品
  'fishing-gear',
  'craft-tool', // 手作工具（缝纫、刺绣、水彩、3D 打印）
  'science-kit', // 望远镜、显微镜、地球仪、化学烧瓶
  'decor', // 装饰、节日摆设、挂画
  'curtain',
  'partition', // 屏风、隔断
  'platform', // 小上がり等地台
  'vanity', // 梳妆台
  'counter', // 中岛、吧台
] as const

/** 属性 */
export const ATTR_TAGS = [
  'for-kids', // 儿童用
  'for-baby', // 婴儿专用（围栏、学步车、推车、床铃…）：家里有婴儿才摆
  'for-guests', // 待客用（客床垫、充气床垫、行李架）：摆在没人住的客房、书房
  'diatomite', // 硅藻土 / 石材（地垫）
  'fixture', // 设备（只在 3D 里代替平面图设备）
  'leafy', // 带枝叶（插花、盆景、圣诞树、花环、发芽的菜苗…）：派生风格配色时叶绿保持原样（绿植 plant 本来就算）
  'own-colors', // 配色就是东西本身的颜色（爆米花、果盘、蔬果篮…）：不派生风格配色
  'no-swap', // 用途专门的家具（护理床边桌、工作车…）：换造型时不顶替别的家具，也不被顶替
  'no-stow', // 平平一张（餐垫、杯垫）：收纳时不往柜子里收
] as const

/** 摆放能力 / 约束 */
export const PLACEMENT_TAGS = [
  'high-ok', // 可以放到 140cm 以上的高处（书柜顶、吊柜）
  'bed-ok', // 可以随手放床上（一两本在看的书、单本漫画、玩偶、手机平板、耳机、叠好的衣物毛巾；整套书、书堆、收藏摆件、挂着的形态都不算）
  'shelf-only', // 只放柜架层板（书架、唱片架、展示柜…）：漫画全套这类成排的整套，不随手摆到床、桌、茶几上
  'multi-ok', // 同款可以摆很多个（不受「同款每间一个」限制）
  'kitchen-shelf-ok', // 适合厨房墙上搁板
  'toilet-shelf-ok', // 适合马桶上方搁板
  'pantry-ok', // 能久放、收进食品柜（罐头、调味料、米、干货、瓶装饮料、零食；做好的饭菜、水果不算）
  'potting-bench-ok', // 摆在园艺工作台上（小花盆、育苗盘、香草苗、园艺手套、小铲子、培养土…）
  'fridge-door', // 可以贴冰箱门（冰箱贴、便签、照片）
  'curio-ok', // 适合多宝格（瓷器、茶具、盆景、奇石…）
  'collectible', // 收藏品（展示柜里摆的）
  'open-shelf', // 开放格子柜架：一键布置会保证每一格都放东西
  'curio-shelf', // 多宝格类柜架
  'collection-shelf', // 展示 / 收藏类柜架
  // 自然位置：一键布置在这类地方有空墙时，从带这个标签的素材里挑一两件补上（decorate.ts 的 SPOTS，含概率和全屋上限）
  'spot-kitchen', // 厨房、LDK 的灶台附近（洗碗机、垃圾分类柜、米柜、学习塔…）
  'spot-dining', // 餐厅、LDK（咖啡柜、酒水柜）
  'spot-entry', // 玄关（挂衣墙板、收件柜、烘鞋机）
  'spot-laundry', // 洗面所（家政水槽柜、分类洗衣车、烫衣板柜）
  'spot-tub', // 横跨浴缸摆（浴缸置物架）
  'spot-shower', // 淋浴旁（折叠淋浴凳、浴室木地台）
  'spot-basin', // 洗面台旁（吹风机架、滚筒毛巾架、泡脚桶）
  'spot-utility', // 收纳间、宽走廊（清洁工具柜、药品柜）
  'spot-patio', // 大阳台、露台、庭院（秋千椅、户外躺床、种植架）
  'spot-living', // 客厅（单椅、错格书架、宠物家具）
  'spot-play', // 孩子的房间、游戏室、大客厅（沙水桌、木偶剧场）
  'spot-bedroom', // 大人的卧室（衣物护理柜、梳妆书桌、移动屏）
  'spot-workroom', // 兴趣房、书房、健身房（裁剪台、纺车、普拉提床）
  'spot-shelf', // 客厅、书房、卧室的台面和层板（小摆件）
  'spot-counter', // 厨房台面（真空封口机、气泡水机）
  'spot-table', // 餐桌正中的成组菜（铜锅、海鲜饭、塔吉锅、茶炊）：全屋最多一件
  // 布置规则按它挑素材的细分用途（挂哪、和谁配套、给谁用）
  'under-stair-ok', // 放得进楼梯下敞开的储物角（矮柜、收纳箱、立着的行李箱）
  'closet-ok', // 放在挂衣杆下、枕棚上的收纳箱 / 抽屉柜
  'closet-pipe', // 收纳间里带枕棚的挂衣杆
  'open-shoe-rack', // 开放的矮鞋架，每层会摆上常穿的鞋
  'mens-shoe', // 男款鞋
  'womens-shoe', // 女款鞋
  'kids-shoe', // 儿童鞋
  'outerwear', // 出门穿的：挂在衣帽架、挂钩排上
  'kimono', // 和服（挂在衣桁上）
  'lingerie-chest', // 窄高的内衣柜
  'over-bar', // 对折搭在横杆上的毛巾（晾衣架、毛巾杆）；挂在挂钩上的不算
  'bath-towel', // 浴巾：挂得下 46 宽以上的杆
  'face-towel', // 面巾
  'hand-towel', // 擦手巾
  'towel-hook', // 壁挂的毛巾挂钩、毛巾环
  'tub-lid', // 浴缸盖：盖着的（form closed）按浴缸尺寸换规格
  'grocery-bag', // 超市 / 便利店的袋子，攒着挂在厨房
  'watering-can', // 浇水壶
  'counter-stool', // 座面 75 左右、配中岛 / 吧台的高凳
  'vanity-stool', // 配梳妆台的小凳
  'side-stool', // 牌桌边添座的方凳、圆凳、鼓凳
  'patio-chair', // 阳台上放得下的小椅子
  'toy-storage', // 玩具架、玩具箱
  'book-sling', // 封面朝外的绘本架
  'carton', // 摞着的纸箱
  'big-desk', // 书房优先挑的大书桌
  'for-designer', // 设计 / 摄影偏好的显示器（大屏、铝合金）
  'for-coder', // 程序员偏好的显示器（窄边框、升降、支臂）
  'gaming-gear', // 电竞款的主机、显示器、键盘、鼠标、耳机架
  'pc-entry', // 数码爱好入门的主机（迷你、朴素中塔）
  'pc-highend', // 高端主机（RGB 中塔、全塔）
  'mech-keyboard', // 机械键盘
  'gaming-monitor', // 玩家单买的显示器（曲面、带鱼屏）
  'gaming-headset', // 游戏耳麦
  'desk-pad', // 铺满键盘和鼠标下面的大桌垫
  'open-laptop', // 打开着用的笔记本（合着的不算）
  'mini-pc', // 放在桌上的迷你主机（算台式主机）
  'sticky-note', // 贴在屏幕边、墙上的便签
  'desk-note', // 放在桌上的便签本 / 便签盒
  'camera-case', // 只放相机和镜头的展示柜、防潮柜
  'camera-body', // 能摆进相机柜的机身
  'game-table', // 落地的牌桌、棋桌、台球桌：按用途摆，不和别的桌子互换造型
  'mahjong-table', // 自动麻将桌（牌做在模型里）
  'mahjong-table-bare', // 手积 / 折叠麻将桌：牌另摆
  'mahjong-tiles', // 不带垫的牌墙、牌局（放绒面桌）
  'mahjong-mat', // 带垫的牌局（放普通桌）
  'card-set', // 一副牌、一盒小牌戏（棋牌入门）
  'board-set', // 摆在桌上的棋（各国棋类）
  'card-match', // 铺开的一桌牌局
  'party-game', // 盒装 / 铺开的桌游
  'game-gear', // 桌游配件（筹码、计分本、骰盘）
  'go-board', // 围棋盘
  'xiangqi', // 中国象棋
  'chess', // 国际象棋
  'cn-board', // 军旗、五子棋、斗兽棋、跳棋
  'cn-poker', // 斗地主、掼蛋的牌局
  'west-board', // 西洋跳棋、双陆棋
  'game-in-play', // 摊开在桌上、正玩到一半的一局
  'medal', // 奖牌、奖牌架
  'award-cert', // 奖状（壁挂）
  'diploma', // 毕业证书：壁挂的，和收在夹 / 筒 / 盒里的
  'trophy-case', // 摆奖杯的落地展示柜
  'walking-pet', // 会走动的宠物本体
  'doorbell', // 装在大门外的门铃
  'wall-decor', // 代替画挂在空墙上的饰架（多宝格、盘子架、壁炉饰架）
  'set-piece', // 成套摆放专用的部件（双人桌、棋罐、相机柜），通用查询不返回
  'retired', // 停用的旧素材：只为读旧存档保留（摆着的照常显示、能编辑），素材库不列；同时带 set-piece，一键布置不用
] as const

/** 「这是什么」类标签（每件素材至少要有一个） */
export const FUNCTION_TAGS = [...FURNITURE_TAGS, ...DEVICE_TAGS, ...LIGHT_PLANT_TAGS, ...KITCHEN_TAGS, ...HYGIENE_TAGS, ...ITEM_TAGS, ...COARSE_TAGS] as const

type FixedTag =
  | (typeof FURNITURE_TAGS)[number]
  | (typeof DEVICE_TAGS)[number]
  | (typeof LIGHT_PLANT_TAGS)[number]
  | (typeof KITCHEN_TAGS)[number]
  | (typeof HYGIENE_TAGS)[number]
  | (typeof ITEM_TAGS)[number]
  | (typeof COARSE_TAGS)[number]
  | (typeof ATTR_TAGS)[number]
  | (typeof PLACEMENT_TAGS)[number]

export type Tag = FixedTag | `hobby:${InterestId}`

/** 固定词表（不含 hobby: 这类带参数的） */
export const FIXED_TAGS: readonly string[] = [...FUNCTION_TAGS, ...ATTR_TAGS, ...PLACEMENT_TAGS]

/** 有没有其中任一标签 */
export function hasTag(d: Pick<AssetMeta, 'tags'> | undefined | null, ...ts: Tag[]): boolean {
  const own = d?.tags
  if (!own) return false
  for (const t of ts) if (own.includes(t)) return true
  return false
}

/** 挪开就行的坐具：摆在柜门、抽屉前面不算挡着 */
export const isMovableSeat = (d: Pick<AssetMeta, 'tags'> | undefined | null) => hasTag(d, 'chair', 'stool', 'seat', 'floor-cushion')

/** 全部标签都有 */
export function hasAllTags(d: Pick<AssetMeta, 'tags'> | undefined | null, ...ts: Tag[]): boolean {
  const own = d?.tags
  return !!own && ts.every((t) => own.includes(t))
}

// ---------- 用途判断（各处共用，别在调用方另写一套标签清单） ----------

/** 台式主机：机箱、迷你主机 */
export function isTower(d: Pick<AssetMeta, 'tags' | 'type'> | undefined | null): boolean {
  return !!d && (d.type === 'pc' || hasTag(d, 'mini-pc'))
}

/**
 * 现在就能睡的床：床、地铺，收起来 / 合起来的形态（折叠床收起、沙发床合着）不算。
 * 婴儿床、高架床也算床（检查清单按人头数床）；只给大人睡的地方另外排除 crib / loft
 */
export function isSleepable(d: Pick<AssetMeta, 'tags' | 'form'> | undefined | null): boolean {
  return !!d && hasTag(d, 'bed', 'bedding') && d.form !== 'closed' && d.form !== 'folded'
}

/**
 * 人能坐上去的家具：椅子、凳子、沙发、卡座（挂墙件、小摆件不算）。
 * 地上的坐垫 / 座椅子另有 floor-cushion / floor-chair，要不要算由调用方决定
 */
export function canSitOn(d: Pick<AssetMeta, 'tags' | 'mount' | 'prop'> | undefined | null): boolean {
  return !!d && !d.mount && !d.prop && hasTag(d, 'seat', 'sofa', 'armchair', 'dining-seat')
}

/** 点名一件素材：'#' + id（指定就要这一件时用；能用标签说清楚「哪一类」的用标签） */
export type IdRef = `#${string}`
export const isIdRef = (s: string): s is IdRef => s.startsWith('#')

/**
 * 素材选择器：一个标签、点名的一件（'#id'）、锚定在 id 开头的正则（只匹配 id，用于成套摆放的专用系列），
 * 或者它们混在一个数组里（并集）。名字不参与匹配。
 */
type SelItem = Tag | IdRef | RegExp
export type Sel = SelItem | readonly SelItem[]

export function matchSel(d: AssetMeta, sel: Sel): boolean {
  if (typeof sel === 'string') return isIdRef(sel) ? d.id === sel.slice(1) : hasTag(d, sel)
  if (sel instanceof RegExp) return sel.test(d.id)
  return sel.some((s) => matchSel(d, s))
}

/** 选择器的缓存键 */
export function selKey(sel: Sel): string | null {
  const one = (s: SelItem) => (typeof s === 'string' ? s : s.global || s.sticky ? null : `/${s.source}/${s.flags}`)
  if (typeof sel === 'string' || sel instanceof RegExp) return one(sel)
  const ks = sel.map(one)
  return ks.includes(null) ? null : ks.join('|')
}
