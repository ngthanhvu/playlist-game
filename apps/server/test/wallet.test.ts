import { afterEach, describe, expect, it } from 'vitest'
import { CHECKIN_XU, GAME_IDS, START_XU, WHEEL, dayOf, isBetGame, missionsOf, settleXu } from '@game/shared'
import { Wallet } from '../src/wallet'

const DAY = 86_400_000
/** 0 giờ ngày 29/12/2026 ở Việt Nam. */
const MIDNIGHT = Date.UTC(2026, 11, 28, 17)
const sum = (numbers: readonly number[]) => numbers.reduce((a, b) => a + b, 0)

let now = MIDNIGHT
const open: Wallet[] = []
async function create() {
  now = MIDNIGHT
  const wallet = new Wallet(':memory:', () => now)
  open.push(wallet)
  return { wallet, account: await wallet.register('Tèo', 'matkhau') }
}
afterEach(() => open.splice(0).forEach((wallet) => wallet.close()))

/** Sổ phải khớp với số dư. */
function audit(wallet: Wallet, account: number) {
  const entries = wallet.history(account)
  expect(sum(entries.map((entry) => entry.change))).toBe(wallet.balance(account))
  expect(entries[0]!.balance).toBe(wallet.balance(account))
}
const round = (key: string, extra = {}) => ({ key, game: 'uno' as const, code: 'ABCDE', bots: true, coins: false, ...extra })

describe('tài khoản', () => {
  it('đăng ký, đăng nhập không phân biệt hoa thường, trùng tên bị từ chối', async () => {
    const { wallet, account } = await create()
    expect(wallet.balance(account)).toBe(START_XU)
    expect(await wallet.check('TÈO', 'matkhau')).toBe(account)
    expect(await wallet.check('tèo', 'sai-roi')).toBeNull()
    expect(await wallet.check('ai-do', 'matkhau')).toBeNull()
    await expect(wallet.register('tÈo'.normalize('NFD'), 'khac123')).rejects.toThrow('đã có người dùng')
    audit(wallet, account)
  })

  it('phiên hết hạn, đăng xuất, đặt lại mật khẩu thì mọi máy bị đăng xuất', async () => {
    const { wallet, account } = await create()
    const [a, b] = [wallet.openSession(account).token, wallet.openSession(account).token]
    expect(wallet.accountOf(a)).toBe(account)
    wallet.closeSession(a)
    expect(wallet.accountOf(a)).toBeNull()
    expect(wallet.accountOf(b)).toBe(account)
    expect(await wallet.resetPassword('tèo', 'moitinh')).toBe(true)
    expect(wallet.accountOf(b)).toBeNull()
    expect(await wallet.check('Tèo', 'moitinh')).toBe(account)
    expect(await wallet.resetPassword('khong-co', 'moitinh')).toBe(false)
    const { token, maxAgeMs } = wallet.openSession(account)
    now += maxAgeMs + 1
    expect(wallet.accountOf(token)).toBeNull()
  })
})

describe('quà mỗi ngày', () => {
  it('ngày mới bắt đầu lúc 0 giờ Việt Nam', () => {
    expect(dayOf(MIDNIGHT)).toBe(dayOf(MIDNIGHT - 1) + 1)
    expect(dayOf(MIDNIGHT + DAY - 1)).toBe(dayOf(MIDNIGHT))
  })

  it('điểm danh đủ 7 ngày rồi quay lại từ đầu, đứt chuỗi thì về ngày 1', async () => {
    const { wallet, account } = await create()
    const claim = () => {
      const before = wallet.balance(account)
      wallet.checkIn(account)
      return wallet.balance(account) - before
    }
    for (const xu of [...CHECKIN_XU, CHECKIN_XU[0]]) {
      expect(claim()).toBe(xu)
      expect(() => wallet.checkIn(account)).toThrow('đã điểm danh')
      now += DAY
    }
    expect(wallet.view(account).checkin).toEqual({ step: 1, done: false })
    now += DAY // bỏ một ngày
    expect(wallet.view(account).checkin).toEqual({ step: 0, done: false })
    expect(claim()).toBe(CHECKIN_XU[0])
    expect(wallet.view(account).checkin).toEqual({ step: 0, done: true })
    audit(wallet, account)
  })

  it('vòng quay: tỉ lệ cộng đủ 100, mỗi ô trúng đúng tỉ lệ đã ghi, một lượt mỗi ngày', async () => {
    expect(sum(WHEEL.map(({ percent }) => percent))).toBe(100)
    const { wallet, account } = await create()
    const hits = new Map<number, number>()
    for (let roll = 0; roll < 100; roll++) {
      wallet.spin(account, () => roll)
      const xu = wallet.view(account).wheel!
      hits.set(xu, (hits.get(xu) ?? 0) + 1)
      expect(() => wallet.spin(account)).toThrow('đã quay rồi')
      now += DAY
    }
    for (const { xu, percent } of WHEEL) expect(hits.get(xu)).toBe(percent)
  })

  it('nhiệm vụ: đủ tiến độ mới nhận, chỉ một lần, hôm sau tính lại', async () => {
    const { wallet, account } = await create()
    while (missionsOf(dayOf(now))[0]!.id !== 'choi-3') now += DAY
    const play = (key: string, played = true) => wallet.finishRound(round(key), [{ account, change: 0, won: false, played }])
    play('1'); play('2'); play('bot đánh thay', false)
    expect(() => wallet.claimMission(account, 'choi-3')).toThrow('chưa xong')
    play('3'); play('4')
    expect(wallet.view(account).missions[0]).toMatchObject({ progress: 3, count: 3, done: false })
    wallet.claimMission(account, 'choi-3')
    expect(wallet.balance(account)).toBe(START_XU + 300)
    expect(() => wallet.claimMission(account, 'choi-3')).toThrow('đã nhận')
    now += DAY
    expect(() => wallet.claimMission(account, 'choi-3')).toThrow('không còn')
    expect(wallet.view(account).missions.every(({ progress }) => progress === 0)).toBe(true)
    audit(wallet, account)
  })

  it('cứu trợ: chỉ khi dưới 500, không giới hạn số lần', async () => {
    const { wallet, account } = await create()
    expect(() => wallet.relieve(account)).toThrow('dưới 500')
    for (let i = 0; i < 5; i++) {
      const xu = wallet.balance(account)
      wallet.finishRound(round(`thua ${i}`, { coins: true, bots: false }), [{ account, change: 499 - xu, won: false, played: true }])
      wallet.relieve(account)
      expect(wallet.balance(account)).toBe(1000)
    }
    audit(wallet, account)
  })
})

describe('ghi ván', () => {
  it('thắng bàn có bot được 50 xu, không giới hạn; bàn không bot thì không có', async () => {
    const { wallet, account } = await create()
    const win = [{ account, change: 0, won: true, played: true }]
    for (let i = 0; i < 25; i++) expect(wallet.finishRound(round(`${i}`), win)).toEqual([50])
    expect(wallet.finishRound(round('người', { bots: false }), win)).toEqual([0])
    expect(wallet.finishRound(round('thay'), [{ ...win[0]!, played: false }])).toEqual([0])
    expect(wallet.balance(account)).toBe(START_XU + 25 * 50)
  })

  it('một ván không ghi hai lần, và lỗi giữa chừng thì không ai mất xu', async () => {
    const { wallet, account } = await create()
    const other = await wallet.register('ti', 'matkhau')
    const coin = (key: string) => round(key, { coins: true, bots: false })
    const change = (a: number) => [
      { account, change: a, won: a > 0, played: true },
      { account: other, change: -a, won: a < 0, played: true },
    ]
    wallet.finishRound(coin('1'), change(500))
    expect(() => wallet.finishRound(coin('1'), change(500))).toThrow()
    expect(() => wallet.finishRound(coin('2'), change(START_XU))).toThrow() // người kia không đủ xu
    expect(wallet.balance(account)).toBe(START_XU + 500)
    expect(wallet.balance(other)).toBe(START_XU - 500)
    audit(wallet, account)
    audit(wallet, other)
  })
})

describe('chia xu cuối ván', () => {
  const rich = Array<number>(10).fill(10_000)
  it('game tính ván: mỗi người thua trả một mức cho người thắng, hòa thì thôi', () => {
    expect(settleXu('uno', [0, 1, 0, 0], rich, 100)).toEqual([-100, 300, -100, -100])
    expect(settleXu('caro', [1, 0], rich, 500)).toEqual([500, -500])
    expect(settleXu('oanquan', [0, 0], rich, 500)).toEqual([0, 0])
  })
  it('Tiến lên: theo điểm, tiền thối về tay người nhất', () => {
    expect(settleXu('tienlen', [2, 1, -1, -2], rich, 50)).toEqual([100, 50, -50, -100])
    expect(settleXu('tienlen', [2, 1, -1, -5], rich, 50)).toEqual([250, 50, -50, -250])
  })
  it('game tự cược: giữ nguyên số đã cược', () => {
    // Người nhất bị chặt nên ít điểm hơn người nhì, vẫn là người hưởng tiền thối.
    expect(settleXu('tienlen', [0, 3, -1, -5], rich, 50, 0)).toEqual([150, 150, -50, -250])
    expect(settleXu('xidach', [-60, 100, -40], rich, 500)).toEqual([-60, 100, -40])
  })
  it('không ai mất quá số đang có, người thắng chia phần thu được', () => {
    expect(settleXu('uno', [1, 0, 0], [0, 30, 500], 500)).toEqual([530, -30, -500])
    expect(settleXu('baucua', [-15000, 9000, 6000], [1000, 3000, 2000], 50)).toEqual([-1000, 600, 400])
    expect(settleXu('xidach', [-300, 200, 100], [90, 10, 10], 50)).toEqual([-90, 60, 30])
  })
  it('luôn cộng bằng 0 và không âm ví', () => {
    let seed = 7
    const random = (max: number) => (seed = (seed * 48271) % 2147483647) % max
    for (let i = 0; i < 5000; i++) {
      const game = GAME_IDS[random(GAME_IDS.length)]!
      const n = 2 + random(6)
      const scores = Array.from({ length: n }, () => random(400) - 200)
      if (isBetGame(game)) scores[0]! -= sum(scores)
      const bank = Array.from({ length: n }, () => random(500))
      const result = settleXu(game, scores, bank, 50)
      expect(sum(result)).toBe(0)
      expect(result.every((change, seat) => Number.isInteger(change) && bank[seat]! + change >= 0)).toBe(true)
    }
  })
})
