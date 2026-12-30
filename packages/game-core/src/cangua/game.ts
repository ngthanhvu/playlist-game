import { IllegalMoveError, type Game } from '../game'

/** Mỗi ghế có bốn ngựa, giữ nguyên số thứ tự suốt ván. */
export const CANGUA_HORSES = 4
export const CANGUA_TRACK = 56
export const CANGUA_GATE = CANGUA_TRACK - 1
export const CANGUA_YARD = -1
export const CANGUA_HOME = 6

/** Ô tuyệt đối trên vòng chung. Sân và sáu bậc chuồng thuộc từng ghế. */
export function caNguaCell(start: number, position: number): number | null {
  return position >= 0 && position < CANGUA_TRACK ? (start + position) % CANGUA_TRACK : null
}

/** Máy khách chỉ được gieo hoặc chọn ngựa, không quyết định kết quả. */
export type CaNguaMove = { type: 'roll' } | { type: 'move'; horse: number }

/** Vị trí tương đối tính từ cửa xuất phát của chủ con ngựa. */
export interface CaNguaChoice {
  horse: number
  from: number
  to: number
  kick: { seat: number; horse: number; from: number } | null
}

/** Giữ mặt xúc xắc cả khi chuyển lượt ngay vì không có nước đi. */
export type CaNguaLast = { seat: number; die: number } & (
  | { type: 'roll' | 'skip' }
  | ({ type: 'move' } & CaNguaChoice)
)

/** Trạng thái công khai của ván. Chỉ giữ die khi đang chờ chọn ngựa. */
export interface CaNguaState {
  horses: number[][]
  starts: number[]
  first: number
  turn: number | null
  rolls: number
  die: number | null
  last: CaNguaLast | null
  result: { winner: number; scores: number[] } | null
}

/** Danh sách lựa chọn chỉ dành cho người đang đi. */
export interface CaNguaView extends CaNguaState {
  you: number
  phase: 'roll' | 'move' | 'over'
  choices: CaNguaChoice[]
}

/** Dựng bàn trước lần gieo đầu. Hai người dùng hai góc đối diện. */
export function caNguaPosition(horses: number[][], first = 0): CaNguaState {
  if (horses.length < 2 || horses.length > 4 || horses.some((row) => row.length !== CANGUA_HORSES)) {
    throw new RangeError('Cờ cá ngựa cần 2–4 người, mỗi người 4 ngựa')
  }
  if (!Number.isInteger(first) || !horses[first]) throw new RangeError('Ghế đi trước không hợp lệ')
  const spacing = CANGUA_TRACK / (horses.length === 2 ? 2 : 4)
  return {
    horses: horses.map((row) => [...row]),
    starts: horses.map((_, seat) => seat * spacing),
    first, turn: first, rolls: 0, die: null, last: null, result: null,
  }
}

function occupant(state: CaNguaState, cell: number) {
  for (const [seat, row] of state.horses.entries()) {
    const horse = row.findIndex((pos) => caNguaCell(state.starts[seat]!, pos) === cell)
    if (horse >= 0) return { seat, horse, from: row[horse]! }
  }
  return null
}

function destination(state: CaNguaState, seat: number, horse: number, die: number): CaNguaChoice | null {
  const row = state.horses[seat]!
  const from = row[horse]!
  if (from >= CANGUA_GATE) {
    // Từ cửa vào đúng bậc gieo được. Trong chuồng phải lên từng bậc.
    const to = CANGUA_GATE + die
    if (from !== CANGUA_GATE && to !== from + 1) return null
    if (row.some((pos) => pos > from && pos <= to)) return null
    return { horse, from, to, kick: null }
  }
  const leaving = from === CANGUA_YARD
  if (leaving && die !== 1 && die !== 6) return null
  const to = leaving ? 0 : from + die
  if (to > CANGUA_GATE) return null
  // Không nhảy qua ngựa, kể cả ngựa cùng màu. Điểm xuất phát cũng có thể đá.
  for (let step = from + 1; step <= to; step++) {
    const hit = occupant(state, caNguaCell(state.starts[seat]!, step)!)
    if (!hit) continue
    if (step !== to || hit.seat === seat) return null
    return { horse, from, to, kick: hit }
  }
  return { horse, from, to, kick: null }
}

function choices(state: CaNguaState): CaNguaChoice[] {
  const { turn, die } = state
  if (turn === null || die === null) return []
  return state.horses[turn]!.flatMap((_, horse) => destination(state, turn, horse, die) ?? [])
}

const nextSeat = (state: CaNguaState, seat: number, die: number) =>
  die === 6 ? seat : (seat + 1) % state.horses.length

/** Cờ cá ngựa một xúc xắc. Gieo và chọn ngựa là hai quyết định riêng. */
export const caNgua = {
  id: 'cangua',
  minPlayers: 2,
  maxPlayers: 4,

  setup({ players, lead }, random): CaNguaState {
    if (!Number.isInteger(players) || players < 2 || players > 4) throw new RangeError('Cờ cá ngựa cần 2–4 người')
    const horses = Array.from({ length: players }, () => Array<number>(CANGUA_HORSES).fill(CANGUA_YARD))
    return caNguaPosition(horses, lead ?? random(players))
  },

  activePlayers: (state) => state.turn === null ? [] : [state.turn],

  legalMoves(state, seat): CaNguaMove[] {
    if (state.turn !== seat) return []
    if (state.die === null) return [{ type: 'roll' }]
    return choices(state).map(({ horse }) => ({ type: 'move', horse }))
  },

  applyMove(state, seat, move, random): CaNguaState {
    if (state.result) throw new IllegalMoveError('Ván đã kết thúc')
    if (seat !== state.turn) throw new IllegalMoveError('Chưa tới lượt bạn')
    if (move.type === 'roll') {
      if (state.die !== null) throw new IllegalMoveError('Hãy chọn ngựa trước khi gieo tiếp')
      const die = random(6) + 1
      const rolled = { ...state, rolls: state.rolls + 1, die }
      if (choices(rolled).length) return { ...rolled, last: { type: 'roll', seat, die } }
      return { ...rolled, turn: nextSeat(state, seat, die), die: null, last: { type: 'skip', seat, die } }
    }

    const die = state.die
    if (die === null) throw new IllegalMoveError('Bạn cần gieo xúc xắc trước')
    const choice = choices(state).find(({ horse }) => horse === move.horse)
    if (!choice) throw new IllegalMoveError('Ngựa này không đi được, hãy chọn ngựa khác')
    const horses = state.horses.map((row) => [...row])
    const { horse, to, kick } = choice
    horses[seat]![horse] = to
    if (kick) horses[kick.seat]![kick.horse] = CANGUA_YARD
    const finished = horses[seat]!.every((pos) => pos > CANGUA_GATE + CANGUA_HOME - CANGUA_HORSES)
    return {
      ...state, horses, die: null, last: { type: 'move', seat, die, ...choice },
      turn: finished ? null : nextSeat(state, seat, die),
      result: finished ? { winner: seat, scores: horses.map((_, i) => Number(i === seat)) } : null,
    }
  },

  viewFor(state, you): CaNguaView {
    return {
      ...state, you,
      phase: state.result ? 'over' : state.die === null ? 'roll' : 'move',
      choices: state.turn === you ? choices(state) : [],
    }
  },

  isOver: (state) => state.result !== null,
  scores: (state) => state.result?.scores ?? state.horses.map(() => 0),
  carry: (state) => ({ lead: (state.first + 1) % state.horses.length }),
} satisfies Game<CaNguaState, CaNguaMove, CaNguaView>
