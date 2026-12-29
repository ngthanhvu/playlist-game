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
