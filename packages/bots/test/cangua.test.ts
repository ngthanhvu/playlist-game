import { expect, it } from 'vitest'
import { caNgua, caNguaPosition } from '@game/core'
import { seeded } from '../../game-core/test/seeded'
import { caNguaBot } from '../src'

it('ưu tiên đá đối thủ khi có thể xuất hoặc đi quân khác', () => {
  const s = caNguaPosition([[8, 40, -1, -1], [37, -1, -1, -1]])
  const next = caNgua.applyMove(s, 0, { type: 'roll' }, () => 0)
  expect(caNguaBot(caNgua.viewFor(next, 0), seeded(1))).toEqual({ type: 'move', horse: 0 })
})

it('bot chơi từ view và thắng phần lớn ván trước đối thủ đi ngẫu nhiên', () => {
  const random = seeded(2026)
  let wins = 0
  for (let i = 0; i < 60; i++) {
    const players = 2 + i % 3
    const bot = i % players
    let s = caNgua.setup({ players }, random)
    while (s.turn !== null && s.rolls < 10000) {
      const seat = s.turn
      const moves = caNgua.legalMoves(s, seat)
      const move = seat === bot ? caNguaBot(caNgua.viewFor(s, seat), random) : moves[random(moves.length)]!
      s = caNgua.applyMove(s, seat, move, random)
    }
    expect(s.result).not.toBeNull()
    wins += caNgua.scores(s)[bot]!
  }
  expect(wins).toBeGreaterThan(30)
})
