import { expect, test } from '@playwright/test'
import { actUno, addBots, createRoom, outside, pickGame, playRound, roomTab, start } from './helpers'

test('UNO: chơi trọn ván với 3 bot', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await pickGame(page, 'UNO')
  await addBots(page, 3)
  await roomTab(page, 1)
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

test('UNO: nhiều nút cùng lúc thì nút nào cũng thấy và bấm được', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await createRoom(page, 'Nguyễn Văn Tèo Em')
  await pickGame(page, 'UNO')
  await addBots(page, 3)
  await start(page)
  await expect(page.locator('.mine.active')).toBeVisible({ timeout: 20_000 })
  const sizes = info.project.name === 'dien-thoai-doc' ? [[320, 568], [375, 667], [412, 844]] : info.project.name === 'may-tinh' ? [[820, 1180], [900, 700], [1280, 800]] : [null]
  // Lá đổi màu và lá +4 tùy bài được chia, nên dựng sẵn hàng nút như lúc đó.
  for (const labels of [['đỏ', 'vàng', 'xanh lá', 'xanh dương'], ['Hô UNO', 'Thách', 'Bốc 4 lá', 'Đánh']]) {
    await page.locator('.actions').evaluate((el, names) => {
      const sample = el.querySelector('.btn')!
      el.replaceChildren(...names.map((name, i) => {
        const button = sample.cloneNode() as HTMLButtonElement
        button.disabled = false
        button.className = names[0] === 'đỏ' ? `btn swatch c${i}` : 'btn plain'
        button.textContent = name
        return button
      }))
    }, labels)
    // Câu nhắc dài nhất lúc có đủ nút, kèm đồng hồ.
    await page.locator('.hint [role=status]').evaluate((el) => (el.textContent = 'Chồng thêm hoặc bốc 10 lá'))
    for (const size of sizes) {
      if (size) await page.setViewportSize({ width: size[0]!, height: size[1]! })
      await page.screenshot({ path: info.outputPath(`nut-${labels.length}-${labels[0]}-${size?.[0] ?? 'san'}.png`) })
      const bad = await page.locator('.actions .btn').evaluateAll((all) => all.filter((el) => {
        const r = el.getBoundingClientRect()
        const seen = [r.left + 6, r.left + r.width / 2, r.right - 6].every((x) => document.elementFromPoint(x, r.top + r.height / 2) === el)
        return !seen || el.scrollWidth > el.clientWidth || r.top !== all[0]!.getBoundingClientRect().top
      }).map((el) => el.textContent))
      expect(bad, `${size}`).toEqual([])
      expect(await outside(page), `${size}`).toEqual([])
    }
  }
})
