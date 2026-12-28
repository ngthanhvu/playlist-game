import { Client, type Room } from '@colyseus/sdk'
import {
  CLOSE_REMOVED,
  CLOSE_REPLACED,
  JOIN_ERROR,
  ROOM_NAME,
  type ClientMessages,
  type GameId,
  type RoomListing,
  type RoomView,
  type ServerMessages,
} from '@game/shared'

/** Bản dev gọi thẳng game server, bản chạy thật đi qua Caddy ở /game. */
const serverUrl = () =>
  `${location.origin}/game`

export async function fetchRooms(): Promise<RoomListing[]> {
  const response = await fetch(`${serverUrl()}/rooms`)
  if (!response.ok) throw new Error(`Không lấy được danh sách phòng: ${response.status}`)
  return response.json()
}

/** Phòng vừa tạo, chuyển từ sảnh sang trang phòng mà không phải kết nối lại. */
let created: Room | null = null

export async function createRoom(password: string, game: GameId): Promise<string> {
  const { name, key, avatar } = usePlayer()
  created = await new Client(serverUrl()).create(ROOM_NAME, { name: name.value, key: key.value, avatar: avatar.value, password })
  created.send('config', { game } satisfies ClientMessages['config'])
  return created.roomId
}

/** connecting: lần đầu; reconnecting: đang tự nối lại; password: chờ nhập mật khẩu; account: chờ đăng nhập; closed: dừng hẳn. */
type Status = 'connecting' | 'joined' | 'reconnecting' | 'password' | 'account' | 'closed'

const RETRY_MS = [500, 1000, 2000, 4000]
const GIVE_UP_MS = 5 * 60_000

export function useRoom(code: string) {
  const { name, key, avatar } = usePlayer()
  const view = shallowRef<RoomView | null>(null)
  const status = ref<Status>('connecting')
  /** Lý do dừng hẳn, hoặc lỗi mật khẩu. */
  const reason = ref('')
  /** Thông báo ngắn khi server từ chối một yêu cầu. */
  const notice = ref('')
  let room: Room | null = null
  let password = ''
  let left = false
  let lostAt = 0
  let attempts = 0
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let noticeTimer: ReturnType<typeof setTimeout> | undefined

  function attach(joined: Room) {
    room = joined
    // Tự nối lại bằng khóa ghế, để tải lại trang và rớt mạng đi chung một đường.
    joined.reconnection.enabled = false
    joined.onMessage('room', (message: ServerMessages['room']) => {
      view.value = message
      status.value = 'joined'
      attempts = 0
    })
    joined.onMessage('rejected', ({ message }: ServerMessages['rejected']) => {
      notice.value = message
      clearTimeout(noticeTimer)
      noticeTimer = setTimeout(() => (notice.value = ''), 3500)
    })
    joined.onLeave((closeCode) => {
      if (left || room !== joined) return
      room = null
      if (closeCode === CLOSE_REPLACED) stop('Bạn đã mở phòng này ở một tab hoặc máy khác.')
      else if (closeCode === CLOSE_REMOVED) stop('Chủ phòng đã mời bạn ra.')
      else {
        lostAt = Date.now()
        status.value = 'reconnecting'
        void connect()
      }
    })
    joined.send('ready')
  }

  function stop(why: string) {
    reason.value = why
    status.value = 'closed'
  }

  async function connect() {
    clearTimeout(retryTimer)
    try {
      const joined = await new Client(serverUrl()).joinById(code, {
        name: name.value, key: key.value, avatar: avatar.value, password,
      })
      if (left) void joined.leave()
      else attach(joined)
    } catch (error) {
      if (left) return
      const { code: errorCode, message } = error as { code?: number; message?: string }
      if (errorCode === JOIN_ERROR.password) {
        reason.value = password ? 'Sai mật khẩu, thử lại nhé.' : ''
        status.value = 'password'
      } else if (errorCode === JOIN_ERROR.account) {
        reason.value = `${message}.`
        status.value = 'account'
      } else if (errorCode === JOIN_ERROR.full || errorCode === JOIN_ERROR.invalid) stop(`${message}.`)
      else if (message?.includes('not found')) stop('Phòng này không còn, hoặc mã phòng chưa đúng.')
      else if (lostAt && Date.now() - lostAt > GIVE_UP_MS) stop('Không nối lại được với phòng.')
      else {
        lostAt ||= Date.now()
        status.value = 'reconnecting'
        retryTimer = setTimeout(connect, RETRY_MS[Math.min(attempts++, RETRY_MS.length - 1)])
      }
    }
  }

  /** Mở lại màn hình hoặc có mạng lại thì thử ngay, không chờ hết nhịp. */
  const wake = () => {
    if (status.value === 'reconnecting' && !room && document.visibilityState === 'visible') {
      attempts = 0
      clearTimeout(retryTimer)
      retryTimer = setTimeout(connect, 100)
    }
  }

  onMounted(() => {
    addEventListener('online', wake)
    document.addEventListener('visibilitychange', wake)
  })
  onBeforeUnmount(() => {
    left = true
    clearTimeout(retryTimer)
    clearTimeout(noticeTimer)
    removeEventListener('online', wake)
    document.removeEventListener('visibilitychange', wake)
    void room?.leave()
  })

  return {
    view,
    status,
    reason,
    notice,
    join(withPassword = '') {
      password = withPassword
      status.value = 'connecting'
      const handed = created
      created = null
      if (handed?.roomId === code) attach(handed)
      else void connect()
    },
    /** Vừa đăng nhập xong: nối lại cho server biết tài khoản, vẫn giữ ghế. */
    async rejoin() {
      const old = room
      room = null
      await connect()
      void old?.leave()
    },
    send<K extends keyof ClientMessages>(type: K, message?: ClientMessages[K]) {
      room?.send(type, message)
    },
  }
}
