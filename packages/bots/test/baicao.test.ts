import { expect, it } from 'vitest'
import { baiCao } from '@game/core'
import { baiCaoBot } from '../src'
import { seeded } from '../../game-core/test/seeded'

it('bot bài cào luôn đi hợp lệ, kể cả khi còn ít chip', () => {
  const random = seeded(2)
  for (let i = 0; i < 200; i++) {
    let state = baiCao.setup({ players: 4, bank: [1000, 10, 20, 1000] }, random)
    while (!baiCao.isOver(state)) {
      const player = baiCao.activePlayers(state)[0]!
      state = baiCao.applyMove(state, player, baiCaoBot(baiCao.viewFor(state, player), random))
    }
  }
})
