import { expect, it } from 'vitest'
import { xiDach } from '@game/core'
import { xiDachBot } from '../src'
import { seeded } from '../../game-core/test/seeded'

it('bot Xì dách chơi hợp lệ và khá hơn đánh bừa', () => {
  const random = seeded(4)
  const total = [0, 0, 0]
  for (let i = 0; i < 6000; i++) {
    let state = xiDach.setup({ players: 3 }, random) // ghế 1 là bot, ghế 2 đánh bừa
    while (!xiDach.isOver(state)) {
      const player = xiDach.activePlayers(state)[0]!
      const moves = xiDach.legalMoves(state, player)
      const move = state.phase === 'bet' ? ({ type: 'bet', amount: 10 } as const)
        : player === 2 ? moves[random(moves.length)]! : xiDachBot(xiDach.viewFor(state, player), random)
      state = xiDach.applyMove(state, player, move)
    }
    xiDach.scores(state).forEach((score, seat) => (total[seat]! += score))
  }
  expect(total[1]!).toBeGreaterThan(total[2]! + 3000)
})
