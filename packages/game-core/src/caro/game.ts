import { IllegalMoveError, type Game } from '../game'

export const CARO_SIZE = 15
export const CARO_CELLS = CARO_SIZE * CARO_SIZE
const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const

export interface CaroMove {
  type: 'place'
  /** Hàng * CARO_SIZE + cột. */
  cell: number
}

export interface CaroState {
  /** Năm quân bị chặn cả hai đầu thì không thắng. */
  blocked: boolean
  /** Người đi trước, cầm X. */
  first: number
  /** Các ô đã đánh, theo thứ tự. */
  moves: number[]
  /** Hàng quân thắng. */
  line: number[] | null
}

export interface CaroView extends CaroState {
  you: number
  /** Null khi hết ván. */
  turn: number | null
  /** `winner` null là hòa. */
  result: { winner: number | null; scores: number[] } | null
}

/** Ghế đang giữ từng ô, null là ô trống. */
export type CaroBoard = (number | null)[]

/** Hai người thay phiên nhau nên thứ tự nước đi đủ để dựng lại bàn cờ. */
export function caroBoard({ first, moves }: Pick<CaroState, 'first' | 'moves'>): CaroBoard {
  const board: CaroBoard = Array(CARO_CELLS).fill(null)
  moves.forEach((cell, i) => (board[cell] = (first + i) % 2))
  return board
}

/** Hàng quân thắng đi qua ô vừa đánh, hoặc null. Mép bàn không tính là chặn. */
export function caroLine(board: CaroBoard, cell: number, blocked: boolean): number[] | null {
  const player = board[cell]
  if (player == null) return null
  const row = Math.floor(cell / CARO_SIZE)
  const col = cell % CARO_SIZE
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= CARO_SIZE || c >= CARO_SIZE ? null : board[r * CARO_SIZE + c]!)
  for (const [dr, dc] of DIRECTIONS) {
    let from = 0
    let to = 0
    while (at(row + dr * (from - 1), col + dc * (from - 1)) === player) from--
    while (at(row + dr * (to + 1), col + dc * (to + 1)) === player) to++
    if (to - from < 4) continue
    const before = at(row + dr * (from - 1), col + dc * (from - 1))
    const after = at(row + dr * (to + 1), col + dc * (to + 1))
    // Hai đầu không phải quân mình, nên khác null nghĩa là quân đối thủ.
    if (blocked && before !== null && after !== null) continue
    return Array.from({ length: to - from + 1 }, (_, i) => (row + dr * (from + i)) * CARO_SIZE + col + dc * (from + i))
  }
  return null
}

const isOver = (state: CaroState) => state.line !== null || state.moves.length === CARO_CELLS
const turnOf = (state: CaroState) => (isOver(state) ? null : (state.first + state.moves.length) % 2)
const winnerOf = (state: CaroState) => (state.line ? (state.first + state.moves.length - 1) % 2 : null)
const scoresOf = (state: CaroState) => [0, 1].map((seat) => (winnerOf(state) === seat ? 1 : 0))

export const caro = {
  id: 'caro',
  minPlayers: 2,
  maxPlayers: 2,

  setup({ players, lead, options }): CaroState {
    if (players !== 2) throw new Error('Ca rô chỉ chơi 2 người')
    return { blocked: options?.blocked ?? true, first: lead ?? 0, moves: [], line: null }
  },

  activePlayers(state) {
    const turn = turnOf(state)
    return turn === null ? [] : [turn]
  },

  legalMoves(state, player): CaroMove[] {
    if (turnOf(state) !== player) return []
    return caroBoard(state).flatMap((owner, cell) => (owner === null ? [{ type: 'place' as const, cell }] : []))
  },

  applyMove(state, player, { cell }): CaroState {
    if (isOver(state)) throw new IllegalMoveError('Ván đã kết thúc')
    if (turnOf(state) !== player) throw new IllegalMoveError('Chưa tới lượt bạn')
    if (!Number.isInteger(cell) || cell < 0 || cell >= CARO_CELLS) throw new IllegalMoveError('Ô này nằm ngoài bàn cờ')
    if (state.moves.includes(cell)) throw new IllegalMoveError('Ô này đã có quân')
    const next = { ...state, moves: [...state.moves, cell] }
    return { ...next, line: caroLine(caroBoard(next), cell, state.blocked) }
  },

  viewFor(state, player): CaroView {
    return {
      ...state,
      you: player,
      turn: turnOf(state),
      result: isOver(state) ? { winner: winnerOf(state), scores: scoresOf(state) } : null,
    }
  },

  isOver,
  scores: scoresOf,
  // Hai người thay phiên nhau đi trước.
  carry: (state) => ({ lead: 1 - state.first, streak: 1 }),
} satisfies Game<CaroState, CaroMove, CaroView>
