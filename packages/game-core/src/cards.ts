import type { RandomInt } from './game'

/**
 * Lá bài là số 0..51, xếp sẵn theo thứ tự Tiến lên: hạng * 4 + chất.
 * Hạng: 0 = lá 3, ..., 11 = lá A, 12 = lá 2. Chất: bích < chuồn < rô < cơ.
 * So hai lá bất kỳ chỉ cần so hai số.
 */
export type Card = number

export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'] as const
export const SUITS = ['♠', '♣', '♦', '♥'] as const
export const RANK_A = 11
export const RANK_2 = 12

export const rankOf = (card: Card): number => card >> 2
export const suitOf = (card: Card): number => card & 3
export const isRed = (card: Card): boolean => suitOf(card) >= 2
export const cardLabel = (card: Card): string => `${RANKS[rankOf(card)]}${SUITS[suitOf(card)]}`

/** Đọc "3s 10h 2d" (s bích, c chuồn, d rô, h cơ). Dùng trong test. */
export function parseCards(text: string): Card[] {
  return text.trim().split(/\s+/).filter(Boolean).map((token) => {
    const rank = RANKS.indexOf(token.slice(0, -1).toUpperCase() as (typeof RANKS)[number])
    const suit = 'scdh'.indexOf(token.slice(-1))
    if (rank < 0 || suit < 0) throw new Error(`Lá bài không hợp lệ: ${token}`)
    return rank * 4 + suit
  })
}

export const sortCards = (cards: readonly Card[]): Card[] => [...cards].sort((a, b) => a - b)

/** Fisher–Yates. */
export function shuffledDeck(random: RandomInt): Card[] {
  const deck = Array.from({ length: 52 }, (_, i) => i)
  for (let i = deck.length - 1; i > 0; i--) {
    const j = random(i + 1)
    ;[deck[i], deck[j]] = [deck[j]!, deck[i]!]
  }
  return deck
}
