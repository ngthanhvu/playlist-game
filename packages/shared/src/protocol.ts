import type { BotLevel } from '@game/core'
import type { ChatLine, ChatMessage } from './chat'
import type { AnyGameView, GameId } from './games'

export const ROOM_NAME = 'table'
export const MAX_NAME_LENGTH = 16
export const MAX_PASSWORD_LENGTH = 32
export const BOT_LEVELS = ['easy', 'medium', 'hard'] as const satisfies readonly BotLevel[]
export const TURN_SECONDS = [15, 30, 60] as const
/** Tiến lên: có người đạt chừng này điểm thì hết trận. 0 là chơi mãi. */
export const MATCH_TARGETS = [0, 5, 10, 15, 20, 30, 50] as const
/** Cờ tướng: tổng số phút mỗi bên cho cả ván. 0 là không giới hạn tổng giờ. */
export const CHESS_MINUTES = [0, 5, 10, 15, 30] as const

/** Mã phòng: bỏ các ký tự dễ nhầm như 0/O, 1/I/L. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 5

/** Gửi khi tạo hoặc vào phòng. */
export interface JoinOptions {
  name: string
  /** Bí mật do trình duyệt tự sinh, dùng để nhận lại đúng ghế. Không bao giờ gửi cho người khác. */
  key: string
  /** Vị trí trong `AVATARS`. */
  avatar: number
  password?: string
}

export interface RoomConfig {
  game: GameId
  options: Record<string, boolean>
  turnSeconds: number
  /** Bàn ăn xu: thắng thua tính bằng xu trong ví. Tắt là chơi vui. */
  coins: boolean
  /** Mức cược ở bàn ăn xu, chỉ dùng cho game không tự đặt cược. */
  stake: number
  /** Một giá trị trong `MATCH_TARGETS`, chỉ dùng cho Tiến lên. */
  target: number
  /** Một giá trị trong `CHESS_MINUTES`, chỉ dùng cho Cờ tướng. */
  chessMinutes: number
  botLevel: BotLevel
}

/** Client đo ping một lần mỗi chừng này ms. */
export const PING_EVERY_MS = 3000
/** Chậm hơn nữa thì ghi bằng mức này. */
export const MAX_PING = 3000
/** `id` thành viên → số ms đi và về. */
export type Pings = Record<number, number>

/** Client → server. */
export interface ClientMessages {
  /** Client đã gắn xong handler, server gửi trạng thái đầu tiên. */
  ready: undefined
  /** Nước đi, kiểu tùy game đang chơi. */
  move: unknown
  /** Lấy lại quyền điều khiển khi bot đang đánh thay. */
  back: undefined
  /** Nói, gửi sticker hoặc ném đồ. */
  say: ChatMessage
  /** Số ms vừa đo được, chỉ để vẽ cột sóng cho cả phòng. */
  ping: number
  // Chỉ chủ phòng:
  config: Partial<RoomConfig>
  addBot: undefined
  removeMember: { id: number }
  start: undefined
  lobby: undefined
}

export interface MemberInfo {
  id: number
  name: string
  avatar: number
  bot: boolean
  connected: boolean
  /** Đã đăng nhập, có ví xu. */
  account: boolean
  /** Điểm hoặc chip của phòng; ở bàn ăn xu là số xu trong ví. */
  score: number
}

/** Một ghế trong ván đang chơi. */
export interface SeatInfo extends MemberInfo {
  /** Bot đang đánh thay người này. */
  auto: boolean
}

/** Một dòng trong bảng xếp hạng của trận Tiến lên. */
export interface Standing {
  id: number
  name: string
  avatar: number
  /** Thứ hạng từ 1; bằng điểm và bằng số lần nhất thì đồng hạng. */
  place: number
  points: number
  rounds: number
  firsts: number
  /** Tổng điểm chặt được và bị chặt, đều là số dương. */
  chop: number
  chopped: number
}

export type RoomStatus = 'waiting' | 'playing' | 'over'

/** Server → client. Mỗi người nhận một bản riêng, chỉ có bài của mình. */
export interface RoomView {
  code: string
  status: RoomStatus
  locked: boolean
  config: RoomConfig
  members: MemberInfo[]
  /** `id` của người nhận. */
  you: number
  host: number | null
  round: number
  /** Bàn ăn xu: bỏ máy nên đang ngồi ngoài, gửi `back` thì vào lại từ ván sau. */
  away: boolean
  /** Null khi chưa chơi, hoặc khi vào giữa ván và phải chờ ván sau. */
  table: (AnyGameView & {
    seats: SeatInfo[]
    timers: { seat: number; ms: number }[]
    /** Đồng hồ tổng còn lại (ms) của từng ghế, chỉ có ở Cờ tướng khi bật giới hạn phút; null là không dùng. */
    clocks: number[] | null
    /** Còn chừng này ms thì game tự chạy bước kế (hết giờ đặt, kêu số, ván mới); null là không có. */
    tickMs: number | null
    /** Xu mỗi ghế được hoặc mất trong ván vừa xong; null ở bàn chơi vui hoặc khi chưa hết ván. */
    xu: number[] | null
    /** Xu thưởng riêng cho người nhận sau ván với bot. */
    reward: number
    /** Bảng xếp hạng của trận, chỉ có ở Tiến lên. `over`: đã có người đạt điểm dừng. */
    match: { over: boolean; standings: Standing[] } | null
  }) | null
}

export interface ServerMessages {
  room: RoomView
  /** Những câu gần đây, gửi khi vừa vào hoặc nối lại. */
  chat: ChatLine[]
  /** Một câu vừa nói. */
  said: ChatLine
  /** Ping của những người đang kết nối. Gửi riêng để không phải gửi lại cả bàn. */
  pings: Pings
  /** Yêu cầu bị từ chối, nội dung hiển thị được cho người chơi. */
  rejected: { message: string }
}

/** Mã lỗi khi vào phòng. */
export const JOIN_ERROR = { invalid: 4400, password: 4401, account: 4402, full: 4409 } as const

/** Mã đóng kết nối mà client không được tự nối lại. */
export const CLOSE_REPLACED = 4090
export const CLOSE_REMOVED = 4091

/** Một dòng trong danh sách phòng ở sảnh (GET /rooms). */
export interface RoomListing {
  code: string
  host: string
  game: GameId
  players: number
  maxPlayers: number
  status: RoomStatus
  locked: boolean
  coins: boolean
  stake: number
}
