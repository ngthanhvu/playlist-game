import { BET_MIN, canDrawXiDach, canStandXiDach, evaluateXiDach, type RandomInt, type XiDachMove, type XiDachView } from '@game/core'

/** Điểm từ đây trở lên thì nhà cái xét cả bàn, rút thêm dễ quắc hơn là thắng. */
const CHECK_ALL = 17

/** Bot Xì dách: rút hoặc dằn theo ngưỡng điểm, cược nhỏ. Làm cái thì xét trước người dễ quắc. */
export function xiDachBot(view: XiDachView, random: RandomInt): XiDachMove {
  if (view.phase === 'bet') {
    return { type: 'bet', amount: Math.min([10, 20, 20, 30, 50][random(5)]!, Math.max(BET_MIN, view.bank[view.you]!)) }
  }
  const { hand } = view
  if (!canDrawXiDach(hand)) return { type: 'stand' }
  if (!canStandXiDach(hand, view.you === view.dealer)) return { type: 'draw' }
  if (view.you === view.dealer) {
    if (evaluateXiDach(hand).total >= CHECK_ALL) return { type: 'stand' }
    // Người đã rút tới 4, 5 lá phần nhiều là quắc; người ít lá thì điểm cao, phải rút thêm mới đấu nổi.
    const seat = view.settled.findIndex((score, i) => score === null && i !== view.dealer && view.cardCounts[i]! >= 4)
    return seat < 0 ? { type: 'draw' } : { type: 'check', seat }
  }
  // Có 4 lá mà điểm còn thấp thì liều thêm một lá để lấy ngũ linh.
  const enough = hand.length === 4 ? 17 : 16
  return { type: evaluateXiDach(hand).total >= enough ? 'stand' : 'draw' }
}
