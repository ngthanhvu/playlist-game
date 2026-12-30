import { expect, it } from 'vitest'
import type { BettingView } from '@game/core'
import { decideBet } from '../src/betting'
import { seeded } from '../../game-core/test/seeded'

const view: BettingView = {
  you: 0, turn: 0, button: 1, bets: [0, 20], stacks: [1000, 980],
  actions: [null, 'raise'], folded: [false, false], pot: 60, currentBet: 20,
  toCall: 20, raise: { min: 40, max: 1000 },
}

it('bài yếu vẫn có lúc theo và tố bịp khi mức cược nhỏ', () => {
  const random = seeded(18)
  const moves = Array.from({ length: 1000 }, () => decideBet(view, 0.05, 10, random).type)
  expect(moves.filter(move => move === 'call').length).toBeGreaterThan(300)
  expect(moves.filter(move => move === 'raise').length).toBeGreaterThan(40)
  expect(moves).toContain('fold')
})

it('không theo tất tay với bài quá yếu, không bỏ khi được xem miễn phí', () => {
  const random = seeded(3)
  expect(decideBet({ ...view, pot: 1040, toCall: 1000, raise: null }, 0.05, 10, random).type).toBe('fold')
  expect(decideBet({ ...view, toCall: 0, raise: null }, 0.05, 10, random).type).toBe('check')
})
