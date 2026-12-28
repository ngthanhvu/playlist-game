import { describe, expect, it } from 'vitest'
import { compareXiDach, evaluateXiDach, parseCards, xiDach, type XiDachMove, type XiDachState } from '../src'
import { seeded } from './seeded'

const hand = (text: string) => evaluateXiDach(parseCards(text))

describe('tính điểm', () => {
  it.each([
    ['As Ah', 'aces', 21], ['As 10h', 'blackjack', 21], ['Ks Ad', 'blackjack', 21],
    // A là 10 hoặc 11 khi có 2 lá
    ['As 9h', 'points', 20], ['As 5h', 'points', 16],
    // 1 hoặc 10 khi có 3 lá
    ['As 5h 5s', 'points', 20], ['As 9h 5s', 'points', 15], ['As Ah 9s', 'points', 20], ['As Kh Ks', 'points', 21],
    // 1 khi từ 4 lá
    ['As 5h 5s 2s', 'points', 13], ['As Ah Ad 9s', 'points', 12],
    ['2s 3h 4s 5s 6s', 'five', 20], ['As Ah 2s 3s 4s', 'five', 11], ['Ks 3h 4s 5s 6s', 'bust', 28],
    ['Ks Qh 2s', 'bust', 22], ['Ks Qh As', 'points', 21], ['7s 7h 7d', 'points', 21],
  ])('%s: %s %i', (text, rank, total) => expect(hand(text)).toEqual({ rank, total }))

  it('xì bàng > xì dách > ngũ linh > điểm > quắc; bằng nhau là hòa', () => {
    const order = ['As Ah', 'As Kh', '2s 3h 4s 5s 6s', '7s 7h 7d', 'Ks 9h', 'Ks Qh 5s'].map(hand)
    for (let i = 0; i < order.length; i++) {
      for (let j = 0; j < order.length; j++) expect(Math.sign(compareXiDach(order[i]!, order[j]!))).toBe(Math.sign(j - i))
    }
    expect(compareXiDach(hand('Ks Qh 5s'), hand('Ks Qh 2s'))).toBe(0)
    expect(compareXiDach(hand('Ks 9h'), hand('10s 9d'))).toBe(0)
  })
})

/** Ghế 0 làm cái. `deck` là các lá sẽ rút, theo thứ tự. */
function table(hands: string[], deck = '', extra: Partial<XiDachState> = {}): XiDachState {
  return {
    bonus: false, deck: parseCards(deck).reverse(), hands: hands.map(parseCards), bank: hands.map(() => 1000),
    dealer: 0, streak: 1, bets: hands.map(() => null), phase: 'bet', turn: 0, stood: hands.map(() => false), ...extra,
  }
}
const go = (state: XiDachState, ...moves: [number, XiDachMove | 'draw' | 'stand' | number][]) =>
  moves.reduce(
    (s, [player, move]) =>
      xiDach.applyMove(s, player, typeof move === 'number' ? { type: 'bet', amount: move } : typeof move === 'string' ? { type: move } : move),
    state,
  )

describe('đặt cược', () => {
  const start = table(['Ks 5h', '9s 8h', '9d 8d'])
  it('nhà con đặt cùng lúc, chưa thấy bài', () => {
    expect(xiDach.activePlayers(start)).toEqual([1, 2])
    expect(xiDach.viewFor(start, 1)).toMatchObject({ hand: [], cardCounts: [0, 0, 0] })
    const one = go(start, [2, 50]) // không cần theo thứ tự
    expect(xiDach.activePlayers(one)).toEqual([1])
    expect(go(one, [1, 20])).toMatchObject({ phase: 'play', turn: 1 })
  })
  it('chặn cược sai', () => {
    expect(() => go(start, [0, 10])).toThrow('Nhà cái')
    expect(() => go(start, [1, 15])).toThrow('bội số')
    expect(() => go(start, [1, 200])).toThrow('bội số')
    expect(() => go(start, [1, 10], [1, 10])).toThrow('đã đặt')
    expect(() => go({ ...start, bank: [1000, 20, 1000] }, [1, 50])).toThrow('không đủ chip')
    expect(() => go(start, [1, 'draw'])).toThrow('đặt cược')
  })
})

describe('rút và dằn', () => {
  it('nhà con cần 16, nhà cái cần 15', () => {
    let state = go(table(['Ks 4h', '9s 6h', '9d 8d'], '2s As 5s'), [1, 10], [2, 10])
    expect(() => go(state, [1, 'stand'])).toThrow('16')
    state = go(state, [1, 'draw'], [1, 'stand'], [2, 'stand'])
    expect(state.turn).toBe(0)
    expect(() => go(state, [0, 'stand'])).toThrow('15')
    // K + 4 + A = 15 (A là 1), đủ tuổi làm cái
    state = go(state, [0, 'draw'], [0, 'stand'])
    expect(xiDach.scores(state)).toEqual([-20, 10, 10])
  })
  it('quắc thì chỉ còn dằn, và không ai khác biết', () => {
    const state = go(table(['Ks 8h', '9s 6h'], 'Kd'), [1, 10], [1, 'draw'])
    expect(() => go(state, [1, 'draw'])).toThrow('dằn')
    expect(xiDach.viewFor(state, 0)).toMatchObject({ cardCounts: [2, 3], shown: [null, null], result: null })
    expect(JSON.stringify(xiDach.viewFor(state, 0))).not.toContain('"hands"')
    expect(xiDach.scores(go(state, [1, 'stand'], [0, 'stand']))).toEqual([10, -10])
  })
  it('cùng quắc thì hòa', () => {
    const state = go(table(['Ks 4h', '9s 6h'], 'Kd Qd'), [1, 10], [1, 'draw'], [1, 'stand'], [0, 'draw'], [0, 'stand'])
    expect(xiDach.scores(state)).toEqual([0, 0])
  })
  it('đủ 5 lá thì không rút nữa', () => {
    const state = go(table(['Ks 8h', '2s 3h'], '2d 3d 4d 5d'), [1, 10], [1, 'draw'], [1, 'draw'], [1, 'draw'])
    expect(xiDach.legalMoves(state, 1)).toEqual([{ type: 'stand' }])
  })
})

describe('xì bàng, xì dách', () => {
  it('nhà cái có thì xét luôn', () => {
    const state = go(table(['As Kh', '9s 8h', 'Ad Ah', 'Ac Kc']), [1, 10], [2, 20], [3, 30])
    expect(state.phase).toBe('over')
    expect(xiDach.scores(state)).toEqual([-10, -10, 20, 0])
  })
  it('nhà con có thì lật bài, không phải rút', () => {
    const state = go(table(['Ks 8h', 'As Kh', '9s 8d']), [1, 10], [2, 10])
    expect(state.turn).toBe(2)
    expect(xiDach.viewFor(state, 2).shown[1]).toEqual(parseCards('As Kh'))
  })
  it('mọi nhà con đều có thì hết ván', () => {
    expect(go(table(['Ks 8h', 'As Kh']), [1, 10]).phase).toBe('over')
  })
  it('tùy chọn ăn đôi, ăn ba', () => {
    const state = go(table(['Ks 8h', 'As Kh', 'Ad Ah'], '', { bonus: true }), [1, 10], [2, 10])
    expect(xiDach.scores(state)).toEqual([-50, 20, 30])
  })
})

it('đổi cái sau mỗi 5 ván', () => {
  const random = seeded(1)
  let carry: { lead: number | null; streak: number } = { lead: null, streak: 0 }
  const dealers: number[] = []
  for (let i = 0; i < 16; i++) {
    const state = xiDach.setup({ players: 3, ...carry }, random)
    dealers.push(state.dealer)
    carry = xiDach.carry(state)
  }
  expect(dealers.join('')).toBe('0000011111222220')
})

it('1000 ván ngẫu nhiên: luôn kết thúc, chip không tự sinh ra', () => {
  const random = seeded(8)
  for (let i = 0; i < 1000; i++) {
    let state = xiDach.setup({ players: 2 + (i % 6), options: { bonus: i % 2 === 0 } }, random)
    while (!xiDach.isOver(state)) {
      const active = xiDach.activePlayers(state)
      const player = active[random(active.length)]!
      const moves = xiDach.legalMoves(state, player)
      expect(moves.length).toBeGreaterThan(0)
      state = xiDach.applyMove(state, player, moves[random(moves.length)]!)
    }
    expect(xiDach.scores(state).reduce((a, b) => a + b, 0)).toBe(0)
  }
})
