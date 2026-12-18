/// <reference types="vite-plugin-pwa/client" />
// 沒有附型別的小套件，在這裡簡單宣告。
declare module 'hypher' {
  export default class Hypher {
    constructor(language: unknown)
    hyphenate(word: string): string[]
  }
}
declare module 'hyphenation.en-us' {
  const patterns: unknown
  export default patterns
}

// 雲端單字本（Supabase）的設定：放在 Vercel 的 Environment Variables，或本機的 .env.local
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}

/** 打包時間（vite.config.ts define），設定頁顯示用 */
declare const __BUILD__: string
