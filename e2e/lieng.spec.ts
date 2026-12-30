import { expect, test } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, playRound, start } from './helpers'

test('Liêng: 3 ván với bot, có tố và tất tay', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'Liêng')
  await addBots(page, 3)
  await start(page)
  await page.getByRole('button', { name: 'Lật cả ba lá' }).click()
  await expect(page.locator('.own .card')).toHaveCount(3)
  await expect(page.locator('.own strong')).toHaveText(/điểm|Sáp|Liêng|Ảnh/)

  const press = (name: RegExp) => page.locator('.actions').getByRole('button', { name }).click({ timeout: 1500 }).catch(() => {})
  const canRaise = () => page.getByRole('button', { name: /^Tố/ }).isEnabled().catch(() => false)
  let raised = false
  for (let round = 1; round <= 3; round++) {
    await playRound(page, async () => {
      if (round === 3 && (await canRaise())) {
        await press(/^Tố/)
        await press(/^Tất tay/)
        return press(/^Tất tay \d+ bỏ thêm \d+$/)
      }
      if (!raised && (await canRaise())) {
        await page.waitForTimeout(400)
        await page.screenshot({ path: info.outputPath('lg-choi.png') })
        expect(await outside(page)).toEqual([])
        await press(/^Tố/)
        await press(/^Lớn \d+$/)
        const input = page.getByLabel('Nhập tổng mức tố')
        await input.fill('0')
        await expect(page.locator('.raise .wide')).toBeDisabled()
        const min = Number(await input.getAttribute('min'))
        const max = Number(await input.getAttribute('max'))
        const custom = Math.min(max, Math.max(min + 7, 137))
        await input.fill(String(custom))
        await page.screenshot({ path: info.outputPath('lg-to.png') })
        // Chữ không bị cắt trong nút, và số bỏ thêm đúng bằng mức tố trừ phần đã cược.
        expect(await page.locator('.raise .btn').evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth).length)).toBe(0)
        const [to, more] = (await page.locator('.raise .wide').innerText()).match(/\d+/g)!.map(Number)
        const own = Number((await page.getByText(/^Bạn cược \d+$/).innerText()).match(/\d+/)![0])
        expect(to).toBe(custom)
        expect(more).toBe(to! - own)
        expect(await outside(page)).toEqual([])
        await press(/^(Tố lên|Tất tay) \d+ bỏ thêm \d+$/)
        raised = true
        return
      }
      await press(/^(Xem|Theo)/)
    })
    const scores = await page.locator('[role=dialog] .score').evaluateAll((all) => all.map((el) => Number(el.textContent!.replace('−', '-').replace(/[^\d-]/g, ''))))
    expect(scores).toHaveLength(4)
    expect(scores.reduce((a, b) => a + b, 0)).toBe(0)
    await page.waitForTimeout(500)
    await page.screenshot({ path: info.outputPath(`lg-ket-qua-${round}.png`) })
    await expect(page.getByRole('button', { name: 'Chia ván mới' })).toBeInViewport({ ratio: 1 })
    if (round < 3) {
      await page.getByRole('button', { name: 'Chia ván mới' }).click()
      await expect(page.getByRole('dialog')).toBeHidden()
    }
  }
  expect(raised).toBe(true)
  expect(errors).toEqual([])
})

test('Liêng: bàn 10 người, tiền giữa bàn không đè lên ghế', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await createRoom(page)
  await pickGame(page, 'Liêng')
  await addBots(page, 9)
  await start(page)
  const pot = page.locator('.center .pot')
  await expect(pot).toBeVisible()
  await pot.evaluate((el) => (el.textContent = 'Tiền giữa bàn: 10000'))
  await page.screenshot({ path: info.outputPath('lg-10.png') })
  expect(await outside(page)).toEqual([])
})
