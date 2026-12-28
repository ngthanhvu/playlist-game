import { UNO_COLORS, canPlayUno, unoFace, type RandomInt, type UnoCard, type UnoColor, type UnoMove, type UnoView } from '@game/core'

/** Màu có nhiều lá nhất trong số bài còn lại. */
function bestColor(hand: readonly UnoCard[], random: RandomInt): UnoColor {
  const counts = UNO_COLORS.map((color) => hand.filter((card) => unoFace(card).color === color).length)
  const most = Math.max(...counts)
  const best = UNO_COLORS.filter((color) => counts[color] === most)
  return best[random(best.length)]!
}

/** Bot UNO: ưu tiên lá chức năng, giữ lá đổi màu tới khi cần, chọn màu mình có nhiều nhất. */
export function unoBot(view: UnoView, random: RandomInt): UnoMove {
  // Thỉnh thoảng mới để ý người quên hô.
  if (view.forgot !== null && view.forgot !== view.you && random(2) === 0) return { type: 'catch' }

  const { penalty, hand } = view
  if (penalty?.kind === 'wild4' && view.options.challenge && view.cardCounts[penalty.by]! >= 5 && random(3) === 0) {
    return { type: 'challenge' }
  }
  const playable = hand.filter((card) => canPlayUno(view, card))
  if (playable.length === 0) return { type: view.drawn === null ? 'draw' : 'pass' }

  const n = view.cardCounts.length
  const danger = view.cardCounts[(view.you + view.direction + n) % n]! <= 2
  const colorCount = (color: UnoColor | null) => hand.filter((card) => unoFace(card).color === color).length
  const value = (card: UnoCard): number => {
    const { color, kind } = unoFace(card)
    if (kind === 'wild4') return danger ? 100 : 1
    if (kind === 'wild') return 2
    return (kind === 'number' ? 10 : danger ? 60 : 30) + colorCount(color)
  }
  const card = playable.reduce((a, b) => (value(b) > value(a) ? b : a))
  const rest = hand.filter((other) => other !== card)
  return {
    type: 'play',
    card,
    uno: true,
    ...(unoFace(card).color === null && { color: bestColor(rest, random) }),
  }
}
