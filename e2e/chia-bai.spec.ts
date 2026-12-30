import { expect, test } from '@playwright/test'
import { addBots, createRoom, pickGame, start } from './helpers'

for (const [game, count] of [['Poker', 2], ['Bài cào', 3], ['Liêng', 3], ['UNO', 7], ['Tiến lên', 13], ['Xì dách', 2]] as const) {
  test(`${game}: chia từ tâm bàn tới cả bốn ghế`, async ({ page }, info) => {
    await createRoom(page)
    await pickGame(page, game)
    await addBots(page, 3)
    // Ghi nhận lúc vừa chia, kể cả khi trình duyệt chụp ảnh chậm hơn hiệu ứng.
    await page.evaluate(() => {
      const observer = new MutationObserver(() => {
        const cards = document.querySelectorAll('.dealing')
        const felt = document.querySelector('.felt')
        if (!cards.length || !felt) return
        const center = felt.getBoundingClientRect()
        const first = cards[0]!.getBoundingClientRect()
        document.body.dataset.dealt = String(cards.length)
        document.body.dataset.seats = String(document.querySelectorAll('[data-seat]:has(.awaiting-deal)').length)
        document.body.dataset.offset = String(Math.hypot(
          first.left + first.width / 2 - center.left - center.width / 2,
          first.top + first.height / 2 - center.top - center.height / 2,
        ))
        observer.disconnect()
      })
      observer.observe(document.body, { childList: true, subtree: true })
    })
    await start(page)
    if (game === 'Xì dách') {
      const bet = page.getByRole('button', { name: 'Cược 50' })
      await expect(bet.or(page.locator('body[data-dealt]')).first()).toBeVisible()
      if (await bet.isVisible()) await bet.click()
    }
    const body = page.locator('body')
    await expect(body).toHaveAttribute('data-dealt', String(4 * count))
    await expect(body).toHaveAttribute('data-seats', '4')
    expect(Number(await body.getAttribute('data-offset'))).toBeLessThan(2)
    await page.screenshot({ path: info.outputPath('chia.png') })
    await expect(page.locator('.dealing, .awaiting-deal')).toHaveCount(0)
  })
}
