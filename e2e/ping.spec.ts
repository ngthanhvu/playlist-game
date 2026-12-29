import { expect, test } from '@playwright/test'
import { createRoom, outside, pickGame, start } from './helpers'

test('thấy ping của mình và cột sóng của nhau, ở phòng chờ và bàn chơi', async ({ page, browser }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const link = await createRoom(page, 'Nguyễn Văn Tèo Em')
  const guests = []
  for (const name of ['An', 'Trần Thị Bích Vân', 'Chi']) {
    const guest = await (await browser.newContext()).newPage()
    guests.push(guest)
    await guest.goto(link)
    await guest.getByLabel('Tên của bạn').fill(name)
    await guest.getByRole('button', { name: 'Vào phòng' }).click()
  }
  const people = page.locator('.people').getByRole('img', { name: /^Mạng .* m?s$/ })
  await expect(people).toHaveCount(4, { timeout: 15_000 })
  await page.screenshot({ path: info.outputPath('ping-cho.png') })

  await pickGame(page, 'UNO')
  await start(page)
  await expect(page.locator('.corner').getByRole('img', { name: /^Mạng/ })).toHaveText(/\d m?s$/)
  await expect(page.locator('.seat').getByRole('img', { name: /^Mạng/ })).toHaveCount(3)
  const sizes = info.project.name === 'dien-thoai-doc' ? [[320, 568], [375, 667], [412, 844], [820, 1180]]
    : info.project.name === 'may-tinh' ? [[920, 600], [1280, 800]] : [[667, 331], [740, 360]]
  for (const coins of [false, true]) {
    // Dòng mức cược của bàn ăn xu, dựng sẵn để khỏi phải đăng ký tài khoản.
    if (coins) await page.locator('.corner').evaluate((el) => {
      const stake = el.querySelector(':scope > .where')!.cloneNode() as HTMLElement
      stake.className = 'stake'
      stake.textContent = 'cược 500 xu/điểm'
      el.append(stake)
    })
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width: width!, height: height! })
      // Mạng chậm thì số dài hơn, vẫn phải vừa.
      await page.locator('.corner .ping b').evaluate((el) => (el.firstChild!.nodeValue = '999'))
      await page.screenshot({ path: info.outputPath(`ping-${width}${coins ? '-xu' : ''}.png`) })
      expect(await outside(page), `${width} ${coins}`).toEqual([])
      const clash = await page.locator('.corner').evaluate((el) => {
        const boxes = [...el.children].map((child) => child.getBoundingClientRect())
        return boxes.some((a, i) => boxes.slice(i + 1).some((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 2 && b.top < a.bottom - 2))
      })
      expect(clash, `góc bàn ${width} ${coins}`).toBe(false)
    }
  }

  // Người rớt mạng thì mất cột sóng.
  await guests[0]!.close()
  await expect(page.locator('.seat').getByRole('img', { name: /^Mạng/ })).toHaveCount(2)
})
