import { expect, test } from '@playwright/test'
import { actLastButton, addBots, createRoom, openDetails, outside, pickGame, playRound, playTienLen, start } from './helpers'

test('Tiến lên: người về nhất đội cúp và có pháo, ván mới thì cất cúp', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await createRoom(page)
  await addBots(page, 3)
  // Pháo chỉ hiện thoáng qua, nên đếm từ lúc nó được thêm vào.
  await page.evaluate(() => {
    const seen = window as unknown as { sparks: number }
    seen.sparks = 0
    new MutationObserver((all) => all.forEach(({ addedNodes }) => addedNodes.forEach((node) => {
      if ((node as Element).className === 'fx-spark') seen.sparks++
    }))).observe(document.body, { childList: true, subtree: true })
  })
  await start(page)
  const cup = page.locator('.table .face .winner-cup')
  const played = playTienLen(page)
  await cup.waitFor({ timeout: 80_000 })
  await page.waitForTimeout(450)
  await page.screenshot({ path: info.outputPath('mung.png') })
  await played
  await expect(cup).toHaveCount(1)
  // Một người thắng nổ đúng một lượt pháo, hết ván không nổ lại.
  expect(await page.evaluate(() => (window as unknown as { sparks: number }).sparks)).toBe(48)
  await page.waitForTimeout(600)
  await page.screenshot({ path: info.outputPath('mung-ket-qua.png') })
  expect(await outside(page)).toEqual([])
  await openDetails(page)
  const first = page.locator('[role=dialog] ol li').first()
  await expect(first.getByRole('img', { name: 'Về nhất' })).toBeVisible()
  await expect(page.locator('[role=dialog] ol .winner-cup')).toHaveCount(1)
  await page.screenshot({ path: info.outputPath('mung-chi-tiet.png') })
  expect(errors).toEqual([])
})

test('Xì dách: cúp nằm ở người ăn nhiều nhất', async ({ page }, info) => {
  await createRoom(page)
  await pickGame(page, 'Xì dách')
  await addBots(page, 6)
  await start(page)
  await playRound(page, () => actLastButton(page))
  await page.screenshot({ path: info.outputPath('mung-xi-dach.png') })
  await openDetails(page)
  const rows = await page.locator('[role=dialog] ol li').evaluateAll((all) => all.map((el) => ({
    score: Number(el.querySelector('.score')!.textContent!.replace('−', '-')), cup: !!el.querySelector('.winner-cup'),
  })))
  const best = Math.max(...rows.map((row) => row.score))
  for (const row of rows) expect(row.cup).toBe(best > 0 && row.score === best)
})
