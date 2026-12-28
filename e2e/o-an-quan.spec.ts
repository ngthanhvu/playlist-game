import { expect, test, type Page } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, playRound, start } from './helpers'

async function open(page: Page) {
  await createRoom(page)
  await pickGame(page, 'Ô ăn quan')
  await addBots(page, 1)
  await start(page)
  await expect(page.locator('.cell')).toHaveCount(12)
}
/** Tổng điểm trên bàn và đã ăn, đọc từ màn hình. Luôn là 70 khi không chiếu dở. */
const totalPoints = (page: Page) =>
  page.evaluate(() => {
    const number = (text: string) => Number(/\d+/.exec(text)![0]) * (text.includes('nợ') ? -1 : 1)
    const cells = [...document.querySelectorAll('.cell .count')].map((el) => Number(el.textContent))
    const eaten = [document.querySelector('.eaten')!, ...document.querySelectorAll('.seat .text > span:nth-child(3)')]
    return cells.reduce((a, b) => a + b, 0) + eaten.reduce((sum, el) => sum + number(el.textContent!), 0)
  })

test('Ô ăn quan: chiếu từng bước rải, bot chờ chiếu xong mới đi', async ({ page }, info) => {
  await open(page)
  await page.waitForTimeout(300)
  await page.screenshot({ path: info.outputPath('oaq-dau.png') })
  expect(await outside(page)).toEqual([])
  expect(await totalPoints(page)).toBe(70)
  await expect(page.getByRole('button', { name: 'Rải sang phải' })).toBeDisabled()
  // Số ở ô quan phải nằm trọn trong phần bo tròn của bàn.
  const cut = await page.evaluate(() => {
    const board = document.querySelector('.board')!
    return [...document.querySelectorAll('.cell.quan .count')].flatMap((el) => {
      const r = el.getBoundingClientRect()
      return [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]]
        .filter(([x, y]) => !board.contains(document.elementFromPoint(x! + (x === r.left ? 1 : -1), y! + (y === r.top ? 1 : -1))))
    }).length
  })
  expect(cut).toBe(0)

  await page.getByRole('button', { name: 'Ô 2 của bạn, 5 dân' }).click()
  await page.waitForTimeout(250)
  await page.screenshot({ path: info.outputPath('oaq-chon.png') })
  expect(await outside(page)).toEqual([])
  await page.getByRole('button', { name: 'Rải sang phải' }).click()
  await expect(page.getByText('Bạn đang rải…')).toBeVisible()
  await expect(page.locator('.cell.drop')).toBeVisible()
  await page.screenshot({ path: info.outputPath('oaq-rai.png') })

  await expect(page.locator('.mine.active')).toBeVisible({ timeout: 30_000 })
  expect(await totalPoints(page)).toBe(70)
  // Bàn phím: chọn ô rồi bấm mũi tên.
  await page.locator('.own:enabled').first().focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('Bạn đang rải…')).toBeVisible()
})

test('Ô ăn quan: chơi hết ván với bot, ván sau bot đi trước', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  let turn = 0
  await playRound(page, async () => {
    const ready = page.locator('.own:enabled')
    const count = await ready.count()
    if (count === 0) return
    // Giữa lúc đọc và bấm có thể đã hết giờ: bấm hụt thì vòng sau thử lại.
    await ready.nth(turn % count).click({ timeout: 1500 }).catch(() => {})
    await page.getByRole('button', { name: turn % 2 ? 'Rải sang trái' : 'Rải sang phải' }).click({ timeout: 1500 }).catch(() => {})
    turn++
  })
  await page.screenshot({ path: info.outputPath('oaq-ket-qua.png') })
  const again = page.getByRole('button', { name: 'Ván mới' })
  await expect(again).toBeInViewport({ ratio: 1 })
  const points = await page.getByRole('dialog').locator('.note').allTextContents()
  expect(points).toHaveLength(2)
  await again.click()
  await expect(page.locator('.mine.active')).toBeVisible({ timeout: 20_000 })
  expect(errors).toEqual([])
})
