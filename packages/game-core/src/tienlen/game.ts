import { shuffledDeck, sortCards, type Card } from '../cards'
import { IllegalMoveError, type Game } from '../game'
import { beats, classify, isBomb, legalCombos, type Combo } from './combos'
import {
  INSTANT_WIN_SCORE,
  PLACE_SCORES,
  instantWin,
  leftoverPenalty,
  type InstantWin,
  type LeftoverPenalty,
} from './scoring'

export type TienLenMove = { type: 'play'; cards: Card[] } | { type: 'pass' }

export interface TablePlay {
  player: number
  combo: Combo
  /** Nước này vừa chặt heo hoặc chặt hàng. */
  chop: boolean
}

export interface TienLenState {
  hands: Card[][]
  turn: number
  /** Bộ đang phải đè; null khi người tới lượt được đi đầu vòng. */
  table: TablePlay | null
  /** Ai đã bỏ lượt trong vòng này. */
  passed: boolean[]
  /** Các ghế đã xong, theo thứ tự về đích. */
  finished: number[]
  mustInclude: Card | null
  instant: { player: number; kind: InstantWin } | null
}

export interface TienLenResult {
  /** Ghế theo thứ tự về đích. Khi tới trắng chỉ có người thắng. */
  ranking: number[]
  scores: number[]
  /** Bài còn lại, lật ngửa khi hết ván. */
  hands: Card[][]
  penalties: (LeftoverPenalty | null)[]
  instant: InstantWin | null
}

export interface TienLenView {
  you: number
  hand: Card[]
  cardCounts: number[]
  turn: number | null
  table: TablePlay | null
  passed: boolean[]
  finished: number[]
  mustInclude: Card | null
  result: TienLenResult | null
}

/** Tới trắng mạnh yếu theo thứ tự này nếu hai người cùng có. */
const INSTANT_ORDER: InstantWin[] = ['four-twos', 'dragon', 'five-pair-run', 'six-pairs']

/** Dựng ván từ bài đã chia sẵn. Test dùng hàm này để đặt tình huống. */
export function dealt(hands: Card[][], previousWinner: number | null = null): TienLenState {
  const sorted = hands.map(sortCards)
  const lowest = Math.min(...sorted.map((hand) => hand[0]!))
  const opener = sorted.findIndex((hand) => hand[0] === lowest)

  const instants = sorted
    .map((hand, player) => ({ player, kind: instantWin(hand) }))
    .filter((x): x is { player: number; kind: InstantWin } => x.kind !== null)
    .sort((a, b) => INSTANT_ORDER.indexOf(a.kind) - INSTANT_ORDER.indexOf(b.kind))

  return {
    hands: sorted,
    turn: previousWinner ?? opener,
    table: null,
    passed: sorted.map(() => false),
    finished: [],
    mustInclude: previousWinner === null ? lowest : null,
    instant: instants[0] ?? null,
  }
}

const isOver = (state: TienLenState): boolean =>
  state.instant !== null || state.finished.length === state.hands.length

/** Chuyển lượt sau khi `player` vừa đánh hoặc bỏ. Sửa trực tiếp `state` (đã là bản sao). */
function advance(state: TienLenState, player: number): void {
  const n = state.hands.length
  const leader = state.table!.player
  for (let step = 1; step < n; step++) {
    const seat = (player + step) % n
    if (seat !== leader && !state.passed[seat] && !state.finished.includes(seat)) {
      state.turn = seat
      return
    }
  }
  // Không ai đè nữa: vòng mới. Người thắng vòng đã hết bài thì người kế tiếp được đi.
  let seat = leader
  while (state.finished.includes(seat)) seat = (seat + 1) % n
  state.turn = seat
  state.table = null
  state.passed = state.passed.map(() => false)
}

function applyMove(state: TienLenState, player: number, move: TienLenMove): TienLenState {
  if (isOver(state)) throw new IllegalMoveError('Ván đã kết thúc')
  if (player !== state.turn) throw new IllegalMoveError('Chưa tới lượt bạn')

  const next: TienLenState = {
    ...state,
    hands: [...state.hands],
    passed: [...state.passed],
    finished: [...state.finished],
  }

  if (move.type === 'pass') {
    if (!state.table) throw new IllegalMoveError('Bạn đi đầu vòng nên phải đánh')
    next.passed[player] = true
    advance(next, player)
    return next
  }

  const hand = state.hands[player]!
  if (!move.cards.every((card) => hand.includes(card))) {
    throw new IllegalMoveError('Bạn không có lá bài này')
  }
  const combo = classify(move.cards)
  if (!combo) throw new IllegalMoveError('Các lá này không thành bộ')
  if (state.mustInclude !== null && !combo.cards.includes(state.mustInclude)) {
    throw new IllegalMoveError('Nước đầu phải có lá nhỏ nhất')
  }
  if (state.table && !beats(combo, state.table.combo)) {
    throw new IllegalMoveError('Bộ này không đè được bài trên bàn')
  }

  next.hands[player] = hand.filter((card) => !combo.cards.includes(card))
  next.table = { player, combo, chop: state.table !== null && isBomb(combo) }
  next.mustInclude = null

  if (next.hands[player].length === 0) {
    next.finished.push(player)
    if (next.finished.length === next.hands.length - 1) {
      next.finished.push(next.hands.findIndex((_, seat) => !next.finished.includes(seat)))
      return next
    }
  }
  advance(next, player)
  return next
}

function resultOf(state: TienLenState): TienLenResult {
  const n = state.hands.length
  if (state.instant) {
    const winner = state.instant.player
    return {
      ranking: [winner],
      scores: state.hands.map((_, seat) =>
        seat === winner ? INSTANT_WIN_SCORE * (n - 1) : -INSTANT_WIN_SCORE,
      ),
      hands: state.hands,
      penalties: state.hands.map(() => null),
      instant: state.instant.kind,
    }
  }
  const penalties = state.hands.map((hand) => (hand.length > 0 ? leftoverPenalty(hand) : null))
  return {
    ranking: state.finished,
    scores: state.hands.map(
      (_, seat) => PLACE_SCORES[n]![state.finished.indexOf(seat)]! - (penalties[seat]?.total ?? 0),
    ),
    hands: state.hands,
    penalties,
    instant: null,
  }
}

export const tienLen = {
  id: 'tienlen',
  minPlayers: 2,
  maxPlayers: 4,

  setup({ players, lead = null }, random) {
    if (!Number.isInteger(players) || players < 2 || players > 4) {
      throw new RangeError('Tiến lên cần 2–4 người')
    }
    const deck = shuffledDeck(random)
    const hands = Array.from({ length: players }, (_, i) => deck.slice(i * 13, (i + 1) * 13))
    return dealt(hands, lead)
  },

  activePlayers: (state) => (isOver(state) ? [] : [state.turn]),

  legalMoves(state, player): TienLenMove[] {
    if (isOver(state) || state.turn !== player) return []
    const plays: TienLenMove[] = legalCombos(
      state.hands[player]!,
      state.table?.combo ?? null,
      state.mustInclude,
    ).map((combo) => ({ type: 'play', cards: combo.cards }))
    return state.table ? [...plays, { type: 'pass' }] : plays
  },

  applyMove,

  viewFor: (state, player): TienLenView => ({
    you: player,
    hand: state.hands[player]!,
    cardCounts: state.hands.map((hand) => hand.length),
    turn: isOver(state) ? null : state.turn,
    table: state.table,
    passed: state.passed,
    finished: state.finished,
    // Lá mở màn chỉ báo cho người phải đánh nó.
    mustInclude: state.turn === player ? state.mustInclude : null,
    result: isOver(state) ? resultOf(state) : null,
  }),

  isOver,

  scores(state) {
    if (!isOver(state)) throw new Error('Ván chưa kết thúc')
    return resultOf(state).scores
  },

  /** Người về nhất đi trước ván sau. */
  carry: (state) => ({ lead: state.instant?.player ?? state.finished[0]!, streak: 0 }),
} satisfies Game<TienLenState, TienLenMove, TienLenView>
