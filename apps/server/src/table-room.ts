import { randomInt, randomUUID } from 'node:crypto'
import { Room, ServerError, matchMaker, type AuthContext, type Client } from '@colyseus/core'
import { z } from 'zod'
import { IllegalMoveError } from '@game/core'
import {
  AVATARS,
  CLOSE_REMOVED,
  CLOSE_REPLACED,
  CODE_ALPHABET,
  CODE_LENGTH,
  GAME_IDS,
  JOIN_ERROR,
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  STAKES,
  TURN_SECONDS,
  gameInfo,
  minXu,
  settleXu,
  type AnyGameView,
  type GameId,
  type MemberInfo,
  type RoomConfig,
  type RoomListing,
  type RoomStatus,
  type RoomView,
  type ServerMessages,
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
/** Hết giờ liên tiếp chừng này lần thì bot đánh thay tới khi người chơi quay lại. */
const MAX_TIMEOUTS = 2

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
  })
  .partial()

interface Member {
  id: number
  name: string
  avatar: number
  /** Null với bot. */
  key: string | null
  client: Client | null
  /** Tài khoản đang đăng nhập, null với khách và bot. */
  account: number | null
  /** Người chơi bỏ đi giữa ván: bot đánh nốt, hết ván thì xóa. */
  left: boolean
  /** Bot đánh thay vì hết giờ nhiều lần. */
  auto: boolean
  timeouts: number
  graceUntil: number
  score: number
}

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
  private config: RoomConfig = { game: 'tienlen', options: defaultOptions('tienlen'), turnSeconds: 30, coins: false, stake: STAKES[0] }
  private status: RoomStatus = 'waiting'
  private members: Member[] = []
  private nextId = 1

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
  private carry: { id: number; streak: number } | null = null
  /** Ghế → thời điểm phải đánh xong. */
  private deadlines = new Map<number, number>()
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

    this.onMessage('ready', (client) => this.sendTo(client))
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
    host('start', () => this.startRound())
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
      left: false, auto: false, timeouts: 0, graceUntil: 0,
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
    }

    if (changed || switched) {
      this.status = 'waiting'
      this.carry = null
      while (this.members.length > info.maxPlayers) {
        this.members.splice(this.members.findLastIndex((member) => member.key === null), 1)
      }
      for (const member of this.members) member.score = coins ? wallet.balance(member.account!) : info.startingBank
    }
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

  private startRound() {
    this.assertNotPlaying()
    const { minPlayers, startingBank } = this.info
    const { coins, stake, game } = this.config
    // Không cược xu của người đang mất kết nối; họ quay lại thì vào ván sau.
    const players = coins ? this.members.filter((member) => member.client) : [...this.members]
    if (players.length < minPlayers) {
      throw new IllegalMoveError(coins ? `Cần ít nhất ${minPlayers} người đang kết nối` : `Cần ít nhất ${minPlayers} người, thêm bot nhé`)
    }
    if (coins) {
      for (const member of this.members) member.score = wallet.balance(member.account!)
      const least = minXu(game, stake)
      const broke = players.filter((member) => member.score < least).map((member) => member.name)
      if (broke.length > 0) throw new IllegalMoveError(`Cần ít nhất ${least} xu mới chơi được: ${broke.join(', ')}`)
    }

    this.seats = players
    this.accounts = players.map((member) => member.account)
    this.xu = null
    this.rewards = []
    for (const member of this.seats) {
      if (!coins && startingBank > 0 && member.score <= 0) member.score = startingBank
      member.timeouts = 0
    }
    const lead = this.seats.findIndex((member) => member.id === this.carry?.id)
    this.bank = this.seats.map((member) => member.score)
    this.round++
    this.status = 'playing'
    this.deadlines.clear()
    this.setGame(
      games[this.config.game].rules.setup(
        {
          players: this.seats.length,
          lead: lead < 0 ? null : lead,
          streak: lead < 0 ? 0 : this.carry!.streak,
          bank: this.bank,
          options: this.config.options,
        },
        randomInt,
      ),
    )
  }

  private humanMove(client: Client, message: unknown) {
    const member = this.memberOf(client)
    const seat = member && this.status === 'playing' ? this.seats.indexOf(member) : -1
    if (!member || seat < 0) throw new IllegalMoveError('Bạn không ở trong ván này')
    const move = games[this.config.game].move.parse(message)
    const next = games[this.config.game].rules.applyMove(this.game, seat, move as never, randomInt)
    this.setAuto(member, false)
    this.setGame(next, seat)
    this.sync()
  }

  private setGame(game: any, mover?: number) {
    this.game = game
    if (mover !== undefined) this.deadlines.delete(mover)
    const { rules } = games[this.config.game]
    if (!rules.isOver(game)) return
    this.status = 'over'
    const scores = rules.scores(game)
    this.finish(scores)
    const { lead, streak } = rules.carry(game)
    this.carry = { id: this.seats[lead]!.id, streak }
    this.members = this.members.filter((member) => !member.left)
  }

  /** Cộng điểm phòng hoặc xu, ghi tiến độ nhiệm vụ và thưởng cho người có tài khoản. */
  private finish(scores: number[]) {
    const { game, coins, stake } = this.config
    const best = Math.max(...scores)
    // Tiến lên thì về nhất mới là thắng; các game khác có điểm dương là thắng.
    const won = (seat: number) => scores[seat]! > 0 && (this.info.unit !== 'điểm' || scores[seat] === best)
    const changes = coins ? settleXu(game, scores, this.bank, stake) : scores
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

  // --- Đồng hồ lượt và bot ---

  private botControls(member: Member) {
    return member.key === null || member.left || member.auto || member.client === null
  }

  private setAuto(member: Member, auto: boolean) {
    member.timeouts = 0
    if (member.auto !== auto) this.resetDeadline(member)
    member.auto = auto
  }

  private resetDeadline(member: Member) {
    this.deadlines.delete(this.seats.indexOf(member))
  }

  private schedule() {
    this.turnTimer?.clear()
    this.turnTimer = null
    const { rules } = games[this.config.game]
    const active = this.status === 'playing' ? rules.activePlayers(this.game) : []
    for (const seat of this.deadlines.keys()) if (!active.includes(seat)) this.deadlines.delete(seat)
    if (active.length === 0) return

    const now = Date.now()
    const pause = (rules.pauseMs?.(this.game) ?? 0) * PAUSE_SCALE
    for (const seat of active) {
      if (this.deadlines.has(seat)) continue
      const member = this.seats[seat]!
      this.deadlines.set(
        seat,
        this.botControls(member)
          ? Math.max(now + pause + BOT_DELAY_MS, member.left ? 0 : member.graceUntil)
          : now + pause + this.config.turnSeconds * TURN_SECOND_MS,
      )
    }
    const wait = Math.min(...this.deadlines.values()) - now
    this.turnTimer = this.clock.setTimeout(() => this.expire(), Math.max(1, wait))
  }

  /** Tới hạn: bot đánh, hoặc đánh thay người hết giờ. */
  private expire() {
    const [seat, deadline] = [...this.deadlines].reduce((a, b) => (b[1] < a[1] ? b : a))
    if (deadline <= Date.now()) {
      const member = this.seats[seat]!
      const { rules, bot, timeout } = games[this.config.game]
      const view = rules.viewFor(this.game, seat) as never
      const byBot = this.botControls(member)
      const move = byBot ? bot(view, randomInt) : timeout(view)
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
      table:
        seat < 0
          ? null
          : {
              ...({ game: this.config.game, view: games[this.config.game].rules.viewFor(this.game, seat) } as AnyGameView),
              seats: this.seats.map((member) => ({
                ...info(member),
                auto: member.key !== null && this.botControls(member),
              })),
              timers: [...this.deadlines]
                .filter(([active]) => !this.botControls(this.seats[active]!))
                .map(([active, at]) => ({ seat: active, ms: Math.max(0, at - now) })),
              xu: this.xu,
              reward: this.rewards[seat] ?? 0,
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
