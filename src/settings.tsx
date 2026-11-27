// 設定（介面語言、外觀、字體大小）。改了立刻套用到整個 App。
// 存在本機資料庫（IndexedDB）；另外在 localStorage 留一份，讓 App 一打開就用對的外觀，不會閃一下。
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import zh, { type Messages } from './i18n/zh'
import en from './i18n/en'
import { db } from './data/db'

export type Lang = 'zh' | 'en'
export type ThemePref = 'system' | 'dark' | 'light'
export type FontSize = 's' | 'm' | 'l' | 'xl'

type Settings = { lang: Lang; theme: ThemePref; font: FontSize }
const DEFAULTS: Settings = { lang: 'zh', theme: 'dark', font: 'm' }
const KEY = 'edictionary.settings'
const MESSAGES: Record<Lang, Messages> = { zh, en }

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) }
  } catch {
    /* 私密瀏覽等情況讀不到，就用預設值 */
  }
  return DEFAULTS
}

type Ctx = Settings & {
  set: (patch: Partial<Settings>) => void
  t: (key: keyof Messages, vars?: Record<string, string | number>) => string
}
const SettingsContext = createContext<Ctx | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Settings>(load)

  // 以資料庫裡的設定為準（localStorage 被清掉時也找得回來）
  useEffect(() => {
    db.settings.get('prefs').then((r) => {
      if (r?.value) setS((prev) => ({ ...prev, ...(r.value as Partial<Settings>) }))
    }, () => {})
  }, [])

  const set = useCallback((patch: Partial<Settings>) => {
    setS((prev) => {
      const next = { ...prev, ...patch }
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {
        /* 存不了也沒關係，這次開著時仍有效 */
      }
      db.settings.put({ key: 'prefs', value: next }).catch(() => {})
      return next
    })
  }, [])

  // 把外觀、字體、語言寫到 <html> 上，CSS 變數會跟著切換。
  useEffect(() => {
    const root = document.documentElement
    root.dataset.font = s.font
    root.lang = s.lang === 'zh' ? 'zh-Hant' : 'en'
    const apply = () => {
      const dark = s.theme === 'system' ? window.matchMedia('(prefers-color-scheme: dark)').matches : s.theme === 'dark'
      root.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0B0E10' : '#F4F7F6')
    }
    apply()
    if (s.theme !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [s.theme, s.font, s.lang])

  const t = useCallback(
    (key: keyof Messages, vars?: Record<string, string | number>) => {
      let str = MESSAGES[s.lang][key]
      if (vars) for (const [k, v] of Object.entries(vars)) str = str.split(`{${k}}`).join(String(v))
      return str
    },
    [s.lang],
  )

  const value = useMemo(() => ({ ...s, set, t }), [s, set, t])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings() {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider')
  return ctx
}
