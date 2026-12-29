import { expect, test } from '@playwright/test'
import { addBots, createRoom, openDetails, outside, pickGame, playRound, start } from './helpers'

test('Bài cào: nặn bài, tố, theo, tất tay, chip không tự sinh ra', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'Bài cào')
  await addBots(page, 3)
  await start(page)
  const peek = page.getByRole('button', { name: /^Lật lá/ })
  await expect(peek).toHaveCount(3)
  await page.getByRole('button', { name: 'Lật lá 1' }).click()
  await expect(peek).toHaveCount(2)
  await page.getByRole('button', { name: 'Lật cả ba lá' }).click()
  await expect(peek).toHaveCount(0)
  await expect(page.locator('.own strong')).toHaveText(/nút|Bù|Ba tây|Liêng|Sáp/)

  const press = (name: RegExp) => page.locator('.actions').getByRole('button', { name }).click({ timeout: 1500 }).catch(() => {})
  let raised = false
  for (let round = 1; round <= 3; round++) {
    await playRound(page, async () => {
      const raise = page.getByRole('button', { name: /^Tố/ })
      if ((round === 3 || !raised) && (await raise.isEnabled().catch(() => false))) {
        await page.waitForTimeout(400)
        await page.screenshot({ path: info.outputPath('bc-choi.png') })
        await press(/^Tố/)
        await press(round === 3 ? /^Tất tay/ : /^Lớn \d+$/)
        await page.screenshot({ path: info.outputPath('bc-to.png') })
        expect(await outside(page)).toEqual([])
        await press(/^(Tố lên|Tất tay) \d+ bỏ thêm \d+$/)
        raised = true
        return
      }
      await press(/^(Nhường|Theo)/)
    })
    const numbers = (selector: string) =>
      page.locator(`[role=dialog] ${selector}`).evaluateAll((all) =>
        all.map((el) => Number(el.textContent!.replace('−', '-').replace(/[^\d-]/g, ''))))
    const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
    expect(sum(await numbers('.score'))).toBe(0)
    await openDetails(page)
    expect(sum(await numbers('.score'))).toBe(0)
    expect(sum(await numbers('.total')) % 1000).toBe(0)
    await page.screenshot({ path: info.outputPath(`bc-ket-qua-${round}.png`) })
    await expect(page.getByRole('button', { name: 'Chia ván mới' })).toBeInViewport({ ratio: 1 })
    if (round < 3) {
      await page.getByRole('button', { name: 'Chia ván mới' }).click()
      await expect(page.getByRole('dialog')).toBeHidden()
    }
  }
  expect(raised).toBe(true)
  expect(errors).toEqual([])
})

test('Bài cào: bàn 10 người, bảng tố không che bài', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await createRoom(page)
  await pickGame(page, 'Bài cào')
  await addBots(page, 9)
  await start(page)
  await expect(page.locator('.mine.active, [role=dialog]').first()).toBeVisible({ timeout: 20_000 })
  await page.screenshot({ path: info.outputPath('bc-10.png') })
  if (await page.getByRole('dialog').isVisible()) return
  expect(await outside(page)).toEqual([])
  await page.getByRole('button', { name: /^Tố/ }).click()
  await expect(page.locator('.raise')).toBeVisible()
  await page.screenshot({ path: info.outputPath('bc-10-to.png') })
  const hidden = await page.evaluate(() => {
    const raise = document.querySelector('.raise')!.getBoundingClientRect()
    return [...document.querySelectorAll('.center p, .own .lift, .own .info > *')].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.left < raise.right && raise.left < r.right && r.top < raise.bottom && raise.top < r.bottom
    }).length
  })
  expect(hidden).toBe(0)
})
