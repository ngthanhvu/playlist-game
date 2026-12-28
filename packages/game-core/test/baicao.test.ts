import { describe, expect, it } from 'vitest'
import { DEALER_ROUNDS, IllegalMoveError, baiCao, compareBaiCao, evaluateBaiCao, parseCards, type BaiCaoState } from '../src'
import { seeded } from './seeded'

const random = seeded(5)
const hand = (text: string) => evaluateBaiCao(parseCards(text))

/** Ván đã đặt cược, ghế 0 làm cái. */
function dealt(hands: string[], bets: number[], bonus = false): BaiCaoState {
  let state = baiCao.setup({ players: hands.length, options: { bonus } }, random)
  state = { ...state, hands: hands.map(parseCards) }
  bets.forEach((amount, i) => (state = baiCao.applyMove(state, i + 1, { type: 'bet', amount })))
  return state
}
const openAll = (state: BaiCaoState) =>
  state.hands.reduce((now, _, seat) => baiCao.applyMove(now, seat, { type: 'open' }), state)

describe('tính nút', () => {
  it.each([
    ['As 2d 3c', 6, false],
    ['9s 9d 9c', 7, false],
    ['10s Kd 9c', 9, false],
    ['10s Kd Qc', 0, false],
    ['5s 5d Jc', 0, false],
    ['Js Qd Kc', 0, true],
    ['Ks Kd Kc', 0, true],
  ])('%s là %i nút, ba tây: %s', (cards, points, faces) => {
    expect(hand(cards)).toEqual({ points, faces })
  })

  it('ba tây lớn hơn chín nút, cùng nút là hòa', () => {
    expect(compareBaiCao(hand('Js Qd Kc'), hand('4s 5d Kc'))).toBeGreaterThan(0)
    expect(compareBaiCao(hand('2s 6d Kc'), hand('4s 5d Kc'))).toBeLessThan(0)
    expect(compareBaiCao(hand('2s 6d Kc'), hand('4s 4d 10c'))).toBe(0)
    expect(compareBaiCao(hand('Js Qd Kc'), hand('Jd Jc Kh'))).toBe(0)
  })
})

describe('ván bài cào', () => {
  it('mỗi nhà con so riêng với nhà cái', () => {
    const state = openAll(dealt(['2s 3s Ks', '2d 6d Kd', '2c 2h Kc', '5c Qc Qh'], [10, 50, 100]))
    expect(baiCao.scores(state)).toEqual([40, 10, -50, 0])
  })

  it('tùy chọn: ba tây ăn ba, chín nút ăn đôi, cả khi nhà cái thắng', () => {
    const hands = ['4s 4d Kd', 'Js Qs Ks', '4c 5c Kc', '2s 5s Kh']
    expect(baiCao.scores(openAll(dealt(hands, [10, 10, 10], true)))).toEqual([-40, 30, 20, -10])
    expect(baiCao.scores(openAll(dealt(hands, [10, 10, 10])))).toEqual([-10, 10, 10, -10])
    expect(baiCao.scores(openAll(dealt(['Js Qs Ks', '4c 5c Kc'], [20], true)))).toEqual([60, -60])
  })

  it('không ai thấy bài người khác trước khi họ ngửa', () => {
    const start = baiCao.setup({ players: 3 }, random)
    expect(baiCao.viewFor(start, 1).hand).toEqual([])
    let state = dealt(['2s 3s Ks', '2d 6d Kd', '2c 2h Kc'], [10, 50])
    expect(baiCao.viewFor(state, 1).hand).toEqual(parseCards('2d 6d Kd'))
    expect(baiCao.viewFor(state, 1).shown).toEqual([null, null, null])
    state = baiCao.applyMove(state, 2, { type: 'open' })
    expect(baiCao.viewFor(state, 1).shown).toEqual([null, null, parseCards('2c 2h Kc')])
    expect(baiCao.viewFor(state, 1).result).toBeNull()
    expect(baiCao.activePlayers(state)).toEqual([0, 1])
  })

  it('từ chối nước sai', () => {
    const start = baiCao.setup({ players: 3, bank: [1000, 30, 1000] }, random)
    const bet = (seat: number, amount: number) => () => baiCao.applyMove(start, seat, { type: 'bet', amount })
    expect(bet(0, 10)).toThrow('Nhà cái')
    expect(bet(1, 50)).toThrow('không đủ chip')
    expect(bet(2, 15)).toThrow(IllegalMoveError)
    expect(bet(2, 110)).toThrow(IllegalMoveError)
    expect(() => baiCao.applyMove(start, 1, { type: 'open' })).toThrow('Chờ mọi người')
    const state = baiCao.applyMove(dealt(['2s 3s Ks', '2d 6d Kd'], [10]), 1, { type: 'open' })
    expect(() => baiCao.applyMove(state, 1, { type: 'open' })).toThrow('đã ngửa')
    expect(() => baiCao.applyMove(state, 1, { type: 'bet', amount: 10 })).toThrow('Đã chia bài')
  })

  it('đủ số ván thì đổi nhà cái', () => {
    expect(baiCao.setup({ players: 3, lead: 2, streak: DEALER_ROUNDS - 1 }, random)).toMatchObject({ dealer: 2, streak: DEALER_ROUNDS })
    expect(baiCao.setup({ players: 3, lead: 2, streak: DEALER_ROUNDS }, random)).toMatchObject({ dealer: 0, streak: 1 })
  })

  it('500 ván ngẫu nhiên: không trùng lá, tổng chip không đổi', () => {
    for (let i = 0; i < 500; i++) {
      let state = baiCao.setup({ players: 2 + (i % 9), options: { bonus: i % 2 === 0 } }, random)
      expect(new Set(state.hands.flat()).size).toBe(state.hands.length * 3)
      while (!baiCao.isOver(state)) {
        const active = baiCao.activePlayers(state)
        const player = active[random(active.length)]!
        const moves = baiCao.legalMoves(state, player)
        state = baiCao.applyMove(state, player, moves[random(moves.length)]!)
      }
      expect(baiCao.scores(state).reduce((a, b) => a + b, 0)).toBe(0)
    }
  })
})
