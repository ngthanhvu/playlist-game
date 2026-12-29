import { IllegalMoveError } from './game'
import { splitPots, type Pot } from './poker/pots'

/** Phần cược dùng chung của Poker, Bài cào và Liêng: theo, tố, tất tay, chia hũ. */

export type BetMove = { type: 'fold' } | { type: 'check' } | { type: 'call' } | { type: 'raise'; to: number }
export type BetAction = BetMove['type'] | 'blind'

export interface BettingState {
  /** Chip đầu ván, trước khi góp. */
  start: number[]
  stacks: number[]
  /** Chip đã đặt trong vòng cược này. */
  bets: number[]
  /** Chip đã đặt trong cả ván. */
  committed: number[]
  folded: boolean[]
  button: number
  turn: number
  currentBet: number
  /** Mức tố thêm tối thiểu. */
  minRaise: number
  /** `currentBet` ngay sau lần hành động gần nhất của mỗi ghế; null nếu chưa hành động trong vòng này. */
  actedAt: (number | null)[]
  /** Nước gần nhất của mỗi ghế trong vòng cược này, để hiện trên bàn. */
  actions: (BetAction | null)[]
}

/** Phần cược mà mỗi ghế được thấy. */
export interface BettingView {
  you: number
  stacks: number[]
  bets: number[]
  pot: number
  folded: boolean[]
  button: number
  turn: number | null
  actions: (BetAction | null)[]
  /** Số chip bạn phải bỏ thêm để theo; 0 là không phải theo. */
  toCall: number
  /** Khoảng tố được phép (tổng cược trong vòng), null nếu không được tố. */
  raise: { min: number; max: number } | null
  currentBet: number
}

export function startBetting(stacks: number[], button: number, currentBet: number, minRaise: number): BettingState {
  const fill = <T>(value: T) => Array<T>(stacks.length).fill(value)
  return {
    start: [...stacks], stacks: [...stacks], bets: fill(0), committed: fill(0), folded: fill(false),
    button, turn: button, currentBet, minRaise, actedAt: fill<number | null>(null), actions: fill<BetAction | null>(null),
  }
}

export const copyBetting = (state: BettingState) => ({
  stacks: [...state.stacks],
  bets: [...state.bets],
  committed: [...state.committed],
  folded: [...state.folded],
  actedAt: [...state.actedAt],
  actions: [...state.actions],
})

const othersLive = (state: BettingState, player: number) =>
  state.folded.flatMap((folded, seat) => (folded || seat === player ? [] : [seat]))

export const liveCount = (state: BettingState) => state.folded.filter((folded) => !folded).length

/** Mức cược phải bằng. Khi mọi đối thủ đã tất tay thì không cần đặt quá người đặt nhiều nhất. */
function target(state: BettingState, player: number): number {
  const others = othersLive(state, player)
  return others.some((seat) => state.stacks[seat]! > 0)
    ? state.currentBet
    : Math.max(...others.map((seat) => state.bets[seat]!))
}

const toCall = (state: BettingState, player: number) =>
  Math.min(state.stacks[player]!, Math.max(0, target(state, player) - state.bets[player]!))

function raiseRange(state: BettingState, player: number): { min: number; max: number } | null {
  if (!othersLive(state, player).some((seat) => state.stacks[seat]! > 0)) return null
  // Đã hành động rồi thì chỉ được tố lại khi có người tố đủ mức; tất tay thiếu mức không mở lại quyền tố.
  const acted = state.actedAt[player]!
  if (acted !== null && state.currentBet - acted < state.minRaise) return null
  const max = state.bets[player]! + state.stacks[player]!
  if (max <= state.currentBet) return null
  return { min: Math.min(max, state.currentBet + state.minRaise), max }
}

function needsAct(state: BettingState, player: number): boolean {
  if (state.folded[player] || state.stacks[player] === 0) return false
  if (state.bets[player]! < target(state, player)) return true
  return state.actedAt[player] === null && othersLive(state, player).some((seat) => state.stacks[seat]! > 0)
}

/** Người phải hành động tiếp sau `from`; null là hết vòng cược. */
export function nextToAct(state: BettingState, from: number): number | null {
  const n = state.stacks.length
  for (let step = 1; step <= n; step++) if (needsAct(state, (from + step) % n)) return (from + step) % n
  return null
}

/** Đặt chip từ stack vào vòng cược. Sửa trực tiếp `state` (phải là bản sao). */
export function pay(state: BettingState, player: number, amount: number): void {
  const paid = Math.min(amount, state.stacks[player]!)
  state.stacks[player]! -= paid
  state.bets[player]! += paid
  state.committed[player]! += paid
}

export function legalBets(state: BettingState, player: number): BetMove[] {
  const range = raiseRange(state, player)
  return [
    { type: 'fold' },
    { type: toCall(state, player) > 0 ? 'call' : 'check' },
    ...(range ? [...new Set([range.min, range.max])].map((to) => ({ type: 'raise', to }) as const) : []),
  ]
}

/** Kiểm tra rồi thực hiện một nước cược. Sửa trực tiếp `state` (phải là bản sao). */
export function applyBet(state: BettingState, player: number, move: BetMove): void {
  if (player !== state.turn) throw new IllegalMoveError('Chưa tới lượt bạn')
  const owed = toCall(state, player)
  switch (move.type) {
    case 'fold':
      state.folded[player] = true
      break
    case 'check':
      if (owed > 0) throw new IllegalMoveError(`Phải theo ${owed} chip hoặc bỏ bài`)
      break
    case 'call':
      if (owed === 0) throw new IllegalMoveError('Không có gì để theo')
      pay(state, player, owed)
      break
    case 'raise': {
      const range = raiseRange(state, player)
      if (!range) throw new IllegalMoveError('Bạn không được tố lúc này')
      const { to } = move
      if (!Number.isInteger(to) || to < range.min || to > range.max) {
        throw new IllegalMoveError(`Tố từ ${range.min} tới ${range.max}`)
      }
      pay(state, player, to - state.bets[player]!)
      state.minRaise = Math.max(state.minRaise, to - state.currentBet)
      state.currentBet = to
      break
    }
  }
  state.actions[player] = move.type
  state.actedAt[player] = state.currentBet
}

export interface PotResult {
  pots: (Pot & { winners: number[] })[]
  refund: { player: number; amount: number } | null
}

/** Chia hũ cho bài lớn nhất, bằng nhau thì chia đều. Sửa trực tiếp `state.stacks`. */
export function awardPots(state: BettingState, scores: (number | null)[]): PotResult {
  const n = state.stacks.length
  const { pots, refund } = splitPots(state.committed, state.folded)
  if (refund) state.stacks[refund.player]! += refund.amount
  return {
    refund,
    pots: pots.map((pot) => {
      const best = Math.max(...pot.eligible.map((seat) => scores[seat] ?? 0))
      const winners = pot.eligible.filter((seat) => (scores[seat] ?? 0) === best)
      // Chip lẻ về người thắng ngồi gần bên trái nút dealer nhất.
      const order = [...winners].sort((a, b) => ((a - state.button - 1 + n) % n) - ((b - state.button - 1 + n) % n))
      const share = Math.floor(pot.amount / winners.length)
      order.forEach((seat, i) => (state.stacks[seat]! += share + (i < pot.amount % winners.length ? 1 : 0)))
      return { ...pot, winners }
    }),
  }
}

export function bettingView(state: BettingState, player: number, over: boolean): BettingView {
  const mine = !over && state.turn === player
  return {
    you: player,
    stacks: state.stacks,
    bets: state.bets,
    pot: state.committed.reduce((a, b) => a + b, 0),
    folded: state.folded,
    button: state.button,
    turn: over ? null : state.turn,
    actions: state.actions,
    toCall: mine ? toCall(state, player) : 0,
    raise: mine ? raiseRange(state, player) : null,
    currentBet: state.currentBet,
  }
}
