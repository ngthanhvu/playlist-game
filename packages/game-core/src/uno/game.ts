import { IllegalMoveError, type Game, type RandomInt } from '../game'
import { UNO_COLORS, UNO_DECK_SIZE, unoFace, type UnoCard, type UnoColor } from './cards'

export interface UnoOptions {
  /** Cộng dồn +2 lên +2, +4 lên +4. */
  stack: boolean
  /** Được thách lá +4. */
  challenge: boolean
}

export type UnoMove =
  | { type: 'play'; card: UnoCard; color?: UnoColor; uno?: boolean }
  /** Bốc một lá, hoặc nhận hết số lá đang bị phạt. */
  | { type: 'draw' }
  /** Giữ lá vừa bốc. */
  | { type: 'pass' }
  | { type: 'challenge' }
  /** Hô UNO sau khi đã đánh, trước khi bị bắt. */
  | { type: 'uno' }
  /** Bắt người quên hô UNO. */
  | { type: 'catch' }

export type UnoEvent =
  | { type: 'play'; player: number; card: UnoCard }
  | { type: 'draw'; player: number; count: number }
  | { type: 'pass'; player: number }
  | { type: 'uno'; player: number }
  | { type: 'catch'; player: number; by: number }
  /** `player` thách `target`; `won` là thách đúng. */
  | { type: 'challenge'; player: number; target: number; won: boolean; count: number }

interface Penalty {
  kind: 'draw2' | 'wild4'
  count: number
  /** Người vừa đánh lá phạt cuối. */
  by: number
  /** Lúc đánh +4 người đó còn lá đúng màu, tức là thách sẽ thắng. */
  bluff: boolean
}

export interface UnoState {
  options: UnoOptions
  hands: UnoCard[][]
  /** Lá cuối mảng là lá trên cùng. */
  deck: UnoCard[]
  discard: UnoCard[]
  color: UnoColor
  turn: number
  direction: 1 | -1
  penalty: Penalty | null
  /** Lá người tới lượt vừa bốc và được đánh ngay. */
  drawn: UnoCard | null
  /** Người còn một lá mà quên hô UNO. */
  forgot: number | null
  winner: number | null
  last: UnoEvent | null
}

export interface UnoView {
  you: number
  hand: UnoCard[]
  cardCounts: number[]
  options: UnoOptions
  top: UnoCard
  color: UnoColor
  turn: number | null
  direction: 1 | -1
  penalty: { kind: Penalty['kind']; count: number; by: number } | null
  drawn: UnoCard | null
  forgot: number | null
  deckCount: number
  last: UnoEvent | null
  result: { winner: number; hands: UnoCard[][] } | null
}

const HAND_SIZE = 7

/** Lá này có đánh được không, tính từ những gì người tới lượt thấy. */
export function canPlayUno(view: Pick<UnoView, 'options' | 'top' | 'color' | 'penalty' | 'drawn'>, card: UnoCard): boolean {
  if (view.drawn !== null && view.drawn !== card) return false
  const face = unoFace(card)
  if (view.penalty) return view.options.stack && face.kind === view.penalty.kind
  if (face.color === null || face.color === view.color) return true
  const top = unoFace(view.top)
  return face.kind === top.kind && face.digit === top.digit
}

const topOf = (state: UnoState): UnoCard => state.discard[state.discard.length - 1]!
const visible = (state: UnoState) => ({ ...state, top: topOf(state) })

function shuffle(cards: UnoCard[], random: RandomInt): UnoCard[] {
  const result = [...cards]
  for (let i = result.length - 1; i > 0; i--) {
    const j = random(i + 1)
    ;[result[i], result[j]] = [result[j]!, result[i]!]
  }
  return result
}

/** Bốc tối đa `count` lá; hết bộ bài thì xáo lại chồng đã đánh. Trả về số lá bốc được. */
function drawCards(state: UnoState, player: number, count: number, random: RandomInt): number {
  let drawn = 0
  for (; drawn < count; drawn++) {
    if (state.deck.length === 0) {
      state.deck = shuffle(state.discard.slice(0, -1), random)
      state.discard = state.discard.slice(-1)
      if (state.deck.length === 0) break // mọi lá đều đang trên tay
    }
    state.hands[player]!.push(state.deck.pop()!)
  }
  return drawn
}

function step(state: UnoState, count = 1): void {
  const n = state.hands.length
  state.turn = (((state.turn + state.direction * count) % n) + n) % n
  state.drawn = null
}

function applyMove(state: UnoState, player: number, move: UnoMove, random: RandomInt): UnoState {
  if (state.winner !== null) throw new IllegalMoveError('Ván đã kết thúc')
  const next: UnoState = {
    ...state,
    hands: state.hands.map((hand) => [...hand]),
    deck: [...state.deck],
    discard: [...state.discard],
  }

  // Hai nước này không cần tới lượt.
  if (move.type === 'uno') {
    if (state.forgot !== player) throw new IllegalMoveError('Bạn không cần hô UNO lúc này')
    next.forgot = null
    next.last = { type: 'uno', player }
    return next
  }
  if (move.type === 'catch') {
    if (state.forgot === null || state.forgot === player) throw new IllegalMoveError('Chậm rồi, không bắt được nữa')
    drawCards(next, state.forgot, 2, random)
    next.last = { type: 'catch', player: state.forgot, by: player }
    next.forgot = null
    return next
  }

  if (player !== state.turn) throw new IllegalMoveError('Chưa tới lượt bạn')
  // Có người đi nước tiếp theo thì hết cơ hội bắt lỗi UNO.
  next.forgot = null

  if (move.type === 'draw') {
    if (state.drawn !== null) throw new IllegalMoveError('Bạn đã bốc rồi')
    if (state.penalty) {
      const count = drawCards(next, player, state.penalty.count, random)
      next.penalty = null
      next.last = { type: 'draw', player, count }
      step(next)
      return next
    }
    const count = drawCards(next, player, 1, random)
    next.last = { type: 'draw', player, count }
    const card = next.hands[player]![next.hands[player]!.length - 1]!
    if (count === 1 && canPlayUno(visible(next), card)) next.drawn = card
    else step(next)
    return next
  }

  if (move.type === 'pass') {
    if (state.drawn === null) throw new IllegalMoveError('Phải bốc một lá trước đã')
    next.last = { type: 'pass', player }
    step(next)
    return next
  }

  if (move.type === 'challenge') {
    const { penalty } = state
    if (!state.options.challenge || penalty?.kind !== 'wild4') throw new IllegalMoveError('Không có lá +4 để thách')
    const loser = penalty.bluff ? penalty.by : player
    const count = drawCards(next, loser, penalty.count + (penalty.bluff ? 0 : 2), random)
    next.penalty = null
    next.last = { type: 'challenge', player, target: penalty.by, won: penalty.bluff, count }
    // Thách đúng thì được đánh tiếp; thách sai thì mất lượt.
    if (!penalty.bluff) step(next)
    return next
  }

  const { card } = move
  const hand = next.hands[player]!
  if (!hand.includes(card)) throw new IllegalMoveError('Bạn không có lá bài này')
  if (!canPlayUno(visible(state), card)) {
    throw new IllegalMoveError(state.penalty ? `Phải bốc ${state.penalty.count} lá` : 'Lá này không hợp với lá trên bàn')
  }
  const face = unoFace(card)
  if (face.color === null && move.color === undefined) throw new IllegalMoveError('Chọn màu đã')

  next.hands[player] = hand.filter((other) => other !== card)
  next.discard.push(card)
  next.color = face.color ?? move.color!
  next.last = { type: 'play', player, card }

  if (next.hands[player].length === 0) {
    next.winner = player
    next.penalty = null
    return next
  }
  if (next.hands[player].length === 1 && !move.uno) next.forgot = player

  if (face.kind === 'draw2' || face.kind === 'wild4') {
    next.penalty = {
      kind: face.kind,
      count: (state.penalty?.count ?? 0) + (face.kind === 'draw2' ? 2 : 4),
      by: player,
      bluff: next.hands[player].some((other) => unoFace(other).color === state.color),
    }
  }
  if (face.kind === 'reverse') next.direction = state.direction === 1 ? -1 : 1
  const skips = face.kind === 'skip' || (face.kind === 'reverse' && next.hands.length === 2)
  step(next, skips ? 2 : 1)
  return next
}

export const uno = {
  id: 'uno',
  minPlayers: 2,
  maxPlayers: 10,

  setup({ players, lead = null, options = {} }, random): UnoState {
    if (!Number.isInteger(players) || players < 2 || players > 10) throw new RangeError('UNO cần 2–10 người')
    const deck = shuffle(Array.from({ length: UNO_DECK_SIZE }, (_, i) => i), random)
    const hands = Array.from({ length: players }, () => deck.splice(-HAND_SIZE))
    // Lật lá đầu tiên là lá số, để ván không mở màn bằng một hình phạt.
    const first = deck.findLastIndex((card) => unoFace(card).kind === 'number')
    const [top] = deck.splice(first, 1)
    return {
      options: { stack: options.stack ?? true, challenge: options.challenge ?? false },
      hands,
      deck,
      discard: [top!],
      color: unoFace(top!).color!,
      turn: lead ?? random(players),
      direction: 1,
      penalty: null,
      drawn: null,
      forgot: null,
      winner: null,
      last: null,
    }
  },

  activePlayers: (state) => (state.winner === null ? [state.turn] : []),

  legalMoves(state, player): UnoMove[] {
    if (state.winner !== null) return []
    const moves: UnoMove[] = []
    if (state.forgot === player) moves.push({ type: 'uno' })
    else if (state.forgot !== null) moves.push({ type: 'catch' })
    if (state.turn !== player) return moves
    for (const card of state.hands[player]!) {
      if (!canPlayUno(visible(state), card)) continue
      if (unoFace(card).color === null) UNO_COLORS.forEach((color) => moves.push({ type: 'play', card, color, uno: true }))
      else moves.push({ type: 'play', card, uno: true })
    }
    moves.push({ type: state.drawn === null ? 'draw' : 'pass' })
    if (state.options.challenge && state.penalty?.kind === 'wild4') moves.push({ type: 'challenge' })
    return moves
  },

  applyMove,

  viewFor: (state, player): UnoView => ({
    you: player,
    hand: state.hands[player]!,
    cardCounts: state.hands.map((hand) => hand.length),
    options: state.options,
    top: topOf(state),
    color: state.color,
    turn: state.winner === null ? state.turn : null,
    direction: state.direction,
    // `bluff` là thông tin kín, không gửi đi.
    penalty: state.penalty && { kind: state.penalty.kind, count: state.penalty.count, by: state.penalty.by },
    drawn: state.turn === player ? state.drawn : null,
    forgot: state.forgot,
    deckCount: state.deck.length,
    last: state.last,
    result: state.winner === null ? null : { winner: state.winner, hands: state.hands },
  }),

  isOver: (state) => state.winner !== null,

  /** Người hết bài trước được một ván thắng. */
  scores: (state) => state.hands.map((_, seat) => (seat === state.winner ? 1 : 0)),

  carry: (state) => ({ lead: state.winner!, streak: 0 }),
} satisfies Game<UnoState, UnoMove, UnoView>
