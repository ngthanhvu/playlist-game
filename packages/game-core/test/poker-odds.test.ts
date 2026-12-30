import { expect, it } from 'vitest'
import { parseCards, pokerOdds } from '../src'
import { seeded } from './seeded'

it('đôi trên tay luôn có ít nhất một đôi khi mở đủ bài', () => {
  const odds = pokerOdds(parseCards('As Ad'), [], seeded(1))
  expect(odds.some(row => row.name === 'high')).toBe(false)
  expect(odds.reduce((sum, row) => sum + row.percent, 0)).toBeCloseTo(100)
})

it('còn đúng một lá lên tứ quý ở turn', () => {
  const odds = pokerOdds(parseCards('As Ad'), parseCards('Ah 4s 7c 9d'), seeded(1))
  expect(odds.find(row => row.name === 'quads')?.percent).toBeCloseTo(100 / 46)
})

it('thùng phá sảnh từ flop chắc chắn giữ nguyên hạng', () => {
  expect(pokerOdds(parseCards('As Ks'), parseCards('Qs Js 10s'), seeded(1)))
    .toEqual([{ name: 'straight-flush', percent: 100 }])
})
