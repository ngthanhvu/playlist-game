import { describe, expect, it } from 'vitest'
import { dealLieng, lieng, liengScore, parseCards, type LiengMove, type LiengState } from '../src'
import { seeded } from './seeded'

const score = (text: string, suits = false) => liengScore(parseCards(text), suits)

describe('so bài', () => {
  it('sáp > liêng > ảnh > điểm, trong mỗi loại thì so tiếp', () => {
    const order = ['As Ah Ad', '2s 2h 2d', 'Qs Kh Ad', 'Js Qh Kd', '2s 3h 4d', 'As 2h 3d', 'Js Jh Kd', '4s 5h Kd', '3s 5h Kd', '10s Kh Kd']
    for (const suits of [false, true]) {
      for (let i = 1; i < order.length; i++) expect(score(order[i - 1]!, suits), order[i]).toBeGreaterThan(score(order[i]!, suits))
    }
  })

  it('mặc định bằng nhau là hòa; bật so chất thì lá lớn nhất rồi tới rô, cơ, chuồn, bích', () => {
    expect(score('4s 5h Kd')).toBe(score('2s 7h Kh'))
    expect(score('4s 5h Kd', true)).toBeGreaterThan(score('2s 7h Kh', true))
    expect(score('8s 10c As', true)).toBeGreaterThan(score('4s 5h Kd', true))
    expect(score('4s 5h Kc', true)).toBeGreaterThan(score('2s 7h Ks', true))
    expect(score('3s 4h 2d', true)).toBeGreaterThan(score('Ks Kh 9d', true))
    // Dây A 2 3 thì lá lớn nhất là 3, không phải A.
    expect(score('As 2h 3d', true)).toBeGreaterThan(score('Ad 2s 3h', true))
  })
})

const deal = (stacks: number[], hands: string[], first = 0) => dealLieng(stacks, first, hands.map(parseCards))
const go = (state: LiengState, ...moves: [number, LiengMove['type'] | number][]) =>
  moves.reduce((s, [player, move]) => lieng.applyMove(s, player, typeof move === 'number' ? { type: 'raise', to: move } : ({ type: move } as LiengMove)), state)
const HANDS = ['4s 5h Kd', 'Js Jh Kh', '2s 3h Kc']

describe('một ván', () => {
  it('ai cũng vào gà, xem hết thì so bài, người thắng nói trước ván sau', () => {
    const state = deal([1000, 1000, 1000], HANDS)
    expect(lieng.viewFor(state, 0)).toMatchObject({ pot: 30, toCall: 0, turn: 0, raise: { min: 20, max: 1000 } })
    const end = go(state, [0, 'check'], [1, 'check'], [2, 'check'])
    expect(lieng.scores(end)).toEqual([-10, 20, -10])
    expect(lieng.carry(end)).toEqual({ lead: 1 })
    expect(end.result!.shown.every(Boolean)).toBe(true)
  })
  it('tố rồi mọi người bỏ thì ăn gà mà không phải lật bài', () => {
    const end = go(deal([1000, 1000, 1000], HANDS), [0, 'check'], [1, 'check'], [2, 60], [0, 'fold'], [1, 'fold'])
    expect(lieng.scores(end)).toEqual([-10, -10, 20])
    expect(end.result!.shown).toEqual([null, null, null])
    expect(lieng.viewFor(end, 0).result).not.toHaveProperty('hands')
  })
  it('có người tố thì phải theo hoặc bỏ', () => {
    const state = go(deal([1000, 1000, 1000], HANDS), [0, 50])
    expect(() => go(state, [1, 'check'])).toThrow('Phải theo 40')
    expect(() => go(state, [2, 'call'])).toThrow('Chưa tới lượt')
    expect(() => go(state, [1, 60])).toThrow('Tố từ 90')
    expect(lieng.scores(go(state, [1, 'call'], [2, 'fold']))).toEqual([-50, 60, -10])
  })
  it('tất tay ít chip hơn thì chỉ tranh phần mình theo được', () => {
    const end = go(deal([300, 100, 1000], HANDS), [0, 300], [1, 'call'], [2, 'call'])
    expect(end.stacks).toEqual([400, 300, 700])
  })
  it('bằng nhau thì chia gà', () => {
    const end = go(deal([1000, 1000, 1000], ['4s 5h Kd', '2s 7h Kh', '2s 3h Kc']), [0, 'check'], [1, 'check'], [2, 'check'])
    expect(lieng.scores(end)).toEqual([5, 5, -10])
  })
  it('không ai đủ chip tố nữa thì so bài ngay', () => {
    expect(deal([10, 10], ['4s 5h Kd', '2s 3h Kc']).stacks).toEqual([20, 0])
  })
  it('view không lộ bài người khác', () => {
    const view = lieng.viewFor(deal([1000, 1000, 1000], HANDS), 1)
    expect(view.hand).toEqual(parseCards(HANDS[1]!))
    expect(view).not.toHaveProperty('hands')
  })
})

it('2000 ván ngẫu nhiên: luôn kết thúc, tổng chip không đổi, không ai âm', () => {
  const random = seeded(31)
  for (let i = 0; i < 2000; i++) {
    const bank = Array.from({ length: 2 + (i % 9) }, () => 1 + random(i % 2 ? 60 : 1000))
    let state = lieng.setup({ players: bank.length, bank, options: { suits: i % 3 === 0 } }, random)
    let steps = 0
    while (!lieng.isOver(state)) {
      if (++steps > 1000) throw new Error('ván không dứt')
      const moves = lieng.legalMoves(state, state.turn)
      state = lieng.applyMove(state, state.turn, moves[1 + random(moves.length - 1)] ?? moves[0]!)
    }
    expect(Math.min(...state.stacks)).toBeGreaterThanOrEqual(0)
    expect(lieng.scores(state).reduce((a, b) => a + b, 0)).toBe(0)
    if (state.suits) expect(state.result!.pots.every((pot) => pot.winners.length === 1)).toBe(true)
  }
})
