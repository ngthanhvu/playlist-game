import { describe, expect, it } from 'vitest'
import { IllegalMoveError, UNO_DECK_SIZE, uno, unoFace, unoLabel, type UnoMove, type UnoState } from '../src'
import { seeded } from './seeded'

/** Tìm lá theo nhãn; `skip` để lấy lá thứ hai cùng loại. */
const card = (label: string, skip = 0) => {
  const found = Array.from({ length: UNO_DECK_SIZE }, (_, i) => i).filter((c) => unoLabel(c) === label)
  if (found[skip] === undefined) throw new Error(`Không có lá ${label}`)
  return found[skip]
}
const cards = (...labels: string[]) => labels.map((label) => card(label))
const random = seeded(5)

function table(hands: number[][], top: string, extra: Partial<UnoState> = {}): UnoState {
  const used = new Set([...hands.flat(), card(top)])
  return {
    options: { stack: true, challenge: false },
    hands,
    deck: Array.from({ length: UNO_DECK_SIZE }, (_, i) => i).filter((c) => !used.has(c)),
    discard: [card(top)],
    color: unoFace(card(top)).color ?? 0,
    turn: 0, direction: 1, penalty: null, drawn: null, forgot: null, winner: null, last: null,
    ...extra,
  }
}
const go = (state: UnoState, player: number, move: UnoMove) => uno.applyMove(state, player, move, random)
const play = (state: UnoState, player: number, label: string, extra: object = {}) =>
  go(state, player, { type: 'play', card: card(label), uno: true, ...extra })
const filler = () => [card('1 vàng'), card('2 vàng'), card('3 vàng')]

it('bộ bài đủ 108 lá đúng loại', () => {
  const kinds: Record<string, number> = {}
  for (let c = 0; c < UNO_DECK_SIZE; c++) kinds[unoLabel(c)] = (kinds[unoLabel(c)] ?? 0) + 1
  expect(kinds).toMatchObject({ '0 đỏ': 1, '9 đỏ': 2, 'Cấm lượt vàng': 2, 'Đảo chiều xanh lá': 2, '+2 xanh dương': 2, 'Đổi màu': 4, 'Đổi màu +4': 4 })
  expect(Object.keys(kinds)).toHaveLength(4 * 13 + 2)
})

it('chia 7 lá, lá mở là lá số', () => {
  for (let i = 0; i < 50; i++) {
    const state = uno.setup({ players: 10 }, random)
    expect(state.hands.every((h) => h.length === 7)).toBe(true)
    expect(unoFace(state.discard[0]!).kind).toBe('number')
    expect(new Set([...state.hands.flat(), ...state.deck, ...state.discard]).size).toBe(108)
  }
})

describe('đánh bài', () => {
  const state = table([cards('5 đỏ', '7 xanh lá', '7 đỏ', 'Đổi màu', 'Cấm lượt vàng'), filler(), filler()], '5 xanh lá')
  it('cùng màu, cùng số hoặc đổi màu', () => {
    expect(play(state, 0, '5 đỏ')).toMatchObject({ color: 0, turn: 1 })
    expect(play(state, 0, '7 xanh lá')).toMatchObject({ color: 2, turn: 1 })
    expect(play(state, 0, 'Đổi màu', { color: 3 })).toMatchObject({ color: 3, turn: 1 })
  })
  it('chặn nước sai', () => {
    expect(() => play(state, 0, '7 đỏ')).toThrow('không hợp')
    expect(() => play(state, 0, 'Cấm lượt vàng')).toThrow('không hợp')
    expect(() => play(state, 0, 'Đổi màu')).toThrow('Chọn màu')
    expect(() => play(state, 0, '9 đỏ')).toThrow('không có lá')
    expect(() => go(state, 1, { type: 'draw' })).toThrow('Chưa tới lượt')
    expect(() => go(state, 0, { type: 'pass' })).toThrow('bốc')
  })
  it('cùng ký hiệu khác màu', () => {
    const s = table([cards('Cấm lượt vàng', '1 đỏ'), filler(), filler()], 'Cấm lượt đỏ')
    expect(play(s, 0, 'Cấm lượt vàng').turn).toBe(2)
  })
  it('đảo chiều; bàn 2 người thì như cấm lượt', () => {
    const three = table([cards('Đảo chiều đỏ', '1 đỏ', '2 đỏ'), filler(), filler()], '5 đỏ')
    expect(play(three, 0, 'Đảo chiều đỏ')).toMatchObject({ direction: -1, turn: 2 })
    const two = table([cards('Đảo chiều đỏ', '1 đỏ', '2 đỏ'), filler()], '5 đỏ')
    expect(play(two, 0, 'Đảo chiều đỏ').turn).toBe(0)
  })
})

describe('bốc bài', () => {
  const hands = [cards('1 vàng', '2 vàng'), filler()]
  it('bốc được lá hợp thì đánh ngay hoặc giữ', () => {
    const state = { ...table(hands, '5 đỏ'), deck: cards('9 vàng', '8 đỏ') }
    const drew = go(state, 0, { type: 'draw' })
    expect(drew).toMatchObject({ turn: 0, drawn: card('8 đỏ') })
    expect(() => go(drew, 0, { type: 'draw' })).toThrow('đã bốc')
    expect(() => play({ ...drew, color: 1 }, 0, '1 vàng')).toThrow() // chỉ được đánh lá vừa bốc
    expect(go(drew, 0, { type: 'pass' }).turn).toBe(1)
    expect(play(drew, 0, '8 đỏ').turn).toBe(1)
  })
  it('bốc lá không hợp thì mất lượt', () => {
    expect(go({ ...table(hands, '5 đỏ'), deck: cards('9 vàng') }, 0, { type: 'draw' })).toMatchObject({ turn: 1, drawn: null })
  })
  it('hết bộ bài thì xáo lại chồng đã đánh', () => {
    const state = { ...table(hands, '5 đỏ'), deck: [], discard: cards('9 vàng', '8 vàng', '5 đỏ') }
    const drew = go(state, 0, { type: 'draw' })
    expect(drew.hands[0]).toHaveLength(3)
    expect(drew.discard).toEqual(cards('5 đỏ'))
    expect(drew.deck).toHaveLength(1)
  })
  it('không còn lá nào để bốc thì vẫn qua lượt', () => {
    expect(go({ ...table(hands, '5 đỏ'), deck: [] }, 0, { type: 'draw' })).toMatchObject({ turn: 1 })
  })
})

describe('+2 và +4', () => {
  const hands = () => [[...cards('+2 đỏ', 'Đổi màu +4', '1 đỏ')], [...cards('+2 vàng', '1 vàng', '2 vàng')], [card('Đổi màu +4', 1), ...filler()]]
  it('cộng dồn +2, không trộn +4 lên +2', () => {
    let state = play(table(hands(), '5 đỏ'), 0, '+2 đỏ')
    expect(state.penalty).toMatchObject({ count: 2 })
    expect(() => play(state, 1, '1 vàng')).toThrow('Phải bốc 2 lá')
    state = play(state, 1, '+2 vàng')
    expect(() => go(state, 2, { type: 'play', card: card('Đổi màu +4', 1), color: 1 })).toThrow('Phải bốc 4 lá')
    state = go(state, 2, { type: 'draw' })
    expect(state.hands[2]).toHaveLength(8)
    expect(state).toMatchObject({ turn: 0, penalty: null })
  })
  it('tắt cộng dồn thì phải bốc', () => {
    const state = play(table(hands(), '5 đỏ', { options: { stack: false, challenge: false } }), 0, '+2 đỏ')
    expect(() => play(state, 1, '+2 vàng')).toThrow('Phải bốc')
  })
  it('thách +4: đúng thì người đánh bốc, sai thì người thách bốc thêm 2', () => {
    const options = { stack: true, challenge: true }
    const bluff = play(table(hands(), '5 đỏ', { options }), 0, 'Đổi màu +4', { color: 1 })
    const won = go(bluff, 1, { type: 'challenge' })
    expect(won).toMatchObject({ turn: 1, penalty: null, last: { won: true } })
    expect(won.hands[0]).toHaveLength(6)

    const honest = play(table(hands(), '5 xanh lá', { options }), 0, 'Đổi màu +4', { color: 1 })
    const lost = go(honest, 1, { type: 'challenge' })
    expect(lost).toMatchObject({ turn: 2, last: { won: false } })
    expect(lost.hands[1]).toHaveLength(9)
    // Không để lộ ai đang bịp.
    expect(uno.viewFor(bluff, 1).penalty).toEqual({ kind: 'wild4', count: 4, by: 0 })
  })
  it('mặc định không được thách', () => {
    const state = play(table(hands(), '5 đỏ'), 0, 'Đổi màu +4', { color: 1 })
    expect(() => go(state, 1, { type: 'challenge' })).toThrow(IllegalMoveError)
  })
})

describe('hô UNO', () => {
  const state = () => table([cards('1 đỏ', '2 đỏ'), cards('3 đỏ', '4 đỏ', '1 vàng'), filler()], '5 đỏ')
  it('quên hô thì bị bắt, bốc 2 lá', () => {
    const forgot = play(state(), 0, '1 đỏ', { uno: false })
    expect(forgot.forgot).toBe(0)
    const caught = go(forgot, 2, { type: 'catch' }) // không cần tới lượt
    expect(caught.hands[0]).toHaveLength(3)
    expect(caught).toMatchObject({ forgot: null, turn: 1 })
    expect(() => go(caught, 1, { type: 'catch' })).toThrow('Chậm')
    expect(() => go(forgot, 0, { type: 'catch' })).toThrow()
  })
  it('hô kịp hoặc người sau đã đi thì thôi', () => {
    const forgot = play(state(), 0, '1 đỏ', { uno: false })
    expect(go(forgot, 0, { type: 'uno' }).forgot).toBeNull()
    expect(play(forgot, 1, '3 đỏ').forgot).toBeNull()
    expect(play(state(), 0, '1 đỏ').forgot).toBeNull()
  })
})

it('hết bài thì thắng ngay, kể cả bằng lá phạt', () => {
  const over = play(table([cards('+2 đỏ'), filler(), filler()], '5 đỏ'), 0, '+2 đỏ')
  expect(uno.isOver(over)).toBe(true)
  expect(uno.scores(over)).toEqual([1, 0, 0])
  expect(uno.viewFor(over, 1).result?.winner).toBe(0)
})

it('view không lộ bài người khác hay bộ bài', () => {
  const state = table([cards('1 đỏ', '2 đỏ'), cards('3 đỏ', '4 đỏ')], '5 đỏ', { drawn: card('1 đỏ') })
  const view = uno.viewFor(state, 1)
  expect(view.hand).toEqual(cards('3 đỏ', '4 đỏ'))
  expect(view).not.toHaveProperty('hands')
  expect(view).not.toHaveProperty('deck')
  expect(view.drawn).toBeNull()
  expect(view.result).toBeNull()
})

it('90 ván ngẫu nhiên kết thúc và luôn đủ 108 lá', () => {
  for (let i = 0; i < 90; i++) {
    let state = uno.setup({ players: 2 + (i % 9), options: { stack: i % 2 === 0, challenge: i % 3 === 0 } }, random)
    for (let steps = 0; !uno.isOver(state); steps++) {
      expect(steps).toBeLessThan(20_000)
      const moves = uno.legalMoves(state, state.turn)
      state = go(state, state.turn, moves[random(moves.length)]!)
      if (steps % 25 === 0) {
        expect(new Set([...state.hands.flat(), ...state.deck, ...state.discard]).size).toBe(108)
      }
    }
  }
})
