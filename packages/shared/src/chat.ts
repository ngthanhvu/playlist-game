/** Trò chuyện trong phòng: chữ, sticker và ném đồ vào người khác. Hình vẽ ở `StickerArt.vue` và `ThrowArt.vue`. */
export const MAX_CHAT_LENGTH = 100

export const STICKERS = {
  cuoi: 'Ha ha!', khoc: 'Hu hu', gian: 'Tức ghê', ngau: 'Ngầu!', ha: 'Hả?!', thuong: 'Thương', lau: 'Lâu quá', dinh: 'Đỉnh!',
} as const
export type StickerId = keyof typeof STICKERS
export const STICKER_IDS = Object.keys(STICKERS) as StickerId[]

/** `verb` ghép với tên người bị ném: "Tèo ném dép vào Bưởi". */
export const THROWS = {
  hoa: { name: 'Hoa', verb: 'tặng hoa cho' },
  bia: { name: 'Bia', verb: 'cụng bia với' },
  cachua: { name: 'Cà chua', verb: 'ném cà chua vào' },
  trung: { name: 'Trứng', verb: 'ném trứng vào' },
  dep: { name: 'Dép', verb: 'ném dép vào' },
  nuoc: { name: 'Xô nước', verb: 'tạt nước vào' },
} as const
export type ThrowId = keyof typeof THROWS
export const THROW_IDS = Object.keys(THROWS) as ThrowId[]

/** Client → server; `to` là `id` thành viên. */
export type ChatMessage =
  | { type: 'text'; text: string }
  | { type: 'sticker'; sticker: StickerId }
  | { type: 'throw'; item: ThrowId; to: number }

/** Server → client. Tên đi kèm để người đã rời phòng vẫn còn tên trong lịch sử. */
export type ChatLine = { id: number; from: { id: number; name: string; avatar: number } } & (
  | { type: 'text'; text: string }
  | { type: 'sticker'; sticker: StickerId }
  | { type: 'throw'; item: ThrowId; to: { id: number; name: string } }
)
