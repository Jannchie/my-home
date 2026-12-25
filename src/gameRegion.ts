// 棋牌在各地区的常见程度：一键布置按它挑游戏（Decorator.gamePick）。纯数据，一件件点名；新加棋牌时补到对应的一组里。

export type GameRegion = 'jp' | 'cn' | 'west'
type Weights = Record<GameRegion, number>

/** [各地区的权重（0 = 这个地区基本不出现）, 素材 id]。没列出的按 1 */
export const GAME_REGION: [Weights, string[]][] = [
  [
    { jp: 0, cn: 3, west: 0 },
    [
      'bg-junqi-setup', 'bg-junqi-mid', 'bg-junqi-flip', 'bg-junqi-boxed', 'bg-doushou-start', 'bg-doushou-mid', 'bg-feixing-start', 'bg-feixing-mid',
      'bg-poker-ddz', 'bg-poker-guandan', 'bg-paijiu-wall', 'bg-paijiu-reveal',
    ],
  ],
  [
    { jp: 1, cn: 3, west: 0 },
    ['bg-gomoku-mid', 'bg-gomoku-win'],
  ],
  [
    { jp: 0.5, cn: 3, west: 0 },
    [
      'hg-mj-covered', 'hg-mj-fold', 'hg-mj-fold-closed', 'hg-mj-walls', 'hg-mj-hands', 'int-mahjong-table', 'int-xiangqi', 'int-xiangqi-mid',
      'int-xiangqi-end', 'int-xiangqi-boxed', 'int-mahjong-shuffle', 'int-mahjong-walls', 'int-mahjong-win', 'int-mahjong-case', 'int-mahjong-mat-shuffle',
      'int-mahjong-mat-walls',
    ],
  ],
  [
    { jp: 0.5, cn: 3, west: 0.5 },
    ['int-chinese-checkers', 'int-chinese-checkers-playing', 'int-chinese-checkers-tidy'],
  ],
  [
    { jp: 2, cn: 2, west: 0.3 },
    [
      'hg-go-board', 'hg-go-board-mid', 'hg-go-board-end', 'int-go', 'int-go-empty', 'int-go-opening', 'int-go-counting',
    ],
  ],
  [
    { jp: 3, cn: 0, west: 0 },
    [
      'bg-hanafuda-mat', 'bg-sugoroku', 'bg-sugoroku-rolled', 'int-shogi', 'int-hanafuda', 'int-karuta', 'int-shogi-mid', 'int-shogi-tsume',
      'int-shogi-boxed', 'int-hanafuda-boxed', 'int-hanafuda-stack', 'int-hanafuda-dealing', 'int-karuta-boxed', 'int-karuta-stack',
    ],
  ],
  [
    { jp: 3, cn: 1, west: 0.5 },
    ['int-reversi', 'int-reversi-opening', 'int-reversi-full', 'int-reversi-boxed'],
  ],
  [
    { jp: 0.3, cn: 0.3, west: 3 },
    [
      'bg-checkers-start', 'bg-checkers-mid', 'bg-property', 'bg-property-boxed', 'bg-words', 'bg-words-boxed', 'bg-chip-case', 'bg-chip-case-closed',
      'bg-holdem', 'bg-dominoes', 'int-bg-hex', 'int-bg-train', 'int-bg-loop', 'int-bg-mystery', 'int-backgammon', 'int-backgammon-opening',
      'int-backgammon-closed',
    ],
  ],
  [
    { jp: 0.5, cn: 0.8, west: 3 },
    [
      'int-chess', 'int-chess-opening', 'int-chess-boxed', 'int-chess-folded', 'int-chess-endgame', 'int-chess-study', 'int-chess-messy',
    ],
  ],
  [
    { jp: 1, cn: 0.5, west: 2 },
    ['bg-dice-rpg'],
  ],
  [
    { jp: 1, cn: 1.5, west: 1.5 },
    [
      'int-poker', 'int-card-game', 'int-uno-cards', 'int-poker-boxed', 'int-poker-deck', 'int-poker-dealing', 'int-uno-boxed', 'int-uno-dealing',
    ],
  ],
]

const WEIGHTS = new Map(GAME_REGION.flatMap(([w, ids]) => ids.map((id) => [id, w] as const)))

/** 某件棋牌素材在地区里的权重 */
export const gameWeight = (id: string, region: GameRegion) => WEIGHTS.get(id)?.[region] ?? 1
