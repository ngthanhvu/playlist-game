import { expect, test } from '@playwright/test'
import { actLastButton, addBots, createRoom, outside, pickGame, playRound, start } from './helpers'

test('Xì dách: đổi cái mỗi ván, đặt cược, xét bài, chip cộng dồn', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'Xì dách')
  // Hai người thì nhà cái đổi qua lại, nên bốn ván là chắc chắn được cả hai vai.
  await addBots(page, 1)
  await start(page)
  const dealers: string[] = []
  for (let round = 1; round <= 4; round++) {
    const line = page.getByText(/^Nhà cái: /)
    await expect(line).toBeVisible()
    const dealer = await line.innerText()
    expect(dealer).not.toBe(dealers.at(-1))
    dealers.push(dealer)
    if (dealer !== 'Nhà cái: Bạn') {
      await expect(page.getByRole('button', { name: 'Cược 50' })).toBeVisible()
      await page.waitForTimeout(500)
      await page.screenshot({ path: info.outputPath('xd-cuoc.png') })
      expect(await outside(page)).toEqual([])
      await page.getByRole('button', { name: 'Nhập mức cược' }).click()
      const input = page.getByLabel('Số tiền cược')
      await input.fill('57')
      await expect(page.getByRole('button', { name: 'Đặt cược' })).toBeDisabled()
      await input.fill('50')
      await page.screenshot({ path: info.outputPath('xd-nhap.png') })
      await page.getByRole('button', { name: 'Đặt cược' }).click()
      await expect(page.getByText('Bạn cược 50 chip')).toBeVisible()
    }
    await playRound(page, async () => {
      const check = page.getByRole('button', { name: /^Xét bài/ })
      if (!(await check.isVisible())) return actLastButton(page)
      await page.waitForTimeout(400)
      await page.screenshot({ path: info.outputPath('xd-xet.png') })
      expect(await outside(page)).toEqual([])
      await check.click()
    })
    if (round < 4) {
      await page.getByRole('button', { name: 'Chia ván mới' }).click()
      // Chờ bảng của ván cũ đóng, không thì tưởng nhầm ván mới đã xong.
      await expect(page.getByRole('dialog')).toBeHidden()
    }
  }
  expect(new Set(dealers).size).toBe(2)
  await page.screenshot({ path: info.outputPath('xd-ket-qua.png') })
  await expect(page.getByRole('button', { name: 'Chia ván mới' })).toBeInViewport({ ratio: 1 })
  expect(errors).toEqual([])
})
