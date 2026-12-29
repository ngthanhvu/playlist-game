import { expect, test } from '@playwright/test'
import { addBots, createRoom, outside, pickGame, seatGap, start } from './helpers'

/** Mỗi số người một bàn: ghế xếp quanh bàn, không chồng lên nhau hay lên giữa bàn. */
for (const [game, most] of [['UNO', 9], ['Xì dách', 6], ['Bài cào', 9], ['Poker', 8], ['Liêng', 9], ['Bầu cua', 9], ['Lô tô', 9]] as const) {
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
        // Ghế giãn đều, không ngồi sát từng cặp. Điện thoại chật nên chỉ cần tách rời nhau.
        expect(await seatGap(page), `${bots} đối thủ`).toBeGreaterThan(page.viewportSize()!.width >= 900 ? 20 : 4)
        // Máy tính đủ rộng thì các nút cùng một hàng.
        const rows = await page.locator('.actions .btn').evaluateAll((all) => new Set(all.map((el) => Math.round(el.getBoundingClientRect().top))).size)
        if (page.viewportSize()!.width >= 900) expect(rows, `${bots} đối thủ`).toBeLessThanOrEqual(1)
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
