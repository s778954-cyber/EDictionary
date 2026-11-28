// 雲端單字本：從 Supabase 的 words 表讀資料，存一份在手機（Dexie），沒網路時看手機裡的副本。
// 只用公開金鑰「讀」資料；新增單字用 scripts/import-words.mjs（見 README）。
import { useCallback, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type CloudWord } from './db'
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from '../cloudConfig'

const URL = (import.meta.env.VITE_SUPABASE_URL || SUPABASE_URL)?.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '') // 多貼了 /rest/v1/ 也沒關係
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || SUPABASE_PUBLIC_KEY)?.trim()
export const cloudConfigured = !!(URL && KEY)

async function fetchWords(): Promise<CloudWord[]> {
  const headers: Record<string, string> = { apikey: KEY! }
  if (!KEY!.startsWith('sb_')) headers.Authorization = `Bearer ${KEY}` // 舊版 anon 金鑰（JWT）要多帶這個
  const r = await fetch(`${URL}/rest/v1/words?select=english,chinese,pos,example,type,category,subcategory,created_at&order=created_at.asc,id.asc`, { headers })
  if (!r.ok) throw new Error(`${r.status}`)
  return r.json()
}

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
