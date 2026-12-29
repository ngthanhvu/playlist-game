import { describe, expect, it } from 'vitest'
import { ANTE, baiCao, compareBaiCao, dealBaiCao, evaluateBaiCao, parseCards, type BaiCaoMove, type BaiCaoState } from '../src'
import { seeded } from './seeded'

const hand = (text: string) => evaluateBaiCao(parseCards(text))
/** Ghế cuối giữ nút, nên ghế 0 nói trước. */
const deal = (hands: string[], stacks = hands.map(() => 1000)) => dealBaiCao(stacks, hands.length - 1, hands.map(parseCards))
const go = (state: BaiCaoState, ...moves: (BaiCaoMove['type'] | number)[]) =>
  moves.reduce((s, move) => baiCao.applyMove(s, s.turn, typeof move === 'number' ? { type: 'raise', to: move } : ({ type: move } as BaiCaoMove)), state)

describe('xếp hạng bài', () => {
  it.each([
    ['As 2d 4c', 'points', 7], ['10s Kd 9c', 'points', 9], ['5s 5d Jc', 'points', 0], ['9s 9d 9c', 'triple', 7],
    ['Js Jd Kc', 'faces', 0], ['Js Qd Kc', 'straight', 0], ['Qs Kd Ac', 'straight', 1], ['As 2d 3c', 'straight', 6],
    ['Ks Ad 2c', 'points', 3], ['10s Jd Qc', 'straight', 0], ['Ks Kd Kc', 'triple', 0],
  ])('%s: %s', (text, rank, points) => expect(hand(text)).toMatchObject({ rank, points }))

  it('sáp > liêng > ba tây > nút', () => {
    const order = ['As Ad Ac', 'Ks Kd Kc', '2s 2d 2c', 'Qs Kd Ac', 'Js Qd Kc', '2s 3d 4c', 'As 2d 3c', 'Ks Kd Jc', '9s Kd Jc', '2s 6d Kc', 'Ks 10d Jc'].map(hand)
    for (let i = 0; i < order.length; i++) {
      for (let j = 0; j < order.length; j++) expect(Math.sign(compareBaiCao(order[i]!, order[j]!))).toBe(Math.sign(j - i))
    }
  })
  it('cùng nút, cùng ba tây là hòa', () => {
    expect(compareBaiCao(hand('9s Kd Jc'), hand('4s 5d Qc'))).toBe(0)
    expect(compareBaiCao(hand('Js Jd Kc'), hand('Qs Qd Kh'))).toBe(0)
  })
})

describe('tố, theo, úp', () => {
  const hands = ['9s Kd Jc', '2s 6d Kc', '4s 3d Qc']

  it('góp góc rồi người sau nút nói trước', () => {
    const state = deal(hands)
    expect(state).toMatchObject({ turn: 0, bets: [ANTE, ANTE, ANTE], result: null })
    expect(baiCao.viewFor(state, 0)).toMatchObject({ pot: 30, toCall: 0, raise: { min: 20, max: 1000 } })
  })
  it('cả bàn nhường thì so bài ăn tiền góc', () => {
    expect(baiCao.scores(go(deal(hands), 'check', 'check', 'check'))).toEqual([20, -10, -10])
  })
  it('có người tố thì người đã nhường phải theo hoặc úp', () => {
    let state = go(deal(hands), 'check', 50)
    expect(state.turn).toBe(2)
    state = go(state, 'fold')
    expect(state).toMatchObject({ turn: 0, result: null })
    expect(baiCao.viewFor(state, 0).toCall).toBe(40)
    expect(() => go(state, 'check')).toThrow('Phải theo 40')
    expect(baiCao.scores(go(state, 'call'))).toEqual([60, -50, -10])
  })
  it('tố lại được, hết người tố mới lật bài', () => {
    const state = go(deal(hands), 30, 100, 'fold')
    expect(() => go(state, 110)).toThrow('Tố từ 170')
    expect(baiCao.scores(go(state, 200, 'call'))).toEqual([210, -200, -10])
  })
  it('mọi người úp thì người còn lại ăn mà không phải lật bài', () => {
    const state = go(deal(hands), 'check', 'check', 500, 'fold', 'fold')
    expect(baiCao.scores(state)).toEqual([-10, -10, 20])
    expect(state.result!.shown).toEqual([null, null, null])
  })
  it('chỉ người theo tới cùng mới phải lật bài, trước đó không ai thấy bài ai', () => {
    const state = go(deal(hands), 50, 'call')
    expect(JSON.stringify(baiCao.viewFor(state, 2))).not.toContain('"hands"')
    expect(baiCao.viewFor(state, 2)).toMatchObject({ hand: parseCards(hands[2]!), result: null })
    expect(go(state, 'fold').result!.shown).toEqual([parseCards(hands[0]!), parseCards(hands[1]!), null])
  })
  it('tất tay thiếu thì chỉ ăn được phần mình theo', () => {
    // Ghế 0 mạnh nhất nhưng chỉ có 100.
    const state = go(deal(hands, [100, 1000, 1000]), 100, 300, 'call')
    expect(baiCao.scores(state)).toEqual([200, 100, -300])
  })
  it('bằng nhau thì chia đều', () => {
    expect(baiCao.scores(go(deal(['9s Kd Jc', '9d Ks Js', '2c 3d Kh']), 'check', 'check', 'check'))).toEqual([5, 5, -10])
  })
  it('chỉ đủ tiền góc vẫn được so bài', () => {
    expect(baiCao.scores(go(deal(hands, [10, 1000, 1000]), 'check', 'check'))).toEqual([20, -10, -10])
  })
})

it('người nói trước xoay vòng', () => {
  const random = seeded(3)
  const state = baiCao.setup({ players: 3, lead: 2 }, random)
  expect(state.turn).toBe(0)
  expect(baiCao.carry(state).lead).toBe(0)
})

it('1000 ván ngẫu nhiên: luôn kết thúc, chip không tự sinh ra', () => {
  const random = seeded(5)
  for (let i = 0; i < 1000; i++) {
    const players = 2 + (i % 9)
    let state = baiCao.setup({ players, bank: Array.from({ length: players }, () => 1 + random(300)) }, random)
    expect(new Set(state.hands.flat()).size).toBe(players * 3)
    while (!baiCao.isOver(state)) {
      const moves = baiCao.legalMoves(state, state.turn)
      state = baiCao.applyMove(state, state.turn, moves[random(moves.length)]!)
    }
    expect(baiCao.scores(state).reduce((a, b) => a + b, 0)).toBe(0)
    expect(Math.min(...state.stacks)).toBeGreaterThanOrEqual(0)
  }
})
