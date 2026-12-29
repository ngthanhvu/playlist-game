import { expect, test } from '@playwright/test'

test('Mở trang và tải lại đều có màn chờ trước khi JavaScript chạy', async ({ page }, info) => {
  for (const reload of [false, true]) {
    let release!: () => void
    const scripts = new Promise<void>((resolve) => { release = resolve })
    await page.route('**/*', (route) => route.request().resourceType() === 'script'
      ? scripts.then(() => route.continue())
      : route.continue())
    try {
      if (reload) await page.reload({ waitUntil: 'commit' })
      else await page.goto('/', { waitUntil: 'commit' })
      await expect(page.getByRole('status')).toContainText('Đang tải trò chơi')
      await expect(page.locator('.festival-loading')).toBeInViewport({ ratio: 1 })
      if (reload) await page.screenshot({ path: info.outputPath('loading.png') })
    } finally {
      release()
    }
    await expect(page.getByRole('button', { name: 'Tạo phòng' })).toBeVisible()
    await expect(page.locator('.festival-loading')).toHaveCount(0)
    await page.unrouteAll({ behavior: 'wait' })
  }
})
