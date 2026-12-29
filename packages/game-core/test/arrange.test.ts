import { describe, expect, it } from 'vitest'
import { arrangeHand, cardLabel, classify, parseCards, shuffledDeck, sortCards } from '../src'
import { seeded } from './seeded'

const arrange = (hand: string) => arrangeHand(parseCards(hand)).map((group) => group.map(cardLabel).join(' '))

describe('xếp bài thành từng bộ', () => {
  it('gom sảnh, đôi, bộ ba; lá lẻ dồn về cuối', () => {
    expect(arrange('3s 9c 4c 9h 5d Jc Js Jd Kh 2s')).toEqual(['3♠ 4♣ 5♦', '9♣ 9♥', 'J♠ J♣ J♦', 'K♥', '2♠'])
  })
  it('đôi heo đi chung, heo không vào sảnh', () => {
    expect(arrange('Qs Kc Ad 2s 2h')).toEqual(['Q♠ K♣ A♦', '2♠ 2♥'])
  })
  it('không xé tứ quý hay đôi thông để ghép sảnh', () => {
    expect(arrange('4s 4c 4d 4h 5s 6s')).toEqual(['4♠ 4♣ 4♦ 4♥', '5♠', '6♠'])
    expect(arrange('3s 3c 4s 4c 5s 5c 6d')).toEqual(['3♠ 3♣ 4♠ 4♣ 5♠ 5♣', '6♦'])
  })
  it('sảnh lấy chất nhỏ, đôi giữ chất lớn', () => {
    expect(arrange('5s 5d 5h 6c 7c')).toEqual(['5♠ 6♣ 7♣', '5♦ 5♥'])
  })
  it('hết bài thì không có bộ nào', () => {
    expect(arrangeHand([])).toEqual([])
  })
  it('không mất, không trùng lá, nhóm nào cũng là bộ hợp lệ và không sửa tay bài gốc', () => {
    const random = seeded(23)
    for (let i = 0; i < 500; i++) {
      const hand = shuffledDeck(random).slice(0, 1 + random(13))
      const before = [...hand]
      const groups = arrangeHand(hand)
      expect(sortCards(groups.flat())).toEqual(sortCards(hand))
      expect(groups.every((group) => classify(group))).toBe(true)
      expect(hand).toEqual(before)
    }
  })
})
