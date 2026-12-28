import { describe, expect, it } from 'vitest'
import {
  RANKS, dealPoker, evaluatePoker, parseCards, poker, rankOf, shuffledDeck, splitPots, suitOf,
  type Card, type PokerMove, type PokerState,
} from '../src'
import { seeded } from './seeded'

const hand = (text: string) => evaluatePoker(parseCards(text))

describe('so bài', () => {
  it.each([
    ['As Kd 9h 7c 4s 3d 2h', 'high'], ['As Ad 9h 7c 4s 3d 2h', 'pair'], ['As Ad 9h 9c 4s 4d 2h', 'two-pair'],
    ['As Ad Ah 9c 4s 3d 2h', 'trips'], ['As 2d 3h 4c 5s 9d Kh', 'straight'], ['10s Jd Qh Kc As 9d 2h', 'straight'],
    ['As 9s 7s 4s 2s Kd Qh', 'flush'], ['As Ad Ah 9c 9s 3d 2h', 'full-house'], ['As Ad Ah 9c 9s 9d 2h', 'full-house'],
    ['As Ad Ah Ac 9s 9d 9h', 'quads'], ['As 2s 3s 4s 5s Kd Kh', 'straight-flush'], ['Qs Kd As 2h 3c 7d 8h', 'high'],
    ['5s 6s 7s 8s 9d Ks 2h', 'flush'],
  ])('%s là %s', (text, name) => expect(hand(text).name).toBe(name))

  it.each([
    // tay thắng, tay thua
    ['2s 3d 4h 5c 6s', 'As 2d 3h 4c 5s'], // sảnh A thấp là sảnh nhỏ nhất
    ['As Ad Kh 7c 4s', 'Ah Ac Qh Jc 9s'], // cùng đôi, so lá lẻ
    ['3s 3d 3h 2c 2s', '2h 2d 2c As Ad'], // cù lũ so bộ ba trước
    ['As Ad 3h 3c 4s', 'Ks Kd Qh Qc As'],
  ])('%s thắng %s', (a, b) => expect(hand(a).score).toBeGreaterThan(hand(b).score))

  it('chất không phân thắng thua', () => {
    expect(hand('As Kd 9h 7c 4s').score).toBe(hand('Ah Kc 9d 7s 4h').score)
  })

  it('khớp với cách tính độc lập trên mọi bộ 5 trong 7 lá', () => {
    // Viết theo hướng khác hẳn: xét từng bộ 5 lá, sắp theo (số lần xuất hiện, giá trị).
    const five = (cards: Card[]): number[] => {
      const values = cards.map((c) => '23456789TJQKA'.indexOf(RANKS[rankOf(c)] === '10' ? 'T' : RANKS[rankOf(c)]!))
      const groups = [...new Set(values)]
        .map((v) => [values.filter((x) => x === v).length, v] as const)
        .sort((a, b) => b[0] - a[0] || b[1] - a[1])
      const shape = groups.map((g) => g[0]).join('')
      const order = groups.map((g) => g[1])
      const flush = new Set(cards.map(suitOf)).size === 1
      const wheel = order.join() === '12,3,2,1,0'
      const straight = shape === '11111' && (order[0]! - order[4]! === 4 || wheel)
      const category = straight && flush ? 8 : shape === '41' ? 7 : shape === '32' ? 6 : flush ? 5 : straight ? 4
        : shape === '311' ? 3 : shape === '221' ? 2 : shape === '2111' ? 1 : 0
      return [category, ...(straight ? [wheel ? 3 : order[0]!] : order)]
    }
    const compare = (a: number[], b: number[]) => {
      for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0)
      return 0
    }
    const best = (cards: Card[]) => {
      let top: number[] = []
      for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) {
        const candidate = five(cards.filter((_, k) => k !== i && k !== j))
        if (top.length === 0 || compare(candidate, top) > 0) top = candidate
      }
      return top
    }
    const random = seeded(11)
    for (let i = 0; i < 4000; i++) {
      // Nửa số lượt dùng ít hạng hoặc ít chất để gặp nhiều bộ hiếm.
      const deck = shuffledDeck(random).filter((c) => i % 3 === 0 || (i % 3 === 1 ? rankOf(c) < 5 : suitOf(c) < 2))
      const a = deck.slice(0, 7)
      const b = [...deck.slice(0, 5), ...deck.slice(7, 9)]
      expect(Math.sign(evaluatePoker(a).score - evaluatePoker(b).score)).toBe(Math.sign(compare(best(a), best(b))))
    }
  })
})

describe('chia pot', () => {
  const no = (n: number) => Array<boolean>(n).fill(false)
  it('mọi người đặt bằng nhau: một pot', () => {
    expect(splitPots([50, 50, 50], no(3))).toEqual({ pots: [{ amount: 150, eligible: [0, 1, 2] }], refund: null })
  })
  it('ba mức tất tay: pot chính và pot phụ, phần dư trả lại', () => {
    expect(splitPots([100, 300, 500], no(3))).toEqual({
      pots: [{ amount: 300, eligible: [0, 1, 2] }, { amount: 400, eligible: [1, 2] }],
      refund: { player: 2, amount: 200 },
    })
  })
  it('chip của người bỏ bài vẫn ở trong pot', () => {
    expect(splitPots([100, 60, 100, 30], [false, true, false, false])).toEqual({
      pots: [{ amount: 120, eligible: [0, 2, 3] }, { amount: 170, eligible: [0, 2] }],
      refund: null,
    })
  })
  it('người bỏ bài đã đặt nhiều hơn người còn lại', () => {
    const { pots, refund } = splitPots([50, 80, 80], [false, true, true])
    expect(refund).toBeNull()
    expect(pots).toEqual([{ amount: 210, eligible: [0] }])
  })
})

/** Xếp bộ bài: `hands` theo ghế, rồi 5 lá chung. */
function table(stacks: number[], hands: string[], board: string, button = 0): PokerState {
  const top = [...hands.flatMap((h) => parseCards(h)), ...parseCards(board)]
  const rest = Array.from({ length: 52 }, (_, i) => i).filter((c) => !top.includes(c))
  const [flop, turn, river] = [parseCards(board).slice(0, 3), parseCards(board).slice(3, 4), parseCards(board).slice(4)]
  // `dealPoker` lấy từ cuối mảng.
  return dealPoker(stacks, button, [...rest, ...river, ...turn, ...flop, ...hands.map(parseCards).reverse().flat()])
}
const go = (state: PokerState, ...moves: [number, 'fold' | 'check' | 'call' | number][]) =>
  moves.reduce(
    (s, [player, move]) => poker.applyMove(s, player, typeof move === 'number' ? { type: 'raise', to: move } : { type: move }),
    state,
  )
const BOARD = '2s 7d 9h Jc 4s'

describe('vòng cược', () => {
  it('blind, thứ tự đi và quyền của big blind', () => {
    let state = table([1000, 1000, 1000, 1000], ['As Ad', 'Ks Kd', 'Qs Qd', '3s 3d'], BOARD)
    expect(state.bets).toEqual([0, 5, 10, 0])
    expect(state.turn).toBe(3) // sau big blind
    state = go(state, [3, 'call'], [0, 'call'], [1, 'call'])
    expect(state).toMatchObject({ turn: 2, board: [] }) // big blind còn được tố
    state = go(state, [2, 'check'])
    expect(state.board).toEqual(parseCards('2s 7d 9h'))
    expect(state).toMatchObject({ turn: 1, bets: [0, 0, 0, 0] }) // sau nút dealer
  })
  it('bàn 2 người: dealer đặt small blind, đi trước ở vòng đầu và đi sau từ flop', () => {
    let state = table([1000, 1000], ['As Ad', 'Ks Kd'], BOARD, 1)
    expect(state).toMatchObject({ bets: [10, 5], turn: 1 })
    state = go(state, [1, 'call'], [0, 'check'])
    expect(state.turn).toBe(0)
  })
  it('mức tố tối thiểu bằng lần tố trước', () => {
    const state = go(table([1000, 1000, 1000], ['As Ad', 'Ks Kd', 'Qs Qd'], BOARD), [0, 40])
    expect(poker.viewFor(state, 1).raise).toEqual({ min: 70, max: 1000 })
    expect(() => go(state, [1, 60])).toThrow('Tố từ 70')
    expect(() => go(state, [1, 'check'])).toThrow('Phải theo 35')
    expect(() => go(state, [2, 'call'])).toThrow('Chưa tới lượt')
  })
  it('tất tay thiếu mức không mở lại quyền tố', () => {
    // 0 tố 100, 1 tất tay 130 (chỉ thêm 30 < 90), 2 theo, 0 chỉ được theo hoặc bỏ.
    const state = go(table([1000, 130, 1000], ['As Ad', 'Ks Kd', 'Qs Qd'], BOARD), [0, 100], [1, 130], [2, 'call'])
    expect(state.turn).toBe(0)
    expect(poker.viewFor(state, 0)).toMatchObject({ toCall: 30, raise: null })
    expect(() => go(state, [0, 400])).toThrow('không được tố')
    // Ghế 2 chưa hành động thì vẫn được tố.
    const earlier = go(table([1000, 130, 1000], ['As Ad', 'Ks Kd', 'Qs Qd'], BOARD), [0, 100], [1, 130])
    expect(poker.viewFor(earlier, 2).raise).toEqual({ min: 220, max: 1000 })
  })
  it('mọi người bỏ thì ăn pot, không lật bài', () => {
    const state = go(table([1000, 1000, 1000], ['As Ad', 'Ks Kd', 'Qs Qd'], BOARD), [0, 50], [1, 'fold'], [2, 'fold'])
    expect(poker.scores(state)).toEqual([15, -5, -10])
    expect(state.result!.shown).toEqual([null, null, null])
  })
})

describe('tất tay và side pot', () => {
  it('ba người tất tay ba mức: người ít chip nhất chỉ ăn pot chính', () => {
    const state = go(table([100, 300, 1000], ['As Ad', 'Ks Kd', 'Qs Qd'], BOARD), [0, 100], [1, 300], [2, 'call'])
    expect(state.board).toHaveLength(5) // hết người hành động thì mở hết bài chung
    expect(state.result!.pots).toMatchObject([
      { amount: 300, winners: [0], hand: 'pair' },
      { amount: 400, winners: [1], hand: 'pair' },
    ])
    expect(state.stacks).toEqual([300, 400, 700])
  })
  it('phần cược không ai theo được trả lại', () => {
    const state = go(table([1000, 200], ['Qs Qd', 'As Ad'], BOARD), [0, 1000], [1, 'call'])
    expect(state.result!.refund).toEqual({ player: 0, amount: 800 })
    expect(state.stacks).toEqual([800, 400])
  })
  it('hòa thì chia đôi, chip lẻ về người gần trái dealer', () => {
    // Dealer 0; ghế 1 bỏ mất 5 chip small blind nên pot lẻ.
    const state = go(table([50, 50, 50], ['As Kd', '3s 3d', 'Ah Kc'], BOARD), [0, 50], [1, 'fold'], [2, 'call'])
    expect(state.result!.pots).toMatchObject([{ amount: 105, winners: [0, 2] }])
    expect(state.stacks).toEqual([52, 45, 53])
  })
  it('big blind thiếu chip: small blind không phải bù quá mức đó', () => {
    const state = table([1000, 4], ['As Ad', 'Ks Kd'], BOARD) // dealer 0 là small blind, đã đặt 5
    expect(state.result!.refund).toEqual({ player: 0, amount: 1 })
    expect(state.stacks).toEqual([1004, 0])
  })
  it('một người tất tay, hai người còn lại chơi tiếp pot phụ', () => {
    let state = go(table([50, 500, 500], ['As Ad', 'Ks Kd', 'Qs Qd'], BOARD), [0, 50], [1, 'call'], [2, 'call'])
    expect(state).toMatchObject({ turn: 1, result: null })
    state = go(state, [1, 100], [2, 'fold'])
    expect(state.stacks).toEqual([150, 450, 450])
  })
})

it('view không lộ bài úp hay bộ bài', () => {
  const state = table([1000, 1000, 1000], ['As Ad', 'Ks Kd', 'Qs Qd'], BOARD)
  const view = poker.viewFor(state, 1)
  expect(view.hand).toEqual(parseCards('Ks Kd'))
  for (const secret of ['hands', 'deck']) expect(view).not.toHaveProperty(secret)
  expect(view).toMatchObject({ board: [], result: null, toCall: 0, raise: null })
})

it('2000 ván ngẫu nhiên: luôn kết thúc, tổng chip không đổi, không ai âm', () => {
  const random = seeded(21)
  for (let i = 0; i < 2000; i++) {
    const bank = Array.from({ length: 2 + (i % 8) }, () => 1 + random(i % 2 ? 60 : 1000))
    let state = poker.setup({ players: bank.length, bank }, random)
    for (let steps = 0; !poker.isOver(state); steps++) {
      expect(steps).toBeLessThan(1000)
      const moves: PokerMove[] = poker.legalMoves(state, state.turn)
      state = poker.applyMove(state, state.turn, moves[1 + random(moves.length - 1)] ?? moves[0]!)
    }
    expect(Math.min(...state.stacks)).toBeGreaterThanOrEqual(0)
    expect(state.stacks.reduce((a, b) => a + b)).toBe(bank.reduce((a, b) => a + b))
    // Không ai ăn được của mỗi đối thủ nhiều hơn số mình đã đặt.
    poker.scores(state).forEach((score, seat) => {
      expect(score).toBeLessThanOrEqual(
        state.committed.reduce((sum, n, other) => sum + (other === seat ? 0 : Math.min(n, state.committed[seat]!)), 0),
      )
    })
  }
})
