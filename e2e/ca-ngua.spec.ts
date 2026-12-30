import { expect, test } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, start } from './helpers'

test('Cờ cá ngựa: 4 người chơi gieo xúc xắc, đi ngựa và nằm gọn trong màn hình', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  await createRoom(page)
  await pickGame(page, 'Cờ cá ngựa')
  await addBots(page, 3)
  await start(page)

  await expect(page.getByRole('group', { name: 'Bàn cờ cá ngựa' })).toBeVisible()
  await expect(page.locator('.piece')).toHaveCount(16)
  expect(await outside(page)).toEqual([])
  await page.screenshot({ path: info.outputPath('cangua-dau-van.png') })

  // Chơi vài lượt: hễ tới lượt mình thì gieo xúc xắc, có ngựa đi được thì chọn.
  let rolled = 0
  let moved = 0
  const deadline = Date.now() + 25_000
  while (Date.now() < deadline && rolled < 6 && moved < 2) {
    if (await page.getByRole('dialog').isVisible()) break
    const rollBtn = page.getByRole('button', { name: /Gieo xúc xắc/ })
    if (await rollBtn.isVisible().catch(() => false)) {
      await rollBtn.click()
      rolled++
      await page.waitForTimeout(200)
      continue
    }
    const pickable = page.locator('button.piece.pickable').first()
    if (await pickable.isVisible().catch(() => false)) {
      if (moved === 0) {
        await page.screenshot({ path: info.outputPath('cangua-chon-ngua.png') })
        expect(await outside(page)).toEqual([])
      }
      await pickable.click()
      moved++
      await page.waitForTimeout(250)
      continue
    }
    await page.waitForTimeout(150)
  }

  expect(rolled).toBeGreaterThan(0)
  await page.screenshot({ path: info.outputPath('cangua-dang-choi.png') })
  expect(await outside(page)).toEqual([])
  expect(errors).toEqual([])
})
