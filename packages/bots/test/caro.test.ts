import { expect, it } from 'vitest'
import { CARO_SIZE, caro, type CaroState } from '@game/core'
import { caroBot } from '../src'
import { seeded } from '../../game-core/test/seeded'

const at = (row: number, col: number) => row * CARO_SIZE + col
/** `mine` là quân của bot (ghế 0), bot tới lượt. */
const think = (mine: number[], theirs: number[], blocked = true) => {
  const moves = mine.flatMap((cell, i) => [cell, theirs[i]!])
  return caroBot(caro.viewFor({ blocked, first: 0, moves, line: null }, 0), seeded(1)).cell
}

it('thắng ngay khi có bốn quân, thay vì đi chặn', () => {
  const cell = think([at(7, 3), at(7, 4), at(7, 5), at(7, 6)], [at(9, 3), at(9, 4), at(9, 5), at(9, 6)])
  expect([at(7, 2), at(7, 7)]).toContain(cell)
})

it('chặn bốn quân đã bị bịt một đầu', () => {
  const cell = think([at(9, 2), at(2, 2), at(4, 11), at(12, 6)], [at(9, 3), at(9, 4), at(9, 5), at(9, 6)], false)
  expect(cell).toBe(at(9, 7))
})

it('chặn ba quân hở hai đầu', () => {
  const cell = think([at(2, 2), at(12, 12), at(2, 12)], [at(7, 5), at(7, 6), at(7, 7)])
  expect([at(7, 3), at(7, 4), at(7, 8), at(7, 9)]).toContain(cell)
})

it('thắng người đánh bừa có để ý, và nghĩ đủ nhanh để không làm đứng server', () => {
  const random = seeded(7)
  /** Biết thắng và biết chặn năm quân, còn lại đánh bừa gần quân đã có. */
  const casual = (state: CaroState, player: number) => {
    const moves = caro.legalMoves(state, player)
    const win = moves.find((move) => caro.isOver(caro.applyMove(state, player, move)))
    if (win) return win
    const near = moves.filter(({ cell }) => state.moves.some((other) =>
      Math.max(Math.abs(Math.floor(cell / CARO_SIZE) - Math.floor(other / CARO_SIZE)), Math.abs((cell % CARO_SIZE) - (other % CARO_SIZE))) === 1))
    const pool = near.length > 0 ? near : moves
    return pool[random(pool.length)]!
  }
  let wins = 0
  let time = 0
  let count = 0
  for (let round = 0; round < 10; round++) {
    let state = caro.setup({ players: 2, lead: round % 2, options: { blocked: round % 4 < 2 } })
    while (!caro.isOver(state)) {
      const player = caro.activePlayers(state)[0]!
      const began = performance.now()
      const move = player === 0 ? caroBot(caro.viewFor(state, 0), random) : casual(state, player)
      if (player === 0) {
        time += performance.now() - began
        count++
      }
      state = caro.applyMove(state, player, move)
    }
    wins += caro.scores(state)[0]!
  }
  expect(wins).toBe(10)
  expect(time / count).toBeLessThan(500)
}, 60_000)

it('hai bot đấu nhau luôn đi nước hợp lệ tới hết ván', () => {
  const random = seeded(3)
  for (let round = 0; round < 3; round++) {
    let state = caro.setup({ players: 2, lead: round % 2, options: { blocked: true } })
    while (!caro.isOver(state)) {
      const player = caro.activePlayers(state)[0]!
      state = caro.applyMove(state, player, caroBot(caro.viewFor(state, player), random))
    }
  }
}, 60_000)
