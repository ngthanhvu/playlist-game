import { expect, test, type Page } from '@playwright/test'
import { caroBot } from '../packages/bots/src/index'
import { CARO_CELLS, type CaroView } from '../packages/game-core/src/index'
import { addBots, createRoom, outside, pickGame, playRound, start } from './helpers'

/** Đọc bàn cờ qua những gì hiện trên màn hình; chỉ cần đúng quân từng ô, không cần đúng thứ tự đánh. */
async function readBoard(page: Page) {
  const labels = await page.locator('.cell').evaluateAll((cells) => cells.map((cell) => cell.getAttribute('aria-label')!))
  const of = (mark: string) => labels.flatMap((label, cell) => (label.endsWith(`, ${mark}`) ? [cell] : []))
  const x = of('X')
  const o = of('O')
  return { count: x.length + o.length, moves: x.flatMap((cell, i) => (i < o.length ? [cell, o[i]!] : [cell])) }
}

test('Ca rô: chơi hết ván với bot, ván sau đổi người đi trước', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const touch = info.project.use.hasTouch === true
  await createRoom(page)
  await pickGame(page, 'Ca rô')
  await addBots(page, 1)
  await expect(page.getByRole('button', { name: 'Thêm bot' })).toBeDisabled()
  await start(page)
  await expect(page.locator('.cell')).toHaveCount(CARO_CELLS)
  await expect(page.getByText('Tới lượt bạn, cầm X')).toBeVisible()

  let turn = 0
  await playRound(page, async () => {
    const { count, moves } = await readBoard(page)
    // Mình cầm X và tới lượt nên số quân phải chẵn; lẻ là đang vẽ dở.
    if (count % 2 === 1 || (await page.locator('.win').count()) > 0) return
    const view: CaroView = { blocked: true, first: 0, moves, line: null, you: 0, turn: 0, result: null }
    const cell = page.locator(`[data-cell="${caroBot(view).cell}"]`)
    if (touch) {
      await cell.tap()
      await expect(cell).toHaveClass(/picked/)
      expect((await readBoard(page)).count).toBe(count)
      if (turn === 3) {
        await page.screenshot({ path: info.outputPath('caro-chon.png') })
        expect(await outside(page)).toEqual([])
      }
      if (turn % 2 === 0) await cell.tap()
      else await page.getByRole('button', { name: 'Đánh', exact: true }).tap()
    } else {
      await cell.click()
      if (turn === 3) {
        await page.screenshot({ path: info.outputPath('caro-choi.png') })
        expect(await outside(page)).toEqual([])
      }
    }
    await expect(cell).toHaveAttribute('aria-label', /X$/)
    turn++
  })

  await page.screenshot({ path: info.outputPath('caro-ket-qua.png') })
  await expect(page.getByRole('button', { name: 'Ván mới' })).toBeInViewport({ ratio: 1 })
  // Màn rộng thì thẻ kết quả nằm cạnh bàn cờ, không che hàng thắng.
  if (info.project.name !== 'dien-thoai-doc') {
    const board = (await page.locator('.board').boundingBox())!
    expect((await page.getByRole('dialog').boundingBox())!.x).toBeGreaterThanOrEqual(board.x + board.width - 1)
  }
  // Mọi ô vuông và bằng nhau, dù có quân hay không.
  const sizes = await page.locator('.cell').evaluateAll((cells) => cells.flatMap((cell) => [cell.clientWidth, cell.clientHeight]))
  expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(2)
  expect(await outside(page)).toEqual([])
  await page.getByRole('button', { name: 'Ván mới' }).click()
  await expect(page.getByText(/cầm O/)).toBeVisible()
  expect(errors).toEqual([])
})

test('Ca rô: đánh bằng bàn phím', async ({ page }) => {
  await createRoom(page)
  await pickGame(page, 'Ca rô')
  await addBots(page, 1)
  await start(page)
  await page.locator('[data-cell="112"]').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-cell="128"]')).toHaveAttribute('aria-label', 'Hàng 9 cột 9, X')
})
