import { CARO_CELLS, CARO_SIZE, caroBoard, caroLine, type BotLevel, type CaroBoard, type CaroMove, type CaroView, type RandomInt } from '@game/core'
import { pickClose } from './choice'

/** Năm ô liền nhau, cùng hai ô sát hai đầu (−1 là ngoài bàn). */
interface Window {
  cells: number[]
  before: number
  after: number
}

const windows: Window[] = []
const windowsAt: Window[][] = Array.from({ length: CARO_CELLS }, () => [])
for (let row = 0; row < CARO_SIZE; row++) {
  for (let col = 0; col < CARO_SIZE; col++) {
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
      const at = (i: number) => {
        const r = row + dr * i
        const c = col + dc * i
        return r < 0 || c < 0 || r >= CARO_SIZE || c >= CARO_SIZE ? -1 : r * CARO_SIZE + c
      }
      if (at(4) < 0) continue
      const window = { cells: [0, 1, 2, 3, 4].map(at), before: at(-1), after: at(5) }
      windows.push(window)
      for (const cell of window.cells) windowsAt[cell]!.push(window)
    }
  }
}

/** Giá trị của năm ô chỉ có quân một bên, theo số quân đã có. */
const WORTH = [0, 1, 12, 120, 1500]
const WIN = 1_000_000
/** Mỗi tầng chỉ xét chừng này ô đáng đánh nhất. */
const WIDTH = 8

/** Số quân của bên duy nhất có mặt trong năm ô; null nếu trống, lẫn quân hai bên, hoặc bị chặn hai đầu. */
function claim(board: CaroBoard, { cells, before, after }: Window, blocked: boolean) {
  let owner: number | null = null
  let count = 0
  for (const cell of cells) {
    const player = board[cell]!
    if (player === null) continue
    if (owner !== null && owner !== player) return null
    owner = player
    count++
  }
  if (owner === null) return null
  if (blocked && before >= 0 && after >= 0 && board[before] === 1 - owner && board[after] === 1 - owner) return null
  return { owner, count }
}

/** Thế cờ có lợi cho `player` tới đâu, khi `player` sắp đi. */
function evaluate(board: CaroBoard, player: number, blocked: boolean): number {
  let score = 0
  for (const window of windows) {
    const found = claim(board, window, blocked)
    if (!found) continue
    // Bên sắp đi có sẵn bốn quân là thắng.
    if (found.owner === player && found.count === 4) return WIN / 2
    score += found.owner === player ? WORTH[found.count]! * 1.5 : -WORTH[found.count]!
  }
  return score
}

/** Các ô đáng đánh, tốt nhất trước: vừa nối quân mình vừa chặn quân đối thủ. */
function candidates(board: CaroBoard, player: number, blocked: boolean): number[] {
  const scored: { cell: number; score: number }[] = []
  for (let cell = 0; cell < CARO_CELLS; cell++) {
    if (board[cell] !== null) continue
    let score = 0
    for (const window of windowsAt[cell]!) {
      const found = claim(board, window, blocked)
      if (found) score += found.owner === player ? WORTH[found.count]! * 1.2 : WORTH[found.count]!
    }
    if (score > 0) scored.push({ cell, score })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, WIDTH).map(({ cell }) => cell)
}

const winsAt = (board: CaroBoard, cell: number, player: number, blocked: boolean) => {
  board[cell] = player
  const won = caroLine(board, cell, blocked) !== null
  board[cell] = null
  return won
}

/** Negamax cắt tỉa alpha-beta. `board` được sửa tại chỗ rồi trả lại như cũ. */
function search(board: CaroBoard, player: number, blocked: boolean, depth: number, alpha: number, beta: number, width: number): number {
  if (depth === 0) return evaluate(board, player, blocked)
  const cells = candidates(board, player, blocked)
  if (cells.length === 0) return 0
  // Thắng sớm hơn thì điểm cao hơn, thua muộn hơn thì đỡ tệ hơn.
  if (cells.some((cell) => winsAt(board, cell, player, blocked))) return WIN + depth
  for (const cell of cells.slice(0, width)) {
    board[cell] = player
    const score = -search(board, 1 - player, blocked, depth - 1, -beta, -alpha, width)
    board[cell] = null
    if (score > alpha) alpha = score
    if (alpha >= beta) break
  }
  return alpha
}

/** Tìm nước thắng, chặn và tạo hai đường thắng trước khi so sánh thế cờ. */
export function caroBot(view: CaroView, random: RandomInt = () => 0, level: BotLevel = 'medium'): CaroMove {
  const { you, blocked } = view
  const board = caroBoard(view)
  const place = (cell: number): CaroMove => ({ type: 'place', cell })
  const middle = Math.floor(CARO_CELLS / 2)
  if (!view.moves.length) {
    const radius = level === 'easy' ? 2 : 1
    const offsets = [0, -1, 1, -2, 2].slice(0, 2 * radius + 1)
    return place(middle + offsets[random(offsets.length)]! * CARO_SIZE + offsets[random(offsets.length)]!)
  }
  const cells = candidates(board, you, blocked)
  if (!cells.length) return place(board.indexOf(null))
  for (const player of [you, 1 - you]) {
    const wins = cells.filter((cell) => winsAt(board, cell, player, blocked))
    if (wins.length) return place(wins[random(wins.length)]!)
  }
  const depth = { easy: 2, medium: 4, hard: 5 }[level]
  const margin = view.moves.length < 4 ? 24 : { easy: 40, medium: 6, hard: 1 }[level]
  const choices = []
  let best = -Infinity
  for (const cell of cells) {
    board[cell] = you
    const threats = candidates(board, you, blocked).filter((target) => winsAt(board, target, you, blocked))
    if (threats.length >= 2) return place(cell)
    const score = -search(board, 1 - you, blocked, depth - 1, -Infinity, -best + margin + 1, level === 'hard' ? 5 : WIDTH)
    board[cell] = null
    choices.push({ move: cell, score })
    best = Math.max(best, score)
  }
  return place(pickClose(choices, best >= WIN / 2 ? 0 : margin, random))
}
