import { describe, expect, it } from 'vitest'
import { dealt, parseCards, tienLen, type TienLenState } from '@game/core'
import { tienLenBot } from '../src'
import { seeded } from '../../game-core/test/seeded'

const botMove = (state: TienLenState) => tienLenBot(tienLen.viewFor(state, state.turn))
const deal = (hands: string[], winner: number | null = 0) => dealt(hands.map(parseCards), winner)
const play = (text: string) => ({ type: 'play' as const, cards: parseCards(text) })

describe('bot Tiến lên', () => {
  it('đi đầu bằng bộ dài nhỏ thay vì đánh lẻ', () => {
    const state = deal(['3s 4c 5d 9s 9c Kh 2h', '6s 7s 8s 10s Jd Qs Ks'])
    expect(botMove(state)).toEqual(play('3s 4c 5d'))
  })
  it('đè bằng lá lẻ nhỏ nhất, không xé đôi', () => {
    const state = tienLen.applyMove(
      deal(['3s 10s 10c Js Qd', '5s 5c 8d 9s 9c Ks 2h']), 0, play('3s'))
    expect(botMove(state)).toEqual(play('8d'))
  })
  it('giữ heo khi còn nhiều bài', () => {
    const state = tienLen.applyMove(
      deal(['Ah 3s 4s 7s 8s 9h', '3c 3d 5s 5c 7d 9s Js 2h']), 0, play('Ah'))
    expect(botMove(state)).toEqual({ type: 'pass' })
  })
  it('chặt heo khi có tứ quý', () => {
    const state = tienLen.applyMove(
      deal(['2h 3s 4s 7s 8s 9h', '6s 6c 6d 6h 3c 8d 10s Qs']), 0, play('2h'))
    expect(botMove(state)).toEqual(play('6s 6c 6d 6h'))
  })
  it('đánh hết bài ngay khi có thể', () => {
    const state = tienLen.applyMove(deal(['3s 4s 7s', '2s 2h']), 0, play('3s'))
    const after = tienLen.applyMove(state, 1, play('2s'))
    expect(botMove(tienLen.applyMove(after, 0, { type: 'pass' }))).toEqual(play('2h'))
  })
  it('còn nguyên 13 lá mà đối thủ sắp về thì ra heo để tránh cháy bài', () => {
    const state = tienLen.applyMove(
      deal(['Ah 3s 4s 7s 8s 9h', '3c 3d 5s 5c 6s 7d 8h 9s 9c 10s Js Jc 2h']), 0, play('Ah'))
    expect(botMove(state)).toEqual(play('2h'))
  })
})

it('đánh hợp lệ trọn 200 ván và hơn hẳn đánh bừa', () => {
  const random = seeded(3)
  let botScore = 0
  for (let i = 0; i < 200; i++) {
    let state = tienLen.setup({ players: 4 }, random)
    while (!tienLen.isOver(state)) {
      const moves = tienLen.legalMoves(state, state.turn)
      const move = state.turn === i % 4 ? botMove(state) : moves[random(moves.length)]!
      state = tienLen.applyMove(state, state.turn, move)
    }
    botScore += tienLen.scores(state)[i % 4]!
  }
  expect(botScore / 200).toBeGreaterThan(1)
})
