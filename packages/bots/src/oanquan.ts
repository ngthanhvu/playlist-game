import { oAnQuan, type BotLevel, type OAnQuanMove, type OAnQuanState, type OAnQuanView, type RandomInt } from '@game/core'
import { pickClose } from './choice'

/** Số ô còn rải được và dân có thể thu khi hết quan. */
function reserve(state: OAnQuanState, seat: number) {
  let score = 0
  for (let i = seat * 6; i < seat * 6 + 5; i++) {
    const count = state.dan[i]!
    if (count) score += 0.3 + count * 0.08
  }
  return score
}

/** Chênh lệch điểm có lợi cho người sắp đi, sau khi cả hai đi nước tốt nhất. */
function search(state: OAnQuanState, depth: number, alpha: number, beta: number): number {
  const me = state.turn
  const lead = state.captured[me]! - state.captured[1 - me]!
  if (state.over) return lead * 100 // Thắng thua thật quan trọng hơn điểm tạm.
  if (depth === 0) return lead + reserve(state, me) - reserve(state, 1 - me)
  for (const move of oAnQuan.legalMoves(state, me)) {
    const score = -search(oAnQuan.applyMove(state, me, move), depth - 1, -beta, -alpha)
    if (score > alpha) alpha = score
    if (alpha >= beta) break
  }
  return alpha
}

/** Chọn trong các hướng rải gần điểm nhau, ưu tiên kết quả chắc thắng ở cuối ván. */
export function oAnQuanBot(view: OAnQuanView, random: RandomInt = () => 0, level: BotLevel = 'medium'): OAnQuanMove {
  const { you, result: _result, ...rest } = view
  const state: OAnQuanState = { ...rest, turn: you, over: false }
  const depth = { easy: 3, medium: 5, hard: 6 }[level]
  const margin = state.count < 2 ? 5 : { easy: 4, medium: 1, hard: 0.3 }[level]
  let best = -Infinity
  const choices = []
  for (const move of oAnQuan.legalMoves(state, you)) {
    const score = -search(oAnQuan.applyMove(state, you, move), depth - 1, -Infinity, -best + margin + 1)
    choices.push({ move, score })
    best = Math.max(best, score)
  }
  return pickClose(choices, margin, random)
}
