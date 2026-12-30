import { CANGUA_GATE, CANGUA_YARD, type CaNguaChoice, type CaNguaMove, type CaNguaView, type RandomInt } from '@game/core'
import { pickClose } from './choice'

// Ưu tiên đá ngựa đã đi xa, vào chuồng và dọn cửa cho ngựa sau.
function priority({ from, to, kick }: CaNguaChoice) {
  if (kick) return 100 + kick.from
  if (to > CANGUA_GATE) return 80 + to - CANGUA_GATE
  if (to === CANGUA_GATE) return 75
  if (from === CANGUA_YARD) return 40
  return to + (from === 0 ? 15 : 0)
}

/** Bot chỉ chọn từ danh sách nước đi công khai của ghế mình. */
export function caNguaBot(view: CaNguaView, random: RandomInt): CaNguaMove {
  if (view.phase === 'roll') return { type: 'roll' }
  const choices = view.choices.map((choice) => ({ move: choice.horse, score: priority(choice) }))
  return { type: 'move', horse: pickClose(choices, 2, random) }
}
