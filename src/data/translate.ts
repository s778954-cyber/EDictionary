// 例句自動中文翻譯：MyMemory 免費翻譯服務（不用帳號、0 成本；要連網，每天有額度上限）。
// 翻過的句子存在手機（localStorage），同一句不會再連網；翻不好可以在例句上按「修改」存成自己的翻譯。
import { useEffect, useState } from 'react'

const KEY = 'edict.mt.v1'
const MAX = 3000 // 最多記幾句，超過丟掉最舊的

type Cache = Record<string, string>
let cache: Cache | null = null
const load = (): Cache => {
  if (cache) return cache
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Cache
  } catch {
    cache = {}
  }
  return cache
}
const save = () => {
  try {
    const c = load()
    const keys = Object.keys(c)
    if (keys.length > MAX) for (const k of keys.slice(0, keys.length - MAX)) delete c[k]
    localStorage.setItem(KEY, JSON.stringify(c))
  } catch {
    /* 存不了就只留在這次開啟的記憶體裡 */
  }
}

export const cachedZh = (text: string) => load()[text]

let blockedUntil = 0 // 額度用完或服務出錯時，先停一陣子
const pending = new Map<string, Promise<string | null>>()

/** 翻一句英文 → 台灣繁體中文；失敗回傳 null */
export function translateEn(text: string): Promise<string | null> {
  const hit = cachedZh(text)
  if (hit) return Promise.resolve(hit)
  if (Date.now() < blockedUntil || (typeof navigator !== 'undefined' && !navigator.onLine)) return Promise.resolve(null)
  const p0 = pending.get(text)
  if (p0) return p0
  const p = (async () => {
    try {
      const url = `https://api.mymemory.translated.net/get?langpair=en%7Czh-TW&q=${encodeURIComponent(text.slice(0, 450))}`
      const res = await fetch(url)
      if (!res.ok) throw new Error(String(res.status))
      const j = (await res.json()) as { responseStatus?: number | string; responseData?: { translatedText?: string } }
      const zh = (j.responseData?.translatedText ?? '').trim()
      // 額度用完時會回英文警告，不能當翻譯
      if (Number(j.responseStatus) !== 200 || !zh || /MYMEMORY|QUERY LENGTH|INVALID/i.test(zh) || !/[㐀-鿿]/.test(zh)) {
        if (Number(j.responseStatus) === 429 || /MYMEMORY/i.test(zh)) blockedUntil = Date.now() + 60 * 60e3
        return null
      }
      load()[text] = zh
      save()
      return zh
    } catch {
      blockedUntil = Date.now() + 60e3
      return null
    } finally {
      pending.delete(text)
    }
  })()
  pending.set(text, p)
  return p
}

/** 給畫面用：傳入還沒有中文的英文句子，回傳已翻好的（一句一句慢慢翻，不同時送一堆） */
export function useAutoZh(texts: string[]) {
  const keyStr = texts.join('\u0001')
  const [map, setMap] = useState<Map<string, string>>(() => new Map(texts.flatMap((x) => (cachedZh(x) ? [[x, cachedZh(x)!]] : []))))
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let stop = false
    const todo = keyStr ? keyStr.split('\u0001') : []
    ;(async () => {
      setBusy(true)
      for (const x of todo) {
        if (stop) return
        const zh = await translateEn(x)
        if (stop) return
        if (zh) setMap((m) => new Map(m).set(x, zh))
      }
      if (!stop) setBusy(false)
    })()
    return () => {
      stop = true
    }
  }, [keyStr])
  return { map, busy }
}
