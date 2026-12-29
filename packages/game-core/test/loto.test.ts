import { expect, it } from 'vitest'
import { LOTO_NUMBERS, loto, lotoColumn, lotoRow, lotoTicket, type LotoState } from '../src'
import { seeded } from './seeded'

const random = seeded(9)

it('tờ dò: hàng nào, cột nào cũng 5 số, đúng cột chục, không trùng', () => {
  for (let i = 0; i < 500; i++) {
    const ticket = lotoTicket(random)
    const numbers = ticket.flat().filter((n) => n !== null)
    expect(ticket.map((row) => row.filter((n) => n !== null).length)).toEqual(Array(9).fill(5))
    expect(new Set(numbers).size).toBe(45)
    for (let col = 0; col < 9; col++) {
      const column = ticket.map((row) => row[col]!).filter((n) => n !== null)
      expect(column).toHaveLength(5)
      expect(column).toEqual([...column].sort((a, b) => a - b))
      expect(column.every((n) => lotoColumn(n) === col)).toBe(true)
    }
  }
  expect([1, 9, 10, 79, 80, 90].map(lotoColumn)).toEqual([0, 0, 1, 7, 8, 8])
})

const rowOf = (state: LotoState, seat: number, row: number) => state.tickets[seat]![row]!.filter((n) => n !== null)

it('kín hàng mới được hô kinh, bốn số là đợi', () => {
  let state = loto.setup({ players: 3 }, random)
  const row = rowOf(state, 1, 4)
  state = { ...state, called: row.slice(0, 4) }
  expect(loto.activePlayers(state)).toEqual([])
  expect(loto.viewFor(state, 0).waiting[1]).toBe(true)
  expect(() => loto.applyMove(state, 1)).toThrow('Chưa kinh')
  state = { ...state, called: row }
  expect(loto.activePlayers(state)).toContain(1)
  const end = loto.applyMove(state, 1)
  expect(loto.scores(end)).toEqual([0, 1, 0])
  expect(loto.viewFor(end, 0).result).toMatchObject({ winner: 1, row: 4 })
  expect(loto.tickMs(end)).toBeNull()
  expect(loto.viewFor(state, 0).callMs).toBe(loto.tickMs(state))
  expect(() => loto.applyMove(end, 1)).toThrow('kết thúc')
})

it('chỉ gửi tờ của mình', () => {
  const state = loto.setup({ players: 3 }, random)
  expect(loto.viewFor(state, 2).ticket).toEqual(state.tickets[2])
  expect(loto.viewFor(state, 2)).not.toHaveProperty('tickets')
})

it('kêu đủ 90 số không trùng rồi thôi, lúc đó ai cũng kinh được', () => {
  let state = loto.setup({ players: 2 }, random)
  while (loto.tickMs(state) !== null) state = loto.tick(state, random)
  expect(new Set(state.called).size).toBe(LOTO_NUMBERS)
  expect(state.called.every((n) => n >= 1 && n <= 90)).toBe(true)
  expect(loto.activePlayers(state)).toEqual([0, 1])
  expect(lotoRow(state.tickets[0]!, state.called)).toBe(0)
})
