import type { BetMove, BettingView, RandomInt } from '@game/core'

/** So xác suất thắng với giá phải theo; bài mạnh thì tố, thỉnh thoảng bịp. `step`: tố tròn theo mức này. */
export function decideBet(view: BettingView, equity: number, step: number, random: RandomInt): BetMove {
  const { toCall, raise, pot, currentBet } = view
  const opponents = view.folded.filter((folded, seat) => !folded && seat !== view.you).length
  const fair = 1 / (opponents + 1)
  const strong = fair + (1 - fair) * 0.3

  if (raise) {
    // Bị tố lớn thì cần bài mạnh hơn mới tố lại.
    const bar = strong + (toCall > pot / 3 ? 0.15 : 0)
    const bluff = toCall === 0 && random(100) < 6
    if ((equity > bar && random(100) < 75) || bluff) {
      const size = currentBet + Math.round((pot * (50 + random(51))) / 100 / step) * step
      const to = Math.min(raise.max, Math.max(raise.min, size))
      // Không dồn gần hết chip khi chưa thật chắc.
      if (to < raise.max * 0.6 || equity > 0.75) return { type: 'raise', to }
    }
  }
  if (toCall === 0) return { type: 'check' }
  return { type: equity > toCall / (pot + toCall) + 0.03 ? 'call' : 'fold' }
}
