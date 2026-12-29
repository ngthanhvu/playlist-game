import { expect, it } from 'vitest'
import { bauCua } from '@game/core'
import { bauCuaBot } from '../src'
import { seeded } from '../../game-core/test/seeded'

it('bot Bầu cua đặt đúng luật cả khi gần hết chip', () => {
  const random = seeded(4)
  for (let i = 0; i < 300; i++) {
    let state = bauCua.setup({ players: 4, bank: [1000, 10, 20, 1000] }, random)
    while (bauCua.activePlayers(state).length > 0) {
      const player = bauCua.activePlayers(state)[0]!
      state = bauCua.applyMove(state, player, bauCuaBot(bauCua.viewFor(state, player), random))
    }
  }
})
