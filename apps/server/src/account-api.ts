import express, { type NextFunction, type Request, type Response } from 'express'
import { z } from 'zod'
import { LOGIN_PATTERN, MAX_ACCOUNT_PASSWORD, MIN_ACCOUNT_PASSWORD } from '@game/shared'
import { WalletError, wallet } from './wallet'

const COOKIE = 'hoi-lang'
/** Sai mật khẩu chừng này lần trong 15 phút thì tạm khóa đăng nhập tên đó. */
const MAX_FAILURES = 10
const WINDOW_MS = 15 * 60_000
/** Số tài khoản mới tối đa của cả trang trong 15 phút, để không ai tạo hàng loạt. */
const MAX_REGISTERS = Number(process.env.MAX_REGISTERS ?? 30)
/** Băm mật khẩu tốn CPU, nên chỉ làm chừng này việc cùng lúc. */
const MAX_HASHING = 6

const credentials = z.object({
  login: z.string().trim().transform((login) => login.normalize('NFC')).refine((login) => LOGIN_PATTERN.test(login), {
    error: 'Tên đăng nhập dài 3–16 ký tự, chỉ gồm chữ, số, dấu chấm và gạch dưới',
  }),
  password: z
    .string()
    .min(MIN_ACCOUNT_PASSWORD, `Mật khẩu cần ít nhất ${MIN_ACCOUNT_PASSWORD} ký tự`)
    .max(MAX_ACCOUNT_PASSWORD, 'Mật khẩu dài quá'),
})

function tokenOf(cookies: string | null | undefined): string | null {
  const found = (cookies ?? '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))
  return found ? found.slice(COOKIE.length + 1) : null
}
/** Tài khoản của yêu cầu này, null là khách. */
export function accountFromCookies(cookies: string | null | undefined): number | null {
  const token = tokenOf(cookies)
  return token ? wallet.accountOf(token) : null
}

/** Đếm số lần trong một khoảng thời gian. */
class Counter {
  private counts = new Map<string, { count: number; until: number }>()
  of(key: string) {
    const entry = this.counts.get(key)
    return entry && entry.until > Date.now() ? entry.count : 0
  }
  add(key: string) {
    const now = Date.now()
    for (const [old, { until }] of this.counts) if (until <= now) this.counts.delete(old)
    const entry = this.counts.get(key)
    if (entry) entry.count++
    else this.counts.set(key, { count: 1, until: now + WINDOW_MS })
  }
  clear(key: string) {
    this.counts.delete(key)
  }
}
const failures = new Counter()
const registers = new Counter()

let hashing = 0
async function limited<T>(work: () => Promise<T>): Promise<T> {
  if (hashing >= MAX_HASHING) throw new WalletError('Máy chủ đang bận, thử lại sau vài giây', 429)
  hashing++
  try {
    return await work()
  } finally {
    hashing--
  }
}

export function accountRouter() {
  const router = express.Router()
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    next()
  })
  // Chỉ nhận JSON: trang lạ không gửi JSON kèm cookie sang đây được.
  router.use(express.json({ limit: '2kb' }))

  const me = (req: Request) => {
    const account = accountFromCookies(req.headers.cookie)
    if (account === null) throw new WalletError('Bạn cần đăng nhập', 401)
    return account
  }
  const signIn = (req: Request, res: Response, account: number) => {
    const { token, maxAgeMs } = wallet.openSession(account)
    res.cookie(COOKIE, token, {
      httpOnly: true, sameSite: 'lax', path: '/', maxAge: maxAgeMs,
      // Trình duyệt tự gửi Origin nên biết chắc người chơi đang mở bằng HTTPS hay không, dù qua mấy lớp proxy.
      secure: req.headers.origin?.startsWith('https://') ?? false,
    })
    res.json(wallet.view(account))
  }

  router.get('/', (req, res) => {
    const account = accountFromCookies(req.headers.cookie)
    res.json(account === null ? null : wallet.view(account))
  })
  router.get('/history', (req, res) => {
    const { before } = z.object({ before: z.coerce.number().int().positive().optional() }).parse(req.query)
    res.json(wallet.history(me(req), before))
  })

  router.post('/register', async (req, res) => {
    const { login, password } = credentials.parse(req.body)
    if (registers.of('') >= MAX_REGISTERS) throw new WalletError('Nhiều người đang đăng ký quá, thử lại sau 15 phút', 429)
    const account = await limited(() => wallet.register(login, password))
    registers.add('')
    signIn(req, res, account)
  })
  router.post('/login', async (req, res) => {
    const { login, password } = z.object({ login: z.string().trim().max(64), password: z.string().max(MAX_ACCOUNT_PASSWORD) }).parse(req.body)
    const key = login.normalize('NFC').toLocaleLowerCase('vi')
    if (failures.of(key) >= MAX_FAILURES) throw new WalletError('Sai mật khẩu nhiều lần quá, thử lại sau 15 phút', 429)
    failures.add(key) // tính trước khi băm, để gửi dồn cùng lúc cũng không vượt được
    const account = await limited(() => wallet.check(login, password))
    if (account === null) throw new WalletError('Sai tên đăng nhập hoặc mật khẩu', 401)
    failures.clear(key)
    signIn(req, res, account)
  })
  router.post('/logout', (req, res) => {
    const token = tokenOf(req.headers.cookie)
    if (token) wallet.closeSession(token)
    res.clearCookie(COOKIE, { path: '/' })
    res.json(null)
  })

  const action = (path: string, run: (account: number, body: unknown) => void) =>
    router.post(path, (req, res) => {
      const account = me(req)
      run(account, req.body)
      res.json(wallet.view(account))
    })
  action('/checkin', (account) => wallet.checkIn(account))
  action('/wheel', (account) => wallet.spin(account))
  action('/relief', (account) => wallet.relieve(account))
  action('/mission', (account, body) => wallet.claimMission(account, z.object({ id: z.string().max(40) }).parse(body).id))

  router.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof WalletError) res.status(error.status).json({ message: error.message })
    else if (error instanceof z.ZodError) res.status(400).json({ message: error.issues[0]?.message ?? 'Yêu cầu không hợp lệ' })
    else {
      const status = (error as { status?: number }).status
      if (!status || status >= 500) console.error('Lỗi tài khoản', error)
      res.status(status ?? 500).json({ message: 'Có lỗi ở máy chủ, thử lại nhé' })
    }
  })
  return router
}
