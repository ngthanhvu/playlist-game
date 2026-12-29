import { BAUCUA_FACES, BET_MIN, bauCuaLimit, type BauCuaMove, type BauCuaView, type RandomInt } from '@game/core'

/** Bầu cua chỉ có hên xui: bot rải vài phỉnh nhỏ vào vài ô. */
export function bauCuaBot(view: BauCuaView, random: RandomInt): BauCuaMove {
  const bets = BAUCUA_FACES.map(() => 0)
  const coins = Math.min(1 + random(5), bauCuaLimit(view.bank[view.you]!) / BET_MIN)
  const favorites = [random(bets.length), random(bets.length)]
  for (let i = 0; i < coins; i++) bets[favorites[random(2)]!]! += BET_MIN
  return { type: 'bet', bets, done: true }
}
