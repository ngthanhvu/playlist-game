import { describe, expect, it } from 'vitest'
import { allCombos, beats, classify, parseCards, shuffledDeck, sortCards } from '../src'
import { seeded } from './seeded'

const c = (text: string) => {
  const combo = classify(parseCards(text))
  if (!combo) throw new Error(`Không thành bộ: ${text}`)
  return combo
}

describe('nhận diện bộ', () => {
  it.each([
    ['3s', 'single', 1],
    ['3s 3h', 'pair', 1],
    ['3s 3c 3h', 'triple', 1],
    ['2s 2c 2d 2h', 'four', 1],
    ['5h 3s 4c', 'straight', 3],
    ['Qs Kc Ad', 'straight', 3],
    ['3s 3c 4s 4c 5s 5c', 'pairs', 3],
    ['3s 3c 4s 4c 5s 5c 6s 6c', 'pairs', 4],
  ])('%s là %s', (text, type, length) => {
    expect(classify(parseCards(text))).toMatchObject({ type, length })
  })

  it.each(['', '3s 4s', '3s 3c 4s', 'Ks As 2s', 'As 2s 3s', '3s 3c 4s 4c', 'Ks Kc As Ac 2s 2c', '3s 4s 6s', '3s 3s'])(
    '"%s" không phải bộ',
    (text) => expect(classify(parseCards(text))).toBeNull(),
  )
})

describe('đè bài', () => {
  it.each([
    // cùng loại: so lá lớn nhất, bằng hạng thì so chất
    ['3c', '3s', true], ['3s', '3c', false], ['2s', 'Ah', true], ['4s', '3h', true],
    ['5s 5h', '5c 5d', true], ['5c 5d', '5s 5h', false],
    ['4s 4c 4d', '3s 3c 3h', true],
    ['4s 5s 6h', '4h 5h 6s', true], ['4s 5s 6s 7s', '3s 4c 5c', false],
    // khác loại không đè được
    ['4s 4c', '3s', false], ['3s 4s 5s', '2s', false],
    // ba đôi thông: chỉ một heo
    ['3s 3c 4s 4c 5s 5c', '2h', true], ['3s 3c 4s 4c 5s 5c', '2d 2h', false],
    ['3s 3c 4s 4c 5s 5c', 'Ah', false], ['3s 3c 4s 4c 5s 5c', '6s 6c 6d 6h', false],
    ['3s 3c 4s 4c 5d 5h', '3d 3h 4d 4h 5s 5c', true],
    // tứ quý: một heo, đôi heo, ba đôi thông
    ['3s 3c 3d 3h', '2h', true], ['3s 3c 3d 3h', '2d 2h', true], ['3s 3c 3d 3h', '2s 2d 2h', false],
    ['3s 3c 3d 3h', '4s 4c 5s 5c 6s 6c', true], ['3s 3c 3d 3h', '4s 4c 5s 5c 6s 6c 7s 7c', false],
    ['3s 3c 3d 3h', 'Ah', false], ['4s 4c 4d 4h', '3s 3c 3d 3h', true],
    // bốn đôi thông: tất cả các thứ trên và tứ quý
    ['3s 3c 4s 4c 5s 5c 6s 6c', '2h', true], ['3s 3c 4s 4c 5s 5c 6s 6c', '2d 2h', true],
    ['3s 3c 4s 4c 5s 5c 6s 6c', '10s 10c Js Jc Qs Qc', true],
    ['3s 3c 4s 4c 5s 5c 6s 6c', 'As Ac Ad Ah', true],
    ['3s 3c 4s 4c 5s 5c 6s 6c', '2s 2d 2h', false],
    ['4s 4c 5s 5c 6d 6h 7s 7c', '3s 3c 4d 4h 5d 5h 6s 6c', true],
  ])('%s đè %s: %s', (next, current, expected) => {
    expect(beats(c(next), c(current))).toBe(expected)
  })
})

it('allCombos khớp với vét cạn mọi tập con', () => {
  const random = seeded(7)
  for (let round = 0; round < 25; round++) {
    // Nửa số lượt dùng ít hạng để ra nhiều sảnh, tứ quý và đôi thông.
    const deck = shuffledDeck(random).filter((card) => round % 2 === 0 || (card >= 20 && card < 44))
    const hand = sortCards(deck.slice(0, 13))
    const expected = new Set<string>()
    for (let mask = 1; mask < 1 << 13; mask++) {
      const cards = hand.filter((_, i) => mask & (1 << i))
      if (classify(cards)) expected.add(cards.join())
    }
    const actual = allCombos(hand).map((combo) => combo.cards.join())
    expect(actual.length).toBe(new Set(actual).size)
    expect(new Set(actual)).toEqual(expected)
  }
})
