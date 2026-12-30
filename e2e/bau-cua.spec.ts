import { expect, test, type Page } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, start } from './helpers'

/** Tâm đĩa xóc lệch tâm bàn bầu cua bao nhiêu điểm ảnh. */
const offCenter = (page: Page) =>
  page.evaluate(() => {
    const [mat, plate] = ['.mat', '.plate'].map((selector) => document.querySelector(selector)!.getBoundingClientRect())
    return Math.hypot(mat!.x + mat!.width / 2 - plate!.x - plate!.width / 2, mat!.y + mat!.height / 2 - plate!.y - plate!.height / 2)
  })

test('Bầu cua: đặt vài ô, hết giờ thì tự xóc, phát chip rồi tự sang ván mới', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'Bầu cua')
  await page.getByLabel('Thời gian mỗi lượt').selectOption({ label: '15 giây' })
  // Hai người thì nhà cái đổi qua lại, nên hai ván liền là chắc chắn được cả hai vai.
  await addBots(page, 1)
  await start(page)
  const cell = (name: string) => page.getByRole('button', { name: new RegExp(`^Ô ${name}`) })
  const chips = async () => Number((await page.locator('.me b').innerText()).replace(/\D/g, ''))
  let bets = 0
  for (let round = 1; round <= 2; round++) {
    const line = page.getByText(/^Nhà cái: /)
    await expect(line).toBeVisible()
    expect(await outside(page)).toEqual([])
    const before = await chips()
    const dealing = (await line.innerText()) === 'Nhà cái: Bạn'
    if (dealing) {
      await expect(cell('Cua')).toBeDisabled()
      await expect(page.getByText(/^Xóc sau/)).toBeVisible()
    } else {
      bets++
      const clear = page.getByRole('button', { name: 'Xóa' })
      await expect(clear).toBeDisabled()
      await page.getByRole('button', { name: 'Nhập mức cược' }).click()
      await page.getByLabel('Số tiền cược').fill('70')
      await page.getByRole('button', { name: 'Chọn phỉnh' }).click()
      await cell('Tôm').click()
      await expect(cell('Tôm').locator('.stake')).toHaveText('70')
      await clear.click()
      await expect(clear).toBeDisabled()
      await cell('Cua').click()
      await page.getByRole('radio', { name: 'Phỉnh 50', exact: true }).click()
      await cell('Nai').click()
      await cell('Cua').click()
      await expect(cell('Cua')).toHaveAccessibleName(/bạn đặt 60/)
      await page.getByRole('radio', { name: 'Phỉnh 500' }).click()
      await cell('Cua').click()
      await expect(cell('Cua').locator('.stake')).toHaveText('560')
      await page.getByRole('radio', { name: 'Tất tay' }).click()
      await cell('Bầu').click()
      await expect(cell('Bầu').locator('.stake')).toHaveText(String(before - 610))
      await expect(cell('Tôm')).toBeDisabled()
      expect(await outside(page)).toEqual([])
    }
    await page.screenshot({ path: info.outputPath(dealing ? 'bcua-cai.png' : 'bcua-dat.png') })
    await expect(page.locator('.plate')).toBeHidden()
    // Hết giờ thì bát tự hiện ra giữa bàn, xóc rồi tự mở, không ai phải bấm.
    await expect(page.getByRole('img', { name: 'Đang xóc bát' })).toBeVisible({ timeout: 17_000 })
    const open = page.getByRole('img', { name: /^Ra / })
    await expect(open).toBeVisible()
    const dice = (await open.getAttribute('aria-label'))!.replace('Ra ', '').split(', ')
    const after = await chips()
    // Ván mới tới rất nhanh, nên từ đây tới ảnh chụp không đứng chờ.
    expect(await offCenter(page)).toBeLessThan(3)
    expect(await outside(page)).toEqual([])
    await expect(page.getByRole('button', { name: 'Về phòng chờ' })).toBeVisible()
    await page.screenshot({ path: info.outputPath(`bcua-mo-${round}.png`) })
    // Chip khớp với ba viên vừa ra, và không có bảng thắng thua.
    const count = (name: string) => dice.filter((die) => die === name).length || -1
    if (!dealing) expect(after - before).toBe(560 * count('Cua') + 50 * count('Nai') + (before - 610) * count('Bầu'))
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(line).toBeVisible()
  }
  expect(bets).toBe(1)
  expect(errors).toEqual([])
})
