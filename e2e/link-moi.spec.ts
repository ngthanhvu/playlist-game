import { expect, test } from '@playwright/test'
import { createRoom } from './helpers'

test('link mời có thẻ xem trước cho Messenger, Zalo', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'may-tinh', 'chỉ đọc HTML, chạy một lần là đủ')
  const link = await createRoom(page)
  // Các app đó chỉ đọc HTML, không chạy JavaScript.
  const html = await (await request.get(link)).text()
  const tag = (name: string) => new RegExp(`<meta property="og:${name}" content="([^"]+)"`).exec(html)?.[1] ?? ''
  expect(tag('title')).toMatch(/rủ/)
  expect(tag('description')).toContain(link.slice(-5))
  expect(tag('url')).toBe(link)
  const image = await request.get(tag('image'))
  expect(image.headers()['content-type']).toBe('image/jpeg')
})
