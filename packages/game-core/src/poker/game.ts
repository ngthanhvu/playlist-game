import {
  applyBet, awardPots, bettingView, copyBetting, legalBets, liveCount, nextToAct, pay, startBetting,
  type BetAction, type BetMove, type BettingState, type BettingView, type PotResult,
} from '../betting'
import { shuffledDeck, type Card } from '../cards'
import { IllegalMoveError, type Game } from '../game'
import { evaluatePoker, type PokerHandName } from './hands'

export const SMALL_BLIND = 5
export const BIG_BLIND = 10

export type PokerMove = BetMove
export type PokerAction = BetAction

export interface PokerState extends BettingState {
  hands: Card[][]
  deck: Card[]
  board: Card[]
  result: PokerResult | null
}

export interface PokerResult {
  pots: (PotResult['pots'][number] & { hand: PokerHandName | null })[]
  refund: PotResult['refund']
  /** Bài lật khi so bài; null với người đã bỏ hoặc khi mọi người khác đều bỏ. */
  shown: (Card[] | null)[]
  names: (PokerHandName | null)[]
}

export interface PokerView extends BettingView {
  hand: Card[]
  board: Card[]
  result: PokerResult | null
}

/** Tìm người phải hành động tiếp sau `from`; hết thì mở bài chung, hết vòng thì so bài. */
function proceed(state: PokerState, from: number): void {
  if (liveCount(state) === 1) return finish(state)
  while (true) {
    const seat = nextToAct(state, from)
    if (seat !== null) {
      state.turn = seat
      return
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
  const contested = liveCount(state) > 1
  const hands = state.hands.map((hand, seat) =>
    contested && !state.folded[seat] ? evaluatePoker([...hand, ...state.board]) : null,
  )
  const { pots, refund } = awardPots(state, hands.map((hand) => hand?.score ?? null))
  state.result = {
    refund,
    shown: state.hands.map((hand, seat) => (hands[seat] ? hand : null)),
    names: hands.map((hand) => hand?.name ?? null),
    pots: pots.map((pot) => ({ ...pot, hand: hands[pot.winners[0]!]?.name ?? null })),
  }
}

/** Dựng ván từ bộ bài đã xếp sẵn. Test dùng hàm này để đặt tình huống. */
export function dealPoker(stacks: number[], button: number, deck: Card[]): PokerState {
  const n = stacks.length
  const rest = [...deck]
  const state: PokerState = {
    ...startBetting(stacks, button, BIG_BLIND, BIG_BLIND),
    hands: stacks.map(() => rest.splice(-2)),
    deck: rest,
    board: [],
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
  legalMoves: (state, player) => (state.result || state.turn !== player ? [] : legalBets(state, player)),

  applyMove(state, player, move): PokerState {
    if (state.result) throw new IllegalMoveError('Ván đã kết thúc')
    const next: PokerState = { ...state, ...copyBetting(state), deck: [...state.deck], board: [...state.board] }
    applyBet(next, player, move)
    proceed(next, player)
    return next
  },

  viewFor: (state, player): PokerView => ({
    ...bettingView(state, player, state.result !== null),
    hand: state.hands[player]!,
    board: state.board,
    result: state.result,
  }),

  isOver: (state) => state.result !== null,
  scores: (state) => state.stacks.map((stack, seat) => stack - state.start[seat]!),
  /** Nút dealer chuyển sang người kế tiếp. */
  carry: (state) => ({ lead: (state.button + 1) % state.stacks.length }),
} satisfies Game<PokerState, PokerMove, PokerView>
