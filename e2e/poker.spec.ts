import { expect, test } from '@playwright/test'
import { addBots, createRoom, openDetails, outside, pickGame, playRound, start } from './helpers'

test('Poker: 3 ván với bot, có tố và tất tay', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'Poker')
  await addBots(page, 3)
  await start(page)

  const press = (name: RegExp) => page.locator('.actions').getByRole('button', { name }).click({ timeout: 1500 }).catch(() => {})
  let raised = false
  const stats = page.getByRole('button', { name: 'Dự đoán và lịch sử' })
  await stats.click()
  await expect(page.getByText(/10.000 lần chia thử|mọi tổ hợp/)).toBeVisible()
  await page.screenshot({ path: info.outputPath('pk-odds.png') })
  await page.keyboard.press('Escape')
  for (let round = 1; round <= 3; round++) {
    await playRound(page, async () => {
      if (round === 3) {
        // Ván cuối tất tay để chắc chắn đi qua so bài và chia pot.
        const raise = page.getByRole('button', { name: /^Tố/ })
        if (await raise.isEnabled().catch(() => false)) {
          await press(/^Tố/)
          await press(/^Tất tay/)
          return press(/^Tất tay \d+ bỏ thêm \d+$/)
        }
      } else if (!raised && (await page.getByRole('button', { name: /^Tố/ }).isEnabled().catch(() => false))) {
        await page.waitForTimeout(400)
        await page.screenshot({ path: info.outputPath('pk-choi.png') })
        await press(/^Tố/)
        await press(/^Lớn \d+$/)
        await page.screenshot({ path: info.outputPath('pk-to.png') })
        expect(await outside(page)).toEqual([])
        await press(/^(Tố lên|Tất tay) \d+ bỏ thêm \d+$/)
        raised = true
        return
      }
      await press(/^(Xem|Theo)/)
    })
    // Tổng chip trên bảng điểm luôn là 4.000, tổng thắng thua bằng 0.
    const numbers = (selector: string) =>
      page.locator(`[role=dialog] ${selector}`).evaluateAll((all) =>
        all.map((el) => Number(el.textContent!.replace('−', '-').replace(/[^\d-]/g, ''))))
    const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
    expect(sum(await numbers('.score'))).toBe(0)
    await openDetails(page)
    expect(sum(await numbers('.score'))).toBe(0)
    expect(sum(await numbers('.total')) % 1000).toBe(0)
    await page.screenshot({ path: info.outputPath(`pk-ket-qua-${round}.png`) })
    await expect(page.getByRole('button', { name: 'Chia ván mới' })).toBeInViewport({ ratio: 1 })
    if (round < 3) {
      await page.getByRole('button', { name: 'Chia ván mới' }).click()
      // Chờ bảng của ván cũ đóng, không thì tưởng nhầm ván mới đã xong.
      await expect(page.getByRole('dialog')).toBeHidden()
      await stats.click()
      await page.getByRole('button', { name: 'Lịch sử', exact: true }).click()
      await expect(page.locator('.stats article')).toHaveCount(round)
      await page.keyboard.press('Escape')
      if (round === 2 && info.project.name === 'may-tinh') {
        await page.setViewportSize({ width: 1920, height: 912 })
        await expect(page.locator('aside.stats article')).toHaveCount(2)
        await expect(page.locator('aside.stats article .history-cards > div:first-child .mini')).toHaveCount(4)
        await page.screenshot({ path: info.outputPath('pk-history.png') })
        await page.setViewportSize({ width: 1280, height: 800 })
      }
    }
  }
  expect(raised).toBe(true)
  expect(errors).toEqual([])
})

test('Poker: bàn 9 người vẫn nằm gọn', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await createRoom(page)
  await pickGame(page, 'Poker')
  await addBots(page, 8)
  await start(page)
  await expect(page.locator('.own .card').first()).toBeVisible()
  await expect(page.locator('.mine.active, [role=dialog]').first()).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: info.outputPath('pk-9.png') })
  if (await page.getByRole('dialog').isVisible()) return
  expect(await outside(page)).toEqual([])
  await page.getByRole('button', { name: /^Tố/ }).click()
  await expect(page.locator('.raise')).toBeVisible()
  await page.screenshot({ path: info.outputPath('pk-9-to.png') })
  // Trên điện thoại bảng tố nổi lên trên, nhưng không được che bài chung và bài mình.
  const hidden = await page.evaluate(() => {
    const raise = document.querySelector('.raise')!.getBoundingClientRect()
    return [...document.querySelectorAll('.board > *, .own .card')].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.left < raise.right && raise.left < r.right && r.top < raise.bottom && raise.top < r.bottom
    }).length
  })
  expect(hidden).toBe(0)
})

test('Poker: hiện cả dự đoán và lịch sử khi đủ chỗ, thu lại khi cửa sổ nhỏ', async ({ page }, info) => {
  test.skip(info.project.name !== 'may-tinh')
  await page.setViewportSize({ width: 1920, height: 912 })
  await createRoom(page)
  await pickGame(page, 'Poker')
  await addBots(page, 8)
  await start(page)
  const sidebar = page.getByRole('complementary', { name: 'Thống kê Poker' })
  for (const width of [1920, 1600]) {
    await page.setViewportSize({ width, height: width === 1920 ? 912 : 760 })
    await expect(sidebar.getByText('Dự đoán')).toBeVisible()
    await expect(sidebar.getByText(/Lịch sử/)).toBeVisible()
    await expect(sidebar.locator('.chance').first()).toBeInViewport()
    const table = await page.locator('.table').boundingBox()
    expect(table?.width).toBe(width)
    expect(await sidebar.locator('section').evaluateAll(panels => panels.some(panel => {
      const r = panel.getBoundingClientRect()
      return panel.scrollWidth > panel.clientWidth || [...document.querySelectorAll('.seat .box, .actions button, .mine .card, .me')].some(el => {
        const b = el.getBoundingClientRect()
        return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top
      })
    }))).toBe(false)
    await page.screenshot({ path: info.outputPath(`pk-wide-${width}.png`) })
    expect(await outside(page)).toEqual([])
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: 'Dự đoán và lịch sử' }).click()
  await expect(page.getByRole('dialog', { name: 'Thống kê Poker' })).toBeVisible()
  await page.setViewportSize({ width: 1920, height: 912 })
  await expect(sidebar).toBeVisible()
})
