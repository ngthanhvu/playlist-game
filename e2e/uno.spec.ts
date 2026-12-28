import { expect, test } from '@playwright/test'
import { actUno, addBots, createRoom, outside, pickGame, playRound, start } from './helpers'

test('UNO: chơi trọn ván với 3 bot', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'UNO')
  await addBots(page, 3)
  await page.getByLabel('Được thách lá +4').check()
  await start(page)
  await expect(page.locator('.mine.active, [role=dialog]').first()).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(700)
  await page.screenshot({ path: info.outputPath('uno.png') })
  await playRound(page, () => actUno(page))
  await page.screenshot({ path: info.outputPath('uno-ket-qua.png') })
  await expect(page.getByRole('button', { name: 'Chia ván mới' })).toBeInViewport({ ratio: 1 })
  expect(errors).toEqual([])
})

test('UNO: bàn 10 người vẫn nằm gọn', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await createRoom(page)
  await pickGame(page, 'UNO')
  await addBots(page, 9)
  await start(page)
  await expect(page.locator('.hand button').first()).toBeVisible()
  await page.screenshot({ path: info.outputPath('uno-10.png') })
  expect(await outside(page)).toEqual([])
})
