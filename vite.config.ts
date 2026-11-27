import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base: './' 讓打包後的檔案用相對路徑，之後放到 GitHub Pages 子網址也能正常開。
// PWA（離線、加到主畫面）設定留到階段 2。
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true },
  preview: { host: true },
})
