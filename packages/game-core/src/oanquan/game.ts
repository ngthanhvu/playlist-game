import { IllegalMoveError, type Game } from '../game'

/**
 * Bàn là một vòng 12 ô: 0–4 của ghế 0, 5 là ô quan, 6–10 của ghế 1, 11 là ô quan còn lại.
 * Xoay bàn 6 ô là ra góc nhìn của người kia.
 */
export const OAQ_CELLS = 12
export const OAQ_SIDE = 5
export const QUAN_POINTS = 10
/** Ô quan có ít dân hơn chừng này là quan non. */
export const QUAN_RIPE = 5
/** Ván kéo quá dài thì dừng lại tính điểm. */
export const OAQ_MAX_MOVES = 60
/** Chặn trường hợp rải vòng mãi không dừng. */
const MAX_RELAYS = 200

export const isQuanCell = (cell: number) => cell === 5 || cell === 11
export const ownerOf = (cell: number) => (isQuanCell(cell) ? null : cell < 5 ? 0 : 1)
const step = (cell: number, dir: number) => (cell + dir + OAQ_CELLS) % OAQ_CELLS

export interface OAnQuanBoard {
  /** Số dân trong từng ô. */
  dan: number[]
  /** Ô nào còn quân quan. */
  quan: boolean[]
}

export interface OAnQuanMove {
  type: 'sow'
  cell: number
  /** 1 là rải sang phải của người đánh, −1 là sang trái. */
  dir: 1 | -1
}

export type OAnQuanStep =
  | { type: 'take'; cell: number }
  | { type: 'drop'; cell: number }
  | { type: 'capture'; cell: number; points: number }

/** Nước vừa đi, kèm bàn cờ trước đó để client chiếu lại từng bước. */
export interface OAnQuanLast {
  player: number
  cell: number
  dir: 1 | -1
  before: OAnQuanBoard
  /** Điểm của hai người trước nước này. */
  scoreBefore: number[]
  /** Người phải bỏ 5 dân ra rải lại vì hết dân, sau nước này. */
  refilled: number | null
}

export interface OAnQuanState extends OAnQuanBoard {
  /** Không được ăn quan non. */
  young: boolean
  first: number
  turn: number
  /** Số nước đã đi. */
  count: number
  /** Điểm đã ăn; âm là đang nợ dân. */
  captured: number[]
  over: boolean
  last: OAnQuanLast | null
}

export interface OAnQuanView extends Omit<OAnQuanState, 'turn' | 'over'> {
  you: number
  /** Null khi hết ván. */
  turn: number | null
  /** `winner` null là hòa. */
  result: { winner: number | null; scores: number[] } | null
}

export const cellPoints = ({ dan, quan }: OAnQuanBoard, cell: number) => dan[cell]! + (quan[cell] ? QUAN_POINTS : 0)

/** Rải quân từ một ô: trả về bàn mới, điểm ăn được và từng bước đã xảy ra. */
export function sow(board: OAnQuanBoard, cell: number, dir: 1 | -1, young: boolean) {
  const dan = [...board.dan]
  const quan = [...board.quan]
  const steps: OAnQuanStep[] = []
  let gained = 0
  const empty = (at: number) => dan[at] === 0 && !quan[at]

  let at = cell
  for (let relay = 0; relay < MAX_RELAYS; relay++) {
    let stones = dan[at]!
    dan[at] = 0
    steps.push({ type: 'take', cell: at })
    for (; stones > 0; stones--) {
      at = step(at, dir)
      dan[at]!++
      steps.push({ type: 'drop', cell: at })
    }
    let next = step(at, dir)
    if (empty(next)) {
      // Cách một ô trống thì ăn ô kế tiếp, cứ thế ăn liền.
      while (empty(next)) {
        const target = step(next, dir)
        if (empty(target) || (young && quan[target] && dan[target]! < QUAN_RIPE)) break
        const points = cellPoints({ dan, quan }, target)
        dan[target] = 0
        quan[target] = false
        gained += points
        steps.push({ type: 'capture', cell: target, points })
        next = step(target, dir)
      }
      break
    }
    if (isQuanCell(next)) break
    at = next
  }
  return { board: { dan, quan }, gained, steps }
}

const STEP_MS = { take: 260, drop: 170, capture: 560 }
const MAX_SOW_MS = 7000
/** Thời gian chiếu từng bước; nước quá dài thì chiếu nhanh lên cho vừa. */
export function sowTiming(steps: readonly OAnQuanStep[]) {
  const raw = steps.reduce((sum, { type }) => sum + STEP_MS[type], 0)
  const scale = Math.min(1, MAX_SOW_MS / raw)
  return { total: raw * scale, of: (one: OAnQuanStep) => STEP_MS[one.type] * scale }
}

const side = (player: number) => Array.from({ length: OAQ_SIDE }, (_, i) => player * 6 + i)
const winnerOf = ({ captured: [a, b] }: OAnQuanState) => (a === b ? null : a! > b! ? 0 : 1)
const scoresOf = (state: OAnQuanState) => [0, 1].map((seat) => (state.over && winnerOf(state) === seat ? 1 : 0))

export const oAnQuan = {
  id: 'oanquan',
  minPlayers: 2,
  maxPlayers: 2,

  setup({ players, lead, options }): OAnQuanState {
    if (players !== 2) throw new Error('Ô ăn quan chỉ chơi 2 người')
    const cells = Array.from({ length: OAQ_CELLS }, (_, cell) => cell)
    return {
      dan: cells.map((cell) => (isQuanCell(cell) ? 0 : 5)),
      quan: cells.map(isQuanCell),
      young: options?.young ?? true,
      first: lead ?? 0,
      turn: lead ?? 0,
      count: 0,
      captured: [0, 0],
      over: false,
      last: null,
    }
  },

  activePlayers: (state) => (state.over ? [] : [state.turn]),

  legalMoves(state, player): OAnQuanMove[] {
    if (state.over || state.turn !== player) return []
    return side(player).flatMap((cell) =>
      state.dan[cell]! > 0 ? ([1, -1] as const).map((dir) => ({ type: 'sow' as const, cell, dir })) : [],
    )
  },

  applyMove(state, player, { cell, dir }): OAnQuanState {
    if (state.over) throw new IllegalMoveError('Ván đã kết thúc')
    if (state.turn !== player) throw new IllegalMoveError('Chưa tới lượt bạn')
    if (ownerOf(cell) !== player || !side(player).includes(cell)) throw new IllegalMoveError('Chỉ được rải ô dân bên mình')
    if (state.dan[cell] === 0) throw new IllegalMoveError('Ô này hết dân rồi')

    const before = { dan: state.dan, quan: state.quan }
    const { board, gained } = sow(before, cell, dir, state.young)
    const captured = state.captured.map((points, seat) => points + (seat === player ? gained : 0))
    const { dan, quan } = board
    const last: OAnQuanLast = { player, cell, dir, before, scoreBefore: state.captured, refilled: null }
    const next = 1 - player
    const count = state.count + 1

    // Hết quan, tàn dân: ai có dân bên mình thì thu về.
    const over = [5, 11].every((at) => dan[at] === 0 && !quan[at]) || count >= OAQ_MAX_MOVES
    if (over) {
      for (const seat of [0, 1]) for (const at of side(seat)) {
        captured[seat]! += dan[at]!
        dan[at] = 0
      }
    } else if (side(next).every((at) => dan[at] === 0)) {
      // Hết dân bên mình thì bỏ 5 dân đã ăn ra rải, thiếu thì nợ.
      for (const at of side(next)) dan[at] = 1
      captured[next]! -= OAQ_SIDE
      last.refilled = next
    }
    return { ...state, dan, quan, captured, count, over, turn: next, last }
  },

  viewFor({ over, turn, ...state }, player): OAnQuanView {
    const full = { ...state, over, turn }
    return {
      ...state,
      you: player,
      turn: over ? null : turn,
      result: over ? { winner: winnerOf(full), scores: scoresOf(full) } : null,
    }
  },

  isOver: (state) => state.over,
  scores: scoresOf,
  // Hai người thay phiên nhau đi trước.
  carry: (state) => ({ lead: 1 - state.first, streak: 1 }),
  pauseMs: ({ last, young }) => (last ? sowTiming(sow(last.before, last.cell, last.dir, young).steps).total : 0),
} satisfies Game<OAnQuanState, OAnQuanMove, OAnQuanView>
