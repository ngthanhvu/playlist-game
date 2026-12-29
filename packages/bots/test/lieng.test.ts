import { expect, it } from 'vitest'
import { lieng, parseCards } from '@game/core'
import { liengBot, liengEquity } from '../src'
import { seeded } from '../../game-core/test/seeded'

it('ước lượng xác suất thắng hợp lý', () => {
  const random = seeded(2)
  expect(liengEquity(parseCards('As Ad Ah'), 4, false, random)).toBe(1)
  expect(liengEquity(parseCards('2s 3d 5h'), 3, false, random, 2000)).toBeLessThan(0.02)
  expect(liengEquity(parseCards('2s 3d 4h'), 1, false, random, 2000)).toBeGreaterThan(0.85)
})

it('bot ăn chip của người đánh bừa', () => {
  const random = seeded(13)
  let bot = 0
  for (let i = 0; i < 600; i++) {
    let state = lieng.setup({ players: 3, lead: i % 3, options: { suits: i % 2 === 0 } }, random)
    while (!lieng.isOver(state)) {
      const moves = lieng.legalMoves(state, state.turn)
      const move = state.turn === 0 ? liengBot(lieng.viewFor(state, 0), random) : moves[random(moves.length)]!
      state = lieng.applyMove(state, state.turn, move)
    }
    bot += lieng.scores(state)[0]!
  }
  expect(bot).toBeGreaterThan(0)
})

it('toàn bot thì ván vẫn xong, bàn 10 người', () => {
  const random = seeded(8)
  for (let i = 0; i < 40; i++) {
    let state = lieng.setup({ players: 10 }, random)
    while (!lieng.isOver(state)) state = lieng.applyMove(state, state.turn, liengBot(lieng.viewFor(state, state.turn), random))
    expect(lieng.scores(state).reduce((a, b) => a + b, 0)).toBe(0)
  }
})
