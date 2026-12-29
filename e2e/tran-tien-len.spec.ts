import { expect, test } from '@playwright/test'
import { addBots, createRoom, outside, playRound, roomTab, start } from './helpers'

test('Tiến lên chơi tới 5 điểm: xem hạng giữa ván, hết trận có vô địch, trận mới tính lại', async ({ page }, info) => {
  test.setTimeout(150_000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await roomTab(page, 1)
  await page.getByLabel('Chơi tới mấy điểm').selectOption('5 điểm')
  await addBots(page, 3)
  await start(page)
  await page.locator('.mine.active, [role=dialog]').first().waitFor()

  const dialog = page.getByRole('dialog')
  const act = async () => {
    const play = page.getByRole('button', { name: /^Đánh/ })
    const hint = page.getByRole('button', { name: /^Gợi ý/ })
    if (await hint.isEnabled()) {
      await hint.click({ timeout: 1000 }).catch(() => {})
      await play.click({ timeout: 1000 }).catch(() => {})
    } else await page.getByRole('button', { name: /^Bỏ lượt/ }).click({ timeout: 1000 }).catch(() => {})
  }
  if (await dialog.isHidden()) {
    await page.getByRole('button', { name: 'Bảng xếp hạng' }).click()
    const board = page.getByRole('region', { name: 'Bảng xếp hạng' })
    await expect(board.getByRole('row')).toHaveCount(5)
    await expect(board).toContainText('Ai tới 5 điểm trước là vô địch')
    await page.waitForTimeout(400)
    await page.screenshot({ path: info.outputPath('giua-van.png') })
    expect(await outside(page)).toEqual([])
    await page.keyboard.press('Escape')
    await expect(board).toBeHidden()
  }

  while (true) {
    await playRound(page, act)
    if (await dialog.getByRole('button', { name: 'Trận mới' }).isVisible()) break
    // Ván mới có thể tới trắng ngay, lúc đó bảng kết quả hiện lại liền.
    await dialog.getByRole('button', { name: 'Chia ván mới' }).click()
    await page.waitForTimeout(500)
  }
  await expect(dialog.getByRole('heading')).toContainText(/vô địch/)
  await expect(dialog).toContainText('Hết trận 5 điểm')
  await page.waitForTimeout(500)
  await page.screenshot({ path: info.outputPath('vo-dich.png') })
  await expect(dialog.getByRole('button', { name: 'Trận mới' })).toBeInViewport({ ratio: 1 })
  await expect(dialog.getByRole('row')).toHaveCount(5)
  await dialog.getByRole('button', { name: 'Ván này' }).click()
  await expect(dialog.getByRole('listitem')).toHaveCount(4)
  await expect(dialog.getByRole('table')).toBeHidden()
  await dialog.getByRole('button', { name: 'Trận mới' }).click()
  await page.waitForTimeout(500)
  if (await dialog.isHidden()) {
    await page.getByRole('button', { name: 'Bảng xếp hạng' }).click()
    await expect(page.locator('.board .points').first()).toHaveText('0')
  }
  expect(errors).toEqual([])
})
