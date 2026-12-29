import type { RandomInt } from '@game/core'

/** Ưu tiên nước tốt nhất, chỉ đổi hướng khi các lựa chọn đủ gần nhau. */
export function pickClose<T>(choices: { move: T; score: number }[], margin: number, random: RandomInt): T {
  choices.sort((a, b) => b.score - a.score)
  const best = choices[0]!
  const close = choices.filter(({ score }) => score >= best.score - margin)
  return close[random(close.length)]!.move
}
