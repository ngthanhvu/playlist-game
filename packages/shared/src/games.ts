import type { BaiCaoMove, BaiCaoView, BauCuaMove, BauCuaView, CaNguaMove, CaNguaView, CoTuongMove, CoTuongView, CaroMove, CaroView, LiengMove, LiengView, LotoMove, LotoView, OAnQuanMove, OAnQuanView, PokerMove, PokerView, TienLenMove, TienLenView, UnoMove, UnoView, XiDachMove, XiDachView } from '@game/core'

export interface GameOption {
  key: string
  label: string
  default: boolean
}

export interface GameInfo {
  name: string
  minPlayers: number
  maxPlayers: number
  /** Đơn vị của điểm cộng dồn. */
  unit: string
  /** Số chip mỗi người khi bắt đầu, và khi được cấp lại sau khi hết. 0 với game tính điểm. */
  startingBank: number
  options: GameOption[]
}

export const GAMES = {
  tienlen: { name: 'Tiến lên', minPlayers: 2, maxPlayers: 4, unit: 'điểm', startingBank: 0, options: [] },
  uno: {
    name: 'UNO', minPlayers: 2, maxPlayers: 10, unit: 'ván', startingBank: 0,
    options: [
      { key: 'stack', label: 'Cộng dồn +2 và +4', default: true },
      { key: 'challenge', label: 'Được thách lá +4', default: false },
    ],
  },
  xidach: {
    name: 'Xì dách', minPlayers: 2, maxPlayers: 7, unit: 'chip', startingBank: 1000,
    options: [{ key: 'bonus', label: 'Xì bàng ăn ba, xì dách và ngũ linh ăn đôi', default: false }],
  },
  baicao: { name: 'Bài cào', minPlayers: 2, maxPlayers: 10, unit: 'chip', startingBank: 1000, options: [] },
  lieng: {
    name: 'Liêng', minPlayers: 2, maxPlayers: 10, unit: 'chip', startingBank: 1000,
    options: [{ key: 'suits', label: 'Bằng nhau thì so lá lớn nhất, rồi tới chất', default: false }],
  },
  poker: { name: 'Poker', minPlayers: 2, maxPlayers: 9, unit: 'chip', startingBank: 1000, options: [] },
  baucua: { name: 'Bầu cua', minPlayers: 2, maxPlayers: 10, unit: 'chip', startingBank: 1000, options: [] },
  loto: {
    name: 'Lô tô', minPlayers: 2, maxPlayers: 10, unit: 'ván', startingBank: 0,
    options: [
      { key: 'auto', label: 'Máy dò số giúp, chỉ cần hô kinh', default: false },
      { key: 'fast', label: 'Kêu số nhanh, 3 giây một số', default: false },
    ],
  },
  cangua: { name: 'Cờ cá ngựa', minPlayers: 2, maxPlayers: 4, unit: 'ván', startingBank: 0, options: [] },
  cotuong: { name: 'Cờ tướng', minPlayers: 2, maxPlayers: 2, unit: 'ván', startingBank: 0, options: [] },
  caro: {
    name: 'Ca rô', minPlayers: 2, maxPlayers: 2, unit: 'ván', startingBank: 0,
    options: [{ key: 'blocked', label: 'Chặn hai đầu thì không thắng', default: true }],
  },
  oanquan: {
    name: 'Ô ăn quan', minPlayers: 2, maxPlayers: 2, unit: 'ván', startingBank: 0,
    options: [{ key: 'young', label: 'Không được ăn quan non (dưới 5 dân)', default: true }],
  },
} satisfies Record<string, GameInfo>

export type GameId = keyof typeof GAMES
export const GAME_IDS = Object.keys(GAMES) as GameId[]
export const gameInfo = (id: GameId): GameInfo => GAMES[id]

export interface GameMoves {
  tienlen: TienLenMove
  uno: UnoMove
  xidach: XiDachMove
  baicao: BaiCaoMove
  lieng: LiengMove
  poker: PokerMove
  baucua: BauCuaMove
  loto: LotoMove
  cangua: CaNguaMove
  cotuong: CoTuongMove
  caro: CaroMove
  oanquan: OAnQuanMove
}
export interface GameViews {
  tienlen: TienLenView
  uno: UnoView
  xidach: XiDachView
  baicao: BaiCaoView
  lieng: LiengView
  poker: PokerView
  baucua: BauCuaView
  loto: LotoView
  cangua: CaNguaView
  cotuong: CoTuongView
  caro: CaroView
  oanquan: OAnQuanView
}

/** View của một game, kèm tên game để phân biệt. */
export type AnyGameView = { [K in GameId]: { game: K; view: GameViews[K] } }[GameId]
