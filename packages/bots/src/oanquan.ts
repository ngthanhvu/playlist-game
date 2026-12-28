import { oAnQuan, type OAnQuanMove, type OAnQuanState, type OAnQuanView, type RandomInt } from '@game/core'

const DEPTH = 5

/** Chênh lệch điểm có lợi cho người sắp đi, sau khi cả hai đi nước tốt nhất. */
function search(state: OAnQuanState, depth: number, alpha: number, beta: number): number {
  const me = state.turn
  const lead = state.captured[me]! - state.captured[1 - me]!
  if (state.over) return lead * 100 // Thắng thua thật quan trọng hơn điểm tạm.
  if (depth === 0) return lead
  for (const move of oAnQuan.legalMoves(state, me)) {
    const score = -search(oAnQuan.applyMove(state, me, move), depth - 1, -beta, -alpha)
    if (score > alpha) alpha = score
    if (alpha >= beta) break
  }
  return alpha
}

/** Bot ô ăn quan: tính trước vài nước, các nước ngang nhau thì chọn ngẫu nhiên. Cả bàn đều công khai nên không giấu gì. */
export function oAnQuanBot(view: OAnQuanView, random: RandomInt = () => 0): OAnQuanMove {
  const { you, result: _result, ...rest } = view
  const state: OAnQuanState = { ...rest, turn: you, over: false }
  let best = -Infinity
  let choices: OAnQuanMove[] = []
  for (const move of oAnQuan.legalMoves(state, you)) {
    const score = -search(oAnQuan.applyMove(state, you, move), DEPTH - 1, -Infinity, -best + 1)
    if (score > best) choices = []
    if (score >= best) {
      best = score
      choices.push(move)
    }
  }
  return choices[random(choices.length)]!
}
