import { GAME_IDS, gameInfo, type GameId } from './games'

/** Xu là tiền ảo dùng chung cho mọi game: không nạp, không rút, không chuyển cho nhau được. */
export const START_XU = 10_000

/** Quà điểm danh theo ngày thứ mấy trong chuỗi; hết 7 ngày thì quay lại ngày 1. */
export const CHECKIN_XU = [500, 700, 1000, 1300, 1700, 2200, 3000] as const

/** Các ô của vòng quay theo thứ tự trên vòng. `percent` cộng lại đúng 100. */
export const WHEEL = [
  { xu: 200, percent: 28 },
  { xu: 2000, percent: 9 },
  { xu: 500, percent: 26 },
  { xu: 10_000, percent: 1 },
  { xu: 800, percent: 18 },
  { xu: 3000, percent: 4 },
  { xu: 1000, percent: 12 },
  { xu: 5000, percent: 2 },
] as const

/** Thắng một ván ở bàn chơi vui có bot. */
export const BOT_WIN_XU = 50
/** Còn dưới `below` xu thì được bù cho đủ `to`. */
export const RELIEF = { below: 500, to: 1000 } as const

/** Mức cược mỗi điểm hoặc mỗi ván, cho các game không tự đặt cược. */
export const STAKES = [50, 100, 500] as const
/** Cần ít nhất chừng này xu để vào bàn của game tự đặt cược. */
const BET_GAME_MIN = 100

/** Game mà người chơi tự đặt cược trong ván (Xì dách, Bài cào, Liêng, Poker, Bầu cua). */
export const isBetGame = (game: GameId) => gameInfo(game).startingBank > 0
export const minXu = (game: GameId, stake: number) => (isBetGame(game) ? BET_GAME_MIN : stake)

/** Ngày thứ mấy kể từ 1970 theo giờ Việt Nam; ngày mới bắt đầu lúc 0 giờ. */
export const dayOf = (ms: number) => Math.floor((ms + 7 * 3_600_000) / 86_400_000)

// --- Nhiệm vụ ---

export interface Mission {
  id: string
  text: string
  /** played: số ván đã chơi; won: số ván thắng; kinds: số game khác nhau đã chơi. */
  goal: 'played' | 'won' | 'kinds'
  game?: GameId
  count: number
  xu: number
}
/** Mỗi ngày lấy một nhiệm vụ trong từng nhóm, cả làng giống nhau. */
const MISSION_GROUPS: Mission[][] = [
  [
    { id: 'choi-3', text: 'Chơi 3 ván', goal: 'played', count: 3, xu: 300 },
    { id: 'choi-5', text: 'Chơi 5 ván', goal: 'played', count: 5, xu: 500 },
    { id: 'choi-2-game', text: 'Chơi 2 trò khác nhau', goal: 'kinds', count: 2, xu: 400 },
  ],
  [
    { id: 'thang-1', text: 'Thắng 1 ván', goal: 'won', count: 1, xu: 400 },
    { id: 'thang-3', text: 'Thắng 3 ván', goal: 'won', count: 3, xu: 1000 },
    { id: 'thang-2', text: 'Thắng 2 ván', goal: 'won', count: 2, xu: 700 },
    { id: 'choi-3-game', text: 'Chơi 3 trò khác nhau', goal: 'kinds', count: 3, xu: 800 },
  ],
  GAME_IDS.map((game) => ({ id: `thang-${game}`, text: `Thắng 1 ván ${gameInfo(game).name}`, goal: 'won', game, count: 1, xu: 600 })),
]
export const missionsOf = (day: number): Mission[] => MISSION_GROUPS.map((group) => group[day % group.length]!)

// --- Chia xu cuối ván ---

/**
 * Xu thay đổi của từng ghế ở bàn ăn xu, luôn cộng lại bằng 0. Không ai mất quá số xu đang có:
 * người thua thiếu xu thì những người thắng chia nhau phần thu được theo tỉ lệ.
 * `winner` là người về nhất; ở Tiến lên người này có thể không phải người nhiều điểm nhất.
 */
export function settleXu(game: GameId, scores: readonly number[], bank: readonly number[], stake: number, winner = scores.indexOf(Math.max(...scores))): number[] {
  let due = [...scores]
  if (!isBetGame(game)) {
    // Game tính ván: người thắng 1, còn lại 0. Mỗi người thua trả một mức cược.
    if (gameInfo(game).unit === 'ván') {
      const decided = scores.some((score) => score > 0)
      due = scores.map((score) => (!decided ? 0 : score > 0 ? scores.length - 1 : -1))
    }
    // Tiến lên: điểm thối trừ người thối, ở bàn ăn xu thì người nhất hưởng.
    due[winner]! -= due.reduce((sum, score) => sum + score, 0)
    due = due.map((score) => score * stake)
  }
  const paid = due.map((change, seat) => (change < 0 ? Math.min(-change, bank[seat]!) : 0))
  const pool = paid.reduce((sum, xu) => sum + xu, 0)
  const won = due.reduce((sum, change) => sum + Math.max(0, change), 0)
  const result = due.map((change, seat) => (change > 0 ? Math.floor((pool * change) / won) : 0 - paid[seat]!))
  const top = due.indexOf(Math.max(...due))
  result[top]! -= result.reduce((sum, change) => sum + change, 0) // xu lẻ do làm tròn
  return result
}

// --- Tài khoản ---

export const LOGIN_PATTERN = /^[\p{L}\p{N}_.]{3,16}$/u
export const MIN_ACCOUNT_PASSWORD = 6
export const MAX_ACCOUNT_PASSWORD = 100

export interface AccountView {
  /** Tên đăng nhập, viết như lúc đăng ký. */
  login: string
  xu: number
  checkin: {
    /** Ngày trong chuỗi (0–6) vừa nhận hôm nay, hoặc sẽ nhận nếu bấm bây giờ. */
    step: number
    done: boolean
  }
  /** Xu quay được hôm nay, null là chưa quay. */
  wheel: number | null
  missions: (Mission & { progress: number; done: boolean })[]
  /** Đang đủ điều kiện nhận cứu trợ. */
  relief: boolean
}

export interface LedgerEntry {
  id: number
  /** Mốc thời gian, mili giây. */
  at: number
  change: number
  balance: number
  text: string
}
