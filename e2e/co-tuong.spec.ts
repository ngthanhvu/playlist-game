import { expect, test } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, start } from './helpers'

test('Cờ tướng: đi tốt, chờ bot, đầu hàng và đổi màu', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'Cờ tướng')
  await addBots(page, 1)
  await start(page)
  const cell = (i: number) => page.locator(`[data-cell="${i}"]`)
  await cell(54).click()
  await expect(cell(45)).toHaveClass(/target/)
  await expect(cell(55)).toBeDisabled()
  await page.screenshot({ path: info.outputPath('co-tuong.png') })
  expect(await outside(page)).toEqual([])
  await cell(45).click()
  await expect(cell(45)).toHaveAttribute('aria-label', /Tốt đỏ/)
  await page.getByRole('button', { name: 'Đầu hàng' }).click()
  await page.getByRole('button', { name: 'Chịu thua' }).click()
  const again = page.getByRole('button', { name: 'Ván mới' })
  await expect(again).toBeVisible()
  await page.screenshot({ path: info.outputPath('ket-qua.png') })
  expect(await outside(page)).toEqual([])
  await again.click()
  await expect(page.getByText('Chọn quân Đen')).toBeVisible()
  await expect(page.locator('[data-cell]').first()).toHaveAttribute('data-cell', '89')
  expect(errors).toEqual([])
})

test('Cờ tướng: ăn quân thì hiện vào khay bên cạnh bàn cờ', async ({ page }, info) => {
  await createRoom(page)
  await pickGame(page, 'Cờ tướng')
  await addBots(page, 1)
  await start(page)
  // Pháo đỏ ở ô 64 ăn thẳng Mã đen ở ô 1 qua Pháo đen ở ô 19.
  await page.locator('[data-cell="64"]').click()
  await page.locator('[data-cell="1"]').click()
  await expect(page.getByRole('img', { name: 'Đã ăn: Mã' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('an-quan.png') })
  expect(await outside(page)).toEqual([])
})
