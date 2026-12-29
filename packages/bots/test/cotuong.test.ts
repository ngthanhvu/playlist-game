import { expect, it } from 'vitest'
import { coTuong } from '@game/core'
import { coTuongBot } from '../src'
import { seeded } from '../../game-core/test/seeded'

it('bot đi hợp lệ và thắng người đi ngẫu nhiên ở cả hai màu', () => {
  const random = seeded(42)
  let wins = 0
  for (let i = 0; i < 6; i++) {
    let s = coTuong.setup({ players: 2, lead: i % 2 })
    while (s.turn !== null) {
      const moves = coTuong.legalMoves(s, s.turn)
      const move = s.turn === 0 ? coTuongBot(coTuong.viewFor(s, 0), random) : moves[random(moves.length)]!
      s = coTuong.applyMove(s, s.turn, move)
    }
    wins += coTuong.scores(s)[0]!
  }
  expect(wins).toBeGreaterThanOrEqual(4)
})
