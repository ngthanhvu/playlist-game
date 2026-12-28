import { expect, it } from 'vitest'
import { uno } from '@game/core'
import { unoBot } from '../src'
import { seeded } from '../../game-core/test/seeded'

it('bot UNO đánh hợp lệ trọn 200 ván và thắng nhiều hơn đánh bừa', () => {
  const random = seeded(9)
  let wins = 0
  for (let i = 0; i < 200; i++) {
    let state = uno.setup({ players: 4, options: { stack: true, challenge: i % 2 === 0 } }, random)
    while (!uno.isOver(state)) {
      const moves = uno.legalMoves(state, state.turn)
      const move = state.turn === i % 4 ? unoBot(uno.viewFor(state, state.turn), random) : moves[random(moves.length)]!
      state = uno.applyMove(state, state.turn, move, random)
    }
    if (state.winner === i % 4) wins++
  }
  expect(wins / 200).toBeGreaterThan(0.35) // đánh bừa là 0,25
})
