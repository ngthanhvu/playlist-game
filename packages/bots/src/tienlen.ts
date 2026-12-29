import { RANK_2, countRanks, isBomb, legalCombos, rankOf, turnsToFinish, type Combo, type TienLenMove, type TienLenView } from '@game/core'

/**
 * Bot theo luật đơn giản: đánh bộ nhỏ nhất mà không phá bài, giữ heo và hàng.
 * Chỉ nhận `TienLenView`, tức đúng những gì người chơi thật thấy.
 */
export function tienLenBot(view: TienLenView): TienLenMove {
  const current = view.table?.combo ?? null
  const plays = legalCombos(view.hand, current, view.mustInclude)
  const pass: TienLenMove = { type: 'pass' }
  if (plays.length === 0) return pass

  const memo = new Map<string, number>()
  const turnsNow = turnsToFinish(countRanks(view.hand), memo)
  const fewestOpponentCards = Math.min(
    ...view.cardCounts.filter((n, seat) => seat !== view.you && n > 0 && !view.burnt.includes(seat)),
  )
  // Còn nguyên tay bài mà có người sắp về thì phải ra được một lá, không thì cháy.
  // Sắp hết ván thì giữ heo chỉ để thối.
  const cold = view.finished.length === 0 && view.hand.length === 13 && fewestOpponentCards <= 6
  const endgame = cold || fewestOpponentCards <= 3 || turnsNow <= 3

  const cost = (combo: Combo): number => {
    const rest = view.hand.filter((card) => !combo.cards.includes(card))
    if (rest.length === 0) return -Infinity
    const topRank = rankOf(combo.top)
    let value = turnsToFinish(countRanks(rest), memo) * 10 + topRank * 0.6 + combo.top * 0.01
    if (topRank === RANK_2 && !endgame) value += 12 * combo.cards.length
    if (isBomb(combo)) value += current ? -30 : endgame ? 0 : 25
    // Đối thủ còn một lá: đừng đưa lá lẻ nhỏ cho họ về.
    if (combo.type === 'single' && fewestOpponentCards === 1) value += (51 - combo.top) * 0.6
    return value
  }

  const best = plays
    .map((combo) => ({ combo, cost: cost(combo) }))
    .reduce((a, b) => (b.cost < a.cost ? b : a))

  if (current && !cold && best.cost > turnsNow * 10 + (endgame ? 12 : 3)) return pass
  return { type: 'play', cards: best.combo.cards }
}
