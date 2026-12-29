import { IllegalMoveError, type Game, type RandomInt } from '../game'

export const LOTO_NUMBERS = 90
export const LOTO_SIZE = 9
/** Mỗi hàng có chừng này số, kín hết là kinh. */
export const LOTO_PER_ROW = 5
/** Nghỉ giữa hai số: đủ để dò hết tờ rồi mới kêu tiếp. */
export const LOTO_CALL_MS = 6000
export const LOTO_FAST_CALL_MS = 3000

/** Tờ dò 9 hàng × 9 cột, null là ô trống. */
export type LotoTicket = (number | null)[][]

/** Người chơi chỉ có một việc: hô kinh. Dò số là việc riêng trên máy mỗi người. */
export interface LotoMove {
  type: 'kinh'
}

export interface LotoState {
  /** Tự đánh dấu số trúng cho người chơi. */
  auto: boolean
  fast: boolean
  tickets: LotoTicket[]
  /** Các số đã kêu, theo thứ tự. */
  called: number[]
  winner: number | null
}

export interface LotoView {
  you: number
  auto: boolean
  /** Nghỉ chừng này ms giữa hai số, để vẽ đồng hồ đếm ngược. */
  callMs: number
  ticket: LotoTicket
  called: number[]
  /** Ghế nào đang đợi: có hàng chỉ còn thiếu một số. */
  waiting: boolean[]
  result: { winner: number; ticket: LotoTicket; row: number } | null
}

function shuffle<T>(list: T[], random: RandomInt): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = random(i + 1)
    ;[list[i], list[j]] = [list[j]!, list[i]!]
  }
  return list
}
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i)

/** Cột 1 là 1–9, cột 2 là 10–19, ..., cột cuối là 80–90. */
export const lotoColumn = (n: number) => Math.min(LOTO_SIZE - 1, Math.floor(n / 10))

/** Tờ dò: mỗi hàng 5 số, mỗi cột 5 số, cột xếp tăng dần từ trên xuống cho dễ dò. */
export function lotoTicket(random: RandomInt): LotoTicket {
  // Xoay vòng một khuôn 5 ô thì hàng nào, cột nào cũng đủ 5; xáo hàng và cột để tờ nào cũng khác nhau.
  const shape = shuffle(upTo(LOTO_SIZE), random).slice(0, LOTO_PER_ROW)
  const rows = shuffle(upTo(LOTO_SIZE), random)
  const cols = shuffle(upTo(LOTO_SIZE), random)
  const ticket: LotoTicket = rows.map(() => Array<number | null>(LOTO_SIZE).fill(null))
  for (let col = 0; col < LOTO_SIZE; col++) {
    const pool = upTo(LOTO_NUMBERS + 1).filter((n) => n > 0 && lotoColumn(n) === col)
    const picks = shuffle(pool, random).slice(0, LOTO_PER_ROW).sort((a, b) => a - b)
    rows.forEach((row, at) => {
      if (shape.includes((row + cols[col]!) % LOTO_SIZE)) ticket[at]![col] = picks.shift()!
    })
  }
  return ticket
}

/** Hàng đầu tiên thiếu không quá `missing` số, -1 là chưa có. */
export function lotoRow(ticket: LotoTicket, called: readonly number[], missing = 0): number {
  const known = new Set(called)
  return ticket.findIndex((row) => row.filter((n) => n !== null && !known.has(n)).length <= missing)
}

const callMs = (fast: boolean) => (fast ? LOTO_FAST_CALL_MS : LOTO_CALL_MS)

export const loto = {
  id: 'loto',
  minPlayers: 2,
  maxPlayers: 10,

  setup({ players, options = {} }, random): LotoState {
    if (!Number.isInteger(players) || players < 2 || players > 10) throw new RangeError('Lô tô cần 2–10 người')
    return {
      auto: options.auto ?? false,
      fast: options.fast ?? false,
      tickets: Array.from({ length: players }, () => lotoTicket(random)),
      called: [],
      winner: null,
    }
  },

  /** Ai đã kín hàng thì hô được. Nhiều người cùng kín thì ai hô trước ăn. */
  activePlayers: ({ winner, tickets, called }) =>
    winner !== null ? [] : tickets.flatMap((ticket, seat) => (lotoRow(ticket, called) >= 0 ? [seat] : [])),

  legalMoves: (state, player): LotoMove[] => (loto.activePlayers(state).includes(player) ? [{ type: 'kinh' }] : []),

  applyMove(state, player): LotoState {
    if (state.winner !== null) throw new IllegalMoveError('Ván đã kết thúc')
    if (lotoRow(state.tickets[player]!, state.called) < 0) throw new IllegalMoveError('Chưa kinh, dò lại tờ của bạn nhé')
    return { ...state, winner: player }
  },

  tickMs: ({ winner, called, fast }) => (winner !== null || called.length >= LOTO_NUMBERS ? null : callMs(fast)),
  tick(state, random): LotoState {
    const left = upTo(LOTO_NUMBERS + 1).filter((n) => n > 0 && !state.called.includes(n))
    return { ...state, called: [...state.called, left[random(left.length)]!] }
  },

  viewFor({ auto, fast, tickets, called, winner }, player): LotoView {
    return {
      you: player,
      auto,
      callMs: callMs(fast),
      ticket: tickets[player]!,
      called,
      waiting: tickets.map((ticket) => lotoRow(ticket, called, 1) >= 0),
      result: winner === null ? null : { winner, ticket: tickets[winner]!, row: lotoRow(tickets[winner]!, called) },
    }
  },

  isOver: (state) => state.winner !== null,
  scores: ({ tickets, winner }) => tickets.map((_, seat) => (seat === winner ? 1 : 0)),
  carry: ({ winner }) => ({ lead: winner ?? 0 }),
} satisfies Game<LotoState, LotoMove, LotoView>
