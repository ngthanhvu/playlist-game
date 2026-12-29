import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { Client, type Room } from '@colyseus/sdk'
import type { BaiCaoView } from '@game/core'
import { ROOM_NAME, START_XU, type RoomView } from '@game/shared'

vi.stubEnv('BOT_DELAY_MS', '1')
vi.stubEnv('PAUSE_SCALE', '0.01')
vi.stubEnv('TURN_SECOND_MS', '20') // lượt 15 giây còn 0,3 giây
vi.stubEnv('NEXT_ROUND_MS', '250')
const { createApp } = await import('../src/app')
const { wallet } = await import('../src/wallet')

const PORT = Number(process.env.TEST_PORT ?? 25671) + 5
const URL = `http://127.0.0.1:${PORT}`
const app = createApp()
beforeAll(() => app.listen(PORT))
afterAll(() => app.gracefullyShutdown(false))

const open = new Set<Player>()
afterEach(() => {
  for (const player of open) {
    clearInterval(player.loop)
    void player.room.leave()
  }
  open.clear()
})

let people = 0
class Player {
  views: RoomView[] = []
  rejected: string[] = []
  loop: ReturnType<typeof setInterval> | undefined
  constructor(readonly room: Room, readonly account = 0) {
    open.add(this)
    room.reconnection.enabled = false
    room.onMessage('room', (view: RoomView) => this.views.push(view))
    room.onMessage('rejected', ({ message }: { message: string }) => this.rejected.push(message))
    room.send('ready')
  }
  get view() { return this.views.at(-1)! }
  until(check: (view: RoomView) => boolean, timeout = 10_000) {
    return vi.waitFor(() => { if (!this.view || !check(this.view)) throw new Error('chưa tới') }, { timeout, interval: 2 })
  }
  /** Bài cào: tới lượt thì theo hoặc nhường. */
  follow() {
    let answered: RoomView | null = null
    this.loop = setInterval(() => {
      const view = this.view
      const game = view.table?.view as BaiCaoView | undefined
      if (view === answered || !game || game.turn !== game.you) return
      answered = view
      this.room.send('move', { type: game.toCall > 0 ? 'call' : 'check' })
    }, 60)
  }
}
const options = () => ({ name: `Người ${++people}`, key: `khoa-bi-mat-cua-nguoi-${people}` })

/** Vào phòng bằng tài khoản mới; không có mã thì tạo phòng. */
async function enter(code?: string) {
  const response = await fetch(`${URL}/account/register`, {
    method: 'POST', body: JSON.stringify({ login: `tu_chay_${people}`, password: 'matkhau' }), headers: { 'Content-Type': 'application/json' },
  })
  const cookie = response.headers.get('set-cookie')!.split(';')[0]!
  const sdk = new Client(URL, { headers: { cookie } })
  const room = code ? await sdk.joinById(code, options()) : await sdk.create(ROOM_NAME, options())
  return new Player(room, wallet.accountOf(cookie.split('=')[1]!)!)
}

it('hết ván thì đếm giờ rồi tự mở ván mới; ba ván liền không ai chơi thì về phòng chờ', async () => {
  const host = new Player(await new Client(URL).create(ROOM_NAME, options()))
  host.room.send('config', { game: 'baicao', turnSeconds: 15 })
  host.room.send('addBot')
  host.room.send('start')
  await host.until((v) => v.round === 1 && v.status === 'over')
  expect(host.view.table!.tickMs).toBeGreaterThan(0)
  expect(host.view.table!.tickMs).toBeLessThanOrEqual(250)
  await host.until((v) => v.status === 'waiting', 15_000)
  expect(host.view.round).toBe(4)
  expect(host.rejected.at(-1)).toContain('không ai chơi')
}, 20_000)

it('chủ phòng về phòng chờ lúc đang đếm thì ván mới không tự mở nữa', async () => {
  const host = new Player(await new Client(URL).create(ROOM_NAME, options()))
  host.room.send('config', { game: 'baicao', turnSeconds: 15 })
  host.room.send('addBot')
  host.room.send('start')
  await host.until((v) => v.status === 'over')
  host.room.send('lobby')
  await host.until((v) => v.status === 'waiting')
  await new Promise((resolve) => setTimeout(resolve, 400)) // lâu hơn giờ chờ ván mới
  expect(host.view).toMatchObject({ status: 'waiting', round: 1 })
})

it('hết trận Tiến lên thì đứng lại chờ chủ phòng', async () => {
  const host = new Player(await new Client(URL).create(ROOM_NAME, options()))
  host.room.send('config', { target: 5, turnSeconds: 15 })
  for (let i = 0; i < 3; i++) host.room.send('addBot')
  await host.until((v) => v.members.length === 4)
  // Bỏ máy thì sau ba ván phòng nghỉ, nên bấm chia tiếp tới khi hết trận.
  host.loop = setInterval(() => { if (host.view.status === 'waiting') host.room.send('start') }, 60)
  await host.until((v) => v.table?.match?.over === true, 50_000)
  expect(host.view).toMatchObject({ status: 'over', table: { tickMs: null } })
}, 60_000)

it('bàn ăn xu tự chạy: bỏ máy hai ván thì ngồi ngoài, bấm vào lại thì chơi từ ván sau', async () => {
  const a = await enter()
  await a.until((v) => v.members.length === 1)
  const b = await enter(a.view.code)
  const idle = await enter(a.view.code)
  await a.until((v) => v.members.length === 3)
  a.room.send('config', { game: 'baicao', coins: true, turnSeconds: 15 })
  await a.until((v) => v.config.coins)
  a.follow()
  b.follow()
  a.room.send('start')
  await idle.until((v) => v.away && v.status === 'playing')
  expect(idle.view.round).toBeLessThanOrEqual(3)
  expect(idle.view.table).toBeNull()
  const left = wallet.balance(idle.account)
  expect(left).toBeGreaterThan(START_XU - 100)
  // Bàn vẫn chạy mà người ngồi ngoài không mất gì.
  const { round } = idle.view
  await a.until((v) => v.round >= round + 2)
  expect(wallet.balance(idle.account)).toBe(left)
  expect(a.view.table!.seats).toHaveLength(2)
  idle.room.send('back')
  await idle.until((v) => !v.away && v.table !== null)
  expect(idle.view.table!.seats).toHaveLength(3)
}, 30_000)
