import { afterStep, coTuongSteps, inCheck, type CoTuongView, type RandomInt, type Step } from '@game/core'

const value = [0, 10000, 20, 20, 45, 95, 50, 12]

/** Ưu tiên thắng ngay, cân đối quân ăn được với quân có thể mất ở lượt sau. */
export function coTuongBot(view: CoTuongView, random: RandomInt): Step {
  const side = view.you === view.red ? 1 : -1
  let best = -Infinity
  let choice: Step | undefined
  for (const move of coTuongSteps(view.board, side)) {
    const board = afterStep(view.board, move)
    const replies = coTuongSteps(board, -side)
    if (!replies.length) return move
    const loss = replies.reduce((max, reply) => Math.max(max, value[Math.abs(board[reply.to]!)]!), 0)
    const advance = side * (move.from - move.to) / 9
    const score = value[Math.abs(view.board[move.to]!)]! - loss * 0.95
      + (inCheck(board, -side) ? 3 : 0) + advance * 0.4 + random(300) / 100
    if (score > best) {
      choice = move
      best = score
    }
  }
  return choice!
}
