import { expect, test, type Page } from '@playwright/test'
import { addBots, createRoom, dealAgain, playTienLen, start } from './helpers'

test('4 máy chơi trọn ván, tải lại trang vẫn đúng ghế', async ({ browser }, info) => {
  test.skip(info.project.name !== 'may-tinh', 'tự mở đủ cỡ máy, chạy một lần là đủ')
  const device = async (width: number, height: number) =>
    (await browser.newContext({ viewport: { width, height } })).newPage()
  const host = await device(1280, 800)
  const guests = [await device(375, 667), await device(740, 360), await device(820, 1180)]

  const link = await createRoom(host, 'Vũ')
  for (const [i, guest] of guests.entries()) {
    await guest.goto(link) // mở link mời, chưa từng nhập tên
    await guest.getByLabel('Tên của bạn').fill(['An', 'Bình', 'Chi'][i]!)
    await guest.getByRole('button', { name: 'Vào phòng' }).click()
    await expect(guest.getByText('Chờ chủ phòng bắt đầu')).toBeVisible()
  }
  await start(host)

  const pages = [host, ...guests]
  for (const page of pages) await expect(page.locator('.hand button').first()).toBeVisible()
  const cards = (page: Page) =>
    page.locator('.hand button').evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')))
  const all = (await Promise.all(pages.map(cards))).flat()
  if (all.length === 52) expect(new Set(all).size).toBe(52)

  const before = await cards(guests[0]!)
  await guests[0]!.reload()
  await expect(guests[0]!.locator('.hand button').first()).toBeVisible()
  const after = await cards(guests[0]!)
  expect(before).toEqual(expect.arrayContaining(after))

  await Promise.all(pages.map((page) => playTienLen(page)))
  for (const guest of guests) {
    await expect(guest.getByText('Ván mới sau')).toBeVisible()
    await expect(guest.getByRole('button', { name: 'Chia ván mới' })).toHaveCount(0)
  }
  await dealAgain(host)
  for (const page of pages) await expect(page.getByRole('dialog')).toBeHidden()
})

test('phòng có mật khẩu, vào từ sảnh', async ({ browser }, info) => {
  test.skip(info.project.name !== 'dien-thoai-doc', 'không phụ thuộc cỡ màn hình')
  const host = await (await browser.newContext()).newPage()
  await host.goto('/')
  await host.getByLabel('Tên của bạn').fill('Chủ kín')
  await host.getByLabel(/Mật khẩu phòng/).fill('bimat')
  await host.getByRole('button', { name: 'Tạo phòng' }).click()
  await expect(host.getByLabel('Link mời')).toBeVisible()

  const guest = await (await browser.newContext({ viewport: { width: 375, height: 667 } })).newPage()
  await guest.goto('/')
  await guest.getByLabel('Tên của bạn').fill('An')
  await guest.getByRole('tab', { name: 'Tìm phòng' }).click()
  await guest.getByRole('button', { name: /Chủ kín/ }).click()
  await expect(guest.getByRole('heading', { name: 'có mật khẩu' })).toBeVisible()
  await guest.getByLabel('Mật khẩu').fill('sai')
  await guest.getByRole('button', { name: 'Vào phòng' }).click()
  await expect(guest.getByText('Sai mật khẩu')).toBeVisible()
  await guest.getByLabel('Mật khẩu').fill('bimat')
  await guest.getByRole('button', { name: 'Vào phòng' }).click()
  await expect(guest.getByText('Chờ chủ phòng bắt đầu')).toBeVisible()

  // Chủ rời thì người còn lại thành chủ phòng.
  await host.getByRole('link', { name: 'Rời phòng' }).click()
  await expect(guest.getByRole('button', { name: 'Thêm bot' })).toBeVisible()
  await guest.goto('/phong/XXXXX')
  await expect(guest.getByText('Phòng này không còn')).toBeVisible()
})

test('đứt mạng giữa ván thì tự nối lại, không cần tải trang', async ({ page }, info) => {
  test.skip(info.project.name !== 'dien-thoai-doc', 'không phụ thuộc cỡ màn hình')
  const sockets: { close(): void }[] = []
  let blocked = false
  await page.routeWebSocket(/:2567|\/game\//, (ws) => {
    const server = ws.connectToServer()
    const close = () => {
      void server.close({ code: 4500 })
      void ws.close({ code: 4500 })
    }
    sockets.push({ close })
    if (blocked) close()
  })
  await createRoom(page)
  await addBots(page, 3)
  await start(page)
  await expect(page.locator('.hand button').first()).toBeVisible()

  blocked = true
  sockets.forEach((socket) => socket.close())
  await expect(page.getByText('Mất mạng, đang nối lại')).toBeVisible()
  await page.waitForTimeout(1500)
  blocked = false
  await expect(page.getByText('Mất mạng, đang nối lại')).toBeHidden({ timeout: 10_000 })
  await expect(page.locator('.hand button, [role=dialog]').first()).toBeVisible()
  await playTienLen(page)
})
