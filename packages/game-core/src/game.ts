/** Mức suy tính cho bot các trò chơi trên bàn cờ. */
export type BotLevel = 'easy' | 'medium' | 'hard'

/** Trả về số nguyên ngẫu nhiên trong [0, max). Server truyền `crypto.randomInt`. */
export type RandomInt = (max: number) => number

/** Nước đi không hợp lệ. `message` hiển thị được cho người chơi. */
export class IllegalMoveError extends Error {
  override name = 'IllegalMoveError'
}

export interface SetupContext {
  players: number
  /** Ghế giữ vai trò đặc biệt từ ván trước (người đi trước, nhà cái, nút dealer); null ở ván đầu. */
  lead?: number | null
  /** Chip của từng ghế trước ván. Game không dùng chip thì bỏ qua. */
  bank?: number[]
  /** Luật tùy chọn của phòng. */
  options?: Record<string, boolean>
}

/** Vai trò chuyển sang ván sau. */
export interface Carry {
  lead: number
}

/**
 * Interface chung cho mọi game. Hàm thuần: `applyMove` trả về state mới, không sửa state cũ.
 * Người chơi được đánh số ghế 0..n-1 theo thứ tự lượt.
 */
export interface Game<State, Move, View> {
  readonly id: string
  readonly minPlayers: number
  readonly maxPlayers: number
  setup(context: SetupContext, random: RandomInt): State
  /** Các ghế đang phải ra quyết định. Thường là một; nhiều ghế khi đặt cược cùng lúc; rỗng khi hết ván. */
  activePlayers(state: State): number[]
  /** Nước đi hợp lệ. Với mức cược là một khoảng thì chỉ trả về vài mức tiêu biểu. */
  legalMoves(state: State, player: number): Move[]
  /** @throws {IllegalMoveError} */
  applyMove(state: State, player: number, move: Move, random: RandomInt): State
  /** Những gì ghế này được phép thấy. Đây là thứ duy nhất được gửi xuống client hoặc đưa cho bot. */
  viewFor(state: State, player: number): View
  isOver(state: State): boolean
  /** Điểm hoặc chip thay đổi của từng ghế trong ván đã xong. */
  scores(state: State): number[]
  carry(state: State): Carry
  /** Thời gian client cần để chiếu nước vừa đi (ms). Đồng hồ lượt kế và bot chờ chừng này rồi mới tính. */
  pauseMs?(state: State): number
  /**
   * Game tự chạy theo nhịp (lô tô kêu số): sau chừng này ms thì server gọi `tick`. Null là đứng yên.
   * `'turn'` là đúng một lượt theo cài đặt của phòng: cả bàn chung một đồng hồ, đi thêm không được tính giờ lại.
   */
  tickMs?(state: State): number | 'turn' | null
  tick?(state: State, random: RandomInt): State
  /** Hết ván thì sau chừng này ms phòng tự mở ván mới. Bỏ trống là theo giờ chung của phòng. */
  readonly nextMs?: number
}
