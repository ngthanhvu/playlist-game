import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Test dùng ví tạm trong bộ nhớ, không đụng tới file ví thật.
  test: { include: ['{packages,apps}/*/test/**/*.test.ts'], env: { DATA_FILE: ':memory:' } },
})
