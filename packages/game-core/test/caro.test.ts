import { describe, expect, it } from 'vitest'
import { CARO_CELLS, CARO_SIZE, IllegalMoveError, caro, caroBoard, caroLine, type CaroState } from '../src'
import { seeded } from './seeded'

const random = seeded(1)
const at = (row: number, col: number) => row * CARO_SIZE + col
const start = (blocked = true, lead: number | null = null) => caro.setup({ players: 2, lead, options: { blocked } })
const play = (state: CaroState, cells: number[]) =>
  cells.reduce((now, cell) => caro.applyMove(now, caro.activePlayers(now)[0]!, { type: 'place', cell }), state)

/** Dựng bàn từ chữ: X là ghế 0, O là ghế 1; đặt ở hàng 7 từ cột `from`. */
function line(text: string, blocked: boolean, from = 0) {
  const board = caroBoard({ first: 0, moves: [] })
  ;[...text].forEach((mark, i) => (board[at(7, from + i)] = mark === 'X' ? 0 : mark === 'O' ? 1 : null))
  return caroLine(board, at(7, from + text.indexOf('X')), blocked)
}

describe('ca rô', () => {
  it.each([[0, 1], [1, 0], [1, 1], [1, -1]])('năm quân liền theo hướng %i,%i thì thắng', (dr, dc) => {
    const mine = [0, 1, 2, 3, 4].map((i) => at(5 + dr * i, 7 + dc * i))
    const state = play(start(), mine.flatMap((cell, i) => (i < 4 ? [cell, at(14, i * 2)] : [cell])))
    expect(caro.isOver(state)).toBe(true)
    expect(caro.scores(state)).toEqual([1, 0])
    expect([...state.line!].sort((a, b) => a - b)).toEqual([...mine].sort((a, b) => a - b))
    expect(caro.activePlayers(state)).toEqual([])
    expect(caro.legalMoves(state, 1)).toEqual([])
    expect(() => caro.applyMove(state, 1, { type: 'place', cell: 0 })).toThrow(IllegalMoveError)
  })

  it('chặn hai đầu thì không thắng, trừ khi tắt luật', () => {
    expect(line('OXXXXXO', true, 3)).toBeNull()
    expect(line('OXXXXXXO', true, 3)).toBeNull()
    expect(line('OXXXXXO', false, 3)).toHaveLength(5)
    expect(line('OXXXXX.', true, 3)).toHaveLength(5)
    expect(line('.XXXXXX.', true, 3)).toHaveLength(6)
    expect(line('.XXXX.', true, 3)).toBeNull()
  })

  it('mép bàn không tính là chặn, và hàng không nối vòng qua mép', () => {
    expect(line('XXXXXO', true)).toHaveLength(5)
    const board = caroBoard({ first: 0, moves: [] })
    for (const cell of [at(3, 12), at(3, 13), at(3, 14), at(4, 0), at(4, 1)]) board[cell] = 0
    expect(caroLine(board, at(3, 14), false)).toBeNull()
  })

  it('từ chối ô đã đánh, ngoài bàn, sai lượt', () => {
    const state = play(start(), [at(7, 7)])
    expect(() => caro.applyMove(state, 1, { type: 'place', cell: at(7, 7) })).toThrow('đã có quân')
    expect(() => caro.applyMove(state, 1, { type: 'place', cell: CARO_CELLS })).toThrow('ngoài bàn')
    expect(() => caro.applyMove(state, 0, { type: 'place', cell: 0 })).toThrow('Chưa tới lượt')
    expect(caro.legalMoves(state, 1)).toHaveLength(CARO_CELLS - 1)
  })

  it('thay phiên đi trước, và đầy bàn thì hòa', () => {
    const state = start(true, 1)
    expect(caro.activePlayers(state)).toEqual([1])
    expect(caro.carry(state).lead).toBe(0)

    // Xếp quân sao cho không hướng nào có quá 2 quân liền nhau.
    const cells = Array.from({ length: CARO_CELLS }, (_, cell) => cell)
    const side = (cell: number) => (Math.floor((cell % CARO_SIZE) / 2) + Math.floor(cell / CARO_SIZE)) % 2
    const x = cells.filter((cell) => side(cell) === 0)
    const o = cells.filter((cell) => side(cell) === 1)
    while (x.length > o.length + 1) o.push(x.pop()!)
    while (x.length < o.length + 1) x.push(o.pop()!)
    const full = play(start(), cells.map((i) => (i % 2 === 0 ? x[i / 2]! : o[(i - 1) / 2]!)))
    expect(full.moves).toHaveLength(CARO_CELLS)
    expect(caro.viewFor(full, 0).result).toEqual({ winner: null, scores: [0, 0] })
  })

  it('đánh bừa 300 ván vẫn đúng luật và luôn kết thúc', () => {
    for (let i = 0; i < 300; i++) {
      let state = start(i % 2 === 0)
      while (!caro.isOver(state)) {
        const player = caro.activePlayers(state)[0]!
        const moves = caro.legalMoves(state, player)
        state = caro.applyMove(state, player, moves[random(moves.length)]!)
      }
      const total = caro.scores(state).reduce<number>((a, b) => a + b, 0)
      expect(total).toBe(state.line ? 1 : 0)
    }
  })
})
