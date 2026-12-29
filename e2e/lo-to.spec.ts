import { expect, test } from '@playwright/test'
import { addBots, createRoom, openDetails, outside, pickGame, roomTab, start } from './helpers'

test('Lô tô: tự dò từng số, tải lại trang vẫn còn dấu', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'Lô tô')
  await roomTab(page, 1)
  await page.getByLabel(/Kêu số nhanh/).check()
  await addBots(page, 1)
  await start(page)
  await expect(page.locator('.number')).toHaveCount(45)
  await page.waitForTimeout(500)
  expect(await outside(page)).toEqual([])
  // Đồng hồ đếm ngược tới số kế tiếp.
  await expect(page.locator('.wait')).toHaveText(/^\d+s$/)
  // Tờ dò nằm giữa màn hình theo bề ngang.
  const box = (await page.locator('.ticket').boundingBox())!
  expect(Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(6)
  // Số trên tờ dò phải là chữ tối trên nền sáng.
  const ink = await page.locator('.number').first().evaluate((el) => getComputedStyle(el).color.match(/\d+/g)!.slice(0, 3).map(Number))
  expect(Math.max(...ink)).toBeLessThan(100)

  // Chạm số chưa kêu thì chỉ bị nhắc, không đánh dấu.
  await page.locator('.number').first().click()
  const first = page.locator('.number').first()
  if ((await first.getAttribute('aria-pressed')) === 'false') await expect(page.locator('.hint')).toContainText('chưa kêu')

  const over = page.getByRole('dialog')
  const kinh = page.getByRole('button', { name: /^Kinh/ })
  const called = () => page.locator('.all').textContent().then((text) => Number(/\d+/.exec(text!)![0]))
  let reloaded = false
  while (!(await over.isVisible())) {
    if (await kinh.isEnabled().catch(() => false)) {
      await kinh.click({ timeout: 1000 }).catch(() => {})
      continue
    }
    // Dò như người chơi: nhìn quả bóng và mấy số vừa kêu.
    await page.evaluate(() => {
      const calls = [...document.querySelectorAll('.ball, .recent li')].map((el) => el.textContent)
      document.querySelectorAll<HTMLElement>('.number[aria-pressed=false]').forEach((el) => calls.includes(el.textContent) && el.click())
    })
    const marked = await page.locator('.number.on').count()
    if (!reloaded && marked >= 3) {
      reloaded = true
      await page.screenshot({ path: info.outputPath('lt-do.png') })
      await page.reload()
      await expect(page.locator('.number')).toHaveCount(45)
      expect(await page.locator('.number.on').count()).toBeGreaterThanOrEqual(marked)
      // Màn rộng thấy luôn bảng số đã bốc bên cạnh tờ dò, màn hẹp thì bấm mở.
      const wide = await page.locator('.drawn').isVisible()
      if (!wide) await page.locator('.all').click()
      const listed = await page.locator(wide ? '.drawn .on' : '.grid .on').count()
      expect(listed).toBeGreaterThan(3)
      expect(listed).toBeLessThanOrEqual(await called())
      await page.screenshot({ path: info.outputPath('lt-da-keu.png') })
      if (!wide) await page.getByRole('button', { name: 'Đóng' }).click()
    }
    await page.waitForTimeout(100)
  }
  expect(reloaded).toBe(true)
  await page.waitForTimeout(500)
  await page.screenshot({ path: info.outputPath('lt-ket-qua.png') })
  await expect(over).toContainText(/kinh/)
  await openDetails(page)
  await expect(page.locator('.winning li')).toHaveCount(5)
  await page.getByRole('button', { name: 'Kêu ván mới' }).click()
  await expect(over).toBeHidden()
  await expect(page.locator('.number.on')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Lô tô: máy dò giúp thì chỉ cần hô kinh', async ({ page }, info) => {
  await createRoom(page)
  await pickGame(page, 'Lô tô')
  await roomTab(page, 1)
  await page.getByLabel(/Máy dò số giúp/).check()
  await page.getByLabel(/Kêu số nhanh/).check()
  await addBots(page, 1)
  await start(page)
  await expect.poll(() => page.locator('.number.on').count(), { timeout: 30_000 }).toBeGreaterThan(2)
  await expect(page.locator('.mine.active, [role=dialog]').first()).toBeVisible({ timeout: 60_000 })
  await page.screenshot({ path: info.outputPath('lt-kinh.png') })
  await page.getByRole('button', { name: /^Kinh/ }).click({ timeout: 1000 }).catch(() => {})
  await expect(page.getByRole('dialog')).toContainText(/kinh/, { timeout: 60_000 })
})
