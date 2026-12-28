import { createServer } from 'node:http'
import { defineRoom, defineServer, matchMaker } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { ROOM_NAME, type RoomListing } from '@game/shared'
import { accountRouter } from './account-api'
import { TableRoom } from './table-room'

/**
 * Colyseus báo lỗi vào phòng bằng mã HTTP 520–524, trùng mã riêng của Cloudflare nên Cloudflare thay mất nội dung lỗi.
 * Đổi thành 400; mã thật vẫn nằm trong nội dung, client đọc từ đó.
 */
function createHttpServer() {
  const server = createServer()
  server.on('request', (_req, res) => {
    const writeHead = res.writeHead.bind(res) as (status: number, ...rest: unknown[]) => typeof res
    res.writeHead = ((status: number, ...rest: unknown[]) =>
      writeHead(status >= 520 && status <= 530 ? 400 : status, ...rest)) as typeof res.writeHead
  })
  return server
}

export const createApp = () =>
  defineServer({
    greet: false,
    transport: new WebSocketTransport({ server: createHttpServer(), maxPayload: 4 * 1024, pingInterval: 3000, pingMaxRetries: 2 }),
    rooms: { [ROOM_NAME]: defineRoom(TableRoom) },
    express: (app) => {
      app.get('/health', (_req, res) => {
        res.json({ ok: true })
      })
      app.use('/account', accountRouter())
      app.get('/rooms', async (_req, res) => {
        const rooms = await matchMaker.query({ name: ROOM_NAME })
        // Bản dev gọi từ cổng khác. Danh sách này vốn công khai với ai mở được sảnh.
        res.set('Access-Control-Allow-Origin', '*')
        res.json(
          rooms
            .map((room) => room.metadata as RoomListing | undefined)
            // Phòng không còn ai kết nối thì không có chủ, đừng mời người khác vào.
            .filter((listing) => listing?.host),
        )
      })
    },
  })
