import { BET_MIN, type BaiCaoMove, type BaiCaoView, type RandomInt } from '@game/core'

/** Bài cào không có gì để tính: bot cược nhỏ rồi ngửa bài. */
export function baiCaoBot(view: BaiCaoView, random: RandomInt): BaiCaoMove {
  if (view.phase !== 'bet') return { type: 'open' }
  return { type: 'bet', amount: Math.min([10, 20, 20, 30, 50][random(5)]!, Math.max(BET_MIN, view.bank[view.you]!)) }
}
