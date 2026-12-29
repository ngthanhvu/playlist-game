import { RANK_2, rankOf, sortCards, type Card } from '../cards'
import { countRanks } from './suggest'

/** Một bộ tính theo hạng: mỗi hạng từ `from` tới `to` góp `each` lá. */
interface Block {
  from: number
  to: number
  each: number
}

/** Càng ít bộ càng tốt, lá lẻ kém hơn bộ; hàng được trừ điểm để không bị xé ra ghép sảnh. */
function costOf({ from, to, each }: Block): number {
  if (each === 4 || (each === 2 && to > from)) return -5
  return each === 1 && from === to ? 11 : 10
}

interface Split {
  cost: number
  blocks: Block[]
}

/** Lá thấp nhất luôn là đầu của bộ chứa nó, nên chỉ cần thử mọi bộ bắt đầu từ đó. */
function split(counts: number[], memo: Map<string, Split>): Split {
  const low = counts.findIndex((n) => n > 0)
  if (low < 0) return { cost: 0, blocks: [] }
  const key = counts.join('')
  const known = memo.get(key)
  if (known) return known

  const options: Block[] = []
  for (let each = counts[low]!; each >= 1; each--) options.push({ from: low, to: low, each })
  for (const each of [1, 2]) {
    for (let to = low; to < RANK_2 && counts[to]! >= each; to++) {
      if (to - low >= 2) options.push({ from: low, to, each })
    }
  }
  let best: Split = { cost: Infinity, blocks: [] }
  for (const block of options) {
    const rest = split(counts.map((n, rank) => (rank >= block.from && rank <= block.to ? n - block.each : n)), memo)
    const cost = costOf(block) + rest.cost
    if (cost < best.cost) best = { cost, blocks: [block, ...rest.blocks] }
  }
  memo.set(key, best)
  return best
}

/**
 * Xếp tay bài thành từng bộ: sảnh, đôi, ba, hàng đứng trước, lá lẻ dồn về cuối; mỗi phần tăng dần.
 * Chỉ để nhìn cho dễ, không ảnh hưởng tới việc được đánh bộ nào.
 */
export function arrangeHand(hand: readonly Card[]): Card[][] {
  const byRank: Card[][] = Array.from({ length: 13 }, () => [])
  for (const card of sortCards(hand)) byRank[rankOf(card)]!.push(card)
  const { blocks } = split(countRanks(hand), new Map())
  const groups = blocks
    // Sảnh lấy chất nhỏ trước, để đôi và lá lẻ cùng hạng giữ được chất lớn.
    .sort((a, b) => b.to - b.from - (a.to - a.from))
    .map(({ from, to, each }) => byRank.slice(from, to + 1).flatMap((cards) => cards.splice(0, each)))
  return groups.sort((a, b) => Number(a.length === 1) - Number(b.length === 1) || a[0]! - b[0]!)
}
