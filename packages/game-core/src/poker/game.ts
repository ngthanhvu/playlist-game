import { shuffledDeck, type Card } from '../cards'
import { IllegalMoveError, type Game } from '../game'
import { evaluatePoker, type PokerHandName } from './hands'
import { splitPots, type Pot } from './pots'

export const SMALL_BLIND = 5
export const BIG_BLIND = 10

export type PokerMove = { type: 'fold' } | { type: 'check' } | { type: 'call' } | { type: 'raise'; to: number }

/** Nước gần nhất của mỗi ghế trong vòng cược này, để hiện trên bàn. */
export type PokerAction = 'fold' | 'check' | 'call' | 'raise' | 'blind'

export interface PokerState {
  /** Chip đầu ván, trước khi đặt blind. */
  start: number[]
  stacks: number[]
  /** Chip đã đặt trong vòng cược này. */
  bets: number[]
  /** Chip đã đặt trong cả ván. */
  committed: number[]
  folded: boolean[]
  hands: Card[][]
  deck: Card[]
  board: Card[]
  button: number
  turn: number
  currentBet: number
  /** Mức tố thêm tối thiểu. */
  minRaise: number
  /** `currentBet` ngay sau lần hành động gần nhất của mỗi ghế; null nếu chưa hành động trong vòng này. */
  actedAt: (number | null)[]
  actions: (PokerAction | null)[]
  result: PokerResult | null
}

export interface PokerResult {
  pots: (Pot & { winners: number[]; hand: PokerHandName | null })[]
  refund: { player: number; amount: number } | null
  /** Bài lật khi so bài; null với người đã bỏ hoặc khi mọi người khác đều bỏ. */
  shown: (Card[] | null)[]
  names: (PokerHandName | null)[]
}

export interface PokerView {
  you: number
  hand: Card[]
  board: Card[]
  stacks: number[]
  bets: number[]
  pot: number
  folded: boolean[]
  button: number
  turn: number | null
  actions: (PokerAction | null)[]
  /** Số chip bạn phải bỏ thêm để theo; 0 là được xem. */
  toCall: number
  /** Khoảng tố được phép (tổng cược trong vòng), null nếu không được tố. */
  raise: { min: number; max: number } | null
  currentBet: number
  result: PokerResult | null
}

const othersLive = (state: PokerState, player: number) =>
  state.folded.flatMap((folded, seat) => (folded || seat === player ? [] : [seat]))

/** Mức cược phải bằng. Khi mọi đối thủ đã tất tay thì không cần đặt quá người đặt nhiều nhất. */
function target(state: PokerState, player: number): number {
  const others = othersLive(state, player)
  return others.some((seat) => state.stacks[seat]! > 0)
    ? state.currentBet
    : Math.max(...others.map((seat) => state.bets[seat]!))
}

const toCall = (state: PokerState, player: number) =>
  Math.min(state.stacks[player]!, Math.max(0, target(state, player) - state.bets[player]!))

function raiseRange(state: PokerState, player: number): { min: number; max: number } | null {
  if (!othersLive(state, player).some((seat) => state.stacks[seat]! > 0)) return null
  // Đã hành động rồi thì chỉ được tố lại khi có người tố đủ mức; tất tay thiếu mức không mở lại quyền tố.
  const acted = state.actedAt[player]!
  if (acted !== null && state.currentBet - acted < state.minRaise) return null
  const max = state.bets[player]! + state.stacks[player]!
  if (max <= state.currentBet) return null
  return { min: Math.min(max, state.currentBet + state.minRaise), max }
}

function needsAct(state: PokerState, player: number): boolean {
  if (state.folded[player] || state.stacks[player] === 0) return false
  if (state.bets[player]! < target(state, player)) return true
  return state.actedAt[player] === null && othersLive(state, player).some((seat) => state.stacks[seat]! > 0)
}

/** Đặt chip từ stack vào vòng cược. Sửa trực tiếp `state` (đã là bản sao). */
function pay(state: PokerState, player: number, amount: number): void {
  const paid = Math.min(amount, state.stacks[player]!)
  state.stacks[player]! -= paid
  state.bets[player]! += paid
  state.committed[player]! += paid
}

/** Tìm người phải hành động tiếp sau `from`; hết thì mở bài chung, hết vòng thì so bài. */
function proceed(state: PokerState, from: number): void {
  const n = state.stacks.length
  if (state.folded.filter((folded) => !folded).length === 1) return finish(state)
  while (true) {
    for (let step = 1; step <= n; step++) {
      const seat = (from + step) % n
      if (needsAct(state, seat)) {
        state.turn = seat
        return
      }
    }
    if (state.board.length === 5) return finish(state)
    state.board.push(...state.deck.splice(-(state.board.length === 0 ? 3 : 1)))
    state.bets.fill(0)
    state.currentBet = 0
    state.minRaise = BIG_BLIND
    state.actedAt.fill(null)
    state.actions = state.actions.map((action) => (action === 'fold' ? action : null))
    from = state.button
  }
}

function finish(state: PokerState): void {
  const n = state.stacks.length
  const { pots, refund } = splitPots(state.committed, state.folded)
  if (refund) state.stacks[refund.player]! += refund.amount

  const contested = state.folded.filter((folded) => !folded).length > 1
  const hands = state.hands.map((hand, seat) =>
    contested && !state.folded[seat] ? evaluatePoker([...hand, ...state.board]) : null,
  )
  state.result = {
    refund,
    shown: state.hands.map((hand, seat) => (hands[seat] ? hand : null)),
    names: hands.map((hand) => hand?.name ?? null),
    pots: pots.map((pot) => {
      const best = Math.max(...pot.eligible.map((seat) => hands[seat]?.score ?? 0))
      const winners = pot.eligible.filter((seat) => (hands[seat]?.score ?? 0) === best)
      // Chip lẻ về người thắng ngồi gần bên trái nút dealer nhất.
      const order = [...winners].sort((a, b) => ((a - state.button - 1 + n) % n) - ((b - state.button - 1 + n) % n))
      const share = Math.floor(pot.amount / winners.length)
      order.forEach((seat, i) => {
        state.stacks[seat]! += share + (i < pot.amount % winners.length ? 1 : 0)
      })
      return { ...pot, winners, hand: hands[winners[0]!]?.name ?? null }
    }),
  }
}

/** Dựng ván từ bộ bài đã xếp sẵn. Test dùng hàm này để đặt tình huống. */
export function dealPoker(stacks: number[], button: number, deck: Card[]): PokerState {
  const n = stacks.length
  const rest = [...deck]
  const empty = () => Array<number>(n).fill(0)
  const state: PokerState = {
    start: [...stacks],
    stacks: [...stacks],
    bets: empty(),
    committed: empty(),
    folded: Array<boolean>(n).fill(false),
    hands: stacks.map(() => rest.splice(-2)),
    deck: rest,
    board: [],
    button,
    turn: 0,
    currentBet: BIG_BLIND,
    minRaise: BIG_BLIND,
    actedAt: Array<number | null>(n).fill(null),
    actions: Array<PokerAction | null>(n).fill(null),
    result: null,
  }
  // Bàn 2 người: nút dealer đặt small blind và đi trước ở vòng đầu.
  const small = n === 2 ? button : (button + 1) % n
  const big = (small + 1) % n
  pay(state, small, SMALL_BLIND)
  pay(state, big, BIG_BLIND)
  state.actions[small] = state.actions[big] = 'blind'
  proceed(state, big)
  return state
}

export const poker = {
  id: 'poker',
  minPlayers: 2,
  maxPlayers: 9,

  setup({ players, lead = null, bank }, random): PokerState {
    if (!Number.isInteger(players) || players < 2 || players > 9) throw new RangeError('Poker cần 2–9 người')
    return dealPoker(bank ?? Array<number>(players).fill(1000), lead ?? random(players), shuffledDeck(random))
  },

  activePlayers: (state) => (state.result ? [] : [state.turn]),

  legalMoves(state, player): PokerMove[] {
    if (state.result || state.turn !== player) return []
    const range = raiseRange(state, player)
    return [
      { type: 'fold' },
      { type: toCall(state, player) > 0 ? 'call' : 'check' },
      ...(range ? [...new Set([range.min, range.max])].map((to) => ({ type: 'raise', to }) as const) : []),
    ]
  },

  applyMove(state, player, move): PokerState {
    if (state.result) throw new IllegalMoveError('Ván đã kết thúc')
    if (player !== state.turn) throw new IllegalMoveError('Chưa tới lượt bạn')
    const owed = toCall(state, player)
    const next: PokerState = {
      ...state,
      stacks: [...state.stacks],
      bets: [...state.bets],
      committed: [...state.committed],
      folded: [...state.folded],
      deck: [...state.deck],
      board: [...state.board],
      actedAt: [...state.actedAt],
      actions: [...state.actions],
    }
    switch (move.type) {
      case 'fold':
        next.folded[player] = true
        break
      case 'check':
        if (owed > 0) throw new IllegalMoveError(`Phải theo ${owed} chip hoặc bỏ bài`)
        break
      case 'call':
        if (owed === 0) throw new IllegalMoveError('Không có gì để theo')
        pay(next, player, owed)
        break
      case 'raise': {
        const range = raiseRange(state, player)
        if (!range) throw new IllegalMoveError('Bạn không được tố lúc này')
        const { to } = move
        if (!Number.isInteger(to) || to < range.min || to > range.max) {
          throw new IllegalMoveError(`Tố từ ${range.min} tới ${range.max}`)
        }
        pay(next, player, to - state.bets[player]!)
        next.minRaise = Math.max(state.minRaise, to - state.currentBet)
        next.currentBet = to
        break
      }
    }
    next.actions[player] = move.type
    next.actedAt[player] = next.currentBet
    proceed(next, player)
    return next
  },

  viewFor(state, player): PokerView {
    const mine = !state.result && state.turn === player
    return {
      you: player,
      hand: state.hands[player]!,
      board: state.board,
      stacks: state.stacks,
      bets: state.bets,
      pot: state.committed.reduce((a, b) => a + b, 0),
      folded: state.folded,
      button: state.button,
      turn: state.result ? null : state.turn,
      actions: state.actions,
      toCall: mine ? toCall(state, player) : 0,
      raise: mine ? raiseRange(state, player) : null,
      currentBet: state.currentBet,
      result: state.result,
    }
  },

  isOver: (state) => state.result !== null,
  scores: (state) => state.stacks.map((stack, seat) => stack - state.start[seat]!),
  /** Nút dealer chuyển sang người kế tiếp. */
  carry: (state) => ({ lead: (state.button + 1) % state.stacks.length, streak: 0 }),
} satisfies Game<PokerState, PokerMove, PokerView>
