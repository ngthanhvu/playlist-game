import { IllegalMoveError, type Game } from '../game'

/** Số dương là Đỏ ở dưới, số âm là Đen ở trên. */
export const pieceNames = ['', 'Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt'] as const

/** Chỉ số giao điểm tính từ góc trên trái, theo hàng. */
export type Step = { type: 'step'; from: number; to: number }
/** Đầu hàng cũng phải đúng lượt; `timeout` chỉ server gọi khi hết đồng hồ tổng. */
export type CoTuongMove = Step | { type: 'resign' } | { type: 'timeout' }

/** Thế cờ công khai. */
export interface CoTuongView {
  you: number
  red: number
  board: number[]
  turn: number | null
  check: boolean
  last: Step | null
  /** Nước trước đó của bên sắp đi. */
  previous: Step | null
  result: { winner: number | null; scores: number[]; reason: string } | null
}

/** Chỉ lưu các thế từ lần ăn quân gần nhất. */
export interface CoTuongState extends Omit<CoTuongView, 'you'> {
  history: string[]
}

const row = (i: number) => Math.floor(i / 9)
const key = (board: number[], turn: number) => turn + ':' + board.join(',')
const palace = (r: number, c: number, side: number) =>
  c >= 3 && c <= 5 && (side > 0 ? r >= 7 : r <= 2)
const home = (r: number, side: number) => side > 0 ? r >= 5 : r <= 4

// Dùng chung cho nước đi và kiểm tra quân đang chiếu.
function reaches(board: number[], from: number, to: number) {
  const piece = board[from]!
  const side = Math.sign(piece)
  const r = row(from)
  const y = row(to)
  const x = to % 9
  const dr = y - r
  const dc = x - from % 9
  const a = Math.abs(dr)
  const b = Math.abs(dc)
  switch (Math.abs(piece)) {
    case 1:
      if (board[to] !== -side || dc !== 0) return palace(y, x, side) && a + b === 1
      break // Hai tướng nhìn mặt nhau.
    case 2: return palace(y, x, side) && a === 1 && b === 1
    case 3: return home(y, side) && a === 2 && b === 2 && !board[(from + to) / 2]
    case 4: return a * b === 2 && !board[from + (a === 2 ? dr / 2 * 9 : dc / 2)]
    case 7: return a + b === 1 && (dr === -side || (dr === 0 && !home(r, side)))
  }
  if (dr && dc) return false
  const stride = Math.sign(to - from) * (dr ? 9 : 1)
  let screens = 0
  for (let i = from + stride; i !== to; i += stride) if (board[i]) screens++
  return screens === (Math.abs(piece) === 6 && board[to] ? 1 : 0)
}

/** Bên đang xét có bị chiếu không, kể cả lộ mặt tướng. */
export function inCheck(board: number[], side: number) {
  const king = board.indexOf(side)
  return board.some((piece, i) => piece * side < 0 && reaches(board, i, king))
}

/** Bản sao bàn sau khi di chuyển. */
export function afterStep(board: number[], { from, to }: Step) {
  const next = board.slice()
  next[to] = board[from]!
  next[from] = 0
  return next
}

/** Liệt kê nước hợp lệ để dùng chung cho bot, bàn chơi và server. */
export function coTuongSteps(board: number[], side: number) {
  const steps: Step[] = []
  for (let from = 0; from < 90; from++) {
    if (board[from]! * side <= 0) continue
    for (let to = 0; to < 90; to++) {
      if (board[to]! * side > 0 || board[to] === -side || !reaches(board, from, to)) continue
      const step: Step = { type: 'step', from, to }
      if (!inCheck(afterStep(board, step), side)) steps.push(step)
    }
  }
  return steps
}

/** Dựng thế cờ có đủ hai tướng. */
export function coTuongPosition(board: number[], red = 0, turn = red): CoTuongState {
  if (board.length !== 90 || !board.includes(1) || !board.includes(-1)) throw new RangeError('Thế cờ không hợp lệ')
  return { board, red, turn, previous: null, last: null, result: null, check: inCheck(board, turn === red ? 1 : -1), history: [key(board, turn)] }
}

function finish(state: CoTuongState, winner: number | null, reason: string): CoTuongState {
  const scores = [0, 1].map((seat) => Number(seat === winner))
  return { ...state, turn: null, result: { winner, scores, reason } }
}

/** Cờ tướng hai người, đổi màu sau mỗi ván. */
export const coTuong = {
  id: 'cotuong',
  minPlayers: 2,
  maxPlayers: 2,
  setup({ players, lead }): CoTuongState {
    if (players !== 2) throw new RangeError('Cờ tướng cần 2 người')
    const bottom: number[] = [
      7, 0, 7, 0, 7, 0, 7, 0, 7,
      0, 6, 0, 0, 0, 0, 0, 6, 0,
      ...Array(9).fill(0),
      5, 4, 3, 2, 1, 2, 3, 4, 5,
    ]
    return coTuongPosition([...bottom.map((p) => p ? -p : 0).reverse(), ...Array(18).fill(0), ...bottom], lead ?? 0)
  },
  activePlayers: (state) => state.turn === null ? [] : [state.turn],
  legalMoves(state, player): Step[] {
    return state.turn === player ? coTuongSteps(state.board, state.red === player ? 1 : -1) : []
  },
  applyMove(state, player, move): CoTuongState {
    if (state.result) throw new IllegalMoveError('Ván đã kết thúc')
    if (state.turn !== player) throw new IllegalMoveError('Chưa tới lượt bạn')
    const turn = 1 - player
    if (move.type === 'resign') return finish(state, turn, 'Đầu hàng')
    if (move.type === 'timeout') return finish(state, turn, 'Hết giờ')
    if (!coTuong.legalMoves(state, player).some((m) => m.from === move.from && m.to === move.to)) {
      throw new IllegalMoveError('Nước đi không hợp lệ, hãy kiểm tra tướng của bạn')
    }
    const board = afterStep(state.board, move)
    const side = state.red === turn ? 1 : -1
    const check = inCheck(board, side)
    const position = key(board, turn)
    const history = state.board[move.to] ? [position] : [...state.history, position]
    const next = { ...state, board, turn, previous: state.last, last: move, check, history }
    if (!coTuongSteps(board, side).length) return finish(next, player, check ? 'Chiếu bí' : 'Bí nước')
    if (history.filter((k) => k === position).length >= 3) return finish(next, null, 'Lặp thế ba lần')
    if (history.length > 120) return finish(next, null, '120 lượt không ăn quân')
    return next
  },
  viewFor({ history, ...state }, you): CoTuongView {
    return { ...state, you }
  },
  isOver: (state) => !!state.result,
  scores: (state) => state.result?.scores ?? [0, 0],
  carry: (state) => ({ lead: 1 - state.red }),
} satisfies Game<CoTuongState, CoTuongMove, CoTuongView>
