import { RANKS, rankOf, shuffledDeck, type Card } from '../cards'
import { IllegalMoveError, type Game } from '../game'

/** Từ yếu tới mạnh. */
export const XIDACH_RANKS = ['bust', 'points', 'five', 'blackjack', 'aces'] as const
export type XiDachRank = (typeof XIDACH_RANKS)[number]

export interface XiDachHand {
  /** aces: xì bàng; blackjack: xì dách; five: ngũ linh; bust: quắc. */
  rank: XiDachRank
  total: number
}

export const MAX_HAND = 5
export const BET_MIN = 10
export const BET_MAX = 100
/** Cược phải là bội số của mức này. */
export const BET_STEP = 10
/** Đổi nhà cái sau chừng này ván. */
export const DEALER_ROUNDS = 5
/** Đủ tuổi để dằn. */
export const STAND_MIN = { player: 16, dealer: 15 } as const

export function evaluateXiDach(hand: readonly Card[]): XiDachHand {
  const names = hand.map((card) => RANKS[rankOf(card)]!)
  const aces = names.filter((name) => name === 'A').length
  const others = names
    .filter((name) => name !== 'A')
    .reduce((sum, name) => sum + ('JQK'.includes(name) ? 10 : Number(name)), 0)

  // Giá trị lá A tùy số lá trên tay.
  const aceValues = hand.length <= 2 ? [10, 11] : hand.length === 3 ? [1, 10] : [1]
  let totals = [others]
  for (let i = 0; i < aces; i++) totals = totals.flatMap((total) => aceValues.map((value) => total + value))
  const fitting = totals.filter((total) => total <= 21)
  const total = fitting.length > 0 ? Math.max(...fitting) : Math.min(...totals)

  if (hand.length === 2 && aces === 2) return { rank: 'aces', total: 21 }
  if (hand.length === 2 && aces === 1 && others === 10) return { rank: 'blackjack', total: 21 }
  if (total > 21) return { rank: 'bust', total }
  return { rank: hand.length === MAX_HAND ? 'five' : 'points', total }
}

/** Dương nếu `a` thắng `b`, 0 nếu hòa. Cùng quắc, cùng ngũ linh hoặc bằng điểm là hòa. */
export function compareXiDach(a: XiDachHand, b: XiDachHand): number {
  const byRank = XIDACH_RANKS.indexOf(a.rank) - XIDACH_RANKS.indexOf(b.rank)
  if (byRank !== 0) return byRank
  return a.rank === 'points' ? a.total - b.total : 0
}

const isNatural = (hand: XiDachHand) => hand.rank === 'aces' || hand.rank === 'blackjack'

export function canStandXiDach(hand: readonly Card[], dealer: boolean): boolean {
  const { rank, total } = evaluateXiDach(hand)
  return rank !== 'points' || total >= STAND_MIN[dealer ? 'dealer' : 'player']
}
export const canDrawXiDach = (hand: readonly Card[]): boolean =>
  hand.length < MAX_HAND && evaluateXiDach(hand).rank === 'points' && evaluateXiDach(hand).total < 21

export type XiDachMove = { type: 'bet'; amount: number } | { type: 'draw' } | { type: 'stand' }

export interface XiDachState {
  /** Xì bàng ăn ba; xì dách và ngũ linh ăn đôi. */
  bonus: boolean
  deck: Card[]
  hands: Card[][]
  bank: number[]
  dealer: number
  /** Số ván liên tiếp người này đã làm cái, tính cả ván này. */
  streak: number
  /** Null khi chưa đặt; nhà cái luôn null. */
  bets: (number | null)[]
  phase: 'bet' | 'play' | 'over'
  turn: number
  stood: boolean[]
}

export interface XiDachView {
  you: number
  /** Rỗng khi chưa đặt cược xong. */
  hand: Card[]
  cardCounts: number[]
  bank: number[]
  bonus: boolean
  dealer: number
  streak: number
  bets: (number | null)[]
  phase: XiDachState['phase']
  turn: number | null
  stood: boolean[]
  /** Bài đã lật cho cả bàn xem: xì bàng, xì dách của nhà con. */
  shown: (Card[] | null)[]
  result: { hands: Card[][]; scores: number[] } | null
}

const payout = (state: XiDachState, hand: XiDachHand) =>
  !state.bonus ? 1 : hand.rank === 'aces' ? 3 : hand.rank === 'blackjack' || hand.rank === 'five' ? 2 : 1

function scoresOf(state: XiDachState): number[] {
  const dealerHand = evaluateXiDach(state.hands[state.dealer]!)
  const scores = state.hands.map(() => 0)
  state.hands.forEach((cards, seat) => {
    if (seat === state.dealer) return
    const hand = evaluateXiDach(cards)
    const result = Math.sign(compareXiDach(hand, dealerHand))
    if (result === 0) return
    // Thắng ăn theo bài mình, thua chung theo bài nhà cái.
    const amount = state.bets[seat]! * payout(state, result > 0 ? hand : dealerHand) * result
    scores[seat]! += amount
    scores[state.dealer]! -= amount
  })
  return scores
}

/** Chuyển sang nhà con kế tiếp còn phải rút, hết thì tới nhà cái. Sửa trực tiếp `state` (đã là bản sao). */
function advance(state: XiDachState, from: number): void {
  const n = state.hands.length
  for (let step = 1; step < n; step++) {
    const seat = (from + step) % n
    if (seat === state.dealer) break
    if (!state.stood[seat]) {
      state.turn = seat
      return
    }
  }
  // Mọi nhà con đều có xì bàng hoặc xì dách thì nhà cái không cần rút nữa.
  const waiting = state.hands.some((cards, seat) => seat !== state.dealer && !isNatural(evaluateXiDach(cards)))
  if (waiting) state.turn = state.dealer
  else state.phase = 'over'
}

export const xiDach = {
  id: 'xidach',
  minPlayers: 2,
  maxPlayers: 7,

  setup({ players, lead = null, streak = 0, bank, options = {} }, random): XiDachState {
    if (!Number.isInteger(players) || players < 2 || players > 7) throw new RangeError('Xì dách cần 2–7 người')
    const rotate = lead !== null && streak >= DEALER_ROUNDS
    const dealer = lead === null ? 0 : rotate ? (lead + 1) % players : lead
    const deck = shuffledDeck(random)
    return {
      bonus: options.bonus ?? false,
      hands: Array.from({ length: players }, () => deck.splice(-2)),
      deck,
      bank: bank ?? Array<number>(players).fill(1000),
      dealer,
      streak: lead === null || rotate ? 1 : streak + 1,
      bets: Array<number | null>(players).fill(null),
      phase: 'bet',
      turn: dealer,
      stood: Array<boolean>(players).fill(false),
    }
  },

  activePlayers(state): number[] {
    if (state.phase === 'over') return []
    if (state.phase === 'play') return [state.turn]
    return state.bets.flatMap((bet, seat) => (bet === null && seat !== state.dealer ? [seat] : []))
  },

  legalMoves(state, player): XiDachMove[] {
    if (!xiDach.activePlayers(state).includes(player)) return []
    if (state.phase === 'bet') {
      const most = Math.min(BET_MAX, state.bank[player]!)
      return [BET_MIN, 50, BET_MAX].filter((amount) => amount <= most).map((amount) => ({ type: 'bet', amount }))
    }
    const hand = state.hands[player]!
    return [
      ...(canDrawXiDach(hand) ? [{ type: 'draw' } as const] : []),
      ...(canStandXiDach(hand, player === state.dealer) ? [{ type: 'stand' } as const] : []),
    ]
  },

  applyMove(state, player, move): XiDachState {
    if (state.phase === 'over') throw new IllegalMoveError('Ván đã kết thúc')
    const next: XiDachState = {
      ...state,
      deck: [...state.deck],
      hands: state.hands.map((hand) => [...hand]),
      bets: [...state.bets],
      stood: [...state.stood],
    }

    if (move.type === 'bet') {
      if (state.phase !== 'bet') throw new IllegalMoveError('Đã chia bài, không đổi cược được')
      if (player === state.dealer) throw new IllegalMoveError('Nhà cái không đặt cược')
      if (state.bets[player] !== null) throw new IllegalMoveError('Bạn đã đặt cược rồi')
      const { amount } = move
      if (amount < BET_MIN || amount > BET_MAX || amount % BET_STEP !== 0) {
        throw new IllegalMoveError(`Cược từ ${BET_MIN} tới ${BET_MAX}, bội số của ${BET_STEP}`)
      }
      if (amount > state.bank[player]!) throw new IllegalMoveError('Bạn không đủ chip')
      next.bets[player] = amount
      if (xiDach.activePlayers(next).length > 0) return next

      // Đủ cược thì mở bài. Nhà cái có xì bàng, xì dách thì xét luôn.
      const hands = next.hands.map(evaluateXiDach)
      if (isNatural(hands[state.dealer]!)) return { ...next, phase: 'over' }
      next.phase = 'play'
      next.stood = hands.map(isNatural)
      advance(next, state.dealer)
      return next
    }

    if (state.phase === 'bet') throw new IllegalMoveError('Chờ mọi người đặt cược')
    if (player !== state.turn) throw new IllegalMoveError('Chưa tới lượt bạn')
    const hand = state.hands[player]!

    if (move.type === 'draw') {
      if (!canDrawXiDach(hand)) throw new IllegalMoveError('Không rút thêm được nữa, dằn đi')
      next.hands[player]!.push(next.deck.pop()!)
      return next
    }

    const dealer = player === state.dealer
    if (!canStandXiDach(hand, dealer)) {
      throw new IllegalMoveError(`Chưa đủ tuổi, cần ít nhất ${STAND_MIN[dealer ? 'dealer' : 'player']} điểm`)
    }
    next.stood[player] = true
    if (dealer) next.phase = 'over'
    else advance(next, player)
    return next
  },

  viewFor(state, player): XiDachView {
    const dealt = state.phase !== 'bet'
    return {
      you: player,
      hand: dealt ? state.hands[player]! : [],
      cardCounts: state.hands.map((hand) => (dealt ? hand.length : 0)),
      bank: state.bank,
      bonus: state.bonus,
      dealer: state.dealer,
      streak: state.streak,
      bets: state.bets,
      phase: state.phase,
      turn: state.phase === 'play' ? state.turn : null,
      stood: state.stood,
      shown: state.hands.map((hand, seat) =>
        dealt && seat !== state.dealer && isNatural(evaluateXiDach(hand)) ? hand : null,
      ),
      result: state.phase === 'over' ? { hands: state.hands, scores: scoresOf(state) } : null,
    }
  },

  isOver: (state) => state.phase === 'over',
  scores: scoresOf,
  carry: (state) => ({ lead: state.dealer, streak: state.streak }),
} satisfies Game<XiDachState, XiDachMove, XiDachView>
