import { ANTE, evaluateBaiCao, type BaiCaoResult } from '../baicao/game'
import {
  applyBet, awardPots, bettingView, copyBetting, legalBets, liveCount, nextToAct, pay, startBetting,
  type BetMove, type BettingState, type BettingView,
} from '../betting'
import { RANK_A, RANK_2, rankOf, shuffledDeck, suitOf, type Card } from '../cards'
import { IllegalMoveError, type Game } from '../game'

/** Bích < chuồn < cơ < rô, đánh số theo thứ tự chất trong `SUITS`. */
const SUIT_ORDER = [0, 1, 3, 2]

/**
 * Sáp > liêng > ảnh > điểm, giống Bài cào. `suits`: bằng nhau thì so lá lớn nhất (A lớn nhất, 2 nhỏ nhất)
 * rồi tới chất, nên không bao giờ hòa.
 */
export function liengScore(hand: readonly Card[], suits: boolean): number {
  const { rank, score } = evaluateBaiCao(hand)
  if (!suits) return score * 64
  const low = rank === 'straight' && hand.some((card) => rankOf(card) === RANK_2) // A 2 3: A là lá nhỏ nhất
  const tie = hand.map((card) => {
    const value = rankOf(card) === RANK_2 || (low && rankOf(card) === RANK_A) ? 0 : rankOf(card) + 1
    // Trong dây A 2 3 thì 3 vẫn lớn nhất nên A và 2 bằng 0 cũng được.
    return value * 4 + SUIT_ORDER[suitOf(card)]!
  })
  return score * 64 + Math.max(...tie)
}

export type LiengMove = BetMove

export interface LiengState extends BettingState {
  /** Bằng nhau thì so lá lớn nhất rồi tới chất. */
  suits: boolean
  hands: Card[][]
  result: BaiCaoResult | null
}

export interface LiengView extends BettingView {
  suits: boolean
  hand: Card[]
  result: BaiCaoResult | null
}

/** Một vòng cược: mọi người theo bằng nhau hoặc úp hết thì so bài. */
function proceed(state: LiengState, from: number): void {
  const seat = liveCount(state) > 1 ? nextToAct(state, from) : null
  if (seat !== null) {
    state.turn = seat
    return
  }
  const shown = state.hands.map((hand, i) => (liveCount(state) > 1 && !state.folded[i] ? hand : null))
  state.result = { ...awardPots(state, shown.map((hand) => hand && liengScore(hand, state.suits))), shown }
}

/** Dựng ván từ bài đã chia sẵn, ghế `first` nói trước. Test dùng hàm này để đặt tình huống. */
export function dealLieng(stacks: number[], first: number, hands: Card[][], suits = false): LiengState {
  const button = (first - 1 + stacks.length) % stacks.length
  const state: LiengState = { ...startBetting(stacks, button, ANTE, ANTE), suits, hands, result: null }
  stacks.forEach((_, seat) => pay(state, seat, ANTE))
  proceed(state, button)
  return state
}

export const lieng = {
  id: 'lieng',
  minPlayers: 2,
  maxPlayers: 10,

  setup({ players, lead = null, bank, options = {} }, random): LiengState {
    if (!Number.isInteger(players) || players < 2 || players > 10) throw new RangeError('Liêng cần 2–10 người')
    const deck = shuffledDeck(random)
    const hands = Array.from({ length: players }, () => deck.splice(-3))
    return dealLieng(bank ?? Array<number>(players).fill(1000), lead ?? random(players), hands, options.suits ?? false)
  },

  activePlayers: (state) => (state.result ? [] : [state.turn]),
  legalMoves: (state, player) => (state.result || state.turn !== player ? [] : legalBets(state, player)),

  applyMove(state, player, move): LiengState {
    if (state.result) throw new IllegalMoveError('Ván đã kết thúc')
    const next: LiengState = { ...state, ...copyBetting(state) }
    applyBet(next, player, move)
    proceed(next, player)
    return next
  },

  viewFor: (state, player): LiengView => ({
    ...bettingView(state, player, state.result !== null),
    suits: state.suits,
    hand: state.hands[player]!,
    result: state.result,
  }),

  isOver: (state) => state.result !== null,
  scores: (state) => state.stacks.map((stack, seat) => stack - state.start[seat]!),
  /** Người ăn gà nói trước ở ván sau. */
  carry: (state) => ({ lead: state.result?.pots[0]?.winners[0] ?? 0 }),
} satisfies Game<LiengState, LiengMove, LiengView>
