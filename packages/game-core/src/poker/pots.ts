export interface Pot {
  amount: number
  /** Các ghế được tranh pot này. */
  eligible: number[]
}

export interface PotSplit {
  /** Pot chính trước, rồi tới các pot phụ. */
  pots: Pot[]
  /** Phần cược không ai theo, trả lại cho người đặt. */
  refund: { player: number; amount: number } | null
}

/**
 * Chia tiền cược thành pot chính và pot phụ.
 * `committed` là tổng chip mỗi ghế đã bỏ ra trong ván, `folded` là ai đã bỏ bài.
 */
export function splitPots(committed: readonly number[], folded: readonly boolean[]): PotSplit {
  const paid = [...committed]
  const most = Math.max(...paid)
  const top = paid.indexOf(most)
  const second = Math.max(0, ...paid.filter((_, seat) => seat !== top))
  const refund = most > second ? { player: top, amount: most - second } : null
  if (refund) paid[top] = second

  const live = paid.flatMap((_, seat) => (folded[seat] ? [] : [seat]))
  const levels = [...new Set(live.map((seat) => paid[seat]!))].filter((n) => n > 0).sort((a, b) => a - b)
  const pots: Pot[] = []
  let floor = 0
  for (const level of levels) {
    const amount = paid.reduce((sum, n) => sum + Math.max(0, Math.min(n, level) - floor), 0)
    pots.push({ amount, eligible: live.filter((seat) => paid[seat]! >= level) })
    floor = level
  }
  // Người đã bỏ bài có thể đã đặt quá mức cao nhất của những người còn lại; phần dư vào pot cuối.
  const rest = paid.reduce((sum, n) => sum + Math.max(0, n - floor), 0)
  if (rest > 0 && pots.length > 0) pots[pots.length - 1]!.amount += rest
  return { pots, refund }
}
