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
  it.each([null, 1])('chỉ chờ chia trước nước đầu tiên, người thắng ván trước là %s', (lead) => {
    const state = deal(['3s 5s', '4h 6h'], lead)
    expect(tienLen.pauseMs(state)).toBeGreaterThanOrEqual(1390)
    const first = play(state, state.turn, lead === null ? '3s' : '4h')
    expect(tienLen.pauseMs(first)).toBe(0)
    const next = pass(first, first.turn)
    expect(next.table).toBeNull()
    expect(tienLen.pauseMs(next)).toBe(0)
  })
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
    let state = deal(['3s Ks', '4s 9c Jc', '5s 6s 7s'])
    state = play(state, 0, '3s')
    state = play(state, 1, '4s')
    state = play(state, 2, '5s')
    state = play(state, 0, 'Ks')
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
    let state = deal(['3s 7s', '4s 8s', '5s 9s', '6s 10s 2h 2s'])
    for (const [player, card] of [[0, '3s'], [1, '4s'], [2, '5s'], [3, '6s'], [0, '7s'], [1, '8s'], [2, '9s']] as const) {
      state = play(state, player, card)
    }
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

describe('cháy bài', () => {
  it('có người về nhất mà chưa đánh lá nào thì nghỉ luôn, về bét và vẫn chịu thối', () => {
    let state = deal(['3s 9s', '4s 10s Js', '5s 6s 2h', '7s Qs Ks'])
    state = play(state, 0, '3s')
    state = play(state, 1, '4s')
    state = pass(state, 2)
    state = play(state, 3, '7s')
    expect(state.burnt).toEqual([])
    state = play(state, 0, '9s')
    expect(state).toMatchObject({ finished: [0], burnt: [2], turn: 1 })
    expect(tienLen.viewFor(state, 1).burnt).toEqual([2])
    state = pass(pass(state, 1), 3)
    // Vòng mới bỏ qua cả người đã về lẫn người cháy.
    expect(state).toMatchObject({ turn: 1, table: null })
    state = play(state, 1, '10s')
    expect(state.turn).toBe(3)
    expect(tienLen.legalMoves(state, 2)).toEqual([])
    state = play(state, 3, 'Qs')
    state = pass(state, 1)
    state = play(state, 3, 'Ks')
    expect(state.finished).toEqual([0, 3, 1, 2])
    expect(tienLen.scores(state)).toEqual([2, -1, -4, 1])
  })
  it('chỉ còn một người chưa cháy thì hết ván, những người cháy cùng điểm bét', () => {
    let state = deal(['3s 9s', '4s 10s', '5s 6s', '7s Qs'])
    state = play(state, 0, '3s')
    state = play(state, 1, '4s')
    state = pass(pass(state, 2), 3)
    state = play(state, 0, '9s')
    expect(state).toMatchObject({ finished: [0, 1, 2, 3], burnt: [2, 3] })
    expect(tienLen.isOver(state)).toBe(true)
    expect(tienLen.scores(state)).toEqual([2, 1, -2, -2])
  })
  it('cả bàn cháy hết thì chỉ người nhất có điểm', () => {
    let state = deal(['3s 9s', '4s 10s', '5s 6s'])
    state = play(state, 0, '3s')
    state = pass(pass(state, 1), 2)
    state = play(state, 0, '9s')
    expect(state).toMatchObject({ finished: [0, 1, 2], burnt: [1, 2] })
    expect(tienLen.scores(state)).toEqual([1, -1, -1])
  })
  it('bàn 2 người: cháy thì vẫn mất 1 như thua thường', () => {
    let state = deal(['3s 9s', '4s 10s'])
    state = play(state, 0, '3s')
    state = pass(state, 1)
    state = play(state, 0, '9s')
    expect(state.burnt).toEqual([1])
    expect(tienLen.scores(state)).toEqual([1, -1])
  })
})

describe('chặt', () => {
  it.each([
    ['2s', '4s 4c 4d 4h', 1], ['2h', '4s 4c 4d 4h', 2], ['2h', '4s 4c 5s 5c 6s 6c', 2],
    ['2s 2h', '4s 4c 4d 4h', 3], ['3s 3c 3d 3h', '4s 4c 4d 4h', 2],
  ])('%s bị %s chặt: mất %i', (victim, bomb, points) => {
    let state = deal([`${victim} 7s`, `${bomb} 9s`, '5h 6h 8h'], 0)
    state = play(state, 0, victim)
    state = play(state, 1, bomb)
    expect(state.chops).toEqual([{ by: 1, from: 0, points, chain: 1 }])
  })
  it('chặt chồng: người bị chặt sau cùng trả hết, người đầu không mất', () => {
    let state = deal(['2h 7s', '4s 4c 4d 4h 9s', '5s 5c 5d 5h'], 0)
    state = play(state, 0, '2h')
    state = play(state, 1, '4s 4c 4d 4h')
    state = play(state, 2, '5s 5c 5d 5h')
    expect(state.chops).toEqual([{ by: 2, from: 1, points: 4, chain: 2 }])
    state = pass(pass(state, 0), 1)
    state = play(state, 0, '7s')
    expect(state.finished).toEqual([2, 0, 1])
    expect(tienLen.viewFor(state, 0).result).toMatchObject({ scores: [0, -5, 5], chopped: [0, -4, 4] })
  })
  it('hai lần chặt ở hai vòng thì tính riêng; heo đè heo không phải chặt', () => {
    let state = deal(['2s 2d 7s', '2c 4s 4c 4d 4h 6s 6c 6d 6h 9s'], 0)
    state = play(state, 0, '2s')
    state = play(state, 1, '2c')
    expect(state.chops).toEqual([])
    state = play(state, 0, '2d')
    state = play(state, 1, '4s 4c 4d 4h')
    state = pass(state, 0)
    state = play(state, 1, '6s 6c 6d 6h')
    expect(state.table?.chop).toBe(false)
    expect(state.chops).toHaveLength(1)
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
      passed: [false, false, false], finished: [], burnt: [], chops: [], mustInclude: null, result: null,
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
    // Cháy đúng những người còn nguyên 13 lá lúc có người về nhất, và luôn đứng cuối.
    expect(state.burnt.every((seat) => state.hands[seat]!.length === 13)).toBe(true)
    if (!state.instant) expect(state.finished.slice(players - state.burnt.length)).toEqual(state.burnt)
    expect(tienLen.scores(state)).toHaveLength(players)
    expect(tienLen.viewFor(state, 0).result!.chopped.reduce((a, b) => a + b, 0)).toBe(0)
  }
})
