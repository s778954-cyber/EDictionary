import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/app.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'

// 離線用的 Service Worker：有新版本就自動換上並重新整理。
// iPhone 主畫面的 App 常常只是「切回來」而不是重開，所以切回來時也檢查一次有沒有新版。
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void reg.update()
    })
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
