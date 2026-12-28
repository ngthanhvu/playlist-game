import { AVATARS } from '@game/shared'

const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return '' // chế độ riêng tư chặn localStorage: vẫn chơi được, chỉ không nhớ
  }
}
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // như trên
  }
}

/** Khóa ghế: ai có khóa này thì ngồi lại đúng ghế. Không dùng randomUUID vì cần HTTPS. */
function seatKey(): string {
  const saved = read('seat-key')
  if (saved) return saved
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  write('seat-key', key)
  return key
}

function savedAvatar(): number {
  const saved = read('player-avatar')
  return saved && AVATARS[Number(saved)] ? Number(saved) : Math.floor(Math.random() * AVATARS.length)
}

/** Tên, nhân vật và khóa ghế, trình duyệt nhớ cho lần sau. */
export function usePlayer() {
  const name = useState('player-name', () => read('player-name'))
  const key = useState('seat-key', seatKey)
  const avatar = useState('player-avatar', savedAvatar)
  return {
    name,
    key,
    avatar,
    save() {
      write('player-name', name.value)
      write('player-avatar', `${avatar.value}`)
    },
  }
}
