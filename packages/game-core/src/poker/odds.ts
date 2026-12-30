import type { Card } from '../cards'
import type { RandomInt } from '../game'
import { evaluatePoker, POKER_HANDS, type PokerHandName } from './hands'

/** Phân bố hạng bài cuối cùng từ hai lá riêng và các lá chung đã mở. */
export function pokerOdds(hand: Card[], board: Card[], random: RandomInt) {
  const cards = [...hand, ...board]
  const deck = Array.from({ length: 52 }, (_, i) => i).filter(card => !cards.includes(card))
  const counts = new Map<PokerHandName, number>()
  let total = 0
  function record() {
    const { name } = evaluatePoker(cards)
    counts.set(name, (counts.get(name) ?? 0) + 1)
    total++
  }

  if (board.length === 0) {
    // Trước flop có hơn 2 triệu tổ hợp. Chỉ trộn 5 lá cần rút trong mỗi mẫu.
    for (let sample = 0; sample < 10000; sample++) {
      for (let i = 0; i < 5; i++) {
        const j = i + random(deck.length - i)
        ;[deck[i], deck[j]] = [deck[j]!, deck[i]!]
        cards[i + 2] = deck[i]!
      }
      record()
    }
  } else {
    // Từ flop còn tối đa 1.081 tổ hợp, mỗi tổ hợp chỉ tính một lần.
    function complete(start: number) {
      if (cards.length === 7) return record()
      for (let i = start; i < deck.length; i++) {
        cards.push(deck[i]!)
        complete(i + 1)
        cards.pop()
      }
    }
    complete(0)
  }
  return POKER_HANDS.filter(name => counts.has(name))
    .map(name => ({ name, percent: counts.get(name)! * 100 / total }))
    .sort((a, b) => b.percent - a.percent)
}
