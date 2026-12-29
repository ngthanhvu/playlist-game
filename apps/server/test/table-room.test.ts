import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Client, type Room } from '@colyseus/sdk'
import { legalCombos, type BauCuaView, type TienLenMove, type TienLenView } from '@game/core'
import { CLOSE_REPLACED, GAME_IDS, JOIN_ERROR, ROOM_NAME, gameInfo, type ChatLine, type ChatMessage, type Pings, type RoomListing, type RoomView } from '@game/shared'

vi.stubEnv('BOT_DELAY_MS', '1')
vi.stubEnv('DISCONNECT_GRACE_MS', '100')
vi.stubEnv('EMPTY_ROOM_MS', '1500')
vi.stubEnv('PAUSE_SCALE', '0.01')
vi.stubEnv('NEXT_ROUND_MS', '600000') // test tự bấm ván mới; tự mở ván thì xem next-round.test.ts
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
  lines: ChatLine[] = []
  pings: Pings = {}
  closed: number | null = null
  auto: ReturnType<typeof setInterval> | null = null
  constructor(readonly room: Room, readonly key: string) {
    open.add(room)
    room.reconnection.enabled = false
    room.onMessage('room', (view: RoomView) => this.views.push(view))
    room.onMessage('rejected', ({ message }: { message: string }) => this.rejected.push(message))
    room.onMessage('chat', (lines: ChatLine[]) => (this.lines = lines))
    room.onMessage('pings', (pings: Pings) => (this.pings = pings))
    room.onMessage('said', (line: ChatLine) => this.lines.push(line))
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
      // Máy bận thì trạng thái đầu tiên có thể chưa về.
      if (view === answered || !view?.table || this.game.turn !== this.game.you) return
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

describe('ping', () => {
  it('cả phòng thấy ping của nhau, ai rớt mạng thì mất, số bậy thì bị từ chối', async () => {
    const host = await create('Vũ')
    await host.until((v) => v.members.length === 1)
    const guest = await join(host.view.code, 'Lan')
    await guest.until((v) => v.members.length === 2)
    const sent = host.views.length
    host.room.send('ping', 40)
    guest.room.send('ping', 250)
    const all = { [host.view.you]: 40, [guest.view.you]: 250 }
    await vi.waitFor(() => { expect(host.pings).toEqual(all); expect(guest.pings).toEqual(all) })
    // Không kéo theo cả trạng thái bàn.
    expect(host.views.length).toBe(sent)

    for (const bad of [-1, 1.5, 99_999, 'nhanh', null]) host.room.send('ping', bad)
    await vi.waitFor(() => expect(host.rejected).toHaveLength(5))
    expect(host.pings).toEqual(all)

    await guest.room.leave()
    await vi.waitFor(() => expect(guest.closed).not.toBeNull())
    await host.until((v) => !v.members.some((member) => member.name === 'Lan' && member.connected))
    host.room.send('ping', 60)
    await vi.waitFor(() => expect(host.pings).toEqual({ [host.view.you]: 60 }))
  })
})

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

  it('chủ phòng đổi độ khó của bot, từ chối mức lạ', async () => {
    const host = await create()
    await host.until((v) => v.config.botLevel === 'medium')
    host.room.send('config', { game: 'cotuong', botLevel: 'hard' })
    await host.until((v) => v.config.game === 'cotuong' && v.config.botLevel === 'hard')
    host.room.send('config', { botLevel: 'unknown' })
    await vi.waitFor(() => expect(host.rejected).toEqual(['Yêu cầu không hợp lệ']))
    expect(host.view.config.botLevel).toBe('hard')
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

it('Tiến lên chơi tới 5 điểm: xếp hạng cộng dồn, đủ điểm thì hết trận, ván sau tính lại từ đầu', async () => {
  const host = await create()
  await host.until((v) => v.members.length === 1)
  host.room.send('config', { target: 7 })
  await vi.waitFor(() => expect(host.rejected).toHaveLength(1))
  host.room.send('config', { target: 5 })
  host.room.send('addBot')
  host.room.send('addBot')
  host.room.send('addBot')
  await host.until((v) => v.members.length === 4 && v.config.target === 5)
  host.autoplay()
  const total = [0, 0, 0, 0]
  let round = 0
  while (true) {
    round++
    host.room.send('start')
    await host.until((v) => v.round === round && v.status === 'over')
    const { match, seats, view } = host.view.table!
    ;(view as TienLenView).result!.scores.forEach((score, seat) => (total[seat]! += score))
    expect(seats.map((seat) => match!.standings.find((one) => one.id === seat.id)!.points)).toEqual(total)
    expect(seats.map((seat) => seat.score)).toEqual(total)
    expect(match!.standings.map((one) => one.points)).toEqual([...total].sort((a, b) => b - a))
    expect(match!.standings.reduce((sum, one) => sum + one.firsts, 0)).toBe(round)
    expect(match!.over).toBe(Math.max(...total) >= 5)
    if (match!.over) break
  }
  expect(host.view.table!.match!.standings[0]!.place).toBe(1)
  host.room.send('start')
  await host.until((v) => v.round === round + 1 && v.status === 'over')
  const { match, view } = host.view.table!
  expect(match!.standings.every((one) => one.rounds === 1)).toBe(true)
  expect(match!.standings.map((one) => one.points)).toEqual([...(view as TienLenView).result!.scores].sort((a, b) => b - a))
}, 60_000)

describe('trò chuyện', () => {
  const say = (player: Player, message: ChatMessage) => player.room.send('say', message)
  const heard = (player: Player, count: number) => vi.waitFor(() => expect(player.lines).toHaveLength(count), { timeout: 3000, interval: 2 })

  it('chữ, sticker, ném đồ tới mọi người; vào sau và nối lại vẫn thấy', async () => {
    const host = await create()
    await host.until((v) => v.members.length === 1)
    const guest = await join(host.view.code, 'Lan')
    await guest.until((v) => v.members.length === 2)
    say(host, { type: 'text', text: '  chào\n\n  Lan ' })
    await heard(guest, 1)
    say(guest, { type: 'sticker', sticker: 'cuoi' })
    await heard(host, 2)
    say(guest, { type: 'throw', item: 'dep', to: host.view.you })
    await heard(host, 3)
    await heard(guest, 3)
    expect(host.lines).toEqual(guest.lines)
    expect(host.lines[0]).toMatchObject({ type: 'text', text: 'chào Lan', from: { name: 'Vũ' } })
    expect(host.lines[2]).toMatchObject({ type: 'throw', item: 'dep', from: { name: 'Lan' }, to: { id: host.view.you, name: 'Vũ' } })
    const late = await join(host.view.code, 'Minh')
    await heard(late, 3)
    const again = await join(host.view.code, 'Lan', { key: guest.key })
    await heard(again, 3)
  })

  it('từ chối câu sai và chặn nói dồn dập', async () => {
    const host = await create()
    await host.until((v) => v.members.length === 1)
    say(host, { type: 'text', text: ' \n ' })
    say(host, { type: 'text', text: 'a'.repeat(101) })
    say(host, { type: 'sticker', sticker: 'la' as never })
    say(host, { type: 'throw', item: 'dep', to: host.view.you })
    say(host, { type: 'throw', item: 'dep', to: 999 })
    await vi.waitFor(() => expect(host.rejected).toHaveLength(5))
    expect(host.lines).toEqual([])
    for (let i = 0; i < 10; i++) say(host, { type: 'text', text: `câu ${i}` })
    await vi.waitFor(() => expect(host.rejected).toHaveLength(7))
    expect(host.lines).toHaveLength(8)
    expect(host.rejected.at(-1)).toContain('Từ từ')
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
          'burnt', 'cardCounts', 'chops', 'finished', 'hand', 'mustInclude', 'passed', 'result', 'table', 'turn', 'you',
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

describe('Bầu cua tự chạy', () => {
  const see = (player: Player) => player.view.table!.view as unknown as BauCuaView
  const table = async () => {
    const host = await create('An')
    await host.until((v) => v.members.length === 1)
    const guest = await join(host.view.code, 'Bình')
    await host.until((v) => v.members.length === 2)
    host.room.send('config', { game: 'baucua', turnSeconds: 15 })
    await host.until((v) => v.config.game === 'baucua')
    host.room.send('start')
    await Promise.all([host, guest].map((player) => player.until((v) => v.status === 'playing')))
    return [host, guest] as const
  }

  it('đặt thêm không được tính giờ lại; xóc, mở bát, chia chip rồi sang ván mới', async () => {
    const [host, guest] = await table()
    const [dealer, punter] = see(host).dealer === see(host).you ? [host, guest] : [guest, host]
    const { you } = see(punter)
    const startedAt = Date.now()
    let cua = 0
    const tapping = setInterval(() => punter.room.send('move', { type: 'bet', bets: [0, 0, 0, 0, (cua = Math.min(100, cua + 10)), 0], done: false }), 70)
    try {
      await dealer.until(() => (see(dealer).bets[you]?.[4] ?? 0) > 0)
      expect(see(dealer).phase).toBe('bet')
      expect(dealer.view.table!.tickMs).toBeGreaterThan(0)
      await dealer.until((v) => v.round === 2, 3000)
    } finally {
      clearInterval(tapping)
    }
    // Một lượt trong test là 0,3 giây; tính giờ lại thì đặt mãi không hết.
    expect(Date.now() - startedAt).toBeGreaterThan(250)
    expect(Date.now() - startedAt).toBeLessThan(1000)
    const over = dealer.views.find((v) => v.round === 1 && v.status === 'over')!
    const { dice, bets, scores } = over.table!.view as unknown as BauCuaView
    expect(dice).toHaveLength(3)
    expect(bets[you]![4]).toBeGreaterThan(0)
    expect(scores![0]! + scores![1]!).toBe(0)
    expect(over.table!.seats.map((seat) => seat.score)).toEqual(scores!.map((score) => 1000 + score))
    expect(see(dealer).dealer).toBe(you) // nhà cái đổi người
  })

  it('không ai đặt thì không ai mất gì, ba ván liền thì về phòng chờ', async () => {
    const [host] = await table()
    await host.until((v) => v.status === 'waiting', 5000)
    expect(host.view.round).toBe(4)
    expect(host.view.members.map((member) => member.score)).toEqual([1000, 1000])
    expect(host.rejected.at(-1)).toContain('không ai chơi')
  })
})
