import type { LotoMove } from '@game/core'

/** Server chỉ hỏi bot khi tờ của nó đã kín một hàng. */
export const lotoBot = (): LotoMove => ({ type: 'kinh' })
