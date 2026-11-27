import { useState } from 'react'
import type { Book } from './data/mock'
import type { Lang } from './settings'

export const bookName = (b: Book, lang: Lang) => b.name[lang]

/**
 * 「顯示／隱藏中文」：中文模式預設顯示，English 模式預設隱藏。
 * 切換語言時回到該語言的預設。
 */
export function useShowZh(lang: Lang) {
  const [o, setO] = useState<{ lang: Lang; show: boolean } | null>(null)
  const show = o && o.lang === lang ? o.show : lang !== 'en'
  return [show, () => setO({ lang, show: !show })] as const
}
