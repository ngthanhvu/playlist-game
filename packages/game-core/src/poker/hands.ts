import { RANK_2, rankOf, suitOf, type Card } from '../cards'

/** Từ yếu tới mạnh; vị trí trong mảng là hạng của bộ bài. */
export const POKER_HANDS = [
  'high', 'pair', 'two-pair', 'trips', 'straight', 'flush', 'full-house', 'quads', 'straight-flush',
] as const
export type PokerHandName = (typeof POKER_HANDS)[number]

export interface PokerHand {
  name: PokerHandName
  /** So hai bộ bài chỉ cần so số này; bằng nhau là hòa. */
  score: number
}

/** 2 = 0, ..., A = 12. Khác thứ tự lá trong Tiến lên, nơi 2 là lớn nhất. */
const valueOf = (card: Card): number => {
  const rank = rankOf(card)
  return rank === RANK_2 ? 0 : rank + 1
}

/** Lá cao nhất của sảnh trong tập giá trị (mỗi giá trị một bit), hoặc -1. A dùng được cả hai đầu. */
function straightHigh(mask: number): number {
  const bits = (mask << 1) | ((mask >> 12) & 1)
  for (let high = 13; high >= 4; high--) {
    if (((bits >> (high - 4)) & 31) === 31) return high - 1
  }
  return -1
}

/** Bộ 5 lá mạnh nhất trong 5–7 lá. */
export function evaluatePoker(cards: readonly Card[]): PokerHand {
  const counts = new Array<number>(13).fill(0)
  const suitMasks = [0, 0, 0, 0]
  const suitCounts = [0, 0, 0, 0]
  let mask = 0
  for (const card of cards) {
    const value = valueOf(card)
    const suit = suitOf(card)
    counts[value]!++
    suitCounts[suit]!++
    suitMasks[suit]! |= 1 << value
    mask |= 1 << value
  }

  const result = (category: number, values: number[]): PokerHand => {
    let score = category
    for (let i = 0; i < 5; i++) score = score * 13 + (values[i] ?? 0)
    return { name: POKER_HANDS[category]!, score }
  }
  /** `count` giá trị cao nhất, bỏ qua các giá trị trong `used`. */
  const highest = (from: number, count: number, ...used: number[]): number[] => {
    const values: number[] = []
    for (let value = 12; value >= 0 && values.length < count; value--) {
      if (from & (1 << value) && !used.includes(value)) values.push(value)
    }
    return values
  }

  const flush = suitCounts.findIndex((n) => n >= 5)
  if (flush >= 0) {
    const high = straightHigh(suitMasks[flush]!)
    if (high >= 0) return result(8, [high])
  }
  const having = (n: number) => {
    const values: number[] = []
    for (let value = 12; value >= 0; value--) if (counts[value] === n) values.push(value)
    return values
  }
  const quads = having(4)
  if (quads.length > 0) return result(7, [quads[0]!, ...highest(mask, 1, quads[0]!)])
  const trips = having(3)
  const pairs = having(2)
  if (trips.length > 0 && trips.length + pairs.length >= 2) {
    // Có hai bộ ba thì bộ ba nhỏ dùng làm đôi.
    return result(6, [trips[0]!, Math.max(trips[1] ?? -1, pairs[0] ?? -1)])
  }
  if (flush >= 0) return result(5, highest(suitMasks[flush]!, 5))
  const high = straightHigh(mask)
  if (high >= 0) return result(4, [high])
  if (trips.length > 0) return result(3, [trips[0]!, ...highest(mask, 2, trips[0]!)])
  if (pairs.length >= 2) return result(2, [pairs[0]!, pairs[1]!, ...highest(mask, 1, pairs[0]!, pairs[1]!)])
  if (pairs.length === 1) return result(1, [pairs[0]!, ...highest(mask, 3, pairs[0]!)])
  return result(0, highest(mask, 5))
}
