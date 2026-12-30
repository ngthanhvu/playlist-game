import { expect, test } from '@playwright/test'
import { POKER_HANDS, cardLabel, evaluatePoker } from '../packages/game-core/src/index'
import { addBots, createRoom, outside, pickGame, start } from './helpers'

test('xem hướng dẫn theo trò ở phòng chờ và trên bàn', async ({ page }, info) => {
  await createRoom(page)
  for (const game of ['Tiến lên', 'Bài cào', 'Liêng', 'Xì dách', 'UNO', 'Poker']) {
    await pickGame(page, game)
    await page.getByRole('button', { name: 'Hướng dẫn chơi ' + game }).click()
    const guide = page.getByRole('dialog', { name: 'Cách chơi ' + game })
    await expect(guide).toBeVisible()
    await expect(guide.locator('section').last()).toContainText(/\S/)
    await page.keyboard.press('Escape')
    await expect(guide).toBeHidden()
  }
  await addBots(page, 3)
  await start(page)
  await expect(page.locator('.mine')).toBeVisible()
  expect(await outside(page)).toEqual([])
  await page.screenshot({ path: info.outputPath('ban.png') })
  const button = page.getByRole('button', { name: 'Hướng dẫn chơi Poker' })
  expect(await button.evaluate(el => {
    const r = el.getBoundingClientRect()
    return [...document.querySelectorAll('.seat .box, .leave, .analysis, .chat-button')].some(other => {
      const b = other.getBoundingClientRect()
      return r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top
    })
  })).toBe(false)
  await button.click()
  await expect(page.getByText('Đồng hồ vẫn chạy', { exact: false })).toBeVisible()
  await page.screenshot({ path: info.outputPath('guide.png') })
  await page.getByRole('button', { name: 'Nhận biết thế bài' }).click()
  const examples = page.locator('.guide .example')
  await expect(examples).toHaveCount(9)
  const deck = Array.from({ length: 52 }, (_, i) => cardLabel(i))
  const labels = await examples.evaluateAll(items => items.map(el => el.getAttribute('aria-label')!))
  expect(labels.map(label => evaluatePoker(label.split(' ').map(card => deck.indexOf(card))).name))
    .toEqual([...POKER_HANDS].reverse())
  await page.screenshot({ path: info.outputPath('poker-hands.png') })
  const body = page.locator('.guide-body')
  expect(await body.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await body.evaluate(el => el.scrollTop = el.scrollHeight)
  await expect(page.getByText('Khi nào chia hũ?')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Đóng hướng dẫn' })).toBeInViewport()
  await page.getByRole('button', { name: 'Luật chơi' }).click()
  await expect(page.getByText('Thắng hũ cược')).toBeInViewport()
  await page.getByRole('button', { name: 'Đóng hướng dẫn' }).click()
  await expect(page.getByRole('dialog', { name: 'Cách chơi Poker' })).toBeHidden()
})
