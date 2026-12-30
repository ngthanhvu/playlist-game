import { expect, it } from 'vitest'
import { caNgua, type CaNguaState } from '@game/core'
import { GAME_IDS, gameInfo, settleXu } from '@game/shared'
import { seeded } from '../../../packages/game-core/test/seeded'
import { games } from '../src/games'

const entry = games.cangua

it('chỉ nhận lệnh gieo và số ngựa, không nhận kết quả do máy khách tự khai', () => {
  expect(GAME_IDS).toContain('cangua')
  expect(gameInfo('cangua')).toMatchObject({ minPlayers: 2, maxPlayers: 4, unit: 'ván', startingBank: 0 })
  expect(entry.rules).toBe(caNgua)
  for (const move of [
    { type: 'roll', die: 6 }, { type: 'move', horse: 1, to: 61 }, { type: 'skip' },
    ...[-1, 4, 1.5, '1', null].map((horse) => ({ type: 'move', horse })),
  ]) expect(entry.move.safeParse(move).success).toBe(false)
})

it('bàn bốn ghế: hết giờ và bot chơi hết ván, chia xu và chuyển người đi trước', () => {
  const random = seeded(2026)
  const { rules, move, bot, timeout } = entry
  let state: CaNguaState = rules.setup({ players: 4, lead: 3 }, random)
  while (!rules.isOver(state) && state.rolls < 10000) {
    const seat = rules.activePlayers(state)[0]!
    const view = JSON.parse(JSON.stringify(rules.viewFor(state, seat)))
    const action = seat === 0 ? timeout(view, random) : bot(view, random)
    state = rules.applyMove(state, seat, move.parse(action), random)
  }
  expect(rules.isOver(state)).toBe(true)
  const winner = state.result!.winner
  const gains = settleXu('cangua', rules.scores(state), [1000, 1000, 1000, 1000], 100)
  expect(gains).toEqual([0, 1, 2, 3].map((seat) => seat === winner ? 300 : -100))
  const next = rules.setup({ players: 4, ...rules.carry(state) }, random)
  expect(rules.viewFor(next, 0)).toMatchObject({ turn: 0, phase: 'roll', rolls: 0, last: null, result: null })
})
