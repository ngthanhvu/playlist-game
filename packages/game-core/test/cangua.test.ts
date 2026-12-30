import { expect, it, vi } from 'vitest'
import { caNgua, caNguaCell, caNguaPosition, IllegalMoveError, type CaNguaState } from '../src'
import { seeded } from './seeded'

const yard = [-1, -1, -1, -1]
const position = (mine: number[], other = yard) => caNguaPosition([mine, other])
const roll = (s: CaNguaState, die: number) => caNgua.applyMove(s, s.turn!, { type: 'roll' }, () => die - 1)
const move = (s: CaNguaState, horse: number) =>
  caNgua.applyMove(s, s.turn!, { type: 'move', horse }, () => { throw new Error('Không được gieo lại khi đi') })

it('2–4 ghế, bốc người đầu tiên và luân phiên đi trước ở ván sau', () => {
  for (const players of [1, 2.5, 5]) expect(() => caNgua.setup({ players }, seeded(1))).toThrow(RangeError)
  for (const starts of [[0, 28], [0, 14, 28], [0, 14, 28, 42]]) {
    const players = starts.length
    const s = caNgua.setup({ players }, (n) => n - 1)
    expect(s.starts).toEqual(starts)
    expect(s.turn).toBe(players - 1)
    expect(caNgua.carry(s)).toEqual({ lead: 0 })
    expect(caNgua.setup({ players, lead: 1 }, () => 0).turn).toBe(1)
    expect(roll(s, 3).turn).toBe(0)
  }
})

it('không được đi sai lượt, chọn trước, gieo lại hoặc chọn sai ngựa', () => {
  const s = position(yard)
  const random = vi.fn(() => 0)
  expect(caNgua.legalMoves(s, 1)).toEqual([])
  expect(() => caNgua.applyMove(s, 1, { type: 'roll' }, random)).toThrow('Chưa tới lượt')
  expect(() => move(s, 0)).toThrow('gieo xúc xắc')
  const rolled = caNgua.applyMove(s, 0, { type: 'roll' }, random)
  expect(() => caNgua.applyMove(rolled, 0, { type: 'roll' }, random)).toThrow('chọn ngựa')
  expect(random).toHaveBeenCalledExactlyOnceWith(6)
  expect(() => move(rolled, 4)).toThrow(IllegalMoveError)
  expect(caNgua.viewFor(rolled, 0).choices).toHaveLength(4)
  expect(caNgua.viewFor(rolled, 1).choices).toEqual([])
  expect(s).toMatchObject({ rolls: 0, die: null, last: null })
  expect(move(rolled, 2)).toMatchObject({ horses: [[-1, -1, 0, -1], yard], turn: 1, die: null, rolls: 1 })
})

it('ra 6 được gieo thêm, kể cả khi không có nước đi', () => {
  expect(move(roll(position(yard), 6), 0).turn).toBe(0)
  expect(roll(position(yard), 5)).toMatchObject({ turn: 1, die: null, last: { type: 'skip', seat: 0, die: 5 } })
  const stuck = roll(position([54, 59, 60, 61]), 6)
  expect(stuck).toMatchObject({ turn: 0, die: null, last: { type: 'skip', die: 6 } })
  expect(caNgua.legalMoves(stuck, 0)).toEqual([{ type: 'roll' }])
})

it('xuất quân đá được ngựa đối phương, không đè ngựa nhà', () => {
  const s = roll(position(yard, [28, -1, -1, -1]), 1)
  const next = move(s, 3)
  expect(next.horses).toEqual([[-1, -1, -1, 0], yard])
  expect(next.last).toMatchObject({ kick: { seat: 1, horse: 0, from: 28 } })
  expect(s.horses[1]![0]).toBe(28)
  expect(() => move(roll(position([0, -1, -1, -1]), 1), 1)).toThrow('không đi được')
})

it('không nhảy qua quân hai bên, đá đúng ô kể cả qua mốc 0', () => {
  const mine = position([0, 2, -1, -1])
  expect(() => move(roll(mine, 2), 0)).toThrow('không đi được')
  expect(() => move(roll(mine, 3), 0)).toThrow('không đi được')
  const s = caNguaPosition([[1, -1, -1, -1], [26, -1, -1, -1]], 1)
  expect(roll(s, 4).last?.type).toBe('skip')
  expect(caNguaCell(28, 29)).toBe(1)
  expect(move(roll(s, 3), 0).horses).toEqual([yard, [29, -1, -1, -1]])
})

it('dừng đúng cửa trước khi vào chuồng, không vượt ngựa và lên đúng bậc kế', () => {
  const s = position([52, 59, 60, 61])
  expect(roll(s, 4).last?.type).toBe('skip')
  expect(move(roll(s, 3), 0).horses[0]![0]).toBe(55)
  const gate = position([55, 58, -1, -1])
  expect(roll(gate, 5).last?.type).toBe('skip')
  expect(() => move(roll(gate, 4), 0)).toThrow('không đi được')
  expect(move(roll(gate, 2), 0).horses[0]![0]).toBe(57)
  const home = position([56, 58, -1, -1])
  expect(move(roll(home, 2), 0).horses[0]![0]).toBe(57)
  expect(roll(home, 3).last?.type).toBe('skip')
  expect(caNguaCell(0, 56)).toBeNull()
  expect(caNguaCell(0, -1)).toBeNull()
})

it('chỉ thắng khi đủ 3–4–5–6', () => {
  const s = position([55, 58, 59, 60])
  expect(move(roll(s, 2), 0).result).toBeNull()
  const won = move(roll(position([55, 59, 60, 61]), 3), 0)
  expect(caNgua.viewFor(won, 1)).toMatchObject({ phase: 'over', turn: null, result: { winner: 0, scores: [1, 0] } })
  expect(caNgua.activePlayers(won)).toEqual([])
  expect(caNgua.legalMoves(won, 0)).toEqual([])
  expect(() => caNgua.applyMove(won, 0, { type: 'roll' }, seeded(2))).toThrow('kết thúc')
})

it.each([2, 3, 4])('%i người chơi ngẫu nhiên, không trùng ô, không kẹt ván', (players) => {
  const random = seeded(100 + players)
  for (let i = 0; i < 70; i++) {
    let s = caNgua.setup({ players }, random)
    while (s.turn !== null && s.rolls < 10000) {
      const moves = caNgua.legalMoves(s, s.turn)
      if (!moves.length) throw new Error('Không có nước hợp lệ')
      s = caNgua.applyMove(s, s.turn, moves[random(moves.length)]!, random)
      if (s.last?.type !== 'move') continue
      const occupied = new Set<number>()
      for (const [seat, horses] of s.horses.entries()) {
        for (const pos of horses) {
          if (pos === -1) continue
          if (pos < 0 || pos > 61) throw new Error('Ngựa ngoài bàn')
          const cell = caNguaCell(s.starts[seat]!, pos) ?? (seat * 6 + pos)
          if (occupied.has(cell)) throw new Error('Hai ngựa trùng ô')
          occupied.add(cell)
        }
      }
    }
    expect(caNgua.isOver(s)).toBe(true)
    expect(caNgua.scores(s).reduce((a, b) => a + b)).toBe(1)
    expect([...s.horses[s.result!.winner]!].sort()).toEqual([58, 59, 60, 61])
  }
})
