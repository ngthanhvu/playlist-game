import { expect, test, type Page } from '@playwright/test'
import { addBots, createRoom, openDetails, pickGame, roomTab, start } from './helpers'

/** Từ điện thoại nhỏ còn thanh địa chỉ tới màn hình lớn. */
const SIZES = [[1920, 911], [320, 568], [375, 553], [375, 667], [390, 844], [667, 331], [740, 360], [820, 1180], [1280, 600], [1280, 800], [1920, 1080]] as const

/** Trang bị cuộn, tờ giấy bị cắt, hoặc nút nằm ngoài màn hình. */
const misfits = (page: Page, where: string) =>
  page.evaluate((where) => {
    const bad: string[] = []
    const { scrollHeight, scrollWidth } = document.documentElement
    if (scrollHeight > innerHeight + 1) bad.push(`cuộn dọc ${scrollHeight - innerHeight}px`)
    if (scrollWidth > innerWidth + 1) bad.push(`cuộn ngang ${scrollWidth - innerWidth}px`)
    for (const el of document.querySelectorAll('.sheet')) {
      if (el.scrollHeight > el.clientHeight + 1) bad.push(`tờ ${el.className} bị cắt ${el.scrollHeight - el.clientHeight}px`)
    }
    for (const el of document.querySelectorAll('button, a, input, select')) {
      const r = el.getBoundingClientRect()
      if (!r.width || el.closest('ul, ol')) continue // danh sách dài được cuộn trong khung
      if (r.top < -1 || r.left < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1) bad.push(`ngoài màn hình: ${el.getAttribute('aria-label') ?? el.textContent}`)
    }
    return bad.map((text) => `${where} ${innerWidth}x${innerHeight}: ${text}`)
  }, where)

async function everySize(page: Page, where: string, shots: string | undefined) {
  const bad: string[] = []
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(80)
    // Chờ hiệu ứng hiện ra chạy xong rồi mới đo.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished)))
    bad.push(...(await misfits(page, where)))
    if (shots) await page.screenshot({ path: `${shots}/${where}-${width}x${height}.png`, animations: 'disabled' })
  }
  return bad
}
/**
 * Vị trí từng phần tử không được đổi khi CSS của các component nạp theo thứ tự khác:
 * mở thẳng link phòng thì thứ tự khác với đi từ sảnh vào.
 */
async function orderBugs(page: Page, where: string) {
  const measure = () => page.evaluate(() =>
    [...document.querySelectorAll('main *, dialog *')].filter((el) => !el.closest('.night, svg, .ping i')).map((el) => {
      const r = el.getBoundingClientRect()
      return `${el.tagName}.${el.getAttribute('class') ?? ''} ${[r.x, r.y, r.width, r.height].map(Math.round)}`
    }))
  const flip = () => page.evaluate(() =>
    [...document.querySelectorAll('style')].filter((el) => el.textContent.includes('data-v-')).reverse().forEach((el) => document.head.append(el)))
  const settle = () => page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished)))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const bad: string[] = []
  for (const [width, height] of [[375, 667], [740, 360], [1920, 911]] as const) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(100)
    await settle()
    const before = await measure()
    await flip()
    await page.waitForTimeout(100)
    await settle()
    const after = await measure()
    await flip()
    bad.push(...before.flatMap((text, i) => (text === after[i] ? [] : [`${where} ${width}x${height}: ${text} -> ${after[i]}`])).slice(0, 5))
  }
  return bad
}

const shots = process.env.SHOTS
test.setTimeout(100_000)
test.use({ actionTimeout: 8000 })
test.beforeEach(({}, info) => test.skip(info.project.name !== 'may-tinh', 'Tự đổi cỡ màn hình, chạy một lần là đủ'))

/** Giả như đã có 9 trò chơi, để thêm game mới không làm vỡ sảnh và phòng chờ. */
const nineGames = (page: Page) =>
  page.evaluate(() => {
    const grid = document.querySelector<HTMLElement>('.tiles, .choices')!
    while (grid.children.length < 9) grid.append(grid.children[0]!.cloneNode(true))
    // Trang vẽ lại thì style gắn thẳng vào ô lưới bị ghi đè, nên đặt bằng luật riêng.
    document.head.insertAdjacentHTML('beforeend', '<style>.tiles, .choices { --cols: 5 !important; }</style>')
    grid.classList.add('dense')
  })

test('sảnh và bảng đăng nhập vừa một màn hình', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Tạo phòng' })).toBeVisible()
  const bad = await everySize(page, 'sanh', shots)
  bad.push(...(await orderBugs(page, 'sanh')))
  await nineGames(page)
  bad.push(...(await everySize(page, 'sanh-9-tro', shots)))
  await page.getByRole('tab', { name: 'Tìm phòng' }).click()
  bad.push(...(await everySize(page, 'tim-phong', shots)))
  await page.getByRole('button', { name: /Đổi nhân vật/ }).click()
  bad.push(...(await everySize(page, 'nhan-vat', shots)))
  await page.getByRole('radio', { name: /./ }).last().click()
  await page.getByRole('button', { name: /Đăng nhập/ }).click()
  await page.getByRole('dialog').getByRole('radio', { name: 'Tạo tài khoản' }).check()
  bad.push(...(await everySize(page, 'dang-nhap', shots)))
  expect(bad).toEqual([])
})

test('phòng chờ vừa một màn hình, kể cả bàn đông', async ({ page }) => {
  await createRoom(page)
  const bad: string[] = []
  await pickGame(page, 'UNO')
  await addBots(page, 9)
  bad.push(...(await everySize(page, 'cho-10-nguoi', shots)))
  bad.push(...(await orderBugs(page, 'cho')))
  // Mở thẳng link phòng chứ không đi từ sảnh vào.
  await page.reload()
  await expect(page.getByLabel('Link mời')).toBeVisible()
  bad.push(...(await everySize(page, 'tai-lai', shots)))
  await page.setViewportSize({ width: 375, height: 667 })
  await roomTab(page, 1)
  bad.push(...(await everySize(page, 'cho-uno', shots)))
  await nineGames(page)
  bad.push(...(await everySize(page, 'cho-9-tro', shots)))
  expect(bad).toEqual([])
})

test('ví xu và phòng ăn xu vừa một màn hình', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /Đăng nhập/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Tạo tài khoản' }).check()
  await dialog.getByLabel('Tên đăng nhập').fill(`vua_${Date.now()}`.slice(-16))
  await dialog.getByLabel('Mật khẩu').fill('matkhau')
  await dialog.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await page.getByRole('link', { name: /Ví xu của/ }).click()
  const bad: string[] = []
  for (const name of ['Điểm danh', 'Nhiệm vụ', 'Vòng quay', 'Lịch sử']) {
    await page.getByRole('tab', { name }).click()
    bad.push(...(await everySize(page, `vi-${name.replace(' ', '-')}`, shots)))
    bad.push(...(await orderBugs(page, name)))
  }
  await createRoom(page)
  await page.setViewportSize({ width: 375, height: 667 })
  await roomTab(page, 1)
  await page.getByRole('radio', { name: /Ăn xu/ }).click()
  await expect(page.getByRole('radio', { name: '500' })).toBeVisible()
  bad.push(...(await everySize(page, 'cho-an-xu', shots)))
  expect(bad).toEqual([])
})

test('bảng kết quả bàn đông: chỉ danh sách cuộn', async ({ page }) => {
  await createRoom(page)
  await pickGame(page, 'Bài cào')
  await addBots(page, 9)
  await start(page)
  const result = page.getByRole('dialog')
  while (!(await result.isVisible())) {
    await page.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>('.mine.active .actions button:not(:disabled)')].pop()?.click())
    await page.waitForTimeout(100)
  }
  await page.waitForTimeout(600)
  expect(await everySize(page, 'ket-qua', shots)).toEqual([])
  await openDetails(page)
  expect(await everySize(page, 'ket-qua-chi-tiet', shots)).toEqual([])
  expect(await orderBugs(page, 'ban-choi')).toEqual([])
})
