import { ANTE, RANKS, SUITS, liengScore, type Card, type LiengMove, type LiengView, type RandomInt } from '@game/core'
import { decideBet } from './betting'

/** Xác suất thắng mọi đối thủ, ước lượng bằng cách bốc ngẫu nhiên bài của họ nhiều lần. */
export function liengEquity(hand: readonly Card[], opponents: number, suits: boolean, random: RandomInt, rounds = 400): number {
  const deck = Array.from({ length: RANKS.length * SUITS.length }, (_, i) => i).filter((card) => !hand.includes(card))
  const mine = liengScore(hand, suits)
  let won = 0
  for (let round = 0; round < rounds; round++) {
    let ties = 1
    for (let o = 0; o < opponents && ties > 0; o++) {
      for (let i = o * 3; i < o * 3 + 3; i++) {
        const j = i + random(deck.length - i)
        ;[deck[i], deck[j]] = [deck[j]!, deck[i]!]
      }
      const theirs = liengScore(deck.slice(o * 3, o * 3 + 3), suits)
      if (theirs > mine) ties = 0
      else if (theirs === mine) ties++
    }
    if (ties > 0) won += 1 / ties
  }
  return won / rounds
}

export function liengBot(view: LiengView, random: RandomInt): LiengMove {
  const opponents = view.folded.filter((folded, seat) => !folded && seat !== view.you).length
  return decideBet(view, liengEquity(view.hand, opponents, view.suits, random), ANTE, random)
}
