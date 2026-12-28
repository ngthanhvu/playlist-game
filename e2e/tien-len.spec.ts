import { expect, test } from '@playwright/test'
import { addBots, createRoom, dealAgain, outside, playRound, playTienLen, start } from './helpers'

test('chơi trọn ván với 3 bot rồi chia ván mới', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto('/')
  await page.getByRole('radio', { name: 'Mèo mướp' }).check({ force: true })
  await page.waitForTimeout(200)
  await page.screenshot({ path: info.outputPath('sanh.png'), fullPage: true })
  await createRoom(page)
  await addBots(page, 3)
  await page.screenshot({ path: info.outputPath('phong-cho.png'), fullPage: true })
  await start(page)
  await playTienLen(page, () => page.screenshot({ path: info.outputPath('ban-choi.png') }))

  await page.screenshot({ path: info.outputPath('ket-qua.png') })
  const dialog = page.getByRole('dialog')
  const nextRound = dialog.getByRole('button', { name: 'Chia ván mới' })
  await expect(nextRound).toBeInViewport({ ratio: 1 })
  await dealAgain(page)
  expect(errors).toEqual([])
})

test('mọi thứ nằm gọn trong màn hình', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const bots of [1, 2, 3]) {
    await createRoom(page)
    await addBots(page, bots)
    await start(page)
    await expect(page.locator('.hand button').first()).toBeVisible()
    expect(await outside(page)).toEqual([])
    // Ba nút cùng một hàng, dù câu nhắc dài tới đâu.
    for (const hint of [null, 'Tới lượt bạn. Đánh bộ có 10♠']) {
      if (hint) await page.locator('.hint [role=status]').evaluate((el, text) => (el.textContent = text), hint)
      const rows = await page.locator('.actions .btn').evaluateAll((all) => new Set(all.map((el) => el.getBoundingClientRect().top)).size)
      expect(rows).toBe(1)
      // Tên và điểm của mình không bị câu nhắc ép mất.
      expect(await page.locator('.me .who').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
      expect(await outside(page)).toEqual([])
    }
    // Tay bài nằm sát mép dưới, không chừa khoảng trống thừa.
    const gap = await page.locator('.hand').evaluate((el) => innerHeight - el.getBoundingClientRect().bottom)
    expect(gap).toBeLessThan(40)
  }
})

test('bấm Gợi ý và Đánh tới hết ván', async ({ page }, info) => {
  await createRoom(page)
  await addBots(page, 3)
  await start(page)
  // Tới trắng thì ván xong ngay khi chia, chưa ai kịp đánh: chia lại.
  const whiteWin = page.getByRole('dialog').filter({ hasText: 'Tới trắng' })
  await page.locator('.mine.active, [role=dialog]').first().waitFor()
  if (await whiteWin.isVisible()) await dealAgain(page)
  const suggest = page.getByRole('button', { name: 'Gợi ý' })
  const up = page.locator('.hand button[aria-pressed=true]')
  const names = () => up.evaluateAll((cards) => cards.map((card) => card.ariaLabel).join(' '))
  let plays = 0
  let changed = false
  await playRound(page, async () => {
    if (plays === 0) await page.waitForTimeout(700)
    if (!(await suggest.isEnabled())) {
      await page.getByRole('button', { name: 'Bỏ lượt' }).click({ timeout: 1500 }).catch(() => {})
      return
    }
    const before = await page.locator('.hand button').count()
    await suggest.click({ timeout: 1500 }).catch(() => {})
    const first = await names()
    if (plays++ === 0) {
      expect(first).not.toBe('')
      await page.waitForTimeout(250)
      await page.screenshot({ path: info.outputPath('goi-y.png') })
      expect(await outside(page)).toEqual([])
      const raised = Math.min(...await up.evaluateAll((cards) => cards.map((card) => card.getBoundingClientRect().top)))
      const buttons = Math.max(...await page.locator('.actions .btn').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().bottom)))
      expect(raised).toBeGreaterThan(buttons)
    }
    // Bấm nữa thì đổi sang bộ khác, nếu có.
    await suggest.click({ timeout: 1500 }).catch(() => {})
    const second = await names()
    if (first && second && first !== second) changed = true
    if (await page.locator('.hand .off').count()) await page.screenshot({ path: info.outputPath('de-bai.png') })
    // Gợi ý nào cũng đánh được ngay.
    await page.getByRole('button', { name: /^Đánh/ }).click({ timeout: 1500 }).catch(() => {})
    // Ngoại lệ duy nhất: vừa hết giờ hoặc hết ván đúng lúc bấm.
    await expect.poll(async () => (await page.locator('.hand button').count()) < before).toBe(true)
  })
  expect(plays).toBeGreaterThan(0)
  expect(changed).toBe(true)
})
