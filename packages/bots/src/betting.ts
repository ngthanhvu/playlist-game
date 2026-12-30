import type { BetMove, BettingView, RandomInt } from '@game/core'

/** So xác suất thắng với giá phải theo; bài mạnh thì tố, thỉnh thoảng bịp. `step`: tố tròn theo mức này. */
export function decideBet(view: BettingView, equity: number, step: number, random: RandomInt): BetMove {
  const { toCall, raise, pot, currentBet } = view
  const opponents = view.folded.filter((folded, seat) => !folded && seat !== view.you).length
  const fair = 1 / (opponents + 1)
  const strong = fair + (1 - fair) * 0.23
  const cheap = toCall <= view.stacks[view.you]! * 0.1

  if (raise) {
    // Bị tố lớn thì cần bài mạnh hơn mới tố lại.
    const bar = strong + (toCall > pot / 3 ? 0.15 : 0)
    // Dám tố bịp cả khi bị mở cược nhỏ, nhưng không tố bịp liên tiếp trong một vòng.
    const bluff = cheap && view.actions[view.you] !== 'raise' && random(100) < (toCall === 0 ? 18 : 8)
    if ((equity > bar && random(100) < 82) || bluff) {
      const size = currentBet + Math.round((pot * (50 + random(51))) / 100 / step) * step
      const to = Math.min(raise.max, Math.max(raise.min, size))
      // Không dồn gần hết chip khi chưa thật chắc.
      if (to < raise.max * 0.6 || equity > 0.75) return { type: 'raise', to }
    }
  }
  if (toCall === 0) return { type: 'check' }
  const price = toCall / (pot + toCall)
  // Cược nhỏ thì theo rộng tay, đôi khi bắt bịp dù chưa đủ tỷ lệ thắng.
  if (equity >= price * (cheap ? 0.75 : 1)) return { type: 'call' }
  const catchBluff = cheap ? 42 : toCall <= view.stacks[view.you]! * 0.3 ? 15 : 0
  return { type: random(100) < catchBluff ? 'call' : 'fold' }
}
