import { BET_MIN, canDrawXiDach, canStandXiDach, evaluateXiDach, type RandomInt, type XiDachMove, type XiDachView } from '@game/core'

/** Bot Xì dách: rút hoặc dằn theo ngưỡng điểm, cược nhỏ. */
export function xiDachBot(view: XiDachView, random: RandomInt): XiDachMove {
  if (view.phase === 'bet') {
    return { type: 'bet', amount: Math.min([10, 20, 20, 30, 50][random(5)]!, Math.max(BET_MIN, view.bank[view.you]!)) }
  }
  const { hand } = view
  if (!canDrawXiDach(hand)) return { type: 'stand' }
  if (!canStandXiDach(hand, view.you === view.dealer)) return { type: 'draw' }
  // Có 4 lá mà điểm còn thấp thì liều thêm một lá để lấy ngũ linh.
  const enough = hand.length === 4 ? 17 : 16
  return { type: evaluateXiDach(hand).total >= enough ? 'stand' : 'draw' }
}
