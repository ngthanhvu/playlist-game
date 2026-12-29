import { expect, test, type Page } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, start } from './helpers'

const openChat = (page: Page) => page.locator('.chat-button').first().click()
const box = (page: Page) => page.getByLabel('Nhắn cả bàn')
const log = (page: Page) => page.getByRole('log')

test('nhắn tin, sticker và ném đồ giữa hai người, từ phòng chờ vào bàn chơi', async ({ page, browser }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const link = await createRoom(page)
  const other = await (await browser.newContext({ viewport: page.viewportSize()! })).newPage()
  await other.goto(link)
  await other.getByLabel('Tên của bạn').fill('Lan')
  await other.getByRole('button', { name: 'Vào phòng' }).click()
  await expect(other.getByLabel('Link mời')).toBeVisible()

  // Phòng chờ: chữ tới nơi, có số câu chưa đọc, mã HTML chỉ là chữ.
  await openChat(page)
  await box(page).fill('Chào <b>Lan</b>')
  await box(page).press('Enter')
  await expect(log(page).getByText('Chào <b>Lan</b>')).toBeVisible()
  await expect(other.getByRole('button', { name: 'Trò chuyện, 1 câu mới' })).toBeVisible()
  await expect(other.locator('.bubble')).toContainText('Chào <b>Lan</b>')
  await openChat(other)
  await expect(log(other).getByText('Chào <b>Lan</b>')).toBeVisible()
  await page.screenshot({ path: info.outputPath('phong-cho.png') })
  await other.getByRole('button', { name: 'Đóng trò chuyện' }).click()
  await page.getByRole('button', { name: 'Đóng trò chuyện' }).click()

  await addBots(page, 2)
  await start(page)
  await expect(page.locator('.hand button').first()).toBeVisible()
  await page.waitForTimeout(900)

  // Gõ phím tắt của bàn chơi trong ô chat thì chỉ là chữ, không đánh bài.
  await openChat(page)
  const cards = await page.locator('.hand button').count()
  await box(page).pressSequentially('bbb')
  await box(page).press('Enter')
  await expect(log(page).getByText('bbb')).toBeVisible()
  expect(await page.locator('.hand button').count()).toBe(cards)
  await page.screenshot({ path: info.outputPath('khung-chat.png') })
  const panel = (await page.locator('aside').boundingBox())!
  const size = page.viewportSize()!
  expect(panel.x >= 0 && panel.y >= 0 && panel.x + panel.width <= size.width && panel.y + panel.height <= size.height).toBe(true)

  // Sticker hiện trên ghế người gửi.
  await page.getByRole('button', { name: 'Gửi sticker Ha ha!' }).click()
  await expect(other.locator('.bubble .sticker')).toBeVisible()
  await other.waitForTimeout(450)
  await other.screenshot({ path: info.outputPath('sticker.png') })

  // Chạm vào ghế để ném dép.
  if (await page.locator('aside').isVisible()) await page.getByRole('button', { name: 'Đóng trò chuyện' }).click()
  await page.getByRole('button', { name: 'Ném đồ vào Lan' }).click()
  await page.screenshot({ path: info.outputPath('chon-do.png') })
  await page.getByRole('button', { name: 'Dép' }).click()
  await expect(other.locator('.flight.hit')).toBeVisible()
  await other.waitForTimeout(200)
  await other.screenshot({ path: info.outputPath('trung-dep.png') })
  await openChat(other)
  await expect(log(other).getByText('Vũ ném dép vào bạn')).toBeVisible()

  // Tải lại trang vẫn còn lịch sử, nhưng không diễn lại.
  await other.reload()
  await expect(other.locator('.hand button').first()).toBeVisible()
  await expect(other.locator('.bubble, .flight')).toHaveCount(0)
  await openChat(other)
  await expect(log(other).getByText('Chào <b>Lan</b>')).toBeVisible()
  expect(errors).toEqual([])
})

test('đang hiện kết quả vẫn mở được khung chat', async ({ page }, info) => {
  await createRoom(page)
  await pickGame(page, 'Poker')
  await addBots(page, 1)
  await start(page)
  await expect(page.locator('.hand, .mine').first()).toBeVisible()
  const dialog = page.getByRole('dialog')
  while (!(await dialog.isVisible())) await page.getByRole('button', { name: /^Bỏ bài/ }).click({ timeout: 300 }).catch(() => {})
  await page.getByRole('button', { name: 'Trò chuyện' }).click()
  await page.getByRole('button', { name: 'Ván nữa đi!' }).click()
  await expect(page.locator('.bubble')).toContainText('Ván nữa đi!')
  await page.waitForTimeout(400)
  await page.screenshot({ path: info.outputPath('ket-qua.png') })
  await expect(dialog.getByRole('button', { name: 'Chia ván mới' })).toBeInViewport({ ratio: 1 })
})

test('nút chat không đè lên gì ở mọi bàn', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [game, bots] of [['Tiến lên', 3], ['Ca rô', 1], ['Ô ăn quan', 1], ['UNO', 9]] as const) {
    await createRoom(page)
    await pickGame(page, game)
    await addBots(page, bots)
    await start(page)
    await expect(page.locator('.center')).toBeVisible()
    await page.screenshot({ path: info.outputPath(`${game}.png`) })
    expect(await outside(page), game).toEqual([])
  }
})
