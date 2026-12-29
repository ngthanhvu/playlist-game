import { expect, type Page } from '@playwright/test'
import { RANKS, SUITS, classify, legalCombos, type Card } from '../packages/game-core/src/index'

export async function createRoom(page: Page, name = 'Vũ') {
  await page.goto('/')
  await page.getByLabel('Tên của bạn').fill(name)
  await page.getByRole('button', { name: 'Tạo phòng' }).click()
  // Lần đầu bản dev phải biên dịch trang phòng nên có thể lâu.
  await expect(page.getByLabel('Link mời')).toBeVisible({ timeout: 15_000 })
  return page.getByLabel('Link mời').inputValue()
}

/** Phòng chờ trên điện thoại dọc chia hai thẻ: 0 là người chơi, 1 là trò chơi. Màn rộng thì không có thẻ. */
export async function roomTab(page: Page, index: 0 | 1) {
  const tab = page.getByRole('tab').nth(index)
  if (await tab.isVisible()) await tab.click()
}

export async function addBots(page: Page, count: number) {
  await roomTab(page, 0)
  for (let i = 0; i < count; i++) {
    const before = await page.locator('.remove').count()
    await page.getByRole('button', { name: 'Thêm bot' }).click()
    await expect(page.locator('.remove')).toHaveCount(before + 1)
  }
}

/** Chia ván mới. Gặp ván tới trắng thì bảng kết quả hiện lại ngay, nên chia tiếp. */
export async function dealAgain(page: Page) {
  const dialog = page.getByRole('dialog')
  for (let i = 0; i < 5; i++) {
    await dialog.getByRole('button', { name: 'Chia ván mới' }).click()
    await page.waitForTimeout(500)
    if (!(await dialog.filter({ hasText: 'Tới trắng' }).isVisible())) break
  }
  await expect(dialog).toBeHidden()
}

/** Mở bảng đủ bài và ghi chú từng người từ thẻ kết quả gọn. */
export const openDetails = (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'Chi tiết' }).click()

export const start = (page: Page) => page.getByRole('button', { name: 'Bắt đầu' }).click()

/** Các phần quan trọng bị tràn ra ngoài màn hình, hoặc phần giữa bàn đè lên ghế và nút. */
export const outside = (page: Page) =>
  page.evaluate(() => {
    const name = (el: Element) => `${el.tagName}.${el.className} ${el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30)}`
    const all = (selector: string) =>
      [...document.querySelectorAll(selector)].map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.width > 0)
    const spilled = all('.hand button, .number, .actions button, .mine input, .mine .card, .seat, .center *, .corner > *')
      .filter(({ r }) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
      .map(({ el }) => `tràn: ${name(el)}`)
    const blocks = all('.seat, .hint > *, .actions .btn, .corner a, .corner button')
    const covered = all('.center p, .center .card, .center .slot').flatMap(({ el, r }) =>
      blocks
        .filter(({ r: b }) => r.left < b.right - 1 && b.left < r.right - 1 && r.top < b.bottom - 1 && b.top < r.bottom - 1)
        .map((block) => `đè: ${name(el)} lên ${name(block.el)}`),
    )
    // Khung và bài của các ghế không được chồng lên nhau, lên nút hay lên lời nhắc.
    const parts = [...all('.seat .box'), ...all('.seat .back'), ...all('.bar .btn, .hint > *, .corner > *')]
    const stacked = parts.flatMap(({ el, r }, i) =>
      parts.slice(i + 1)
        .filter(({ el: other, r: b }) => el.closest('.seat, .mine, .corner') !== other.closest('.seat, .mine, .corner') &&
          r.left < b.right - 1 && b.left < r.right - 1 && r.top < b.bottom - 1 && b.top < r.bottom - 1)
        .map((other) => `chồng: ${name(el)} lên ${name(other.el)}`),
    )
    const loose = all('.seat .back').filter(({ el, r }) => {
      const seat = el.closest('.seat')!
      const s = seat.getBoundingClientRect()
      const box = seat.querySelector('.box')!.getBoundingClientRect()
      const onBox = r.left < box.right && box.left < r.right && r.top < box.bottom && box.top < r.bottom
      return onBox || r.left < s.left - 1 || r.right > s.right + 1 || r.bottom > s.bottom + 1
    })
    return [...spilled, ...covered, ...stacked, ...loose.map(({ el }) => `lòi khỏi ghế hoặc đè khung: ${name(el)}`)]
  })

/** Khoảng trống nhỏ nhất giữa hai ghế bất kỳ, tính cả khung và bài. */
export const seatGap = (page: Page) =>
  page.evaluate(() => {
    const seats = [...document.querySelectorAll('.seat')].map((seat) => {
      const parts = [...seat.querySelectorAll('.box, .back')].map((el) => el.getBoundingClientRect())
      return {
        left: Math.min(...parts.map((r) => r.left)), right: Math.max(...parts.map((r) => r.right)),
        top: Math.min(...parts.map((r) => r.top)), bottom: Math.max(...parts.map((r) => r.bottom)),
      }
    })
    return Math.min(...seats.flatMap((a, i) => seats.slice(i + 1).map((b) =>
      Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.bottom, b.top - a.bottom)))))
  })

export const toCard = (label: string): Card =>
  RANKS.indexOf(label.slice(0, -1) as (typeof RANKS)[number]) * 4 +
  SUITS.indexOf(label.slice(-1) as (typeof SUITS)[number])

/** Đọc bàn chơi đúng như người chơi: qua những gì hiện trên màn hình. */
const readTienLen = (page: Page) =>
  page.evaluate(() => ({
    over: !!document.querySelector('[role=dialog]'),
    myTurn: !!document.querySelector('.mine.active'),
    hint: document.querySelector('.hint [role=status]')?.textContent ?? '',
    hand: [...document.querySelectorAll('.hand button')].map((b) => b.getAttribute('aria-label')!),
    pile: document.querySelector('.pile')?.getAttribute('aria-label') ?? '',
  }))

/** Đánh Tiến lên bằng giao diện tới hết ván. */
export async function playTienLen(page: Page, onFirstPlay?: () => Promise<unknown>) {
  while (true) {
    await expect(page.locator('.mine.active, [role=dialog]').first()).toBeVisible({ timeout: 60_000 })
    const table = await readTienLen(page)
    if (table.over) return
    if (!table.myTurn) continue
    const must = /Đánh bộ có (\S+)/.exec(table.hint)?.[1]
    const options = legalCombos(
      table.hand.map(toCard),
      table.pile ? classify(table.pile.split(' ').map(toCard)) : null,
      must ? toCard(must) : null,
    )
    if (options.length === 0) {
      await page.getByRole('button', { name: 'Bỏ lượt' }).click({ timeout: 5000 })
    } else {
      const combo = options.reduce((a, b) => (b.cards.length > a.cards.length ? b : a))
      // Chạm một lá có thể nhấc cả bộ khác, nên bỏ lá thừa trước rồi mới chọn thêm, tới khi đúng bộ cần đánh.
      const wanted = combo.cards.map((card) => table.hand.map(toCard).indexOf(card))
      for (let taps = 0; taps < 40; taps++) {
        const up = await page.locator('.hand button').evaluateAll((cards) => cards.flatMap((card, i) => (card.ariaPressed === 'true' ? [i] : [])))
        const next = up.find((i) => !wanted.includes(i)) ?? wanted.find((i) => !up.includes(i))
        if (next === undefined) break
        // Chạm vào mép trái: phần luôn lộ ra khi bài xếp chồng.
        await page.locator('.hand button').nth(next).click({ position: { x: 12, y: 20 } })
      }
      await expect(page.getByText('Đánh được')).toBeVisible()
      await onFirstPlay?.()
      onFirstPlay = undefined
      await page.getByRole('button', { name: /^Đánh/ }).click()
    }
    await expect.poll(async () => {
      const now = await readTienLen(page)
      return now.over || !now.myTurn || now.hand.length !== table.hand.length || now.pile !== table.pile
    }).toBe(true)
  }
}

export const pickGame = async (page: Page, name: string) => {
  await roomTab(page, 1)
  await page.getByRole('radio', { name: new RegExp(`^${name}`) }).check({ force: true })
  await expect(page.getByRole('radio', { name: new RegExp(`^${name}`) })).toBeChecked()
}

/**
 * Chơi tới hết ván: mỗi khi tới lượt thì gọi `act`. Dùng cho game mà trạng thái bàn đổi sau mỗi nước.
 */
export async function playRound(page: Page, act: () => Promise<unknown>) {
  const over = page.getByRole('dialog')
  while (true) {
    await expect(page.locator('.mine.active, [role=dialog]').first()).toBeVisible({ timeout: 60_000 })
    if (await over.isVisible()) return
    await act()
    await page.waitForTimeout(60)
  }
}

/** Đánh lá hợp lệ đầu tiên, không có thì bốc. */
export async function actUno(page: Page) {
  const move = await page.evaluate(() => {
    const active = document.querySelector('.mine.active')
    if (!active) return 'none'
    const good = [...document.querySelectorAll<HTMLElement>('.hand button')].find((b) => !b.querySelector('.off'))
    if (!good) return 'draw'
    if (good.getAttribute('aria-pressed') !== 'true') good.click()
    return 'play'
  })
  if (move === 'none') return
  // Giữa lúc đọc và bấm, trạng thái có thể đã đổi: bấm hụt thì vòng sau thử lại.
  const click = (name: RegExp) => page.getByRole('button', { name }).click({ timeout: 1500 }).catch(() => {})
  if (move === 'draw') return click(/^(Bốc|Giữ)/)
  const uno = page.getByRole('button', { name: 'Hô UNO' })
  if (await uno.isVisible()) await uno.click({ timeout: 1000 }).catch(() => {})
  await click(/^Đánh/)
  const red = page.getByRole('button', { name: 'đỏ', exact: true })
  if (await red.isVisible()) await red.click({ timeout: 1000 }).catch(() => {})
}

/** Bấm nút hợp lệ cuối cùng trong thanh nút; với Xì dách nghĩa là dằn khi được, không thì rút. */
export async function actLastButton(page: Page) {
  await page.evaluate(() => {
    if (!document.querySelector('.mine.active')) return
    ;[...document.querySelectorAll<HTMLButtonElement>('.actions button:not(:disabled)')].pop()?.click()
  })
}
