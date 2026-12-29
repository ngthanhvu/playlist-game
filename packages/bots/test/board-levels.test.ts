import { expect, it } from 'vitest'
import { caro, coTuong, coTuongPosition, oAnQuan } from '@game/core'
import { seeded } from '../../game-core/test/seeded'
import { caroBot, coTuongBot, oAnQuanBot } from '../src'

const levels = ['easy', 'medium', 'hard'] as const

it('đa dạng khai cuộc ở cả ba trò, không đổi pháo lấy mã ngay nước đầu', () => {
  const chess = coTuong.setup({ players: 2 })
  const grid = caro.setup({ players: 2 })
  const village = oAnQuan.setup({ players: 2 })
  const openings = new Set<number>()
  const cells = new Set<number>()
  const pits = new Set<number>()
  for (let seed = 1; seed <= 24; seed++) {
    const step = coTuongBot(coTuong.viewFor(chess, 0), seeded(seed))
    expect(chess.board[step.to]).toBe(0)
    openings.add(chess.board[step.from]!)
    cells.add(caroBot(caro.viewFor(grid, 0), seeded(seed)).cell)
    pits.add(oAnQuanBot(oAnQuan.viewFor(village, 0), seeded(seed)).cell)
  }
  expect(openings.size).toBe(4)
  expect(cells.size).toBeGreaterThanOrEqual(5)
  expect(pits.size).toBeGreaterThanOrEqual(3)
})

it.each(levels)('mức %s: Đen có nhiều cách đáp cùng một nước tốt và biết bắt quân', (level) => {
  const start = coTuong.setup({ players: 2 })
  const replies = new Set<number>()
  const next = coTuong.applyMove(start, 0, { type: 'step', from: 54, to: 45 })
  for (let seed = 1; seed <= 16; seed++) {
    const step = coTuongBot(coTuong.viewFor(next, 1), seeded(seed), level)
    expect(coTuong.legalMoves(next, 1)).toContainEqual(step)
    replies.add(step.from)
  }
  expect(replies.size).toBeGreaterThan(3)
  const attack = coTuong.applyMove(start, 0, { type: 'step', from: 64, to: 1 })
  const response = coTuongBot(coTuong.viewFor(attack, 1), seeded(31), level)
  expect(response.to).toBe(1)
})

it.each(levels)('mức %s: không bỏ qua nước thắng ngay ở Cờ tướng và Ca rô', (level) => {
  const board = Object.assign(Array(90).fill(0), { 4: -1, 84: 1, 21: 5, 23: 5, 30: 5 })
  const state = coTuongPosition(board)
  const move = coTuongBot(coTuong.viewFor(state, 0), seeded(2), level)
  expect(coTuong.applyMove(state, 0, move).result?.winner).toBe(0)
  const grid = { ...caro.setup({ players: 2 }), moves: [110, 2, 111, 3, 112, 4, 113, 5] }
  const win = caroBot(caro.viewFor(grid, 0), seeded(1), level)
  expect(caro.scores(caro.applyMove(grid, 0, win))).toEqual([1, 0])
})

it.each(levels)('mức %s: Ô ăn quan rải hợp lệ ở cả hai phía với luật quan non', (level) => {
  for (const lead of [0, 1]) {
    const s = oAnQuan.setup({ players: 2, lead, options: { young: true } })
    const move = oAnQuanBot(oAnQuan.viewFor(s, lead), seeded(23), level)
    expect(oAnQuan.legalMoves(s, lead)).toContainEqual(move)
  }
})
