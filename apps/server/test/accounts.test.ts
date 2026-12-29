import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Client, type Room } from '@colyseus/sdk'
import { legalCombos, type CaroView, type TienLenView, type XiDachView } from '@game/core'
import { JOIN_ERROR, ROOM_NAME, START_XU, type AccountView, type LedgerEntry, type RoomListing, type RoomView } from '@game/shared'

vi.stubEnv('BOT_DELAY_MS', '1')
vi.stubEnv('DISCONNECT_GRACE_MS', '20')
vi.stubEnv('EMPTY_ROOM_MS', '1500')
vi.stubEnv('PAUSE_SCALE', '0.01')
vi.stubEnv('NEXT_ROUND_MS', '600000') // test tự bấm ván mới; tự mở ván thì xem next-round.test.ts
vi.stubEnv('TURN_SECOND_MS', '1000')
vi.stubEnv('MAX_REGISTERS', '1000')
const { createApp } = await import('../src/app')
const { wallet } = await import('../src/wallet')

const PORT = Number(process.env.TEST_PORT ?? 25671) + 10
const URL = `http://127.0.0.1:${PORT}`
const app = createApp()
beforeAll(() => app.listen(PORT))
afterAll(() => app.gracefullyShutdown(false))

const open = new Set<Room>()
afterEach(() => {
  open.forEach((room) => room.leave())
  open.clear()
})

const post = (path: string, body: unknown, cookie = '', headers = {}) =>
  fetch(`${URL}/account${path}`, {
    method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', cookie, ...headers },
  })

let people = 0
/** Một người đã đăng nhập, hoặc khách nếu không có cookie. */
class Person {
  cookie = ''
  login = ''
  account = 0
  key = `khoa-bi-mat-cua-nguoi-${people++}`
  room!: Room
  views: RoomView[] = []
  rejected: string[] = []
  static async signUp() {
    const person = new Person()
    person.login = `nguoi_${people}`
    const response = await post('/register', { login: person.login, password: 'matkhau' })
    expect(response.status).toBe(200)
    person.cookie = response.headers.get('set-cookie')!.split(';')[0]!
    person.account = wallet.accountOf(person.cookie.split('=')[1]!)!
    return person
  }
  private get sdk() { return new Client(URL, { headers: { cookie: this.cookie } }) }
  private attach(room: Room) {
    this.room = room
    this.views = []
    open.add(room)
    room.reconnection.enabled = false
    room.onMessage('room', (view: RoomView) => this.views.push(view))
    room.onMessage('rejected', ({ message }: { message: string }) => this.rejected.push(message))
    room.onLeave(() => open.delete(room))
    room.send('ready')
    return this
  }
  async create() { return this.attach(await this.sdk.create(ROOM_NAME, { name: this.login || 'Khách', key: this.key })) }
  async join(code: string) { return this.attach(await this.sdk.joinById(code, { name: this.login || 'Khách', key: this.key })) }
  get view() { return this.views[this.views.length - 1]! }
  get xu() { return wallet.balance(this.account) }
  until(check: (view: RoomView) => boolean) {
    return vi.waitFor(() => { if (!this.view || !check(this.view)) throw new Error('chưa tới') }, { timeout: 5000, interval: 2 })
  }
  refused(text: string) {
    return vi.waitFor(() => expect(this.rejected.join('|')).toContain(text), { timeout: 3000, interval: 2 })
  }
}

/** Bàn ăn xu có sẵn hai người. */
async function coinTable(config: object) {
  const [a, b] = [await Person.signUp(), await Person.signUp()]
  await a.create()
  await a.until((v) => v.members.length === 1)
  await b.join(a.view.code)
  a.room.send('config', { coins: true, ...config })
  await b.until((v) => v.config.coins && v.members.length === 2)
  return { a, b, code: a.view.code }
}

describe('API tài khoản', () => {
  it('đăng ký, xem ví, đăng xuất, đăng nhập lại', async () => {
    expect(await (await fetch(`${URL}/account`)).json()).toBeNull()
    const registered = await post('/register', { login: 'Bưởi.1', password: 'matkhau' }, '', { origin: 'https://game.example' })
    expect(registered.headers.get('cache-control')).toBe('private, no-store')
    const setCookie = registered.headers.get('set-cookie')!
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/SameSite=Lax/i)
    expect(setCookie).toMatch(/Secure/i)
    expect(await registered.json()).toMatchObject({ login: 'Bưởi.1', xu: START_XU, wheel: null, relief: false } satisfies Partial<AccountView>)
    const cookie = setCookie.split(';')[0]!
    const mine = async () => (await (await fetch(`${URL}/account`, { headers: { cookie } })).json()) as AccountView
    expect((await mine()).login).toBe('Bưởi.1')

    const spun = (await (await post('/wheel', {}, cookie)).json()) as AccountView
    expect(spun.xu).toBe(START_XU + spun.wheel!)
    expect((await post('/wheel', {}, cookie)).status).toBe(400)
    expect(((await (await post('/checkin', {}, cookie)).json()) as AccountView).checkin.done).toBe(true)
    const history = (await (await fetch(`${URL}/account/history`, { headers: { cookie } })).json()) as LedgerEntry[]
    expect(history.map((entry) => entry.text)).toEqual(['Điểm danh ngày 1', 'Vòng quay may mắn', 'Quà mở tài khoản'])

    await post('/logout', {}, cookie)
    expect(await mine()).toBeNull()
    const again = await post('/login', { login: 'bưởi.1', password: 'matkhau' })
    expect(again.status).toBe(200)
    expect(again.headers.get('set-cookie')).not.toMatch(/Secure/i) // mở bằng http thì cookie vẫn phải lưu được
  })

  it('chặn dữ liệu sai, khách, và dò mật khẩu', async () => {
    for (const body of [{ login: 'ab', password: 'matkhau' }, { login: 'có cách', password: 'matkhau' }, { login: 'hople', password: '123' }, {}]) {
      const response = await post('/register', body)
      expect(response.status).toBe(400)
      expect(((await response.json()) as { message: string }).message).toBeTruthy()
    }
    for (const path of ['/checkin', '/wheel', '/relief', '/mission']) expect((await post(path, { id: 'x' })).status).toBe(401)
    // Form của trang lạ không gửi được JSON.
    const form = await fetch(`${URL}/account/login`, { method: 'POST', body: 'login=a', headers: { 'Content-Type': 'text/plain' } })
    expect(form.status).toBe(400)

    const victim = await Person.signUp()
    for (let i = 0; i < 10; i++) expect((await post('/login', { login: victim.login, password: 'doan-mo' })).status).toBe(401)
    expect((await post('/login', { login: victim.login.toUpperCase(), password: 'matkhau' })).status).toBe(429)
  })
})

describe('bàn ăn xu', () => {
  it('ca rô: người thua trả mức cược, sổ ghi đủ, hai ví cộng lại không đổi', async () => {
    const { a, b, code } = await coinTable({ game: 'caro', stake: 500 })
    expect(a.view.members.map((m) => m.score)).toEqual([START_XU, START_XU])
    const listing = ((await (await fetch(`${URL}/rooms`)).json()) as RoomListing[]).find((room) => room.code === code)
    expect(listing).toMatchObject({ coins: true, stake: 500 })
    a.room.send('addBot')
    await a.refused('không thêm bot')

    a.room.send('start')
    await a.until((v) => v.status === 'playing')
    // Người đi trước xếp 5 quân liền, người kia đánh rải rác.
    const people = [a, b]
    const cells = [[0, 1, 2, 3, 4], [100, 130, 160, 190, 220]]
    const first = (a.view.table!.view as CaroView).turn!
    for (let i = 0; i < 9; i++) {
      const seat = i % 2 === 0 ? first : 1 - first
      const player = people.find((p) => (p.view.table!.view as CaroView).you === seat)!
      await player.until((v) => (v.table!.view as CaroView).turn === seat && (v.table!.view as CaroView).moves.length === i)
      player.room.send('move', { type: 'place', cell: cells[i % 2]![i >> 1] })
    }
    await a.until((v) => v.status === 'over')
    const winner = people.find((p) => (p.view.table!.view as CaroView).you === first)!
    const loser = people.find((p) => p !== winner)!
    expect(winner.xu).toBe(START_XU + 500)
    expect(loser.xu).toBe(START_XU - 500)
    expect(a.view.table!.xu![first]).toBe(500)
    expect(a.view.table!.seats[first]!.score).toBe(START_XU + 500)
    expect(wallet.history(loser.account)[0]).toMatchObject({ change: -500, text: `Ca rô, bàn ăn xu ${code}` })
  })

  it('Xì dách: cược thẳng xu trong ví', async () => {
    const { a, b } = await coinTable({ game: 'xidach' })
    a.room.send('start')
    await b.until((v) => v.status === 'playing')
    const game = () => a.view.table!.view as XiDachView
    const [dealer, player] = game().dealer === game().you ? [a, b] : [b, a]
    player.room.send('move', { type: 'bet', amount: 100 })
    const loop = setInterval(() => {
      for (const person of [dealer, player]) {
        const view = person.view.table?.view as XiDachView
        if (view?.turn === view?.you && person.view.status === 'playing') person.room.send('move', { type: 'stand' }), person.room.send('move', { type: 'draw' })
      }
    }, 150)
    await a.until((v) => v.status === 'over').finally(() => clearInterval(loop))
    const xu = a.view.table!.xu!
    expect(xu[0]! + xu[1]!).toBe(0)
    expect([0, 100]).toContain(Math.abs(xu[0]!))
    expect(a.xu).toBe(START_XU + xu[(a.view.table!.view as XiDachView).you]!)
    expect(a.xu + b.xu).toBe(2 * START_XU)
  })

  it('khách không vào được, và chưa đăng nhập hết thì không bật được', async () => {
    const { code } = await coinTable({ game: 'uno' })
    await expect(new Person().join(code)).rejects.toMatchObject({ code: JOIN_ERROR.account })

    const host = await (await Person.signUp()).create()
    await host.until((v) => v.members.length === 1)
    const guest = await new Person().join(host.view.code)
    await guest.until((v) => v.members.length === 2)
    host.room.send('config', { coins: true })
    await host.refused('Khách')
    expect(host.view.config.coins).toBe(false)
  })

  it('bật ăn xu thì bot rời bàn', async () => {
    const host = await (await Person.signUp()).create()
    await host.until((v) => v.members.length === 1)
    host.room.send('addBot')
    await host.until((v) => v.members.length === 2)
    host.room.send('config', { coins: true })
    await host.until((v) => v.config.coins)
    expect(host.view.members).toHaveLength(1)
    host.room.send('start')
    await host.refused('Cần ít nhất 2 người')
  })

  it('không đủ xu thì không bắt đầu được', async () => {
    const { a, b } = await coinTable({ game: 'uno', stake: 500 })
    wallet.finishRound({ key: 'chay-tui', game: 'uno', code: 'X', bots: false, coins: true }, [
      { account: b.account, change: 499 - START_XU, won: false, played: false },
    ])
    a.room.send('start')
    await a.refused(`500 xu mới chơi được: ${b.login}`)
    wallet.relieve(b.account)
    a.room.send('start')
    await b.until((v) => v.status === 'playing')
    expect(b.view.members[1]!.score).toBe(1000)
  })

  it('mỗi tài khoản một bàn ăn xu; đóng tab khi không trong ván thì bàn cũ tự nhả chỗ', async () => {
    const { a, code } = await coinTable({ game: 'uno' })
    const { a: other, code: second } = await coinTable({ game: 'uno' })
    const elsewhere = Object.assign(new Person(), { cookie: a.cookie, login: a.login, account: a.account })
    await expect(elsewhere.join(second)).rejects.toThrow(code)
    a.room.connection.close() // rớt mạng, không phải bấm rời
    await vi.waitFor(async () => { await elsewhere.join(second) }, { timeout: 3000, interval: 50 })
    await other.until((v) => v.members.length === 3)
  })

  it('bỏ bàn giữa ván vẫn phải trả xu', async () => {
    const { a, b } = await coinTable({ game: 'caro', stake: 100 })
    a.room.send('start')
    await b.until((v) => v.status === 'playing')
    b.room.leave()
    b.room = undefined as never
    const loop = setInterval(() => {
      const view = a.view.table?.view as CaroView | undefined
      if (!view || a.view.status !== 'playing' || view.turn !== view.you) return
      const taken = new Set(view.moves)
      a.room.send('move', { type: 'place', cell: [...Array(225).keys()].reverse().find((cell) => !taken.has(cell)) })
    }, 60)
    await vi.waitFor(() => expect(a.view.status).toBe('over'), { timeout: 20_000, interval: 10 }).finally(() => clearInterval(loop))
    expect(a.xu + b.xu).toBe(2 * START_XU)
    expect(Math.abs(b.xu - START_XU)).toBe(100)
    // Người bỏ bàn không được tính nhiệm vụ, người ở lại thì có.
    expect(wallet.history(b.account)).toHaveLength(2)
  }, 25_000)

  it('mở cùng tài khoản ở máy khác thì lấy lại đúng ghế, sai tài khoản thì không', async () => {
    const { a, b, code } = await coinTable({ game: 'uno' })
    const phone = Object.assign(new Person(), { cookie: b.cookie, login: b.login, account: b.account })
    await phone.join(code)
    await phone.until((v) => v.members.length === 2)
    expect(phone.view.you).toBe(a.view.members[1]!.id)
    const thief = Object.assign(await Person.signUp(), { key: phone.key })
    await expect(thief.join(code)).rejects.toMatchObject({ code: JOIN_ERROR.account })
  })
})

describe('bàn chơi vui', () => {
  it('người có tài khoản thắng bot thì được 50 xu, và chỉ người đó thấy', async () => {
    const host = await (await Person.signUp()).create()
    await host.until((v) => v.members.length === 1)
    host.room.send('addBot')
    let answered: RoomView | null = null
    const loop = setInterval(() => {
      const view = host.view
      const game = view.table?.view as TienLenView | undefined
      if (view === answered || !game || view.status !== 'playing' || game.turn !== game.you) return
      answered = view
      const combo = legalCombos(game.hand, game.table?.combo ?? null, game.mustInclude)[0]
      host.room.send('move', combo ? { type: 'play', cards: combo.cards } : { type: 'pass' })
    }, 75) // server ngắt ai gửi quá 20 tin mỗi giây
    let wins = 0
    try {
      for (let i = 1; i <= 12 && wins === 0; i++) {
        host.room.send('start')
        await vi.waitFor(() => { if (host.view.round !== i || host.view.status !== 'over') throw new Error('chưa xong') }, { timeout: 15_000, interval: 5 })
        const { view, reward, xu } = host.view.table!
        const won = (view as TienLenView).result!.ranking[0] === (view as TienLenView).you
        expect(reward).toBe(won ? 50 : 0)
        expect(xu).toBeNull()
        if (won) wins++
      }
    } finally {
      clearInterval(loop)
    }
    expect(host.xu).toBe(START_XU + wins * 50)
  }, 60_000)
})
