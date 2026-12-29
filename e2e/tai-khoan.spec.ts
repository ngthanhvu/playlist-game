import { expect, test, type Browser, type Page } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, roomTab, start } from './helpers'

let people = 0
async function signUp(page: Page) {
  const login = `e2e_${process.pid}_${people++}`.slice(-16)
  await page.goto('/')
  await page.getByRole('button', { name: /Đăng nhập/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Tạo tài khoản' }).check()
  await dialog.getByLabel('Tên đăng nhập').fill(login)
  await dialog.getByLabel('Mật khẩu').fill('matkhau')
  await dialog.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await expect(page.getByRole('link', { name: `Ví xu của ${login}: 10.000 xu` })).toBeVisible()
  return login
}
const newPage = async (browser: Browser, page: Page) =>
  (await browser.newContext({ viewport: page.viewportSize(), baseURL: new URL(page.url()).origin })).newPage()
/** Trang không được cuộn ngang. */
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)

test('ví xu: điểm danh, quay, lịch sử, đăng xuất rồi đăng nhập lại', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const login = await signUp(page)
  await page.getByRole('link', { name: /Ví xu của/ }).click()
  await page.getByRole('button', { name: 'Điểm danh, nhận 500 xu' }).click()
  await expect(page.getByText('10.500 xu')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mai nhận tiếp 700 xu' })).toBeDisabled()

  await page.getByRole('tab', { name: 'Vòng quay' }).click()
  await page.getByRole('button', { name: 'Quay', exact: true }).click()
  await expect(page.getByText(/Hôm nay bạn quay được/)).toBeVisible({ timeout: 20_000 }) // vòng quay chạy hơn 4 giây
  const won = Number((await page.locator('.won b').textContent())!.replace(/\D/g, ''))
  await expect(page.locator('.xu-total')).toHaveText(`${(10_500 + won).toLocaleString('vi-VN')} xu`)
  // Mũi tên chỉ đúng ô đã trúng.
  const pointed = await page.locator('.wheel').evaluate((wheel) => {
    const { top, left, width } = wheel.getBoundingClientRect()
    return [...wheel.querySelectorAll('text')]
      .map((text) => ({ text: text.textContent, box: text.getBoundingClientRect() }))
      .sort((a, b) => Math.hypot(a.box.x + a.box.width / 2 - left - width / 2, a.box.y - top) - Math.hypot(b.box.x + b.box.width / 2 - left - width / 2, b.box.y - top))[0]!.text
  })
  expect(Number(pointed!.replace(/\D/g, ''))).toBe(won)
  await page.getByRole('tab', { name: 'Lịch sử' }).click()
  await expect(page.locator('.history li')).toHaveCount(3)
  expect(await wide(page)).toBeLessThanOrEqual(0)

  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await page.getByRole('button', { name: /Đăng nhập/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Tên đăng nhập').fill(login)
  await dialog.getByLabel('Mật khẩu').fill('sai-roi')
  await dialog.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(dialog.getByRole('alert')).toHaveText('Sai tên đăng nhập hoặc mật khẩu')
  await dialog.getByLabel('Mật khẩu').fill('matkhau')
  await dialog.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByRole('link', { name: new RegExp(`${login}: ${(10_500 + won).toLocaleString('vi-VN')} xu`) })).toBeVisible()
  expect(errors).toEqual([])
})

test('bàn ăn xu: khách đăng nhập ngay ở link mời, thua thì trừ xu', async ({ page, browser }) => {
  await signUp(page)
  const link = await createRoom(page, 'Vũ')
  await pickGame(page, 'Ca rô')
  await page.getByRole('radio', { name: /Ăn xu/ }).click()
  await page.getByRole('radio', { name: '500' }).check()
  await expect(page.getByRole('button', { name: 'Thêm bot' })).toBeHidden()
  await roomTab(page, 0)
  await expect(page.locator('.xu-have')).toHaveText('10.000 xu')
  expect(await wide(page)).toBeLessThanOrEqual(0)

  const friend = await newPage(browser, page)
  await friend.goto(link)
  await friend.getByLabel('Tên của bạn').fill('Bưởi')
  await friend.getByRole('button', { name: 'Vào phòng' }).click()
  await expect(friend.getByRole('heading', { name: /cần đăng nhập/ })).toBeVisible()
  await friend.getByRole('radio', { name: 'Tạo tài khoản' }).check()
  await friend.getByLabel('Tên đăng nhập').fill(`ban_${process.pid}_${people++}`.slice(-16))
  await friend.getByLabel('Mật khẩu').fill('matkhau')
  await friend.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await expect(friend.getByRole('heading', { name: 'Người chơi (2/2)' })).toBeVisible()

  await start(page)
  await expect(page.locator('.corner')).toContainText('cược 500 xu/ván')
  // Dòng này không được đè lên bàn cờ.
  const covered = await page.locator('.cell').evaluateAll((cells) => cells.filter((cell) => {
    const { x, y, width, height } = cell.getBoundingClientRect()
    return !cell.contains(document.elementFromPoint(x + width / 2, y + height / 2))
  }).length)
  expect(covered).toBe(0)
  expect(await outside(page)).toEqual([])
  // Bạn bỏ bàn giữa ván: bot đánh nốt, ván vẫn tính xu.
  await friend.getByRole('link', { name: 'Rời bàn' }).click()
  const result = page.getByRole('dialog')
  const spread = [0, 2, 4, 6, 8, 10, 12, 14].flatMap((column) => [column, column + 30])
  for (let i = 0; i < 200 && !(await result.isVisible()); i++) {
    if (await page.locator('.mine.active').count()) {
      // Đi cách ô nên không bao giờ thành hàng, bot sẽ thắng sau vài nước.
      const cell = page.locator(spread.map((id) => `.cell[data-cell="${id}"][aria-disabled="false"]`).join()).first()
      await cell.click({ timeout: 1000 }).catch(() => {})
      // Trên điện thoại chạm lần đầu chỉ là chọn ô.
      const place = page.getByRole('button', { name: 'Đánh', exact: true })
      if (await place.isVisible()) await place.click({ timeout: 1000 }).catch(() => {})
    }
    await page.waitForTimeout(60)
  }
  await expect(result).toBeVisible()
  await expect(result).toContainText('−500')
  await expect(result).toContainText('9.500 xu')
  await friend.context().close()
})

test('khách trong phòng đăng nhập thì giữ ghế và bật được ăn xu', async ({ page }) => {
  await createRoom(page, 'Vũ')
  await roomTab(page, 1)
  await page.getByRole('radio', { name: /Ăn xu/ }).click()
  await expect(page.getByRole('alert')).toContainText('Chưa đăng nhập nên chưa ăn xu được: Vũ')
  await addBots(page, 1)
  await roomTab(page, 1)
  await page.getByRole('button', { name: 'Đăng nhập để chơi ăn xu' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Tạo tài khoản' }).check()
  await dialog.getByLabel('Tên đăng nhập').fill(`kh_${process.pid}_${people++}`.slice(-16))
  await dialog.getByLabel('Mật khẩu').fill('matkhau')
  await dialog.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await expect(page.getByRole('button', { name: 'Đăng nhập để chơi ăn xu' })).toBeHidden()
  await page.getByRole('radio', { name: /Ăn xu/ }).click()
  await roomTab(page, 0)
  await expect(page.getByRole('heading', { name: 'Người chơi (1/4)' })).toBeVisible() // bot rời bàn
})
