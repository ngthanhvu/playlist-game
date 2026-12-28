import { expect, it } from 'vitest'
import { parseCards, poker } from '@game/core'
import { pokerBot, pokerEquity } from '../src'
import { seeded } from '../../game-core/test/seeded'

it('ước lượng xác suất thắng gần đúng', () => {
  const random = seeded(2)
  expect(pokerEquity(parseCards('As Ad'), [], 1, random, 4000)).toBeCloseTo(0.85, 1)
  expect(pokerEquity(parseCards('7s 2d'), [], 1, random, 4000)).toBeCloseTo(0.35, 1)
  // Thùng phá sảnh lớn nhất thì chắc thắng.
  expect(pokerEquity(parseCards('As Ks'), parseCards('Qs Js 10s 2d 3h'), 3, random)).toBe(1)
})

it('chơi trọn giải nhỏ: 5 bot đánh tới khi một người ăn hết chip', () => {
  const random = seeded(6)
  let players = [0, 1, 2, 3, 4].map((id) => ({ id, chips: 200 }))
  let lead: number | null = null
  let rounds = 0
  while (players.length > 1) {
    expect(++rounds).toBeLessThan(3000)
    let state = poker.setup({ players: players.length, lead, bank: players.map((p) => p.chips) }, random)
    while (!poker.isOver(state)) {
      state = poker.applyMove(state, state.turn, pokerBot(poker.viewFor(state, state.turn), random))
    }
    const next = players[poker.carry(state).lead]!
    players.forEach((player, seat) => (player.chips = state.stacks[seat]!))
    players = players.filter((player) => player.chips > 0)
    lead = Math.max(0, players.indexOf(next))
    expect(players.reduce((sum, p) => sum + p.chips, 0)).toBe(1000)
  }
}, 30_000)

it('bot ăn chip của người đánh bừa', () => {
  const random = seeded(13)
  let bot = 0
  for (let i = 0; i < 400; i++) {
    let state = poker.setup({ players: 3, lead: i % 3 }, random)
    while (!poker.isOver(state)) {
      const moves = poker.legalMoves(state, state.turn)
      const move = state.turn === 0 ? pokerBot(poker.viewFor(state, 0), random) : moves[random(moves.length)]!
      state = poker.applyMove(state, state.turn, move)
    }
    bot += poker.scores(state)[0]!
  }
  expect(bot).toBeGreaterThan(0)
}, 30_000)
