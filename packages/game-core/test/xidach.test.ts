import { describe, expect, it } from 'vitest'
import { compareXiDach, evaluateXiDach, parseCards, pickDealer, xiDach, type XiDachMove, type XiDachState } from '../src'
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
    dealer: 0, bets: hands.map(() => null), phase: 'bet', turn: 0, stood: hands.map(() => false), settled: hands.map(() => null), ...extra,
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

describe('nhà cái xét từng người', () => {
  // Cái 15 điểm; ghế 1 dằn 20, ghế 2 quắc 25. Lá rút tiếp của cái là 6 (thành 21).
  const ready = () => go(table(['9s 6h', 'Ks Qh', '9d 6d'], 'Kd 6c'), [1, 10], [2, 20], [1, 'stand'], [2, 'draw'], [2, 'stand'])

  it('chốt với người bị xét theo điểm lúc đó, rồi rút tiếp đấu với người còn lại', () => {
    let state = go(ready(), [0, { type: 'check', seat: 2 }])
    expect(state).toMatchObject({ phase: 'play', turn: 0 })
    expect(xiDach.viewFor(state, 1)).toMatchObject({ settled: [null, null, -20], shown: [null, null, parseCards('9d 6d Kd')] })
    expect(JSON.stringify(xiDach.viewFor(state, 1).shown[0])).toBe('null')
    state = go(state, [0, 'draw'], [0, 'stand'])
    expect(xiDach.scores(state)).toEqual([30, -10, -20])
  })
  it('đã thua khi bị xét thì cái rút quắc cũng không đổi', () => {
    const state = go({ ...ready(), deck: parseCards('Kc') }, [0, { type: 'check', seat: 2 }], [0, 'draw'], [0, 'stand'])
    expect(xiDach.scores(state)).toEqual([10, 10, -20])
  })
  it('xét người cuối cùng là hết ván', () => {
    const state = go(ready(), [0, { type: 'check', seat: 2 }], [0, { type: 'check', seat: 1 }])
    expect(state.phase).toBe('over')
    expect(xiDach.scores(state)).toEqual([10, 10, -20])
  })
  it.each(['9s 6h 6s', '2s 2h 3s 3h 4s', '9s 6h Kc'])('không thể rút vẫn xét tùy thứ tự với %s', (cards) => {
    const state = ready()
    state.hands[0] = parseCards(cards)
    const first = { type: 'check', seat: 1 } as const
    const second = { type: 'check', seat: 2 } as const
    expect(xiDach.legalMoves(state, 0)).toEqual([first, second, { type: 'stand' }])
    expect(() => go(state, [0, 'draw'])).toThrow('Không rút')
    const partial = go(state, [0, second])
    expect(xiDach.viewFor(partial, 1)).toMatchObject({ turn: 0, shown: [null, null, state.hands[2]] })
    expect(xiDach.legalMoves(partial, 0)).toEqual([first, { type: 'stand' }])
    const all = xiDach.scores(go(state, [0, 'stand']))
    expect(xiDach.scores(go(partial, [0, first]))).toEqual(all)
    expect(xiDach.scores(go(state, [0, first], [0, 'stand']))).toEqual(all)
  })
  it('chặn xét sai', () => {
    const check = (seat: number) => ({ type: 'check', seat }) as const
    const state = ready()
    expect(() => go(state, [0, check(0)])).toThrow('không còn bài')
    expect(() => go(state, [0, check(9)])).toThrow('không còn bài')
    expect(() => go(state, [0, check(2)], [0, check(2)])).toThrow('không còn bài')
    expect(() => go(state, [1, check(2)])).toThrow('Chưa tới lượt')
    expect(() => go(go(table(['9s 6h', '9d 8d']), [1, 10]), [1, check(1)])).toThrow('Chỉ nhà cái')
    expect(() => go(go(table(['9s 2h', '9d 8d']), [1, 10], [1, 'stand']), [0, check(1)])).toThrow('Chưa đủ tuổi')
  })
})

describe('chọn nhà cái', () => {
  it('ván đầu ai cũng có thể làm cái', () => {
    const random = seeded(1)
    const count = [0, 0, 0, 0]
    for (let i = 0; i < 4000; i++) count[xiDach.setup({ players: 4 }, random).dealer]!++
    for (const n of count) expect(n).toBeGreaterThan(850)
  })
  it('các ván sau cũng ngẫu nhiên, chia đều, không ai hai ván liền', () => {
    const random = seeded(2)
    const count = [0, 0, 0, 0]
    let last = 0
    for (let i = 0; i < 4000; i++) {
      const next = pickDealer(4, last, random)
      expect(next).not.toBe(last)
      count[(last = next)]!++
    }
    for (const n of count) expect(n).toBeGreaterThan(850)
  })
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
