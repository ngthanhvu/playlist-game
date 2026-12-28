import { RANK_2, rankOf, type Card } from '../cards'
import { isBomb, legalCombos, type Combo } from './combos'

/**
 * Số lượt ít nhất để đánh hết tay bài nếu không ai chặn, chỉ xét hạng, bỏ qua chất.
 * Lá thấp nhất luôn phải nằm trong một bộ nào đó và là đầu của bộ ấy, nên thử mọi bộ bắt đầu từ nó.
 */
export function turnsToFinish(counts: number[], memo = new Map<string, number>()): number {
  const low = counts.findIndex((n) => n > 0)
  if (low < 0) return 0
  const key = counts.join('')
  const known = memo.get(key)
  if (known !== undefined) return known

  let best = Infinity
  const tryTaking = (from: number, to: number, each: number) => {
    const rest = counts.map((n, rank) => (rank >= from && rank <= to ? n - each : n))
    best = Math.min(best, 1 + turnsToFinish(rest, memo))
  }
  for (let size = 1; size <= counts[low]!; size++) tryTaking(low, low, size)
  for (const width of [1, 2]) {
    for (let end = low; end < RANK_2 && counts[end]! >= width; end++) {
      if (end - low >= 2) tryTaking(low, end, width)
    }
  }
  memo.set(key, best)
  return best
}

export function countRanks(cards: readonly Card[]): number[] {
  const counts = Array<number>(13).fill(0)
  for (const card of cards) counts[rankOf(card)]!++
  return counts
}

/**
 * Các bộ nên đánh, tốt nhất đứng đầu: ít phá bài nhất, rồi tới nhỏ nhất; heo và hàng để sau cùng.
 * Các bộ chỉ khác nhau về chất thì chỉ lấy bộ nhỏ nhất.
 */
export function suggestCombos(
  hand: readonly Card[],
  current: Combo | null,
  mustInclude: Card | null = null,
  limit = 6,
): Combo[] {
  const smallest = new Map<string, Combo>()
  const sum = (combo: Combo) => combo.cards.reduce((a, b) => a + b, 0)
  for (const combo of legalCombos(hand, current, mustInclude)) {
    const key = combo.cards.map(rankOf).join()
    const known = smallest.get(key)
    if (!known || combo.top < known.top || (combo.top === known.top && sum(combo) < sum(known))) smallest.set(key, combo)
  }
  const memo = new Map<string, number>()
  const cost = (combo: Combo) => {
    const rest = hand.filter((card) => !combo.cards.includes(card))
    if (rest.length === 0) return -Infinity
    const topRank = rankOf(combo.top)
    return (
      turnsToFinish(countRanks(rest), memo) * 10 +
      topRank * 0.6 +
      (topRank === RANK_2 ? 12 * combo.cards.length : 0) +
      (isBomb(combo) ? 25 : 0) -
      // Được đi đầu vòng thì ưu tiên bộ dài, đỡ phải giữ nhiều lá.
      (current ? 0 : combo.cards.length * 1.5)
    )
  }
  return [...smallest.values()]
    .map((combo) => ({ combo, cost: cost(combo) }))
    .sort((a, b) => a.cost - b.cost)
    .slice(0, limit)
    .map(({ combo }) => combo)
}

/**
 * Chạm một lá khi phải đè `current`: nhấc luôn cả bộ đè được có lá đó, để khỏi chọn từng lá.
 * Ưu tiên bộ chứa cả những lá đang chọn, cùng loại với bài trên bàn, rồi tới bộ nhỏ nhất.
 * Không có bộ nào thì chỉ chọn thêm lá đó. Chạm lá đang chọn thì bỏ riêng lá đó.
 */
export function tapCard(
  hand: readonly Card[],
  selected: readonly Card[],
  card: Card,
  current: Combo | null,
  mustInclude: Card | null = null,
): Card[] {
  if (selected.includes(card)) return selected.filter((other) => other !== card)
  const wanted = [...selected, card]
  if (!current) return wanted
  const sum = (combo: Combo) => combo.cards.reduce((a, b) => a + b, 0)
  const options = legalCombos(hand, current, mustInclude)
    .filter((combo) => combo.cards.includes(card))
    .sort((a, b) => Number(a.type !== current.type) - Number(b.type !== current.type) || sum(a) - sum(b))
  const best = options.find((combo) => wanted.every((other) => combo.cards.includes(other))) ?? options[0]
  return best?.cards ?? wanted
}
