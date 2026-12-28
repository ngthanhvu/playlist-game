import { expect, test } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, start } from './helpers'

test('Bài cào: nặn bài, 6 ván với bot, đổi cái và được đặt cược', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'Bài cào')
  await addBots(page, 3)
  await start(page)
  const open = page.getByRole('button', { name: 'Ngửa bài' })
  const again = page.getByRole('button', { name: 'Chia ván mới' })
  // Ván 1–5 mình làm cái, ván 6 tới người khác.
  for (let round = 1; round <= 6; round++) {
    if (round === 6) {
      await expect(page.getByRole('button', { name: 'Cược 50' })).toBeVisible()
      await page.waitForTimeout(400)
      await page.screenshot({ path: info.outputPath('bc-cuoc.png') })
      expect(await outside(page)).toEqual([])
      await page.getByRole('button', { name: 'Cược 50' }).click()
      await expect(page.getByText('Bạn cược 50 chip')).toBeVisible()
    }
    await expect(open).toBeEnabled()
    if (round === 1) {
      await expect(page.getByRole('button', { name: /^Lật lá/ })).toHaveCount(3)
      await page.getByRole('button', { name: 'Lật lá 1' }).click()
      await page.getByRole('button', { name: 'Lật lá 3' }).click()
      await expect(page.getByRole('button', { name: /^Lật lá/ })).toHaveCount(1)
      await page.waitForTimeout(600)
      await page.screenshot({ path: info.outputPath('bc-nan.png') })
      expect(await outside(page)).toEqual([])
      await page.getByRole('button', { name: 'Lật lá 2' }).click()
      await expect(page.locator('.own strong')).toHaveText(/nút|Bù|Ba tây/)
    }
    await open.click()
    await expect(again).toBeVisible()
    if (round < 6) await again.click()
  }
  await page.screenshot({ path: info.outputPath('bc-ket-qua.png') })
  await expect(again).toBeInViewport({ ratio: 1 })
  expect(errors).toEqual([])
})
