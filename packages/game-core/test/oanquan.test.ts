import { describe, expect, it } from 'vitest'
import { IllegalMoveError, OAQ_MAX_MOVES, cellPoints, oAnQuan, sow, sowTiming, type OAnQuanState } from '../src'
import { seeded } from './seeded'

const random = seeded(9)
const start = (young = true, lead = 0) => oAnQuan.setup({ players: 2, lead, options: { young } })
/** Bàn viết theo thứ tự ô 0..11; `q` là ô quan còn quân quan. */
const board = (dan: number[], q: number[] = [5, 11]) => ({ dan, quan: dan.map((_, i) => q.includes(i)) })
const total = (state: OAnQuanState) =>
  state.dan.reduce((sum, _, cell) => sum + cellPoints(state, cell), 0) + state.captured[0]! + state.captured[1]!

describe('rải quân', () => {
  it('hết quân mà ô kế có dân thì bốc rải tiếp, gặp ô quan thì dừng', () => {
    //                     0  1  2  3  4  5  6  7  8  9 10 11
    const { board: after, gained, steps } = sow(board([1, 1, 2, 1, 1, 0, 1, 1, 1, 1, 1, 0]), 0, 1, false)
    // 0→1, bốc 2 rải 3,4, kế là ô quan: dừng.
    expect(steps.map((s) => `${s.type[0]}${s.cell}`)).toEqual(['t0', 'd1', 't2', 'd3', 'd4'])
    expect(after.dan).toEqual([0, 2, 0, 2, 2, 0, 1, 1, 1, 1, 1, 0])
    expect(gained).toBe(0)
  })

  it('cách một ô trống thì ăn, và ăn liền nhiều ô', () => {
    const { board: after, gained } = sow(board([1, 0, 0, 4, 0, 0, 3, 0, 0, 0, 0, 0], [11]), 0, 1, false)
    // Rải vào ô 1; ô 2 trống, ăn ô 3 (4); ô 4 trống, ô 5 cũng trống: dừng.
    expect(gained).toBe(4)
    expect(after.dan[6]).toBe(3)
    expect(sow(board([1, 0, 0, 4, 0, 2, 0, 3, 0, 0, 0, 0], [11]), 0, 1, false).gained).toBe(9)
  })

  it('hai ô trống liền nhau thì mất lượt', () => {
    expect(sow(board([1, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0]), 0, 1, false).gained).toBe(0)
  })

  it('rải ngược chiều, đi vòng qua ô 0', () => {
    const { board: after, gained } = sow(board([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0], [5]), 1, -1, false)
    // Rải vào ô 0; ô 11 trống, ăn ô 10.
    expect(gained).toBe(2)
    expect(after.dan[0]).toBe(1)
  })

  it('quan non: ít hơn 5 dân thì không được ăn, trừ khi tắt luật', () => {
    const young = board([0, 0, 1, 0, 0, 4, 0, 0, 0, 0, 0, 0])
    expect(sow(young, 2, 1, true).gained).toBe(0)
    expect(sow(young, 2, 1, false).gained).toBe(14)
    expect(sow(board([0, 0, 1, 0, 0, 5, 0, 0, 0, 0, 0, 0]), 2, 1, true).gained).toBe(15)
    // Ô quan đã mất quân quan thì dân trong đó ăn bình thường.
    expect(sow(board([0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 0, 0], [11]), 2, 1, true).gained).toBe(2)
  })

  it('nước dài mấy cũng chiếu gọn trong 7 giây', () => {
    for (let i = 0; i < 200; i++) {
      const dan = Array.from({ length: 12 }, () => random(9))
      dan[0] = 1 + random(8)
      const { steps } = sow(board(dan), 0, 1, true)
      const timing = sowTiming(steps)
      expect(timing.total).toBeLessThanOrEqual(7000.001)
      expect(steps.reduce((sum, one) => sum + timing.of(one), 0)).toBeCloseTo(timing.total)
    }
  })
})

describe('ván ô ăn quan', () => {
  it('từ chối nước sai', () => {
    const state = start()
    const move = (cell: number, player = 0) => () => oAnQuan.applyMove(state, player, { type: 'sow', cell, dir: 1 })
    expect(move(7)).toThrow('bên mình')
    expect(move(5)).toThrow('bên mình')
    expect(move(12)).toThrow(IllegalMoveError)
    expect(move(7, 1)).toThrow('Chưa tới lượt')
    expect(() => oAnQuan.applyMove({ ...state, dan: state.dan.map(() => 0) }, 0, { type: 'sow', cell: 1, dir: 1 })).toThrow('hết dân')
  })

  it('hết dân bên mình thì bỏ 5 dân ra rải, thiếu thì nợ', () => {
    const state = { ...start(), ...board([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), captured: [20, 2] }
    const next = oAnQuan.applyMove(state, 0, { type: 'sow', cell: 1, dir: 1 })
    expect(next.dan.slice(6, 11)).toEqual([1, 1, 1, 1, 1])
    expect(next.captured).toEqual([20, -3])
    expect(next.last!.refilled).toBe(1)
    expect(total(next)).toBe(total(state))
  })

  it('hết cả hai ô quan thì thu dân về và tính thắng thua', () => {
    const state = { ...start(false), ...board([3, 0, 1, 0, 0, 0, 0, 2, 0, 0, 0, 0], [5]), captured: [10, 30] }
    const end = oAnQuan.applyMove(state, 0, { type: 'sow', cell: 2, dir: 1 })
    // Ăn quan 10, ăn tiếp ô 7 (2), rồi thu 3 + 1 dân bên mình.
    expect(end.over).toBe(true)
    expect(end.captured).toEqual([26, 30])
    expect(oAnQuan.scores(end)).toEqual([0, 1])
    expect(end.dan.every((n) => n === 0)).toBe(true)
    expect(oAnQuan.legalMoves(end, 1)).toEqual([])
    expect(oAnQuan.viewFor({ ...end, captured: [30, 30] }, 0).result).toEqual({ winner: null, scores: [0, 0] })
  })

  it('500 ván ngẫu nhiên: tổng luôn là 70 điểm, luôn kết thúc, không sửa state cũ', () => {
    for (let i = 0; i < 500; i++) {
      let state = start(i % 2 === 0, i % 2)
      while (!oAnQuan.isOver(state)) {
        const player = oAnQuan.activePlayers(state)[0]!
        const moves = oAnQuan.legalMoves(state, player)
        const copy = JSON.stringify(state)
        const next = oAnQuan.applyMove(state, player, moves[random(moves.length)]!)
        expect(JSON.stringify(state)).toBe(copy)
        state = next
        if (state.count < OAQ_MAX_MOVES) expect(total(state)).toBe(70)
      }
    }
  })
})
