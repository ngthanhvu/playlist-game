import { defineConfig } from '@playwright/test'

/** Đặt E2E_URL để chạy trên bản đã triển khai (ví dụ Docker Compose) thay vì bản dev. */
const url = process.env.E2E_URL

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  fullyParallel: true,
  use: { baseURL: url ?? 'http://localhost:3100', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'dien-thoai-doc', use: { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true } },
    { name: 'dien-thoai-ngang', use: { viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true } },
    { name: 'may-tinh', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: url
    ? undefined
    : [
        { command: 'pnpm --filter @game/server start', url: 'http://localhost:2567/health', env: { BOT_DELAY_MS: '100', PAUSE_SCALE: '0.2', NEXT_ROUND_MS: '60000', TARGET_SCALE: '0.4', DATA_FILE: ':memory:', MAX_REGISTERS: '1000' } },
        { command: 'pnpm --filter @game/web dev', url: 'http://localhost:3100', timeout: 60_000 },
      ],
})
