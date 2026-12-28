import { expect, test } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, start } from './helpers'

/** Mỗi số người một bàn: ghế xếp quanh bàn, không chồng lên nhau hay lên giữa bàn. */
for (const [game, most] of [['UNO', 9], ['Xì dách', 6], ['Bài cào', 9], ['Poker', 8]] as const) {
  test(`${game}: từ 4 đến ${most} đối thủ đều ngồi quanh bàn`, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await createRoom(page)
    await pickGame(page, game)
    await addBots(page, 4)
    for (let bots = 4; bots <= most; bots++) {
      if (bots > 4) await addBots(page, 1)
      await start(page)
      await expect(page.locator('.seat')).toHaveCount(bots)
      await page.waitForTimeout(300)
      if (await page.getByRole('dialog').isHidden()) {
        await page.screenshot({ path: info.outputPath(`${bots}.png`) })
        expect(await outside(page), `${bots} đối thủ`).toEqual([])
        for (const side of ['.left', '.across', '.right']) expect(await page.locator(`${side} .seat`).count()).toBeGreaterThan(0)
      }
      // Tạo bàn mới cho cỡ tiếp theo.
      await createRoom(page)
      await pickGame(page, game)
      await addBots(page, 4)
      for (let i = 4; i < bots; i++) await addBots(page, 1)
    }
  })
}
