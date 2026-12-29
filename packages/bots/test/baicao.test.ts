import { expect, it } from 'vitest'
import { baiCao, parseCards } from '@game/core'
import { baiCaoBot, baiCaoEquity } from '../src'
import { seeded } from '../../game-core/test/seeded'

it('ước lượng đúng tay mạnh, tay yếu', () => {
  const random = seeded(1)
  expect(baiCaoEquity(parseCards('As Ad Ac'), random)).toBe(1)
  expect(baiCaoEquity(parseCards('9s Kd Jc'), random)).toBeGreaterThan(0.8)
  expect(baiCaoEquity(parseCards('10s Kd Jc'), random)).toBeLessThan(0.1)
})

it('bot ăn chip của người đánh bừa, và có đủ tố, theo, úp', () => {
  const random = seeded(2)
  const used = new Set<string>()
  let bot = 0
  for (let i = 0; i < 300; i++) {
    let state = baiCao.setup({ players: 4, lead: i % 4, bank: [1000, 1000, 40, 1000] }, random)
    while (!baiCao.isOver(state)) {
      const moves = baiCao.legalMoves(state, state.turn)
      const move = state.turn === 1 ? moves[random(moves.length)]! : baiCaoBot(baiCao.viewFor(state, state.turn), random)
      if (state.turn !== 1) used.add(move.type)
      state = baiCao.applyMove(state, state.turn, move)
    }
    bot -= baiCao.scores(state)[1]!
  }
  expect(bot).toBeGreaterThan(0)
  expect(used).toEqual(new Set(['fold', 'check', 'call', 'raise']))
}, 30_000)
