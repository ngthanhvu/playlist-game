import type { AccountView, LedgerEntry } from '@game/shared'

export const formatXu = (xu: number) => xu.toLocaleString('vi-VN')

async function call<T>(path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/game/account${path}`, body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
  } catch {
    throw new Error('Không kết nối được máy chủ, thử lại nhé')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.message ?? 'Máy chủ đang bận, thử lại nhé')
  return data
}

/** Tài khoản đang đăng nhập: undefined là chưa biết, null là khách. */
export function useAccount() {
  const account = useState<AccountView | null | undefined>('account', () => undefined)
  return {
    account,
    /** Số quà đang chờ nhận. */
    gifts: computed(() => {
      const mine = account.value
      if (!mine) return 0
      const missions = mine.missions.filter(({ done, progress, count }) => !done && progress >= count).length
      return missions + Number(!mine.checkin.done) + Number(mine.wheel === null) + Number(mine.relief)
    }),
    async refresh() {
      account.value = await call<AccountView | null>('')
    },
    async enter(mode: 'login' | 'register', login: string, password: string) {
      account.value = await call<AccountView>(`/${mode}`, { login, password })
    },
    async logout() {
      account.value = await call<null>('/logout', {})
    },
    /** Trả về ví mới mà chưa hiện ra, để hiệu ứng chạy xong đã. */
    claim: (path: 'checkin' | 'wheel' | 'relief' | 'mission', body: object = {}) => call<AccountView>(`/${path}`, body),
    history: (before?: number) => call<LedgerEntry[]>(`/history${before ? `?before=${before}` : ''}`),
  }
}
