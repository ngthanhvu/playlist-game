import type { ServerResponse } from 'node:http'

/**
 * Vite dev trả CSS hoặc JavaScript trên cùng một địa chỉ .css, tùy cách gọi. Cloudflare đổi `no-cache` thành lưu 4 tiếng,
 * làm trình duyệt lấy nhầm bản và trang đứng. `private` thì Cloudflare để nguyên.
 * Trả lời 304 của Vite không ghi Cache-Control nào, Cloudflare cũng tự thêm 4 tiếng, nên đặt sẵn cho mọi trả lời.
 */
const privateDevFiles = {
  name: 'private-dev-files',
  configureServer(server: { middlewares: { use: (fn: (req: unknown, res: ServerResponse, next: () => void) => void) => void } }) {
    server.middlewares.use((_req, res, next) => {
      const setHeader = res.setHeader.bind(res)
      res.setHeader = (name, value) =>
        setHeader(name, name.toLowerCase() === 'cache-control' && value === 'no-cache' ? 'private, no-cache' : value)
      res.setHeader('Cache-Control', 'private, no-cache')
      next()
    })
  },
}

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  // Bàn chơi chỉ sống trong trình duyệt, không có gì để render trước trên server.
  ssr: false,
  spaLoadingTemplate: './spa-loading-template.html',
  devtools: { enabled: false },
  telemetry: false,
  css: [
    '@fontsource/be-vietnam-pro/400.css',
    '@fontsource/be-vietnam-pro/600.css',
    '@fontsource/be-vietnam-pro/800.css',
    '@fontsource/dela-gothic-one/latin-400.css',
    '@fontsource/dela-gothic-one/latin-ext-400.css',
    '@fontsource/dela-gothic-one/vietnamese-400.css',
    '~/assets/main.css',
  ],
  app: {
    head: {
      htmlAttrs: { lang: 'vi' },
      title: 'Hội Làng',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#1a1746' },
        // Chỉ chơi với bạn bè, không cho máy tìm kiếm lập chỉ mục.
        { name: 'robots', content: 'noindex, nofollow' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },
  devServer: { port: 3100 },
  // Đường dẫn riêng cho bản dev, để không dính file cũ mà Cloudflare và trình duyệt đã lưu. Còn máy nào dính thì tăng số lên.
  $development: { app: { buildAssetsDir: '/_dev3/' } },
  vite: { server: { allowedHosts: ['game.ngthanhvu.com'] }, plugins: [privateDevFiles] },
  // Game server đi chung địa chỉ với trang, như Caddy ở bản Docker, nên chạy được cả sau HTTPS.
  nitro: { devProxy: { '/game': { target: 'http://127.0.0.1:2567', ws: true } } },
})
