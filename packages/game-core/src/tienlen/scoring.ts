import { RANK_2, RANK_A, isRed, rankOf, type Card } from '../cards'
import { isBomb, type Combo } from './combos'

export type InstantWin = 'four-twos' | 'dragon' | 'five-pair-run' | 'six-pairs'

function rankCounts(hand: readonly Card[]): number[] {
  const counts = Array<number>(13).fill(0)
  for (const card of hand) counts[rankOf(card)]!++
  return counts
}

/** Độ dài các dãy hạng liên tiếp (không tính heo) có ít nhất 2 lá mỗi hạng. */
function pairRuns(counts: readonly number[]): number[] {
  const runs: number[] = []
  let run = 0
  for (let rank = 0; rank <= RANK_2; rank++) {
    if (rank < RANK_2 && counts[rank]! >= 2) run++
    else {
      if (run > 0) runs.push(run)
      run = 0
    }
  }
  return runs
}

/** Tới trắng, xét ngay khi chia bài. */
export function instantWin(hand: readonly Card[]): InstantWin | null {
  const counts = rankCounts(hand)
  if (counts[RANK_2] === 4) return 'four-twos'
  if (counts.slice(0, RANK_A + 1).every((n) => n > 0)) return 'dragon'
  if (pairRuns(counts).some((run) => run >= 5)) return 'five-pair-run'
  if (counts.reduce((sum, n) => sum + (n >> 1), 0) >= 6) return 'six-pairs'
  return null
}

export interface LeftoverPenalty {
  blackTwos: number
  redTwos: number
  bombs: number
  /** Tổng điểm bị trừ, số dương. */
  total: number
}

const BLACK_TWO = 1
const RED_TWO = 2
const BOMB = 2

/** Thối bài: heo đen 1, heo đỏ 2, mỗi hàng (tứ quý, đôi thông) 2. */
export function leftoverPenalty(hand: readonly Card[]): LeftoverPenalty {
  const twos = hand.filter((card) => rankOf(card) === RANK_2)
  const redTwos = twos.filter(isRed).length
  const blackTwos = twos.length - redTwos

  // Mỗi lá chỉ tính vào một hàng: lấy tứ quý ra trước rồi mới tìm đôi thông.
  const counts = rankCounts(hand)
  let bombs = 0
  for (let rank = 0; rank < RANK_2; rank++) {
    if (counts[rank] === 4) {
      bombs++
      counts[rank] = 0
    }
  }
  bombs += pairRuns(counts).filter((run) => run >= 3).length

  return { blackTwos, redTwos, bombs, total: blackTwos * BLACK_TWO + redTwos * RED_TWO + bombs * BOMB }
}

/** Điểm mất khi bộ này bị chặt, cùng mức với thối: đôi heo tính từng lá, hàng tính một hàng. */
export function chopValue(combo: Combo): number {
  if (isBomb(combo)) return BOMB
  return combo.cards.reduce((sum, card) => sum + (isRed(card) ? RED_TWO : BLACK_TWO), 0)
}

/** Điểm theo thứ hạng về đích. Bàn 2 và 3 người suy ra từ thang điểm 4 người. */
export const PLACE_SCORES: Record<number, readonly number[]> = {
  2: [1, -1],
  3: [1, 0, -1],
  4: [2, 1, -1, -2],
}

/** Khi có người tới trắng, mỗi người còn lại mất bằng mức về bét. */
export const INSTANT_WIN_SCORE = 2
