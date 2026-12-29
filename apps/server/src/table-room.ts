import { randomInt, randomUUID } from 'node:crypto'
import { Room, ServerError, matchMaker, type AuthContext, type Client } from '@colyseus/core'
import { z } from 'zod'
import { IllegalMoveError, type TienLenState } from '@game/core'
import {
  AVATARS,
  BOT_LEVELS,
  CHESS_MINUTES,
  CLOSE_REMOVED,
  CLOSE_REPLACED,
  CODE_ALPHABET,
  CODE_LENGTH,
  GAME_IDS,
  JOIN_ERROR,
  MATCH_TARGETS,
  MAX_CHAT_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MAX_PING,
  STAKES,
  STICKER_IDS,
  THROW_IDS,
  TURN_SECONDS,
  gameInfo,
  minXu,
  settleXu,
  type AnyGameView,
  type ChatLine,
  type GameId,
  type MemberInfo,
  type RoomConfig,
  type RoomListing,
  type RoomStatus,
  type RoomView,
  type ServerMessages,
  type Standing,
} from '@game/shared'
import { accountFromCookies } from './account-api'
import { games } from './games'
import { wallet } from './wallet'

const env = (name: string, fallback: number) => Number(process.env[name] ?? fallback)
/** Bot nghĩ một nhịp để người chơi kịp nhìn bài trên bàn. */
const BOT_DELAY_MS = env('BOT_DELAY_MS', 1100)
/** Rớt mạng đúng lúc tới lượt thì chờ chừng này rồi bot mới đánh thay. */
const DISCONNECT_GRACE_MS = env('DISCONNECT_GRACE_MS', 6000)
/** Không còn ai kết nối thì giữ phòng chừng này. */
const EMPTY_ROOM_MS = env('EMPTY_ROOM_MS', 5 * 60_000)
/** Nhân với thời gian mỗi lượt; chỉ test mới đổi. */
const TURN_SECOND_MS = env('TURN_SECOND_MS', 1000)
/** Nhân với thời gian chờ client chiếu nước đi (`pauseMs`); chỉ test mới đổi. */
const PAUSE_SCALE = env('PAUSE_SCALE', 1)
/** Hết ván thì chừng này sau phòng tự mở ván mới, trừ game có nhịp riêng (`nextMs`). */
const NEXT_ROUND_MS = env('NEXT_ROUND_MS', 10_000)
/** Nhân với điểm dừng của trận Tiến lên, để test không phải chơi hàng chục ván; chỉ test mới đổi. */
const TARGET_SCALE = env('TARGET_SCALE', 1)
/** Hết giờ liên tiếp chừng này lần thì bot đánh thay tới khi người chơi quay lại. */
const MAX_TIMEOUTS = 2
/** Phòng tự mở ván mới mà chừng này ván liền không ai đụng tay thì nghỉ, về phòng chờ. */
const MAX_IDLE_ROUNDS = 3
/** Bàn ăn xu: để hết giờ mà không đi nước nào chừng này ván liền thì ngồi ngoài, kẻo mất xu dần. */
const MAX_ASLEEP_ROUNDS = 2
/** Số câu gần nhất phòng còn nhớ, cho người vào sau hoặc nối lại. */
const CHAT_HISTORY = 50
/** Mỗi người nói hoặc ném nhiều nhất chừng này lần trong chừng này mili giây. */
const CHAT_BURST = 8
const CHAT_WINDOW_MS = 8000

const BOT_NAMES = ['Tèo', 'Bưởi', 'Sáu Lèo', 'Cô Ba', 'Út Mót', 'Chú Tư', 'Mận', 'Bảy Búa', 'Dì Năm', 'Cu Tí']

const joinSchema = z.object({
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  key: z.string().min(16).max(64),
  avatar: z.number().int().min(0).max(AVATARS.length - 1).default(0),
  password: z.string().max(MAX_PASSWORD_LENGTH).default(''),
})
const configSchema = z
  .object({
    game: z.enum(GAME_IDS as [GameId, ...GameId[]]),
    options: z.record(z.string(), z.boolean()),
    turnSeconds: z.literal([...TURN_SECONDS]),
    coins: z.boolean(),
    stake: z.literal([...STAKES]),
    target: z.literal([...MATCH_TARGETS]),
    botLevel: z.enum(BOT_LEVELS),
    chessMinutes: z.literal([...CHESS_MINUTES]),
  })
  .partial()

const pingSchema = z.number().int().min(0).max(MAX_PING)
const chatSchema = z.discriminatedUnion('type', [
  // Xuống dòng, khoảng trắng dồn và ký tự điều khiển thành một dấu cách.
  z.object({ type: z.literal('text'), text: z.string().transform((text) => text.replace(/[\s\p{Cc}]+/gu, ' ').trim()).pipe(z.string().min(1).max(MAX_CHAT_LENGTH)) }),
  z.object({ type: z.literal('sticker'), sticker: z.enum(STICKER_IDS) }),
  z.object({ type: z.literal('throw'), item: z.enum(THROW_IDS), to: z.number() }),
])

interface Member {
  id: number
  name: string
  avatar: number
  /** Null với bot. */
  key: string | null
  client: Client | null
  /** Số ms client tự đo, null khi chưa có. */
  ping: number | null
  /** Tài khoản đang đăng nhập, null với khách và bot. */
  account: number | null
  /** Người chơi bỏ đi giữa ván: bot đánh nốt, hết ván thì xóa. */
  left: boolean
  /** Bot đánh thay vì hết giờ nhiều lần. */
  auto: boolean
  timeouts: number
  /** Đã tự đi nước nào trong ván này chưa. */
  acted: boolean
  /** Số ván liền để hết giờ mà không tự đi nước nào. */
  asleep: number
  graceUntil: number
  score: number
  /** Các lần nói gần đây, để chặn nói dồn dập. */
  saidAt: number[]
  /** Thành tích trong trận Tiến lên đang chơi. */
  match: MatchRecord
}

type MatchRecord = Pick<Standing, 'points' | 'rounds' | 'firsts' | 'chop' | 'chopped'>
const freshRecord = (): MatchRecord => ({ points: 0, rounds: 0, firsts: 0, chop: 0, chopped: 0 })

const defaultOptions = (game: GameId) =>
  Object.fromEntries(gameInfo(game).options.map((option) => [option.key, option.default]))

async function freshCode(): Promise<string> {
  while (true) {
    const code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')
    if ((await matchMaker.query({ roomId: code })).length === 0) return code
  }
}

/** Tài khoản → bàn ăn xu đang ngồi. Mỗi tài khoản chỉ ngồi một bàn, để không cược cùng một số xu ở hai nơi. */
const coinSeats = new Map<number, TableRoom>()

/**
 * Phòng chơi dùng chung cho mọi game. Ván bài nằm trong bộ nhớ server; không dùng state đồng bộ của
 * Colyseus mà gửi riêng cho từng người kết quả của `viewFor`, nên bài người khác không rời server.
 */
export class TableRoom extends Room {
  // Số ghế do `onJoin` quyết định, để người rớt mạng luôn vào lại được khi phòng đầy.
  override maxClients = 64
  override autoDispose = false
  override maxMessagesPerSecond = 20

  private password = ''
  private botStyle = 0
  private config: RoomConfig = { game: 'tienlen', options: defaultOptions('tienlen'), turnSeconds: 30, coins: false, stake: STAKES[0], target: MATCH_TARGETS[0], chessMinutes: 10, botLevel: 'medium' }
  private status: RoomStatus = 'waiting'
  private members: Member[] = []
  private nextId = 1
  private chat: ChatLine[] = []
  private nextLine = 1

  // --- Ván hiện tại ---
  private round = 0
  private game: any = null
  /** Ghế → thành viên, chốt lúc chia bài. */
  private seats: Member[] = []
  /** Tài khoản và điểm (hoặc xu) của từng ghế lúc chia bài. */
  private accounts: (number | null)[] = []
  private bank: number[] = []
  /** Xu mỗi ghế được mất và được thưởng trong ván vừa xong. */
  private xu: number[] | null = null
  private rewards: number[] = []
  /** Phần đầu mã ván trong sổ xu. */
  private readonly ledgerKey = randomUUID()
  /** Trận Tiến lên đã có người đạt điểm dừng; ván kế mở trận mới. */
  private matchOver = false
  private carry: { id: number } | null = null
  /** Ghế → thời điểm phải đánh xong. */
  private deadlines = new Map<number, number>()
  /** Đồng hồ tổng (ms) còn lại của từng ghế, chỉ dùng ở Cờ tướng khi bật giới hạn phút. */
  private clocks: number[] | null = null
  private clockSeat: number | null = null
  private clockStartedAt = 0
  /** Số ván liền không người thật nào đi nước nào. */
  private idleRounds = 0
  /** Lúc game tự chạy nhịp kế (lô tô kêu số) hoặc tự mở ván mới, null là không có. */
  private tickAt: number | null = null
  private turnTimer: { clear(): void } | null = null
  private emptyTimer: { clear(): void } | null = null

  /** Cookie đăng nhập đi kèm yêu cầu vào phòng; khách thì `account` là null. */
  static override async onAuth(_token: string, _options: unknown, context: AuthContext) {
    return { account: accountFromCookies(context.headers.get('cookie')) }
  }

  override async onCreate(raw: unknown) {
    const options = joinSchema.safeParse(raw)
    if (!options.success) throw new ServerError(JOIN_ERROR.invalid, 'Tên không hợp lệ')
    this.password = options.data.password
    this.roomId = await freshCode()
    this.watchEmpty()

    this.onMessage('ready', (client) => {
      this.sendTo(client)
      if (this.memberOf(client) && this.chat.length > 0) client.send('chat', this.chat satisfies ServerMessages['chat'])
    })
    this.onMessage('say', (client, message: unknown) => this.guard(client, () => this.say(client, message)))
    this.onMessage('ping', (client, message: unknown) => this.guard(client, () => this.setPing(client, message)))
    this.onMessage('move', (client, message: unknown) => this.guard(client, () => this.humanMove(client, message)))
    this.onMessage('back', (client) => {
      const member = this.memberOf(client)
      if (member?.auto) {
        this.setAuto(member, false)
        this.sync()
      }
    })
    const host = (type: string, handler: (message: unknown) => void) =>
      this.onMessage(type, (client, message: unknown) =>
        this.guard(client, () => {
          if (this.memberOf(client) !== this.host()) throw new IllegalMoveError('Chỉ chủ phòng làm được việc này')
          handler(message)
          this.sync()
        }),
      )
    host('config', (message) => this.configure(message))
    host('addBot', () => this.addBot())
    host('removeMember', (message) => this.removeMember(message))
    host('start', () => {
      this.idleRounds = 0
      this.startRound()
    })
    host('lobby', () => {
      if (this.status === 'over') this.status = 'waiting'
    })
  }

  // --- Ra vào phòng ---

  override onJoin(client: Client, raw: unknown) {
    const parsed = joinSchema.safeParse(raw)
    if (!parsed.success) throw new ServerError(JOIN_ERROR.invalid, 'Tên không hợp lệ')
    const { name, avatar, key, password } = parsed.data
    const { account } = client.auth as { account: number | null }

    // Cùng tài khoản ở máy khác cũng là cùng một người.
    const known = this.members.find((member) => account !== null && member.account === account)
      ?? this.members.find((member) => member.key === key)
    if (known) {
      if (this.config.coins && known.account !== account) {
        throw new ServerError(JOIN_ERROR.account, 'Đăng nhập lại đúng tài khoản đang ngồi bàn ăn xu này nhé')
      }
      known.key = key
      known.account = account
      const old = known.client
      known.client = client
      known.ping = null
      known.name = name
      known.avatar = avatar
      known.left = false
      this.setAuto(known, false)
      old?.leave(CLOSE_REPLACED)
    } else {
      if (password !== this.password) {
        throw new ServerError(JOIN_ERROR.password, this.password ? 'Sai mật khẩu phòng' : 'Phòng này không có mật khẩu')
      }
      if (this.config.coins) {
        if (account === null) throw new ServerError(JOIN_ERROR.account, 'Bàn này ăn xu, bạn cần đăng nhập')
        const other = this.otherTable(account)
        if (other) throw new ServerError(JOIN_ERROR.full, `Bạn đang ngồi bàn ăn xu ở phòng ${other}, rời bàn đó trước đã`)
      }
      if (this.members.length >= this.info.maxPlayers) {
        // Người thật được ưu tiên hơn bot; ván đang chơi dở vẫn giữ bot đó tới hết.
        const bot = this.members.findLastIndex((member) => member.key === null)
        if (bot < 0) throw new ServerError(JOIN_ERROR.full, 'Phòng đã đầy')
        this.members.splice(bot, 1)
      }
      this.members.push(this.createMember(name, avatar, key, client, account))
    }
    this.watchEmpty()
    this.sync()
  }

  override onLeave(client: Client, code?: number) {
    const member = this.memberOf(client)
    if (!member) return // đã bị thay bằng kết nối mới hoặc bị mời ra
    member.client = null
    // 4000: người chơi chủ động rời phòng. Còn lại coi như rớt mạng, giữ ghế.
    if (code === 4000) {
      if (this.status === 'playing' && this.seats.includes(member)) member.left = true
      else this.members = this.members.filter((other) => other !== member)
    } else {
      member.graceUntil = Date.now() + DISCONNECT_GRACE_MS
    }
    this.resetDeadline(member)
    this.watchEmpty()
    this.sync()
  }

  override onDispose() {
    for (const [account, room] of coinSeats) if (room === this) coinSeats.delete(account)
  }

  private createMember(name: string, avatar: number, key: string | null, client: Client | null, account: number | null): Member {
    return {
      id: this.nextId++, name, avatar, key, client, account,
      left: false, auto: false, timeouts: 0, acted: false, asleep: 0, graceUntil: 0, ping: null, saidAt: [], match: freshRecord(),
      score: this.config.coins ? wallet.balance(account!) : this.info.startingBank,
    }
  }

  // --- Chỗ ngồi ở bàn ăn xu ---

  /** Mã bàn ăn xu khác mà tài khoản này đang ngồi. Đã mất kết nối ngoài ván thì tự rời bàn đó. */
  private otherTable(account: number): string | null {
    const room = coinSeats.get(account)
    return room && room !== this && !room.release(account) ? room.roomId : null
  }

  private release(account: number): boolean {
    const member = this.members.find((candidate) => candidate.account === account)
    if (member && (member.client || (this.status === 'playing' && this.seats.includes(member)))) return false
    this.members = this.members.filter((other) => other !== member)
    this.watchEmpty()
    this.sync()
    return true
  }

  private updateCoinSeats() {
    const seated = new Set(this.config.coins ? this.members.map((member) => member.account) : [])
    for (const [account, room] of coinSeats) if (room === this && !seated.has(account)) coinSeats.delete(account)
    for (const account of seated) if (account !== null) coinSeats.set(account, this)
  }

  private memberOf(client: Client) {
    return this.members.find((member) => member.client === client)
  }

  /** Người thật đang kết nối vào sớm nhất. Chủ phòng rớt mạng rồi quay lại thì vẫn là chủ. */
  private host() {
    return this.members.find((member) => member.client !== null)
  }

  private watchEmpty() {
    this.emptyTimer?.clear()
    this.emptyTimer = null
    if (this.host()) return
    // Mọi người đều đã chủ động rời thì không còn ai để chờ.
    const waiting = this.members.length === 0 ? this.round === 0 && this.nextId === 1
      : this.members.some((member) => member.key !== null && !member.left)
    this.emptyTimer = this.clock.setTimeout(() => void this.disconnect(), waiting ? EMPTY_ROOM_MS : 0)
  }

  // --- Trò chuyện ---

  private say(client: Client, raw: unknown) {
    const member = this.memberOf(client)
    if (!member) return
    const message = chatSchema.parse(raw)
    const now = Date.now()
    member.saidAt = member.saidAt.filter((at) => now - at < CHAT_WINDOW_MS)
    if (member.saidAt.length >= CHAT_BURST) throw new IllegalMoveError('Từ từ thôi, nghỉ tay vài giây đã')

    const from = { id: member.id, name: member.name, avatar: member.avatar }
    let line: ChatLine
    if (message.type === 'throw') {
      const target = this.members.find((other) => other.id === message.to)
      if (!target || target === member) throw new IllegalMoveError('Không ném trúng ai cả')
      line = { ...message, id: this.nextLine++, from, to: { id: target.id, name: target.name } }
    } else {
      line = { ...message, id: this.nextLine++, from }
    }
    member.saidAt.push(now)
    this.chat = [...this.chat, line].slice(-CHAT_HISTORY)
    for (const { client: listener } of this.members) listener?.send('said', line satisfies ServerMessages['said'])
  }

  private setPing(client: Client, raw: unknown) {
    const member = this.memberOf(client)
    if (!member) return
    member.ping = pingSchema.parse(raw)
    const pings = Object.fromEntries(this.members.flatMap(({ id, ping, client: online }) => (online && ping !== null ? [[id, ping]] : [])))
    for (const { client: listener } of this.members) listener?.send('pings', pings satisfies ServerMessages['pings'])
  }

  // --- Phòng chờ ---

  private get info() {
    return gameInfo(this.config.game)
  }

  private assertNotPlaying() {
    if (this.status === 'playing') throw new IllegalMoveError('Đang giữa ván, chờ hết ván đã')
  }

  private configure(message: unknown) {
    this.assertNotPlaying()
    const change = configSchema.parse(message)
    const game = change.game ?? this.config.game
    const info = gameInfo(game)
    const humans = this.members.filter((member) => member.key !== null).length
    if (humans > info.maxPlayers) throw new IllegalMoveError(`${info.name} chỉ tối đa ${info.maxPlayers} người`)

    const changed = game !== this.config.game
    const options = changed ? defaultOptions(game) : { ...this.config.options }
    for (const { key } of info.options) options[key] = change.options?.[key] ?? options[key]!
    const coins = change.coins ?? this.config.coins
    const switched = coins !== this.config.coins
    if (switched && coins) {
      this.assertCoinsReady()
      this.members = this.members.filter((member) => member.key !== null)
    }
    this.config = {
      game, options, coins,
      turnSeconds: change.turnSeconds ?? this.config.turnSeconds,
      stake: change.stake ?? this.config.stake,
      target: change.target ?? this.config.target,
      botLevel: change.botLevel ?? this.config.botLevel,
      chessMinutes: change.chessMinutes ?? this.config.chessMinutes,
    }

    if (changed || switched) {
      this.status = 'waiting'
      this.resetMatch()
      while (this.members.length > info.maxPlayers) {
        this.members.splice(this.members.findLastIndex((member) => member.key === null), 1)
      }
      for (const member of this.members) member.score = coins ? wallet.balance(member.account!) : info.startingBank
    }
  }

  /** Mở trận mới: xóa bảng xếp hạng, ván đầu lại do lá nhỏ nhất mở màn. */
  private resetMatch() {
    this.matchOver = false
    this.carry = null
    for (const member of this.members) member.match = freshRecord()
  }

  private assertCoinsReady() {
    const humans = this.members.filter((member) => member.key !== null)
    const guests = humans.filter((member) => member.account === null).map((member) => member.name)
    if (guests.length > 0) throw new IllegalMoveError(`Chưa đăng nhập nên chưa ăn xu được: ${guests.join(', ')}`)
    const busy = humans.filter((member) => this.otherTable(member.account!) !== null).map((member) => member.name)
    if (busy.length > 0) throw new IllegalMoveError(`Đang ngồi bàn ăn xu khác: ${busy.join(', ')}`)
  }

  private addBot() {
    this.assertNotPlaying()
    if (this.config.coins) throw new IllegalMoveError('Bàn ăn xu không thêm bot được')
    if (this.members.length >= this.info.maxPlayers) throw new IllegalMoveError('Phòng đã đủ người')
    const name = BOT_NAMES.find((candidate) => !this.members.some((member) => member.name === candidate)) ?? 'Bot'
    // Bot lấy nhân vật chưa ai dùng để dễ phân biệt.
    const free = AVATARS.map((_, i) => i).filter((i) => !this.members.some((member) => member.avatar === i))
    this.members.push(this.createMember(name, free[randomInt(free.length)] ?? 0, null, null, null))
  }

  private removeMember(message: unknown) {
    this.assertNotPlaying()
    const { id } = z.object({ id: z.number() }).parse(message)
    const member = this.members.find((other) => other.id === id)
    if (!member || member === this.host()) return
    this.members = this.members.filter((other) => other !== member)
    const { client } = member
    member.client = null
    client?.leave(CLOSE_REMOVED)
  }

  // --- Ván bài ---

  /** `auto`: phòng tự mở ván kế; ở bàn ăn xu, ai không đủ xu hoặc đang bỏ máy thì ngồi ngoài thay vì cả bàn phải dừng. */
  private startRound(auto = false) {
    this.assertNotPlaying()
    const { minPlayers, startingBank } = this.info
    const { coins, stake, game } = this.config
    // Không cược xu của người đang mất kết nối; họ quay lại thì vào ván sau.
    if (coins) for (const member of this.members) member.score = wallet.balance(member.account!)
    const least = coins ? minXu(game, stake) : 0
    const players = coins ? this.members.filter((member) => member.client && (!auto || (member.score >= least && !member.auto))) : [...this.members]
    if (players.length < minPlayers) {
      throw new IllegalMoveError(coins ? `Cần ít nhất ${minPlayers} người đang kết nối` : `Cần ít nhất ${minPlayers} người, thêm bot nhé`)
    }
    if (coins) {
      const broke = players.filter((member) => member.score < least).map((member) => member.name)
      if (broke.length > 0) throw new IllegalMoveError(`Cần ít nhất ${least} xu mới chơi được: ${broke.join(', ')}`)
    }

    if (this.matchOver) {
      this.resetMatch()
      if (!coins) for (const member of this.members) member.score = startingBank
    }
    this.seats = players
    this.accounts = players.map((member) => member.account)
    this.xu = null
    this.rewards = []
    for (const member of this.seats) {
      if (!coins && startingBank > 0 && member.score <= 0) member.score = startingBank
      member.timeouts = 0
      member.acted = false
    }
    const lead = this.seats.findIndex((member) => member.id === this.carry?.id)
    this.bank = this.seats.map((member) => member.score)
    this.round++
    this.botStyle = randomInt(3)
    this.status = 'playing'
    this.deadlines.clear()
    this.tickAt = null
    const total = this.config.game === 'cotuong' && this.config.chessMinutes > 0
      ? this.config.chessMinutes * 60 * TURN_SECOND_MS
      : 0
    this.clocks = total > 0 ? this.seats.map(() => total) : null
    this.clockSeat = null
    this.clockStartedAt = 0
    this.setGame(
      games[this.config.game].rules.setup(
        {
          players: this.seats.length,
          lead: lead < 0 ? null : lead,
          bank: this.bank,
          options: this.config.options,
        },
        randomInt,
      ),
    )
  }

  /** Hết ván thì tự mở ván kế; không còn ai chơi hoặc không đủ người thì về phòng chờ. */
  private nextRound() {
    try {
      if (!this.host()) throw new IllegalMoveError('Không còn ai ở bàn')
      if (++this.idleRounds > MAX_IDLE_ROUNDS) throw new IllegalMoveError(`${MAX_IDLE_ROUNDS} ván liền không ai chơi nên nghỉ tay một lát`)
      this.startRound(true)
    } catch (error) {
      if (!(error instanceof IllegalMoveError)) throw error
      this.status = 'waiting'
      for (const { client } of this.members) client?.send('rejected', { message: error.message } satisfies ServerMessages['rejected'])
    }
  }

  private humanMove(client: Client, message: unknown) {
    const member = this.memberOf(client)
    const seat = member && this.status === 'playing' ? this.seats.indexOf(member) : -1
    if (!member || seat < 0) throw new IllegalMoveError('Bạn không ở trong ván này')
    const move = games[this.config.game].move.parse(message)
    const next = games[this.config.game].rules.applyMove(this.game, seat, move as never, randomInt)
    this.setAuto(member, false)
    member.acted = true
    this.idleRounds = 0
    this.setGame(next, seat)
    this.sync()
  }

  private setGame(game: any, mover?: number) {
    this.chargeClock()
    this.game = game
    if (mover !== undefined) this.deadlines.delete(mover)
    const { rules } = games[this.config.game]
    if (!rules.isOver(game)) return
    this.status = 'over'
    this.clockSeat = null
    // Nhịp của ván cũ (lô tô đang chờ kêu số) không được tính vào giờ chờ ván mới.
    this.tickAt = null
    const scores = rules.scores(game)
    const { lead } = rules.carry(game)
    this.finish(scores, lead)
    this.markAsleep()
    this.carry = { id: this.seats[lead]!.id }
    this.members = this.members.filter((member) => !member.left)
  }

  /** Cộng điểm phòng hoặc xu, ghi tiến độ nhiệm vụ và thưởng cho người có tài khoản. */
  private finish(scores: number[], lead: number) {
    const { game, coins, stake } = this.config
    // Tiến lên thì về nhất mới là thắng, dù bị chặt nên ít điểm; các game khác có điểm dương là thắng.
    const first = game === 'tienlen' ? lead : undefined
    const won = (seat: number) => (first === undefined ? scores[seat]! > 0 : seat === first)
    const changes = coins ? settleXu(game, scores, this.bank, stake, first) : scores
    if (first !== undefined) this.recordMatch(scores, first)
    const seats = this.seats.map((_, seat) => seat).filter((seat) => this.accounts[seat] !== null)
    try {
      const rewards = wallet.finishRound(
        { key: `${this.ledgerKey}:${this.round}`, game, code: this.roomId, coins, bots: this.seats.some((member) => member.key === null) },
        seats.map((seat) => ({
          account: this.accounts[seat]!,
          change: coins ? changes[seat]! : 0,
          won: won(seat),
          played: !this.botControls(this.seats[seat]!),
        })),
      )
      seats.forEach((seat, i) => (this.rewards[seat] = rewards[i]!))
    } catch (error) {
      // Không ghi được sổ thì ván này coi như không tính xu, nhưng phòng vẫn chơi tiếp.
      console.error('Không ghi được ván vào ví', error)
      if (coins) changes.fill(0)
    }
    if (coins) this.xu = changes
    this.seats.forEach((member, seat) => (member.score += changes[seat]!))
  }

  /** Hết giờ mỗi ván một lần thì chưa tới lượt bot đánh thay, nhưng bàn ăn xu tự chạy nên vẫn phải cho ngồi ngoài. */
  private markAsleep() {
    // Bầu cua không đặt thì không mất gì.
    if (!this.config.coins || this.config.game === 'baucua') return
    for (const member of this.seats) {
      if (member.acted) member.asleep = 0
      else if (member.timeouts > 0 && ++member.asleep >= MAX_ASLEEP_ROUNDS) member.auto = true
    }
  }

  private recordMatch(scores: number[], first: number) {
    const { chops } = this.game as TienLenState
    const total = (side: 'by' | 'from', seat: number) => chops.reduce((sum, chop) => sum + (chop[side] === seat ? chop.points : 0), 0)
    this.seats.forEach((member, seat) => {
      const { match } = member
      match.points += scores[seat]!
      match.rounds++
      if (seat === first) match.firsts++
      match.chop += total('by', seat)
      match.chopped += total('from', seat)
    })
    const { target } = this.config
    this.matchOver = target > 0 && this.seats.some((member) => member.match.points >= target * TARGET_SCALE)
  }

  private standings(): Standing[] {
    const ahead = (a: MatchRecord, b: MatchRecord) => b.points - a.points || b.firsts - a.firsts
    return [...this.seats]
      .sort((a, b) => ahead(a.match, b.match))
      .map(({ id, name, avatar, match }, _, all) => ({
        id, name, avatar, ...match,
        place: 1 + all.findIndex((other) => ahead(other.match, match) === 0),
      }))
  }

  // --- Đồng hồ lượt và bot ---

  private botControls(member: Member) {
    return member.key === null || member.left || member.auto || member.client === null
  }

  private setAuto(member: Member, auto: boolean) {
    member.timeouts = 0
    member.asleep = 0
    if (member.auto !== auto) this.resetDeadline(member)
    member.auto = auto
  }

  private resetDeadline(member: Member) {
    this.deadlines.delete(this.seats.indexOf(member))
  }

  /** Hết ván thì bao lâu sau tự mở ván mới. Hết trận Tiến lên thì đứng lại cho cả bàn xem hạng, chờ chủ phòng. */
  private nextRoundMs(): number | null {
    const { rules } = games[this.config.game]
    if (this.matchOver) return null
    if (rules.nextMs !== undefined) return rules.nextMs * PAUSE_SCALE
    return NEXT_ROUND_MS + (rules.pauseMs?.(this.game) ?? 0) * PAUSE_SCALE
  }

  private chargeClock(now = Date.now()) {
    if (this.clocks === null || this.clockSeat === null) return
    this.clocks[this.clockSeat] = Math.max(0, this.clocks[this.clockSeat]! - Math.max(0, now - this.clockStartedAt))
    this.clockStartedAt = now
  }

  private clocksAt(now = Date.now()): number[] | null {
    if (this.clocks === null) return null
    return this.clocks.map((ms, seat) =>
      seat === this.clockSeat ? Math.max(0, ms - Math.max(0, now - this.clockStartedAt)) : ms,
    )
  }

  private schedule() {
    this.turnTimer?.clear()
    this.turnTimer = null
    const { rules } = games[this.config.game]
    const active = this.status === 'playing' ? rules.activePlayers(this.game) : []
    for (const seat of this.deadlines.keys()) if (!active.includes(seat)) this.deadlines.delete(seat)
    const now = Date.now()
    this.chargeClock(now)
    this.clockSeat = this.status === 'playing' && this.clocks !== null && active.length === 1 ? active[0]! : null
    if (this.clockSeat !== null) this.clockStartedAt = now
    const turnMs = this.config.turnSeconds * TURN_SECOND_MS
    const tick = this.status === 'playing' ? (rules.tickMs?.(this.game) ?? null) : null
    const tickMs = this.status === 'over' ? this.nextRoundMs() : tick === 'turn' ? turnMs : tick === null ? null : tick * PAUSE_SCALE
    this.tickAt = tickMs === null ? null : (this.tickAt ?? now + tickMs)
    if (active.length === 0 && this.tickAt === null) return

    const pause = (rules.pauseMs?.(this.game) ?? 0) * PAUSE_SCALE
    for (const seat of active) {
      if (this.deadlines.has(seat)) continue
      const member = this.seats[seat]!
      const remaining = this.clocks !== null ? this.clocks[seat]! : null
      this.deadlines.set(
        seat,
        this.botControls(member)
          ? Math.min(remaining === null ? Infinity : now + remaining, Math.max(now + pause + BOT_DELAY_MS, member.left ? 0 : member.graceUntil))
          : remaining !== null
            ? now + remaining
            : Math.min(now + pause + turnMs, tick === 'turn' ? this.tickAt! : Infinity),
      )
    }
    const wait = Math.min(...this.deadlines.values(), this.tickAt ?? Infinity) - now
    this.turnTimer = this.clock.setTimeout(() => this.expire(), Math.max(1, wait))
  }

  /** Tới hạn: bot đánh, đánh thay người hết giờ, game tự chạy một nhịp hoặc tự mở ván mới. */
  private expire() {
    const [seat, deadline] = [...this.deadlines].reduce((a, b) => (b[1] < a[1] ? b : a), [-1, Infinity])
    if (this.tickAt !== null && this.tickAt <= Date.now() && this.tickAt < deadline) {
      this.tickAt = null
      if (this.status === 'over') this.nextRound()
      else this.setGame(games[this.config.game].rules.tick!(this.game, randomInt))
    } else if (deadline <= Date.now()) {
      const member = this.seats[seat]!
      const { rules, bot, timeout } = games[this.config.game]
      const view = rules.viewFor(this.game, seat) as never
      const byBot = this.botControls(member)
      if (this.clocks !== null) {
        this.chargeClock()
        if (!byBot || this.clocks[seat]! <= 0) {
          this.setGame(rules.applyMove(this.game, seat, { type: 'timeout' } as never, randomInt), seat)
          this.sync()
          return
        }
      }
      const decide = byBot ? bot : timeout
      const move = decide(view, randomInt, this.config.coins ? 'medium' : this.config.botLevel, this.botStyle)
      if (!byBot && ++member.timeouts >= MAX_TIMEOUTS) member.auto = true
      this.setGame(rules.applyMove(this.game, seat, move as never, randomInt), seat)
    }
    this.sync()
  }

  // --- Gửi trạng thái ---

  private guard(client: Client, action: () => void) {
    try {
      action()
    } catch (error) {
      const known = error instanceof IllegalMoveError
      if (!known && !(error instanceof z.ZodError)) throw error
      client.send('rejected', {
        message: known ? error.message : 'Yêu cầu không hợp lệ',
      } satisfies ServerMessages['rejected'])
    }
  }

  private sync() {
    this.updateCoinSeats()
    this.schedule()
    for (const client of this.clients) this.sendTo(client)
    this.publish()
  }

  private sendTo(client: Client) {
    const you = this.memberOf(client)
    if (!you) return
    const info = (member: Member): MemberInfo => ({
      id: member.id,
      name: member.name,
      avatar: member.avatar,
      bot: member.key === null,
      connected: member.client !== null,
      account: member.account !== null,
      score: member.score,
    })
    const seat = this.status === 'waiting' ? -1 : this.seats.indexOf(you)
    const now = Date.now()
    client.send('room', {
      code: this.roomId,
      status: this.status,
      locked: this.password !== '',
      config: this.config,
      members: this.members.map(info),
      you: you.id,
      host: this.host()?.id ?? null,
      round: this.round,
      away: this.config.coins && this.status !== 'waiting' && seat < 0 && you.auto,
      table:
        seat < 0
          ? null
          : {
              ...({ game: this.config.game, view: games[this.config.game].rules.viewFor(this.game, seat) } as AnyGameView),
              seats: this.seats.map((member) => ({
                ...info(member),
                auto: member.key !== null && this.botControls(member),
              })),
              timers: this.clocks !== null
                ? []
                : [...this.deadlines]
                    .filter(([active]) => !this.botControls(this.seats[active]!))
                    .map(([active, at]) => ({ seat: active, ms: Math.max(0, at - now) })),
              clocks: this.clocksAt(now),
              tickMs: this.tickAt === null ? null : Math.max(0, this.tickAt - now),
              xu: this.xu,
              reward: this.rewards[seat] ?? 0,
              match: this.config.game === 'tienlen' ? { over: this.matchOver, standings: this.standings() } : null,
            },
    } satisfies RoomView)
  }

  private published = ''

  /** Cập nhật dòng của phòng này ở sảnh khi có thay đổi. */
  private publish() {
    const listing: RoomListing = {
      code: this.roomId,
      host: this.host()?.name ?? '',
      game: this.config.game,
      players: this.members.filter((member) => member.key !== null).length,
      maxPlayers: this.info.maxPlayers,
      status: this.status,
      locked: this.password !== '',
      coins: this.config.coins,
      stake: this.config.stake,
    }
    const text = JSON.stringify(listing)
    if (text === this.published) return
    this.published = text
    void this.setMetadata(listing)
  }
}
