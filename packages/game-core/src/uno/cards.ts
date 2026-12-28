/**
 * Lá UNO là số 0..107. 0–99: bốn màu, mỗi màu 25 lá (một lá 0, hai lá mỗi loại 1–9, cấm, đảo, +2).
 * 100–103: đổi màu. 104–107: đổi màu +4.
 */
export type UnoCard = number
export type UnoColor = 0 | 1 | 2 | 3
export type UnoKind = 'number' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4'

export const UNO_DECK_SIZE = 108
export const UNO_COLOR_NAMES = ['đỏ', 'vàng', 'xanh lá', 'xanh dương'] as const
export const UNO_COLORS: UnoColor[] = [0, 1, 2, 3]

export interface UnoFace {
  /** Null với lá đổi màu. */
  color: UnoColor | null
  kind: UnoKind
  /** Chữ số, chỉ có với lá số. */
  digit: number | null
}

export function unoFace(card: UnoCard): UnoFace {
  if (card >= 104) return { color: null, kind: 'wild4', digit: null }
  if (card >= 100) return { color: null, kind: 'wild', digit: null }
  const color = Math.floor(card / 25) as UnoColor
  const index = card % 25
  const value = index === 0 ? 0 : ((index - 1) % 12) + 1
  if (value <= 9) return { color, kind: 'number', digit: value }
  return { color, kind: (['skip', 'reverse', 'draw2'] as const)[value - 10]!, digit: null }
}

const KIND_NAMES: Record<Exclude<UnoKind, 'number'>, string> = {
  skip: 'Cấm lượt', reverse: 'Đảo chiều', draw2: '+2', wild: 'Đổi màu', wild4: 'Đổi màu +4',
}

export function unoLabel(card: UnoCard): string {
  const { color, kind, digit } = unoFace(card)
  const name = kind === 'number' ? `${digit}` : KIND_NAMES[kind]
  return color === null ? name : `${name} ${UNO_COLOR_NAMES[color]}`
}
