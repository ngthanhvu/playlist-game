import { afterStep, coTuongSteps, inCheck, type BotLevel, type CoTuongView, type RandomInt, type Step } from '@game/core'
import { pickClose } from './choice'

const value = [0, 10000, 22, 22, 45, 95, 50, 12]
const mate = 10000
const worth = (piece: number) => value[Math.abs(piece)]!

// Pháo đầu, lên mã hướng Bình phong mã, Tiên nhân chỉ lộ và Phi tượng.
// Ghi một cánh theo phía Đỏ rồi đối xứng cho cánh kia và bên Đen.
const openings = [[64, 67], [82, 65], [56, 47], [83, 67]] as const

function opening(view: CoTuongView, side: number, moves: Step[], random: RandomInt, style: number) {
  if (view.previous || view.check || view.board.filter(Boolean).length !== 32) return
  const flank = random(2)
  const square = (i: number) => {
    const mirrored = flank ? i + 8 - 2 * (i % 9) : i
    return side === 1 ? mirrored : 89 - mirrored
  }
  const preferred = [0, 1, 3][style]!
  const [from, to] = openings[random(3) === 0 ? preferred : random(openings.length)]!
  return moves.find((m) => m.from === square(from) && m.to === square(to))
}

// Phong cách giữ suốt ván: tấn công, phát triển quân hoặc giữ thế.
function position(piece: number, cell: number, style: number) {
  const row = Math.floor(cell / 9)
  const advance = piece > 0 ? 9 - row : row
  const center = 4 - Math.abs(cell % 9 - 4)
  switch (Math.abs(piece)) {
    case 7: return advance >= 5 ? 9 + center * 1.5 : advance
    case 4: return center + (advance > 0 ? (style === 1 ? 7 : 4) : 0)
    case 5: return (advance || center ? 4 : 0) + center * 0.6
    case 6: return center * 0.7 + (style === 0 ? Math.min(advance, 6) : 0)
    case 3: return style === 2 ? center : center * 0.4
    case 1: return -advance * 3
    default: return 0
  }
}

function gain(board: number[], { from, to }: Step, style: number) {
  const piece = board[from]!
  const taken = board[to]!
  return worth(taken) + (taken ? position(taken, to, style) : 0)
    + position(piece, to, style) - position(piece, from, style)
}

/** Tính chênh lệch từ nước kế tiếp. Ưu tiên bắt quân lớn bằng quân nhỏ để cắt nhánh sớm. */
function search(board: number[], side: number, depth: number, alpha: number, beta: number, style: number, last: number): number {
  const moves = coTuongSteps(board, side)
  if (!moves.length) return -mate - depth
  const checked = inCheck(board, side)
  const ranked = moves.map((move) => {
    const score = gain(board, move, style)
    return { move, score, priority: score - (board[move.to] ? worth(board[move.from]!) / 100 : 0) }
  }).sort((a, b) => b.priority - a.priority)
  // Không bỏ sót đường thoát chiếu. Các tầng sâu chỉ xét nhóm nước triển vọng.
  const limit = checked || depth === 1 ? ranked.length : 9
  let best = -Infinity
  for (const { move, score } of ranked.slice(0, limit)) {
    let result = score
    if (depth > 1) {
      result -= search(afterStep(board, move), -side, depth - 1, score - beta, score - alpha, style, move.to)
    } else if (move.to === last && board[last]) {
      // Cuối tầm nhìn: kiểm tra xem quân vừa ăn có bị bắt lại ngay không.
      const next = afterStep(board, move)
      const replies = coTuongSteps(next, -side)
      if (!replies.length) return mate
      if (replies.some((reply) => reply.to === last)) result -= worth(next[last]!)
    }
    best = Math.max(best, result)
    alpha = Math.max(alpha, best)
    if (alpha >= beta) break
  }
  return best
}

/** Khai cuộc theo hai cánh, sau đó cân đối đổi quân, thế đứng và an toàn của tướng. */
export function coTuongBot(view: CoTuongView, random: RandomInt, level: BotLevel = 'medium', style = random(3)): Step {
  const side = view.you === view.red ? 1 : -1
  const moves = coTuongSteps(view.board, side)
  const book = opening(view, side, moves, random, style)
  if (book) return book
  const margin = { easy: 10, medium: 3, hard: 1 }[level]
  const choices = []
  // Mức vừa lọc trước rồi tính sâu hơn với các nước dẫn đầu.
  const shortlist = []
  moves.sort((a, b) => gain(view.board, b, style) - gain(view.board, a, style))
  for (const move of moves) {
    const board = afterStep(view.board, move)
    const reverse = view.previous?.to === move.from && view.previous.from === move.to
    const bonus = inCheck(board, -side) ? (style === 0 ? 3 : 1) : 0
    const score = gain(view.board, move, style) + bonus - (reverse ? 8 : 0)
    const reply = search(board, -side, 1, -Infinity, Infinity, style, move.to)
    if (reply <= -mate) return move
    if (level === 'easy') {
      choices.push({ move, score: score - reply * 0.65 })
    } else {
      shortlist.push({ move, board, score, estimate: score - reply })
    }
  }
  if (level === 'easy') return pickClose(choices, margin, random)
  shortlist.sort((a, b) => b.estimate - a.estimate)
  let best = -Infinity
  const limit = level === 'hard' ? shortlist.length : 5
  for (const { move, board, score } of shortlist.slice(0, limit)) {
    const reply = search(board, -side, 3, -Infinity, score - best + margin + 1, style, move.to)
    choices.push({ move, score: score - reply })
    best = Math.max(best, score - reply)
  }
  return pickClose(choices, margin, random)
}
