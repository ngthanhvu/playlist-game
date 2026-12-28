import type { AnyGameView, GameId } from './games'

export const ROOM_NAME = 'table'
export const MAX_NAME_LENGTH = 16
export const MAX_PASSWORD_LENGTH = 32
export const TURN_SECONDS = [15, 30, 60] as const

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
}

/** Client → server. */
export interface ClientMessages {
  /** Client đã gắn xong handler, server gửi trạng thái đầu tiên. */
  ready: undefined
  /** Nước đi, kiểu tùy game đang chơi. */
  move: unknown
  /** Lấy lại quyền điều khiển khi bot đang đánh thay. */
  back: undefined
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
  /** Null khi chưa chơi, hoặc khi vào giữa ván và phải chờ ván sau. */
  table: (AnyGameView & {
    seats: SeatInfo[]
    timers: { seat: number; ms: number }[]
    /** Xu mỗi ghế được hoặc mất trong ván vừa xong; null ở bàn chơi vui hoặc khi chưa hết ván. */
    xu: number[] | null
    /** Xu thưởng riêng cho người nhận sau ván với bot. */
    reward: number
  }) | null
}

export interface ServerMessages {
  room: RoomView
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
