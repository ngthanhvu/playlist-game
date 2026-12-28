import { describe, expect, it } from 'vitest'
import { beats, cardLabel, classify, legalCombos, parseCards, shuffledDeck, suggestCombos, tapCard } from '../src'
import { seeded } from './seeded'

const suggest = (hand: string, table: string | null, must: string | null = null) =>
  suggestCombos(parseCards(hand), table ? classify(parseCards(table)) : null, must ? parseCards(must)[0]! : null)
    .map((combo) => combo.cards.map(cardLabel).join(' '))

describe('gợi ý đánh nhanh', () => {
  it('họ đánh 3 4 5, mình có sảnh lớn hơn thì gợi ý sảnh nhỏ nhất trước', () => {
    expect(suggest('5s 6c 7d 9s Jc Qd Kh', '3s 4s 5h')).toEqual(['5♠ 6♣ 7♦', 'J♣ Q♦ K♥'])
  })
  it('chọn chất nhỏ nhất mà vẫn đè được', () => {
    expect(suggest('5s 5h Kd', '5d')).toContain('5♥')
    expect(suggest('9s 9c 9h Kd', '4s')[0]).toBe('K♦') // không xé bộ ba
  })
  it('heo và hàng để sau cùng; chặt heo thì có gợi ý hàng', () => {
    expect(suggest('8d 4s 4c 4d 4h 2s', '7d').slice(0, 1)).toEqual(['8♦'])
    expect(suggest('4s 4c 4d 4h 9s', '2h')).toEqual(['4♠ 4♣ 4♦ 4♥'])
  })
  it('đi đầu vòng thì ưu tiên bộ dài', () => {
    expect(suggest('3s 4c 5d 6h 9s 9c Kd', null)[0]).toBe('3♠ 4♣ 5♦ 6♥')
  })
  it('nước mở màn phải có lá nhỏ nhất; không đè được thì rỗng', () => {
    expect(suggest('3s 3c 4d 5h 9s', null, '3s').every((text) => text.includes('3♠'))).toBe(true)
    expect(suggest('3s 4c', '2h')).toEqual([])
  })
})

it('có nước hợp lệ là có gợi ý, và gợi ý nào cũng hợp lệ', () => {
  const random = seeded(17)
  for (let i = 0; i < 400; i++) {
    const deck = shuffledDeck(random)
    const hand = deck.slice(0, 1 + random(13))
    const other = legalCombos(deck.slice(13, 26), null)
    const table = other[random(other.length)]!
    const found = suggestCombos(hand, table)
    expect(found.length > 0).toBe(legalCombos(hand, table).length > 0)
    for (const combo of found) {
      expect(beats(combo, table)).toBe(true)
      expect(combo.cards.every((card) => hand.includes(card))).toBe(true)
    }
  }
})

describe('chạm một lá để nhấc cả bộ', () => {
  const tap = (hand: string, selected: string, card: string, table: string | null) =>
    tapCard(parseCards(hand), selected ? parseCards(selected) : [], parseCards(card)[0]!, table ? classify(parseCards(table)) : null)
      .map(cardLabel).join(' ')

  it('đi đầu vòng thì chọn từng lá', () => {
    expect(tap('5s 5c 9d', '', '5s', null)).toBe('5♠')
    expect(tap('5s 5c 9d', '5s', '5c', null)).toBe('5♠ 5♣')
  })
  it('đè đôi, đè sảnh thì nhấc đủ bộ nhỏ nhất có lá đó', () => {
    expect(tap('5s 5c 5d 9d', '', '5c', '4s 4c')).toBe('5♠ 5♣')
    expect(tap('5s 6c 7d 8s 9h', '', '7d', '3s 4s 5h')).toBe('5♠ 6♣ 7♦')
    expect(tap('5s 6c 7d 8s 9h', '', '9h', '3s 4s 5h')).toBe('7♦ 8♠ 9♥')
  })
  it('chạm lá đang chọn thì bỏ riêng lá đó, chạm lá khác thì giữ lá đang chọn nếu được', () => {
    expect(tap('5s 5c 5d', '5s 5c', '5s', '4s 4c')).toBe('5♣')
    expect(tap('5s 5c 5d', '5c', '5d', '4s 4c')).toBe('5♣ 5♦')
    expect(tap('5s 5c 9d 9h', '5s 5c', '9d', '4s 4c')).toBe('9♦ 9♥')
  })
  it('có hàng thì chạm vào vẫn chặt được heo; lá không đè được thì chỉ chọn lá đó', () => {
    expect(tap('7s 7c 7d 7h 9s', '', '7s', '2s')).toBe('7♠ 7♣ 7♦ 7♥')
    expect(tap('7s 7c 7d 7h 9s', '', '9s', '2s')).toBe('9♠')
  })
  it('mọi lá nằm trong một bộ hợp lệ thì chạm vào là đánh được ngay', () => {
    const random = seeded(11)
    for (let i = 0; i < 60; i++) {
      const deck = shuffledDeck(random)
      const hand = deck.splice(0, 13)
      const current = legalCombos(deck.splice(0, 13), null)
      const table = current[random(current.length)]!
      const legal = legalCombos(hand, table)
      for (const card of hand) {
        const picked = classify(tapCard(hand, [], card, table))
        if (legal.some(({ cards }) => cards.includes(card))) expect(picked && beats(picked, table)).toBe(true)
      }
    }
  })
})
