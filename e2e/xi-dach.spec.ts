import { expect, test } from '@playwright/test'
import { actLastButton, addBots, createRoom, outside, pickGame, playRound, start } from './helpers'

test('Xì dách: 6 ván với bot, đổi cái, chip cộng dồn', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'Xì dách')
  await addBots(page, 3)
  await start(page)
  // Ván 1–5 mình làm cái, ván 6 tới lượt người khác và mình được đặt cược.
  for (let round = 1; round <= 6; round++) {
    if (round === 6) {
      await expect(page.getByRole('button', { name: 'Cược 50' })).toBeVisible()
      await page.waitForTimeout(500)
      await page.screenshot({ path: info.outputPath('xd-cuoc.png') })
      expect(await outside(page)).toEqual([])
      await page.getByRole('button', { name: 'Cược 50' }).click()
      await expect(page.getByText('Bạn cược 50 chip')).toBeVisible()
    }
    let shot = round === 1
    await playRound(page, async () => {
      if (shot) {
        await page.waitForTimeout(400)
        await page.screenshot({ path: info.outputPath('xd-choi.png') })
        shot = false
      }
      await actLastButton(page)
    })
    if (round < 6) {
      await page.getByRole('button', { name: 'Chia ván mới' }).click()
      // Chờ bảng của ván cũ đóng, không thì tưởng nhầm ván mới đã xong.
      await expect(page.getByRole('dialog')).toBeHidden()
    }
  }
  await page.screenshot({ path: info.outputPath('xd-ket-qua.png') })
  await expect(page.getByRole('button', { name: 'Chia ván mới' })).toBeInViewport({ ratio: 1 })
  expect(errors).toEqual([])
})
