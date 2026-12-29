import {
  applyBet, awardPots, bettingView, copyBetting, legalBets, liveCount, nextToAct, pay, startBetting,
  type BetMove, type BettingState, type BettingView, type PotResult,
} from '../betting'
import { RANKS, rankOf, shuffledDeck, type Card } from '../cards'
import { IllegalMoveError, type Game } from '../game'

/** Tiền góc mỗi người góp trước khi chia; cũng là mức tố thêm ít nhất. */
export const ANTE = 10

/** Từ yếu tới mạnh: nút, ba tây (ba lá J Q K bất kỳ), liêng (ba lá liên tiếp), sáp (ba lá cùng số). */
export const BAICAO_RANKS = ['points', 'faces', 'straight', 'triple'] as const
export type BaiCaoRank = (typeof BAICAO_RANKS)[number]

export interface BaiCaoHand {
  rank: BaiCaoRank
  /** Số nút, 0–9. */
  points: number
  /** Để so hai tay bài; bằng nhau là hòa. */
  score: number
}

/** A là 1, J Q K là 11 12 13. */
const VALUES: Record<string, number> = { A: 1, J: 11, Q: 12, K: 13 }

export function evaluateBaiCao(hand: readonly Card[]): BaiCaoHand {
  const values = hand.map((card) => VALUES[RANKS[rankOf(card)]!] ?? Number(RANKS[rankOf(card)])).sort((a, b) => a - b)
  const [low, mid, high] = values as [number, number, number]
  const points = values.reduce((sum, value) => sum + (value > 10 ? 0 : value), 0) % 10
  const make = (rank: BaiCaoRank, strength: number) => ({ rank, points, score: BAICAO_RANKS.indexOf(rank) * 100 + strength })
  // Sáp A lớn nhất; Q K A là liêng lớn nhất, A 2 3 nhỏ nhất.
  if (low === high) return make('triple', low === 1 ? 14 : low)
  if (low === 1 && mid === 12 && high === 13) return make('straight', 14)
  if (mid === low + 1 && high === mid + 1) return make('straight', high)
  if (low > 10) return make('faces', 0)
  return make('points', points)
}

/** Dương nếu `a` thắng `b`, 0 nếu hòa. */
export const compareBaiCao = (a: BaiCaoHand, b: BaiCaoHand): number => a.score - b.score

export type BaiCaoMove = BetMove

export interface BaiCaoState extends BettingState {
  hands: Card[][]
  result: BaiCaoResult | null
}

export interface BaiCaoResult extends PotResult {
  /** Bài lật khi so bài; null với người đã úp hoặc khi mọi người khác đều úp. */
  shown: (Card[] | null)[]
}

export interface BaiCaoView extends BettingView {
  hand: Card[]
  result: BaiCaoResult | null
}

/** Chỉ có một vòng cược: mọi người theo bằng nhau hoặc úp hết thì so bài. */
function proceed(state: BaiCaoState, from: number): void {
  const seat = liveCount(state) > 1 ? nextToAct(state, from) : null
  if (seat !== null) {
    state.turn = seat
    return
  }
  const shown = state.hands.map((hand, i) => (liveCount(state) > 1 && !state.folded[i] ? hand : null))
  state.result = { ...awardPots(state, shown.map((hand) => hand && evaluateBaiCao(hand).score)), shown }
}

/** Dựng ván từ bài đã chia sẵn. Test dùng hàm này để đặt tình huống. */
export function dealBaiCao(stacks: number[], button: number, hands: Card[][]): BaiCaoState {
  const state: BaiCaoState = { ...startBetting(stacks, button, ANTE, ANTE), hands, result: null }
  stacks.forEach((_, seat) => pay(state, seat, ANTE))
  proceed(state, button)
  return state
}

export const baiCao = {
  id: 'baicao',
  minPlayers: 2,
  maxPlayers: 10,

  setup({ players, lead = null, bank }, random): BaiCaoState {
    if (!Number.isInteger(players) || players < 2 || players > 10) throw new RangeError('Bài cào cần 2–10 người')
    const deck = shuffledDeck(random)
    const hands = Array.from({ length: players }, () => deck.splice(-3))
    return dealBaiCao(bank ?? Array<number>(players).fill(1000), lead ?? random(players), hands)
  },

  activePlayers: (state) => (state.result ? [] : [state.turn]),
  legalMoves: (state, player) => (state.result || state.turn !== player ? [] : legalBets(state, player)),

  applyMove(state, player, move): BaiCaoState {
    if (state.result) throw new IllegalMoveError('Ván đã kết thúc')
    const next: BaiCaoState = { ...state, ...copyBetting(state) }
    applyBet(next, player, move)
    proceed(next, player)
    return next
  },

  viewFor: (state, player): BaiCaoView => ({
    ...bettingView(state, player, state.result !== null),
    hand: state.hands[player]!,
    result: state.result,
  }),

  isOver: (state) => state.result !== null,
  scores: (state) => state.stacks.map((stack, seat) => stack - state.start[seat]!),
  /** Người nói trước chuyển sang ghế kế tiếp. */
  carry: (state) => ({ lead: (state.button + 1) % state.stacks.length }),
} satisfies Game<BaiCaoState, BaiCaoMove, BaiCaoView>
