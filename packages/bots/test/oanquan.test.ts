import { expect, it } from 'vitest'
import { oAnQuan } from '@game/core'
import { oAnQuanBot } from '../src'
import { seeded } from '../../game-core/test/seeded'

it('bot ô ăn quan thắng hẳn người đánh bừa, và nghĩ đủ nhanh', () => {
  const random = seeded(6)
  let wins = 0
  let time = 0
  let count = 0
  for (let round = 0; round < 12; round++) {
    let state = oAnQuan.setup({ players: 2, lead: round % 2, options: { young: round % 4 < 2 } })
    while (!oAnQuan.isOver(state)) {
      const player = oAnQuan.activePlayers(state)[0]!
      const moves = oAnQuan.legalMoves(state, player)
      const began = performance.now()
      const move = player === 0 ? oAnQuanBot(oAnQuan.viewFor(state, 0), random) : moves[random(moves.length)]!
      if (player === 0) {
        time += performance.now() - began
        count++
      }
      state = oAnQuan.applyMove(state, player, move)
    }
    wins += oAnQuan.scores(state)[0]!
  }
  expect(wins).toBeGreaterThanOrEqual(11)
  expect(time / count).toBeLessThan(500)
}, 60_000)
