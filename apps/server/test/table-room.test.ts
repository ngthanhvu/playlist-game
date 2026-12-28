import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Client, type Room } from '@colyseus/sdk'
import { legalCombos, type TienLenMove, type TienLenView } from '@game/core'
import { CLOSE_REPLACED, GAME_IDS, JOIN_ERROR, ROOM_NAME, gameInfo, type RoomListing, type RoomView } from '@game/shared'

vi.stubEnv('BOT_DELAY_MS', '1')
vi.stubEnv('DISCONNECT_GRACE_MS', '100')
vi.stubEnv('EMPTY_ROOM_MS', '1500')
vi.stubEnv('PAUSE_SCALE', '0.01')
vi.stubEnv('TURN_SECOND_MS', '20') // lượt 15 giây còn 0,3 giây
const { createApp } = await import('../src/app')

/** Đổi được để chạy nhiều phần của file này cùng lúc. */
const PORT = Number(process.env.TEST_PORT ?? 25671)
const URL = `http://127.0.0.1:${PORT}`
const app = createApp()
const sdk = new Client(URL)
beforeAll(() => app.listen(PORT))
afterAll(() => app.gracefullyShutdown(false))

const open = new Set<Room>()
afterEach(() => {
  open.forEach((room) => room.leave())
  open.clear()
})

class Player {
  views: RoomView[] = []
  rejected: string[] = []
  closed: number | null = null
  auto: ReturnType<typeof setInterval> | null = null
  constructor(readonly room: Room, readonly key: string) {
    open.add(room)
    room.reconnection.enabled = false
    room.onMessage('room', (view: RoomView) => this.views.push(view))
    room.onMessage('rejected', ({ message }: { message: string }) => this.rejected.push(message))
    room.onLeave((code) => {
      this.closed = code
      open.delete(room)
      if (this.auto) clearInterval(this.auto)
    })
    room.send('ready')
  }
  get view() { return this.views[this.views.length - 1]! }
  get game() { return this.view.table!.view as TienLenView }
  until(check: (view: RoomView) => boolean, timeout = 10_000) {
    return vi.waitFor(() => { if (!this.view || !check(this.view)) throw new Error('chưa tới') }, { timeout, interval: 2 })
  }
  /** Tự đánh nước hợp lệ đầu tiên mỗi khi tới lượt. */
  autoplay() {
    let answered: RoomView | null = null
    let last = 0
    this.auto = setInterval(() => {
      const view = this.view
      if (view === answered || !view.table || this.game.turn !== this.game.you) return
      if (Date.now() - last < 60) return // server ngắt ai gửi quá 20 tin mỗi giây
      last = Date.now()
      answered = view
      this.room.send('move', firstMove(this.game))
    }, 2)
  }
}
const firstMove = (game: TienLenView): TienLenMove => {
  const combo = legalCombos(game.hand, game.table?.combo ?? null, game.mustInclude)[0]
  return combo ? { type: 'play', cards: combo.cards } : { type: 'pass' }
}

let keys = 0
const newKey = () => `khoa-bi-mat-cua-nguoi-${keys++}`
async function create(name = 'Vũ', password = '', avatar = 0) {
  const key = newKey()
  return new Player(await sdk.create(ROOM_NAME, { name, key, password, avatar }), key)
}
const join = async (code: string, name: string, extra: { key?: string; password?: string } = {}) => {
  const key = extra.key ?? newKey()
  return new Player(await sdk.joinById(code, { name, ...extra, key }), key)
}
const rooms = async () => (await (await fetch(`${URL}/rooms`)).json()) as RoomListing[]

describe('phòng chờ', () => {
  it('mã phòng, danh sách sảnh, chủ phòng', async () => {
    const host = await create('Vũ', 'bimat')
    await host.until((v) => v.members.length === 1)
    expect(host.view.code).toMatch(/^[A-HJKMNP-Z2-9]{5}$/)
    expect(await rooms()).toContainEqual({
      code: host.view.code, host: 'Vũ', game: 'tienlen', players: 1, maxPlayers: 4, status: 'waiting', locked: true, coins: false, stake: 50,
    })
    expect(host.view.host).toBe(host.view.you)
    // Không lộ khóa ghế hay mật khẩu.
    expect(JSON.stringify(host.view)).not.toMatch(/bimat|khoa-bi-mat/)
  })

  it('nhân vật: người chơi tự chọn, bot lấy cái chưa ai dùng, mã lạ bị từ chối', async () => {
    const host = await create('Vũ', '', 7)
    host.room.send('config', { game: 'uno' })
    await host.until((v) => v.config.game === 'uno')
    for (let i = 0; i < 9; i++) host.room.send('addBot')
    await host.until((v) => v.members.length === 10)
    expect(host.view.members[0]!.avatar).toBe(7)
    expect(new Set(host.view.members.map((m) => m.avatar)).size).toBe(10)
    await expect(create('Vũ', '', 99)).rejects.toThrow()
  })

  it('mật khẩu sai, phòng đầy, mã không có', async () => {
    const host = await create('Vũ', 'bimat')
    await host.until((v) => v.members.length === 1)
    const { code } = host.view
    await expect(join(code, 'An')).rejects.toMatchObject({ code: JOIN_ERROR.password })
    for (const name of ['An', 'Bình', 'Chi']) await join(code, name, { password: 'bimat' })
    await expect(join(code, 'Dư', { password: 'bimat' })).rejects.toMatchObject({ code: JOIN_ERROR.full })
    await expect(join('XXXXX', 'An')).rejects.toThrow('not found')
    // Mã 52x thì Cloudflare thay mất nội dung lỗi.
    const missing = await fetch(`${URL}/matchmake/joinById/XXXXX`, { method: 'POST', body: '{}' })
    expect(missing.status).toBe(400)
    expect(await missing.text()).toContain('not found')
    await expect(create('   ')).rejects.toThrow()
  })

  it('người mới thế chỗ bot khi phòng đầy', async () => {
    const host = await create()
    for (let i = 0; i < 4; i++) host.room.send('addBot')
    await host.until((v) => v.members.length === 4)
    await vi.waitFor(() => expect(host.rejected).toEqual(['Phòng đã đủ người']))
    await join(host.view.code, 'An')
    await host.until((v) => v.members.length === 4 && v.members.filter((m) => m.bot).length === 2)
  })

  it('chỉ chủ phòng được điều khiển, chủ rời thì chuyển quyền', async () => {
    const host = await create()
    await host.until((v) => v.members.length === 1)
    const an = await join(host.view.code, 'An')
    an.room.send('start')
    await vi.waitFor(() => expect(an.rejected[0]).toContain('Chỉ chủ phòng'))
    host.room.send('config', { turnSeconds: 999 })
    await vi.waitFor(() => expect(host.rejected).toEqual(['Yêu cầu không hợp lệ']))
    host.room.leave()
    await an.until((v) => v.host === v.you && v.members.length === 1)
  })
})

describe('chơi online', () => {
  it('4 người chơi trọn hai ván, mỗi người chỉ thấy bài mình', async () => {
    const host = await create()
    await host.until((v) => v.members.length === 1)
    const players = [host]
    for (const name of ['An', 'Bình', 'Chi']) players.push(await join(host.view.code, name))
    await host.until((v) => v.members.length === 4)
    players.forEach((player) => player.autoplay())
    for (let round = 1; round <= 2; round++) {
      host.room.send('start')
      await Promise.all(players.map((p) => p.until((v) => v.round === round && v.status === 'over')))
    }
    for (const player of players) {
      const hidden = player.views.filter((v) => v.status === 'playing')
      expect(hidden.length).toBeGreaterThan(0)
      for (const view of hidden) {
        const game = view.table!.view as TienLenView
        expect(Object.keys(game).sort()).toEqual([
          'cardCounts', 'finished', 'hand', 'mustInclude', 'passed', 'result', 'table', 'turn', 'you',
        ])
        expect(game.result).toBeNull()
        expect(game.hand).toHaveLength(game.cardCounts[game.you]!)
      }
    }
    expect(host.view.members.map((m) => m.score)).toEqual(players[2]!.view.members.map((m) => m.score))
  }, 30_000)

  it('từ chối nước sai', async () => {
    const host = await create()
    host.room.send('addBot')
    host.room.send('start')
    await host.until((v) => v.table !== null)
    if (host.view.status === 'over') return // tới trắng ngay khi chia, cực hiếm
    host.room.send('move', { type: 'play', cards: [99] })
    host.room.send('move', { type: 'cheat' })
    await vi.waitFor(() => expect(host.rejected.length).toBe(2))
  })

  it('rớt mạng: bot đánh thay, vào lại đúng ghế với đúng bài', async () => {
    const host = await create()
    await host.until((v) => v.members.length === 1)
    const an = await join(host.view.code, 'An')
    await host.until((v) => v.members.length === 2)
    host.autoplay()
    host.room.send('start')
    await an.until((v) => v.table !== null)
    const seat = an.game.you
    an.room.connection.close() // không báo trước
    await host.until((v) => v.members.some((m) => m.name === 'An' && !m.connected))

    const back = await join(host.view.code, 'An', { key: an.key })
    await back.until((v) => v.table !== null)
    expect(back.game.you).toBe(seat)
    expect(back.view.members).toHaveLength(2)
    back.room.connection.close()
    await host.until((v) => v.status === 'over') // bot đánh nốt cho An
  }, 20_000)

  it('mở ở nơi khác thì kết nối cũ bị đóng, ghế không đổi', async () => {
    const host = await create()
    await host.until((v) => v.members.length === 1)
    const second = await join(host.view.code, 'Vũ', { key: host.key })
    await vi.waitFor(() => expect(host.closed).toBe(CLOSE_REPLACED))
    await second.until((v) => v.members.length === 1 && v.members[0]!.connected)
  })

  it('hết giờ hai lần thì bot đánh thay tới khi quay lại', async () => {
    const host = await create()
    host.room.send('config', { turnSeconds: 15 })
    host.room.send('addBot')
    host.room.send('start')
    await host.until((v) => v.status === 'over' || v.table?.seats[0]!.auto === true)
    if (host.view.status === 'over') return
    host.room.send('back')
    await host.until((v) => v.status === 'over' || v.table?.seats[0]!.auto === false)
  }, 15_000)

  it.each(GAME_IDS)('%s: bỏ máy thì ván vẫn chạy tới hết, bốn ván liền', async (game) => {
    const host = await create()
    host.room.send('config', { game, turnSeconds: 15 })
    await host.until((v) => v.config.game === game)
    const players = Math.min(4, gameInfo(game).maxPlayers)
    for (let i = 1; i < players; i++) host.room.send('addBot')
    await host.until((v) => v.members.length === players)
    expect(host.view.members.every((m) => m.score === gameInfo(game).startingBank)).toBe(true)
    for (let round = 1; round <= 4; round++) {
      host.room.send('start')
      await host.until((v) => v.round === round && v.status === 'over', 20_000)
    }
    expect(host.rejected).toEqual([])
    // Đổi game thì về phòng chờ và tính điểm lại từ đầu.
    host.room.send('config', { game: game === 'uno' ? 'poker' : 'uno' })
    await host.until((v) => v.status === 'waiting' && new Set(v.members.map((m) => m.score)).size === 1)
  }, 60_000)

  it('rời giữa ván: bot đánh nốt rồi ghế bị xóa; vào giữa ván phải chờ', async () => {
    const host = await create()
    await host.until((v) => v.members.length === 1)
    const an = await join(host.view.code, 'An')
    await host.until((v) => v.members.length === 2)
    host.room.send('start')
    await host.until((v) => v.table !== null)
    const late = await join(host.view.code, 'Muộn')
    await late.until((v) => v.members.length === 3)
    if (late.view.status === 'playing') expect(late.view.table).toBeNull()
    an.room.leave()
    host.autoplay()
    // Có người tới trắng thì ván xong ngay khi chia, có thể trước cả lúc server nhận tin An rời.
    await host.until((v) => v.status === 'over' && v.members.length === 2)
    expect(host.view.members.map((m) => m.name)).toEqual(['Vũ', 'Muộn'])
    host.room.send('start')
    await late.until((v) => v.table !== null)
  }, 20_000)

  it('phòng tự đóng khi không ai quay lại', async () => {
    const host = await create()
    await host.until((v) => v.members.length === 1)
    const { code } = host.view
    host.room.connection.close()
    await vi.waitFor(async () => expect((await rooms()).some((r) => r.code === code)).toBe(false))
    await (await join(code, 'Vũ', { key: host.key })).until((v) => v.members.length === 1) // còn giữ chỗ
    open.forEach((room) => room.leave())
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(join(code, 'Vũ')).rejects.toThrow('not found')
  })
})
