import { gameInfo, type RoomListing } from '@game/shared'

/** Game server, gọi thẳng trong mạng nội bộ. Bản Docker đặt trong docker-compose.yml. */
const GAME_SERVER = process.env.GAME_SERVER ?? 'http://127.0.0.1:2567'

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Phòng của link mời; không tìm thấy hay server bận thì thôi, trang vẫn phải mở được. */
async function findRoom(code: string): Promise<RoomListing | undefined> {
  try {
    const response = await fetch(`${GAME_SERVER}/rooms`, { signal: AbortSignal.timeout(1000) })
    return ((await response.json()) as RoomListing[]).find((room) => room.code === code)
  } catch {
    return undefined
  }
}

/**
 * Thẻ xem trước khi gửi link qua Messenger, Zalo... Các app đó không chạy JavaScript nên thẻ phải có sẵn trong HTML,
 * không đặt trong component được vì trang chỉ dựng ở trình duyệt.
 */
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('render:html', async (html, { event }) => {
    const { pathname } = new URL(event.path, 'http://localhost')
    const code = /^\/phong\/([a-z0-9]{5})\/?$/i.exec(pathname)?.[1]?.toUpperCase()
    const room = code ? await findRoom(code) : undefined

    let title = 'Hội Làng: chơi bài, chơi cờ với bạn bè'
    let description = 'Tiến lên, UNO, Bầu cua, Lô tô, Poker, Ca rô… Mở link là chơi, không cần cài gì.'
    if (code) {
      title = room ? `${room.host} rủ bạn chơi ${gameInfo(room.game).name}` : 'Bạn được rủ vào Hội Làng'
      description = `Phòng ${code}${room?.locked ? ', có mật khẩu' : ''}. Bấm vào là chơi, không cần cài gì.`
    }

    // Cloudflare và Caddy nói chuyện với nhau bằng HTTP, nên tên miền thật thì luôn ghi HTTPS.
    const host = event.node.req.headers.host ?? 'localhost'
    const origin = `${/^(localhost|[\d.]+|\[.*\])(:\d+)?$/.test(host) ? 'http' : 'https'}://${host}`
    const tags: Record<string, string> = {
      'og:type': 'website',
      'og:site_name': 'Hội Làng',
      'og:locale': 'vi_VN',
      'og:title': title,
      'og:description': description,
      'og:url': origin + pathname,
      'og:image': `${origin}/moi-choi.jpg`,
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': 'Đêm hội làng với đèn lồng và đình làng',
    }
    html.head.push(
      `<meta name="description" content="${escape(description)}">`,
      '<meta name="twitter:card" content="summary_large_image">',
      ...Object.entries(tags).map(([property, content]) => `<meta property="${property}" content="${escape(content)}">`),
    )
  })
})
