import { RANKS, rankOf, shuffledDeck, type Card } from '../cards'
import { IllegalMoveError, type Game } from '../game'
import { BET_MAX, BET_MIN, BET_STEP, DEALER_ROUNDS } from '../xidach/game'

export interface BaiCaoHand {
  /** Ba tây: cả ba lá đều là J, Q, K. Lớn nhất. */
  faces: boolean
  /** Số nút, 0–9. */
  points: number
}

export function evaluateBaiCao(hand: readonly Card[]): BaiCaoHand {
  const names = hand.map((card) => RANKS[rankOf(card)]!)
  const total = names.reduce((sum, name) => sum + (name === 'A' ? 1 : 'JQK'.includes(name) ? 0 : Number(name)), 0)
  return { faces: names.length === 3 && names.every((name) => 'JQK'.includes(name)), points: total % 10 }
}

/** Dương nếu `a` thắng `b`, 0 nếu hòa. */
export const compareBaiCao = (a: BaiCaoHand, b: BaiCaoHand): number =>
  Number(a.faces) - Number(b.faces) || a.points - b.points

export type BaiCaoMove =
  | { type: 'bet'; amount: number }
  /** Ngửa bài cho cả bàn xem. */
  | { type: 'open' }

export interface BaiCaoState {
  /** Ba tây ăn ba, chín nút ăn đôi. */
  bonus: boolean
  hands: Card[][]
  bank: number[]
  dealer: number
  /** Số ván liên tiếp người này đã làm cái, tính cả ván này. */
  streak: number
  /** Null khi chưa đặt; nhà cái luôn null. */
  bets: (number | null)[]
  phase: 'bet' | 'open' | 'over'
  opened: boolean[]
}

export interface BaiCaoView {
  you: number
  /** Rỗng khi chưa đặt cược xong. */
  hand: Card[]
  bank: number[]
  bonus: boolean
  dealer: number
  streak: number
  bets: (number | null)[]
  phase: BaiCaoState['phase']
  /** Bài đã ngửa, null là còn úp. */
  shown: (Card[] | null)[]
  result: { hands: Card[][]; scores: number[] } | null
}

const payout = (state: BaiCaoState, { faces, points }: BaiCaoHand) =>
  !state.bonus ? 1 : faces ? 3 : points === 9 ? 2 : 1

function scoresOf(state: BaiCaoState): number[] {
  const hands = state.hands.map(evaluateBaiCao)
  const dealerHand = hands[state.dealer]!
  const scores = hands.map(() => 0)
  hands.forEach((hand, seat) => {
    if (seat === state.dealer) return
    const result = Math.sign(compareBaiCao(hand, dealerHand))
    if (result === 0) return
    const amount = state.bets[seat]! * payout(state, result > 0 ? hand : dealerHand) * result
    scores[seat]! += amount
    scores[state.dealer]! -= amount
  })
  return scores
}

export const baiCao = {
  id: 'baicao',
  minPlayers: 2,
  maxPlayers: 10,

  setup({ players, lead = null, streak = 0, bank, options = {} }, random): BaiCaoState {
    if (!Number.isInteger(players) || players < 2 || players > 10) throw new RangeError('Bài cào cần 2–10 người')
    const rotate = lead !== null && streak >= DEALER_ROUNDS
    const deck = shuffledDeck(random)
    return {
      bonus: options.bonus ?? false,
      hands: Array.from({ length: players }, () => deck.splice(-3)),
      bank: bank ?? Array<number>(players).fill(1000),
      dealer: lead === null ? 0 : rotate ? (lead + 1) % players : lead,
      streak: lead === null || rotate ? 1 : streak + 1,
      bets: Array<number | null>(players).fill(null),
      phase: 'bet',
      opened: Array<boolean>(players).fill(false),
    }
  },

  /** Nhà con đặt cược cùng lúc, rồi cả bàn ngửa bài cùng lúc. */
  activePlayers(state): number[] {
    if (state.phase === 'over') return []
    if (state.phase === 'bet') return state.bets.flatMap((bet, seat) => (bet === null && seat !== state.dealer ? [seat] : []))
    return state.opened.flatMap((opened, seat) => (opened ? [] : [seat]))
  },

  legalMoves(state, player): BaiCaoMove[] {
    if (!baiCao.activePlayers(state).includes(player)) return []
    if (state.phase === 'open') return [{ type: 'open' }]
    const most = Math.min(BET_MAX, state.bank[player]!)
    return [BET_MIN, 50, BET_MAX].filter((amount) => amount <= most).map((amount) => ({ type: 'bet', amount }))
  },

  applyMove(state, player, move): BaiCaoState {
    if (state.phase === 'over') throw new IllegalMoveError('Ván đã kết thúc')

    if (move.type === 'bet') {
      if (state.phase !== 'bet') throw new IllegalMoveError('Đã chia bài, không đổi cược được')
      if (player === state.dealer) throw new IllegalMoveError('Nhà cái không đặt cược')
      if (state.bets[player] !== null) throw new IllegalMoveError('Bạn đã đặt cược rồi')
      const { amount } = move
      if (amount < BET_MIN || amount > BET_MAX || amount % BET_STEP !== 0) {
        throw new IllegalMoveError(`Cược từ ${BET_MIN} tới ${BET_MAX}, bội số của ${BET_STEP}`)
      }
      if (amount > state.bank[player]!) throw new IllegalMoveError('Bạn không đủ chip')
      const next = { ...state, bets: state.bets.map((bet, seat) => (seat === player ? amount : bet)) }
      return baiCao.activePlayers(next).length > 0 ? next : { ...next, phase: 'open' }
    }

    if (state.phase === 'bet') throw new IllegalMoveError('Chờ mọi người đặt cược')
    if (state.opened[player]) throw new IllegalMoveError('Bạn đã ngửa bài rồi')
    const opened = state.opened.map((open, seat) => open || seat === player)
    return { ...state, opened, phase: opened.every(Boolean) ? 'over' : 'open' }
  },

  viewFor(state, player): BaiCaoView {
    return {
      you: player,
      hand: state.phase === 'bet' ? [] : state.hands[player]!,
      bank: state.bank,
      bonus: state.bonus,
      dealer: state.dealer,
      streak: state.streak,
      bets: state.bets,
      phase: state.phase,
      shown: state.hands.map((hand, seat) => (state.opened[seat] ? hand : null)),
      result: state.phase === 'over' ? { hands: state.hands, scores: scoresOf(state) } : null,
    }
  },

  isOver: (state) => state.phase === 'over',
  scores: scoresOf,
  carry: (state) => ({ lead: state.dealer, streak: state.streak }),
} satisfies Game<BaiCaoState, BaiCaoMove, BaiCaoView>
