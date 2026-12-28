import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import {
  BOT_WIN_XU, CHECKIN_XU, RELIEF, START_XU, WHEEL, dayOf, gameInfo, missionsOf,
  type AccountView, type GameId, type LedgerEntry, type Mission,
} from '@game/shared'

const hashPassword = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>
const SESSION_MS = 180 * 86_400_000
const HISTORY_PAGE = 30

/** Yêu cầu bị từ chối. `message` hiển thị được cho người chơi. */
export class WalletError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
  }
}

interface AccountRow {
  id: number
  login: string
  salt: Uint8Array
  hash: Uint8Array
  xu: number
  streak: number
  checkin_day: number
}

export interface RoundPlayer {
  account: number
  /** Xu thắng thua ở bàn ăn xu; 0 ở bàn chơi vui. */
  change: number
  won: boolean
  /** Tự chơi tới hết ván thì mới tính nhiệm vụ và thưởng. */
  played: boolean
}

const fold = (login: string) => login.normalize('NFC').toLocaleLowerCase('vi')
const digest = (token: string) => createHash('sha256').update(token).digest('hex')

/** Tài khoản và ví xu. Mọi thay đổi xu đi qua `add`, nên luôn có dòng tương ứng trong sổ. */
export class Wallet {
  private readonly db: DatabaseSync

  constructor(file: string, private readonly now: () => number = Date.now) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
    this.db = new DatabaseSync(file)
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 3000;
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS accounts (
        id INTEGER PRIMARY KEY,
        login TEXT NOT NULL,
        folded TEXT NOT NULL UNIQUE,
        salt BLOB NOT NULL,
        hash BLOB NOT NULL,
        xu INTEGER NOT NULL DEFAULT 0 CHECK (xu >= 0),
        streak INTEGER NOT NULL DEFAULT 0,
        checkin_day INTEGER NOT NULL DEFAULT 0,
        created INTEGER NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        account INTEGER NOT NULL REFERENCES accounts(id),
        expires INTEGER NOT NULL
      ) STRICT;
      -- once: khóa chống cộng hai lần (điểm danh hôm nay, ván số mấy...).
      CREATE TABLE IF NOT EXISTS ledger (
        id INTEGER PRIMARY KEY,
        account INTEGER NOT NULL REFERENCES accounts(id),
        at INTEGER NOT NULL,
        change INTEGER NOT NULL,
        balance INTEGER NOT NULL,
        text TEXT NOT NULL,
        once TEXT NOT NULL,
        UNIQUE (account, once)
      ) STRICT;
      CREATE INDEX IF NOT EXISTS ledger_account ON ledger (account, id);
      CREATE TABLE IF NOT EXISTS plays (
        account INTEGER NOT NULL REFERENCES accounts(id),
        day INTEGER NOT NULL,
        game TEXT NOT NULL,
        played INTEGER NOT NULL,
        won INTEGER NOT NULL,
        PRIMARY KEY (account, day, game)
      ) STRICT;
    `)
  }

  close() {
    this.db.close()
  }

  private atomic<T>(work: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      this.db.exec('COMMIT')
      return result
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  private row(account: number): AccountRow {
    const row = this.db.prepare('SELECT * FROM accounts WHERE id = ?').get(account) as unknown as AccountRow | undefined
    if (!row) throw new WalletError('Không tìm thấy tài khoản', 401)
    return row
  }

  /** Cộng hoặc trừ xu kèm một dòng sổ. Chỉ gọi trong `atomic`. */
  private add(account: number, change: number, text: string, once: string) {
    const { xu } = this.db.prepare('UPDATE accounts SET xu = xu + ? WHERE id = ? RETURNING xu').get(change, account) as { xu: number }
    this.db
      .prepare('INSERT INTO ledger (account, at, change, balance, text, once) VALUES (?, ?, ?, ?, ?, ?)')
      .run(account, this.now(), change, xu, text, once)
  }

  private claimed(account: number, once: string): number | null {
    const row = this.db.prepare('SELECT change FROM ledger WHERE account = ? AND once = ?').get(account, once)
    return row ? (row.change as number) : null
  }

  // --- Đăng nhập ---

  async register(login: string, password: string): Promise<number> {
    const name = login.normalize('NFC')
    const salt = randomBytes(16)
    const hash = await hashPassword(password, salt, 32)
    return this.atomic(() => {
      if (this.db.prepare('SELECT 1 FROM accounts WHERE folded = ?').get(fold(name))) {
        throw new WalletError('Tên này đã có người dùng, chọn tên khác nhé', 409)
      }
      const { lastInsertRowid } = this.db
        .prepare('INSERT INTO accounts (login, folded, salt, hash, created) VALUES (?, ?, ?, ?, ?)')
        .run(name, fold(name), salt, hash, this.now())
      const account = Number(lastInsertRowid)
      this.add(account, START_XU, 'Quà mở tài khoản', 'start')
      return account
    })
  }

  /** Trả về null nếu sai tên hoặc sai mật khẩu. */
  async check(login: string, password: string): Promise<number | null> {
    const row = this.db.prepare('SELECT * FROM accounts WHERE folded = ?').get(fold(login)) as unknown as AccountRow | undefined
    // Tên không tồn tại vẫn băm một lần, để thời gian trả lời không lộ tên nào có thật.
    const hash = await hashPassword(password, Buffer.from(row?.salt ?? new Uint8Array(16)), 32)
    return row && timingSafeEqual(hash, row.hash) ? row.id : null
  }

  async resetPassword(login: string, password: string): Promise<boolean> {
    const salt = randomBytes(16)
    const hash = await hashPassword(password, salt, 32)
    return this.atomic(() => {
      const row = this.db
        .prepare('UPDATE accounts SET salt = ?, hash = ? WHERE folded = ? RETURNING id')
        .get(salt, hash, fold(login)) as { id: number } | undefined
      if (row) this.db.prepare('DELETE FROM sessions WHERE account = ?').run(row.id)
      return row !== undefined
    })
  }

  openSession(account: number): { token: string; maxAgeMs: number } {
    const token = randomBytes(32).toString('base64url')
    this.db.prepare('DELETE FROM sessions WHERE expires < ?').run(this.now())
    this.db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), account, this.now() + SESSION_MS)
    return { token, maxAgeMs: SESSION_MS }
  }

  closeSession(token: string) {
    this.db.prepare('DELETE FROM sessions WHERE token = ?').run(digest(token))
  }

  accountOf(token: string): number | null {
    const row = this.db.prepare('SELECT account FROM sessions WHERE token = ? AND expires > ?').get(digest(token), this.now())
    return row ? (row.account as number) : null
  }

  // --- Xem ví ---

  balance(account: number): number {
    return this.row(account).xu
  }

  view(account: number): AccountView {
    const row = this.row(account)
    const day = dayOf(this.now())
    const done = row.checkin_day === day
    return {
      login: row.login,
      xu: row.xu,
      checkin: { step: (done ? row.streak - 1 : this.nextStreak(row, day) - 1) % CHECKIN_XU.length, done },
      wheel: this.claimed(account, `wheel:${day}`),
      missions: missionsOf(day).map((mission) => ({
        ...mission,
        progress: Math.min(mission.count, this.progress(account, day, mission)),
        done: this.claimed(account, `mission:${day}:${mission.id}`) !== null,
      })),
      relief: row.xu < RELIEF.below,
    }
  }

  history(account: number, before = Number.MAX_SAFE_INTEGER): LedgerEntry[] {
    return this.db
      .prepare('SELECT id, at, change, balance, text FROM ledger WHERE account = ? AND id < ? ORDER BY id DESC LIMIT ?')
      .all(account, before, HISTORY_PAGE) as unknown as LedgerEntry[]
  }

  // --- Quà mỗi ngày ---

  private nextStreak(row: AccountRow, day: number) {
    return row.checkin_day === day - 1 ? row.streak + 1 : 1
  }

  private progress(account: number, day: number, { goal, game }: Mission): number {
    const rows = this.db.prepare('SELECT game, played, won FROM plays WHERE account = ? AND day = ?').all(account, day) as unknown as
      { game: GameId; played: number; won: number }[]
    const counted = game ? rows.filter((row) => row.game === game) : rows
    return goal === 'kinds' ? counted.length : counted.reduce((sum, row) => sum + row[goal], 0)
  }

  checkIn(account: number) {
    this.atomic(() => {
      const row = this.row(account)
      const day = dayOf(this.now())
      if (row.checkin_day === day) throw new WalletError('Hôm nay bạn đã điểm danh rồi')
      const streak = this.nextStreak(row, day)
      const step = (streak - 1) % CHECKIN_XU.length
      this.db.prepare('UPDATE accounts SET streak = ?, checkin_day = ? WHERE id = ?').run(streak, day, account)
      this.add(account, CHECKIN_XU[step]!, `Điểm danh ngày ${step + 1}`, `checkin:${day}`)
    })
  }

  spin(account: number, random: (max: number) => number = randomInt) {
    this.atomic(() => {
      const once = `wheel:${dayOf(this.now())}`
      if (this.claimed(account, once) !== null) throw new WalletError('Hôm nay bạn đã quay rồi, mai quay tiếp nhé')
      let roll = random(100)
      const slice = WHEEL.find(({ percent }) => (roll -= percent) < 0)!
      this.add(account, slice.xu, 'Vòng quay may mắn', once)
    })
  }

  claimMission(account: number, id: string) {
    this.atomic(() => {
      const day = dayOf(this.now())
      const mission = missionsOf(day).find((candidate) => candidate.id === id)
      if (!mission) throw new WalletError('Nhiệm vụ này không còn nữa, tải lại trang nhé')
      const once = `mission:${day}:${id}`
      if (this.claimed(account, once) !== null) throw new WalletError('Bạn đã nhận thưởng nhiệm vụ này rồi')
      if (this.progress(account, day, mission) < mission.count) throw new WalletError('Nhiệm vụ này chưa xong')
      this.add(account, mission.xu, `Nhiệm vụ: ${mission.text}`, once)
    })
  }

  relieve(account: number) {
    this.atomic(() => {
      const { xu } = this.row(account)
      if (xu >= RELIEF.below) throw new WalletError(`Còn dưới ${RELIEF.below} xu mới nhận cứu trợ được`)
      this.add(account, RELIEF.to - xu, 'Cứu trợ', `relief:${randomBytes(8).toString('hex')}`)
    })
  }

  // --- Ván chơi ---

  /**
   * Ghi một ván đã xong: xu thắng thua, tiến độ nhiệm vụ và thưởng thắng bot, tất cả hoặc không gì cả.
   * `key` là mã riêng của ván. Trả về tiền thưởng của từng người.
   */
  finishRound(round: { key: string; game: GameId; code: string; bots: boolean; coins: boolean }, players: RoundPlayer[]): number[] {
    const { name } = gameInfo(round.game)
    const day = dayOf(this.now())
    return this.atomic(() =>
      players.map(({ account, change, won, played }) => {
        if (change !== 0) this.add(account, change, `${name}, bàn ăn xu ${round.code}`, `round:${round.key}`)
        if (!played) return 0
        this.db
          .prepare(
            `INSERT INTO plays VALUES (?, ?, ?, 1, ?)
             ON CONFLICT DO UPDATE SET played = played + 1, won = won + excluded.won`,
          )
          .run(account, day, round.game, won ? 1 : 0)
        if (!won || !round.bots || round.coins) return 0
        this.add(account, BOT_WIN_XU, `Thắng ${name} ở bàn có bot`, `bot:${round.key}`)
        return BOT_WIN_XU
      }),
    )
  }
}

/** Nơi lưu ví. Docker đặt biến này trỏ vào ổ lưu riêng để dựng lại bản mới không mất ví. */
export const wallet = new Wallet(process.env.DATA_FILE ?? new URL('../data/hoi-lang.db', import.meta.url).pathname)
