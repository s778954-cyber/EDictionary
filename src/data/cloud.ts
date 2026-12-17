// 雲端單字本：從 Supabase 的 words 表讀資料，存一份在手機（Dexie），沒網路時看手機裡的副本。
// 只用公開金鑰「讀」資料；新增單字用 scripts/import-words.mjs（見 README）。
import { useCallback, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addExample, createBook, db, type CloudWord, type EntryRec } from './db'
import { loadDict } from './dict'
import { entryId, guessType, recFromView, viewOf } from './entry'
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from '../cloudConfig'

const URL = (import.meta.env.VITE_SUPABASE_URL || SUPABASE_URL)?.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '') // 多貼了 /rest/v1/ 也沒關係
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || SUPABASE_PUBLIC_KEY)?.trim()
export const cloudConfigured = !!(URL && KEY)

/** 用公開金鑰讀 Supabase 的一張表（只能讀） */
export async function cloudGet<T>(query: string): Promise<T> {
  const headers: Record<string, string> = { apikey: KEY! }
  if (!KEY!.startsWith('sb_')) headers.Authorization = `Bearer ${KEY}` // 舊版 anon 金鑰（JWT）要多帶這個
  const r = await fetch(`${URL}/rest/v1/${query}`, { headers })
  if (!r.ok) throw new Error(`${r.status}`)
  return r.json()
}

const fetchWords = () => cloudGet<CloudWord[]>('words?select=english,chinese,pos,example,type,category,subcategory,created_at&order=created_at.asc,id.asc')

/** 從雲端抓最新資料，整份換掉手機裡的副本 */
export async function syncCloud() {
  const words = await fetchWords()
  await db.transaction('rw', db.cloudWords, db.settings, async () => {
    await db.cloudWords.clear()
    await db.cloudWords.bulkPut(words)
    await db.settings.put({ key: 'cloudSyncedAt', value: Date.now() })
  })
  return words.length
}

export type SyncState = 'off' | 'syncing' | 'ok' | 'offline' | 'error'

/** 雲端單字本：畫面打開時自動同步一次；回傳手機裡的副本與同步狀態 */
export function useCloudWords() {
  // 依雲端加入的順序排（手機資料庫預設照英文字母排）
  const words = useLiveQuery(() => db.cloudWords.toArray().then((ws) => ws.sort((a, b) => a.created_at.localeCompare(b.created_at))), [])
  const syncedAt = useLiveQuery(() => db.settings.get('cloudSyncedAt'), [])?.value as number | undefined
  const [state, setState] = useState<SyncState>(cloudConfigured ? 'syncing' : 'off')
  const sync = useCallback(async () => {
    if (!cloudConfigured) return
    if (!navigator.onLine) return setState('offline')
    setState('syncing')
    try {
      await syncCloud()
      setState('ok')
    } catch {
      setState(navigator.onLine ? 'error' : 'offline')
    }
  }, [])
  useEffect(() => {
    void sync()
  }, [sync])
  return { words, syncedAt, state, sync }
}

// ── 整合進「我的情境本」 ──
// 每個雲端分類（category）對應一本情境單字本（同名的就沿用，例如「工作」），
// 字存成條目：中文用雲端的、詞性用雲端的、例句記成「匯入」。已經在那本的字會跳過。

const typeOf = (w: CloudWord) => (w.type === '片語' ? 'phrase' : w.type === '單字' ? 'word' : guessType(w.english))

/** 還沒放進對應單字本的雲端字數 */
export function usePendingMerge(words: CloudWord[] | undefined) {
  return useLiveQuery(async () => {
    if (!words?.length) return 0
    const books = await db.books.where('kind').equals('scenario').toArray()
    const ms = await db.memberships.toArray()
    const have = new Set(ms.map((m) => `${m.bookId}|${m.entryId}`))
    return words.filter((w) => {
      const b = books.find((x) => x.name.zh === w.category)
      return !b || !have.has(`${b.id}|${entryId(w.english)}`)
    }).length
  }, [words])
}

export async function mergeCloudIntoBooks(words: CloudWord[]) {
  await loadDict().catch(() => {}) // 字典載好才能補上英文釋義、詞形
  const bookOf = new Map<string, string>()
  let added = 0
  let newBooks = 0
  for (const w of words) {
    const cat = w.category || '雲端'
    if (!bookOf.has(cat)) {
      const b = (await db.books.where('kind').equals('scenario').toArray()).find((x) => x.name.zh === cat)
      if (b) bookOf.set(cat, b.id)
      else {
        bookOf.set(cat, await createBook(cat))
        newBooks++
      }
    }
    const bookId = bookOf.get(cat)!
    const id = entryId(w.english)
    const type = typeOf(w)
    const rec = await db.entries.get(id)
    if (!rec) {
      const v = viewOf(id)
      const base: EntryRec = v && v.type === type ? recFromView(v, 'import') : { id, text: w.english, type, pos: '', zh: '', en: '', source: 'import', createdAt: Date.now() }
      if (w.chinese) {
        base.zh = w.chinese
        base.zhEdited = true
      }
      if (w.pos) base.pos = w.pos
      await db.entries.put(base)
    } else if (w.chinese && !rec.zhEdited) await db.entries.update(id, { zh: w.chinese, zhEdited: true })
    if (w.example) await addExample(id, w.example, 'import')
    if (!(await db.memberships.get([bookId, id]))) {
      await db.memberships.put({ bookId, entryId: id, addedAt: Date.now() })
      added++
    }
  }
  return { added, newBooks }
}
