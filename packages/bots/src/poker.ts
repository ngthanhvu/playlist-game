import { BIG_BLIND, evaluatePoker, type Card, type PokerMove, type PokerView, type RandomInt } from '@game/core'

/** Xác suất thắng, ước lượng bằng cách chia ngẫu nhiên các lá chưa biết nhiều lần (Monte Carlo). */
export function pokerEquity(hand: Card[], board: Card[], opponents: number, random: RandomInt, rounds = 250): number {
  const deck = Array.from({ length: 52 }, (_, i) => i).filter((card) => !hand.includes(card) && !board.includes(card))
  const missing = 5 - board.length
  const needed = missing + opponents * 2
  let won = 0
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < needed; i++) {
      const j = i + random(deck.length - i)
      ;[deck[i], deck[j]] = [deck[j]!, deck[i]!]
    }
    const full = [...board, ...deck.slice(0, missing)]
    const mine = evaluatePoker([...hand, ...full]).score
    let ties = 1
    for (let o = 0; o < opponents && ties > 0; o++) {
      const theirs = evaluatePoker([deck[missing + o * 2]!, deck[missing + o * 2 + 1]!, ...full]).score
      if (theirs > mine) ties = 0
      else if (theirs === mine) ties++
    }
    if (ties > 0) won += 1 / ties
  }
  return won / rounds
}

/** Bot Poker: so xác suất thắng với giá phải theo, bài mạnh thì tố, thỉnh thoảng bịp. */
export function pokerBot(view: PokerView, random: RandomInt): PokerMove {
  const { toCall, raise, pot, currentBet } = view
  const opponents = view.folded.filter((folded, seat) => !folded && seat !== view.you).length
  const equity = pokerEquity(view.hand, view.board, opponents, random)
  const fair = 1 / (opponents + 1)
  const strong = fair + (1 - fair) * 0.3

  if (raise) {
    // Bị tố lớn thì cần bài mạnh hơn mới tố lại.
    const bar = strong + (toCall > pot / 3 ? 0.15 : 0)
    const bluff = toCall === 0 && random(100) < 6
    if ((equity > bar && random(100) < 75) || bluff) {
      const size = currentBet + Math.round((pot * (50 + random(51))) / 100 / BIG_BLIND) * BIG_BLIND
      const to = Math.min(raise.max, Math.max(raise.min, size))
      // Không dồn gần hết chip khi chưa thật chắc.
      if (to < raise.max * 0.6 || equity > 0.75) return { type: 'raise', to }
    }
  }
  if (toCall === 0) return { type: 'check' }
  return { type: equity > toCall / (pot + toCall) + 0.03 ? 'call' : 'fold' }
}
