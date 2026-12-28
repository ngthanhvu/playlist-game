import { RANK_2, rankOf, sortCards, type Card } from '../cards'

export type ComboType = 'single' | 'pair' | 'triple' | 'four' | 'straight' | 'pairs'

export interface Combo {
  type: ComboType
  /** Đã sắp tăng dần. */
  cards: Card[]
  /** Số hạng: sảnh 5 lá là 5, ba đôi thông là 3, các bộ khác là 1. */
  length: number
  /** Lá lớn nhất, dùng để so hai bộ cùng loại. */
  top: Card
}

/** Nhận diện bộ bài; null nếu không phải bộ hợp lệ. */
export function classify(input: readonly Card[]): Combo | null {
  const cards = sortCards(input)
  const n = cards.length
  if (n === 0 || new Set(cards).size !== n) return null
  const ranks = cards.map(rankOf)
  const first = ranks[0]!
  const top = cards[n - 1]!
  const combo = (type: ComboType, length = 1): Combo => ({ type, cards, length, top })

  if (ranks.every((r) => r === first)) {
    return combo((['single', 'pair', 'triple', 'four'] as const)[n - 1]!)
  }
  // Heo không nằm trong sảnh hay đôi thông.
  if (ranks[n - 1] === RANK_2) return null
  if (n >= 3 && ranks.every((r, i) => r === first + i)) return combo('straight', n)
  if (n >= 6 && n % 2 === 0 && ranks.every((r, i) => r === first + (i >> 1))) {
    return combo('pairs', n / 2)
  }
  return null
}

/** Tứ quý và đôi thông: "hàng", dùng để chặt. */
export const isBomb = (combo: Combo): boolean => combo.type === 'four' || combo.type === 'pairs'

const isTwos = (combo: Combo, type: ComboType): boolean =>
  combo.type === type && rankOf(combo.top) === RANK_2

/** `next` có đè được `current` không. */
export function beats(next: Combo, current: Combo): boolean {
  if (next.type === current.type && next.length === current.length) return next.top > current.top

  if (next.type === 'pairs' && next.length === 3) return isTwos(current, 'single')
  if (next.type === 'four') {
    return (
      isTwos(current, 'single') ||
      isTwos(current, 'pair') ||
      (current.type === 'pairs' && current.length === 3)
    )
  }
  if (next.type === 'pairs' && next.length >= 4) {
    return (
      isTwos(current, 'single') ||
      isTwos(current, 'pair') ||
      current.type === 'four' ||
      (current.type === 'pairs' && current.length < next.length)
    )
  }
  return false
}

function subsets(cards: readonly Card[], size: number): Card[][] {
  if (size === 0) return [[]]
  return cards.flatMap((card, i) => subsets(cards.slice(i + 1), size - 1).map((rest) => [card, ...rest]))
}

/** Mọi bộ hợp lệ có thể lập từ tay bài. */
export function allCombos(hand: readonly Card[]): Combo[] {
  const byRank: Card[][] = Array.from({ length: 13 }, () => [])
  for (const card of sortCards(hand)) byRank[rankOf(card)]!.push(card)

  const found: Card[][] = []
  for (const cards of byRank) {
    for (let size = 1; size <= cards.length; size++) found.push(...subsets(cards, size))
  }
  // Nối các hạng liên tiếp: mỗi hạng góp 1 lá (sảnh) hoặc 2 lá (đôi thông).
  for (const width of [1, 2]) {
    for (let start = 0; start < RANK_2; start++) {
      let runs: Card[][] = [[]]
      for (let rank = start; rank < RANK_2; rank++) {
        const choices = subsets(byRank[rank]!, width)
        if (choices.length === 0) break
        runs = runs.flatMap((run) => choices.map((choice) => [...run, ...choice]))
        if (rank - start >= 2) found.push(...runs)
      }
    }
  }
  return found.map((cards) => classify(cards)!)
}

/**
 * Các bộ được phép đánh từ tay bài này. `current` là bộ đang trên bàn (null khi được đi đầu vòng),
 * `mustInclude` là lá bắt buộc phải có ở nước mở màn.
 */
export function legalCombos(
  hand: readonly Card[],
  current: Combo | null,
  mustInclude: Card | null = null,
): Combo[] {
  return allCombos(hand).filter(
    (combo) =>
      (current === null || beats(combo, current)) &&
      (mustInclude === null || combo.cards.includes(mustInclude)),
  )
}
