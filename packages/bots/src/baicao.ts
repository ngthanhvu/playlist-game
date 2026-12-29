import { ANTE, RANKS, SUITS, evaluateBaiCao, type BaiCaoMove, type BaiCaoView, type Card, type RandomInt } from '@game/core'
import { decideBet } from './betting'

/** Xác suất thắng một đối thủ bất kỳ, ước lượng bằng cách bốc ngẫu nhiên ba lá nhiều lần; hòa tính nửa. */
export function baiCaoEquity(hand: readonly Card[], random: RandomInt, rounds = 600): number {
  const mine = evaluateBaiCao(hand).score
  const deck = Array.from({ length: RANKS.length * SUITS.length }, (_, i) => i).filter((card) => !hand.includes(card))
  let won = 0
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < 3; i++) {
      const j = i + random(deck.length - i)
      ;[deck[i], deck[j]] = [deck[j]!, deck[i]!]
    }
    const theirs = evaluateBaiCao(deck.slice(0, 3)).score
    won += theirs < mine ? 1 : theirs === mine ? 0.5 : 0
  }
  return won / rounds
}

/** Bot Bài cào: biết tay mình mạnh cỡ nào, và dè chừng người đã tố. */
export function baiCaoBot(view: BaiCaoView, random: RandomInt): BaiCaoMove {
  const single = baiCaoEquity(view.hand, random)
  const equity = view.folded.reduce((product, folded, seat) => {
    if (folded || seat === view.you) return product
    // Người đã tố thường có bài khá, nên khó thắng hơn một tay bài bất kỳ.
    return product * (view.actions[seat] === 'raise' ? single ** 1.8 : single)
  }, 1)
  return decideBet(view, equity, ANTE, random)
}
