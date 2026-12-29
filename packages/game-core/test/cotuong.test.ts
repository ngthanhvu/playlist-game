import { expect, it } from 'vitest'
import { coTuong, coTuongPosition, IllegalMoveError, type CoTuongState } from '../src'
import { seeded } from './seeded'

const start = () => coTuong.setup({ players: 2 })
const play = (s: CoTuongState, from: number, to: number) => coTuong.applyMove(s, s.turn!, { type: 'step', from, to })
const position = (pieces: Record<number, number>) => coTuongPosition(Object.assign(Array(90).fill(0), { 4: -1, 84: 1 }, pieces))

it('khai cuộc có 44 nước, không sửa bàn cũ, đổi màu ván sau', () => {
  const s = start()
  expect(() => coTuong.setup({ players: 3 })).toThrow(RangeError)
  expect(coTuong.legalMoves(s, 0)).toHaveLength(44)
  expect(coTuong.legalMoves(s, 1)).toEqual([])
  expect(() => coTuong.applyMove(s, 1, { type: 'resign' })).toThrow(IllegalMoveError)
  expect(() => play(s, 54, 53)).toThrow(IllegalMoveError)
  const next = play(s, 64, 1)
  expect(next.board[1]).toBe(6)
  expect(s.board[1]).toBe(-4)
  expect(coTuong.viewFor(next, 1)).not.toHaveProperty('history')
  const end = coTuong.applyMove(next, 1, { type: 'resign' })
  expect(coTuong.scores(end)).toEqual([1, 0])
  expect(coTuong.activePlayers(end)).toEqual([])
  expect(coTuong.setup({ players: 2, ...coTuong.carry(end) }).turn).toBe(1)
  expect(() => play(end, 0, 9)).toThrow(IllegalMoveError)
})

it('không lộ mặt tướng, phải giải chiếu', () => {
  expect(() => play(position({ 84: 0, 85: 1, 49: 5 }), 49, 50)).toThrow(IllegalMoveError)
  const s = position({ 30: -5, 49: 5 })
  expect(s.check).toBe(true)
  expect(() => play(s, 49, 50)).toThrow(IllegalMoveError)
  expect(play(s, 49, 48).check).toBe(false)
})

it('cản chân mã, mắt tượng, sông, cung, ngòi pháo và tốt qua sông', () => {
  for (const [from, to, pieces] of [
    [82, 63, { 82: 4, 73: 7 }], [83, 63, { 83: 3, 73: 7 }],
    [47, 27, { 47: 3 }], [84, 83, {}], [75, 65, { 75: 2 }],
    [64, 1, { 64: 6, 1: -4 }], [64, 1, { 64: 6, 1: -4, 19: 7, 28: 7 }],
    [54, 55, { 54: 7 }], [36, 45, { 36: 7 }],
  ] as const) expect(() => play(position(pieces), from, to)).toThrow(IllegalMoveError)
  expect(play(position({ 36: 7 }), 36, 37).board[37]).toBe(7)
})

it('bí nước và chiếu bí đều thua', () => {
  const s = position({ 21: 5, 23: 5, 19: 5 })
  expect(play(s, 19, 10).result?.reason).toBe('Bí nước')
  expect(play(position({ 21: 5, 23: 5, 30: 5 }), 30, 31).result?.reason).toBe('Chiếu bí')
})

it('hết đồng hồ tổng thì bên tới lượt thua', () => {
  const s = start()
  const over = coTuong.applyMove(s, 0, { type: 'timeout' })
  expect(over.result).toEqual({ winner: 1, scores: [0, 1], reason: 'Hết giờ' })
})

it('lặp ba lần hoặc 120 lượt không ăn quân thì hòa', () => {
  let s = start()
  expect(play({ ...s, history: Array(120).fill('') }, 82, 63).result?.winner).toBeNull()
  for (let i = 0; i < 2; i++) {
    s = play(play(play(play(s, 82, 63), 1, 18), 63, 82), 18, 1)
  }
  expect(s.result?.scores).toEqual([0, 0])
})

it.each(Array.from({ length: 20 }, (_, i) => i))('10 ván ngẫu nhiên kết thúc đúng điểm, nhóm %i', (seed) => {
  const random = seeded(seed)
  for (let i = 0; i < 10; i++) {
    let s = start()
    // Tối đa 30 quân có thể bị ăn, mỗi lần ăn đặt lại bộ đếm hòa.
    for (let n = 0; n < 31 * 120 && s.turn !== null; n++) {
      const moves = coTuong.legalMoves(s, s.turn)
      s = coTuong.applyMove(s, s.turn, moves[random(moves.length)]!)
    }
    expect(s.result).not.toBeNull()
    expect(s.board).toContain(1)
    expect(s.board).toContain(-1)
    expect(coTuong.scores(s)).toEqual([0, 1].map((seat) => Number(seat === s.result?.winner)))
  }
})
