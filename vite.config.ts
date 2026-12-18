import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// base: './' 讓打包後的檔案用相對路徑，放到 GitHub Pages 子網址（/EDictionary/）也能正常開。
// PWA：把整個 App（含離線字典）存進手機，沒網路也能打開、查字。
// 版本時間：顯示在設定頁，用來確認手機上是不是最新版（台灣時間）
const BUILD = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 16).replace('T', ' ')

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate', // 有新版本時自動更新
      injectRegister: false, // 改在 src/main.tsx 自己註冊（切回 App 時也檢查新版）
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'EDictionary',
        short_name: 'EDictionary',
        description: '個人英文字典：查字、發音、情境單字本',
        lang: 'zh-Hant',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0B0E10',
        theme_color: '#0B0E10',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 字典檔（.tsv）也要存進手機；字典約 4.4 MB，所以放寬單檔上限
        globPatterns: ['**/*.{js,css,html,svg,png,tsv}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        runtimeCaching: [
          {
            // 字型（Google Fonts）第一次載入後存起來，離線也有一樣的字體
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 }, cacheableResponse: { statuses: [0, 200] } },
          },
        ],
      },
    }),
  ],
  server: { host: true },
  preview: { host: true },
})
