import { describe, expect, it } from 'vitest'
import {
  IllegalMoveError, dealt, instantWin, leftoverPenalty, parseCards, tienLen,
  type TienLenState,
} from '../src'
import { seeded } from './seeded'

const deal = (hands: string[], previousWinner: number | null = null) =>
  dealt(hands.map(parseCards), previousWinner)
const play = (state: TienLenState, player: number, text: string) =>
  tienLen.applyMove(state, player, { type: 'play', cards: parseCards(text) })
const pass = (state: TienLenState, player: number) => tienLen.applyMove(state, player, { type: 'pass' })

describe('chia bài', () => {
  it('mỗi người 13 lá, không trùng', () => {
    const state = tienLen.setup({ players: 4 }, seeded(1))
    expect(state.hands.map((h) => h.length)).toEqual([13, 13, 13, 13])
    expect(new Set(state.hands.flat()).size).toBe(52)
    expect(state.mustInclude).toBe(0)
    expect(state.hands[state.turn]).toContain(0)
  })
  it('từ chối số người sai', () => {
    expect(() => tienLen.setup({ players: 5 }, seeded(1))).toThrow(RangeError)
  })
})

describe('mở màn', () => {
  it('ván đầu phải đánh bộ chứa lá nhỏ nhất', () => {
    const state = deal(['4s 9c', '3s 3h 8c'])
    expect(state.turn).toBe(1)
    expect(() => play(state, 1, '8c')).toThrow('lá nhỏ nhất')
    expect(play(state, 1, '3s 3h').table?.combo.type).toBe('pair')
  })
  it('ván sau người về nhất đi trước, đánh gì cũng được', () => {
    const state = deal(['4s 9c', '3s 3h 8c'], 0)
    expect(state.turn).toBe(0)
    expect(play(state, 0, '9c').turn).toBe(1)
  })
})

describe('lượt chơi', () => {
  it('chặn nước sai', () => {
    const state = deal(['3s 7c 7d', '4s 9c', '5s 6s'])
    expect(() => play(state, 1, '4s')).toThrow(IllegalMoveError)
    expect(() => pass(state, 0)).toThrow('phải đánh')
    expect(() => play(state, 0, '3s 9c')).toThrow('không có lá')
    expect(() => play(state, 0, '3s 7c')).toThrow('không thành bộ')
    expect(() => play(play(state, 0, '3s'), 1, '9c 9c')).toThrow(IllegalMoveError)
  })
  it('đã bỏ lượt thì chờ vòng mới', () => {
    let state = deal(['3s 10c Kd', '4s 9c Qs', '5s 6s Js'])
    state = play(state, 0, '3s')
    state = pass(state, 1)
    state = play(state, 2, '5s')
    expect(state.turn).toBe(0)
    state = play(state, 0, '10c')
    expect(state.turn).toBe(2) // ghế 1 bị bỏ qua
    state = pass(state, 2)
    expect(state).toMatchObject({ turn: 0, table: null, passed: [false, false, false] })
  })
  it('người thắng vòng hết bài thì người kế tiếp được đi', () => {
    let state = deal(['3s', '4s 9c', '5s 6s'])
    state = play(state, 0, '3s')
    state = pass(state, 1)
    state = pass(state, 2)
    expect(state).toMatchObject({ turn: 1, table: null, finished: [0] })
  })
  it('đánh dấu chặt khi dùng hàng đè, không đánh dấu khi đi đầu', () => {
    let state = deal(['3s 2h', '4s 4c 4d 4h 9s', '5s 6s'], 0)
    state = play(state, 0, '2h')
    expect(play(state, 1, '4s 4c 4d 4h').table?.chop).toBe(true)
    const lead = deal(['4s 4c 4d 4h 9s', '5s 6s'], 0)
    expect(play(lead, 0, '4s 4c 4d 4h').table?.chop).toBe(false)
  })
  it('không sửa state cũ', () => {
    const state = deal(['3s 7c', '4s 9c'])
    const before = structuredClone(state)
    play(state, 0, '3s')
    expect(state).toEqual(before)
  })
})

describe('tính điểm', () => {
  it('bàn 4: +2 +1 −1 −2, người chót chịu thêm thối', () => {
    let state = deal(['3s', '4s', '5s', '6s 2h 2s'])
    state = play(state, 0, '3s')
    state = play(state, 1, '4s')
    state = play(state, 2, '5s')
    expect(tienLen.isOver(state)).toBe(true)
    expect(state.finished).toEqual([0, 1, 2, 3])
    expect(tienLen.scores(state)).toEqual([2, 1, -1, -5])
  })
  it.each([
    ['2s 2c', 2], ['2d 2h', 4], ['2s 2h', 3], ['5s 5c 5d 5h', 2],
    ['5s 5c 6s 6c 7s 7c', 2], ['5s 5c 6s 6c', 0], ['Ks Kc As Ac 2s 2c', 2],
    ['5s 5c 5d 5h 6s 6c 7s 7c', 2], ['5s 5c 5d 5h 9s 9c 9d 9h 2h', 6], ['As Kd', 0],
  ])('thối %s trừ %i', (hand, total) => {
    expect(leftoverPenalty(parseCards(hand)).total).toBe(total)
  })
})

describe('tới trắng', () => {
  it.each([
    ['2s 2c 2d 2h 3s 5s 7s 9s Js Ks 4s 6s 8s', 'four-twos'],
    ['3s 4s 5s 6s 7s 8s 9s 10s Js Qs Ks As 3c', 'dragon'],
    ['3s 3c 4s 4c 5s 5c 6s 6c 7s 7c 9s Js Ks', 'five-pair-run'],
    ['3s 3c 5s 5c 7s 7c 9s 9c Js Jc 2s 2c Ks', 'six-pairs'],
    ['3s 3c 3d 3h 7s 7c 9s 9c Js Jc 2s 2c Ks', 'six-pairs'],
    ['3s 3c 4s 4c 5s 5c 6s 6c 8s 8c 9s Js Ks', null],
    ['4s 5s 6s 7s 8s 9s 10s Js Qs Ks As 2s 2c', null],
  ])('%s: %s', (hand, kind) => {
    expect(instantWin(parseCards(hand))).toBe(kind)
  })
  it('kết thúc ngay khi chia', () => {
    const state = deal(['3s 5c', '2s 2c 2d 2h', '4s 6c'])
    expect(tienLen.isOver(state)).toBe(true)
    expect(tienLen.activePlayers(state)).toEqual([])
    expect(tienLen.scores(state)).toEqual([-2, 4, -2])
    expect(tienLen.viewFor(state, 0).result).toMatchObject({ ranking: [1], instant: 'four-twos' })
  })
})

describe('viewFor', () => {
  it('không lộ bài người khác khi đang chơi', () => {
    const state = deal(['3s 7c', '4s 9c', '5s 6s'])
    const view = tienLen.viewFor(state, 1)
    expect(view).toEqual({
      you: 1, hand: parseCards('4s 9c'), cardCounts: [2, 2, 2], turn: 0, table: null,
      passed: [false, false, false], finished: [], mustInclude: null, result: null,
    })
  })
})

it('500 ván ngẫu nhiên luôn kết thúc hợp lệ', () => {
  const random = seeded(42)
  for (let i = 0; i < 500; i++) {
    const players = 2 + (i % 3)
    let state = tienLen.setup({ players, lead: i % 2 ? 0 : null }, random)
    for (let step = 0; !tienLen.isOver(state); step++) {
      expect(step).toBeLessThan(500)
      const moves = tienLen.legalMoves(state, state.turn)
      expect(moves.length).toBeGreaterThan(0)
      state = tienLen.applyMove(state, state.turn, moves[random(moves.length)]!)
    }
    if (!state.instant) {
      expect([...state.finished].sort()).toEqual(Array.from({ length: players }, (_, p) => p))
    }
    expect(tienLen.scores(state)).toHaveLength(players)
  }
})
