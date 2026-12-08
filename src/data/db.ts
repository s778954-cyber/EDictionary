// 手機上的本機資料庫（IndexedDB，用 Dexie 操作）。
// 存「你的東西」：收進單字本的條目、例句、單字本、歸屬、複習狀態、設定。
// 字典本身不放這裡（字典是唯讀的 public/dict/*.tsv）。
import Dexie, { type Table } from 'dexie'
import type { LessonRec } from './lesson'

export type BookIcon = 'work' | 'home' | 'cart' | 'food'
export type Book = {
  id: string
  kind: 'scenario' | 'inbox' | 'lesson' // lesson：一堂課的單字（在「課程」分頁）
  name: { zh: string; en: string }
  icon?: BookIcon
  order: number
  createdAt: number
}

/** 條目：存的時候把字典內容複製一份，之後自己改中文也存在這裡 */
export type EntryRec = {
  id: string // 小寫的英文，例如 confident、run out of
  text: string
  type: 'word' | 'phrase'
  pos: string
  zh: string
  en: string
  source: 'dict' | 'online' | 'manual' | 'import'
  zhEdited?: boolean
  mine?: string // 「我的例句」欄
  audio?: Blob // 連網抓到的美式音檔（抓不到就沒有，改用手機語音）
  onlineChecked?: boolean // 已經連網補抓過例句、音檔
  createdAt: number
}

export type ExampleRec = {
  id?: number
  entryId: string
  text: string
  source: 'online' | 'mine' | 'import'
  zh?: string // 這句的中文翻譯（可自己補、可改）
  bookId?: string
  createdAt: number
}
export type Membership = { bookId: string; entryId: string; addedAt: number }
export type ReviewRec = { entryId: string; due: number; right: number; wrong: number }
export type SettingRec = { key: string; value: unknown }
/** 雲端單字本（Supabase words 表）在手機上的副本：沒網路時也能看 */
export type CloudWord = {
  english: string
  chinese: string
  pos: string
  example: string
  type: string
  category: string
  subcategory: string
  created_at: string
}

class EDictionaryDB extends Dexie {
  entries!: Table<EntryRec, string>
  examples!: Table<ExampleRec, number>
  books!: Table<Book, string>
  memberships!: Table<Membership, [string, string]>
  reviews!: Table<ReviewRec, string>
  settings!: Table<SettingRec, string>
  cloudWords!: Table<CloudWord, string>
  lessons!: Table<LessonRec, string>

  constructor() {
    super('edictionary')
    this.version(1).stores({
      entries: 'id, type, createdAt',
      examples: '++id, entryId',
      books: 'id, kind, order',
      memberships: '[bookId+entryId], bookId, entryId',
      reviews: 'entryId, due',
      settings: 'key',
    })
    this.version(2).stores({ cloudWords: 'english, category' })
    this.version(3).stores({ lessons: 'id, date' })
    // 第一次打開：建好 4 本情境單字本（空的）和「待整理」
    this.on('populate', (tx) => {
      const now = Date.now()
      const seed: Book[] = [
        { id: 'work', kind: 'scenario', name: { zh: '工作', en: 'Work' }, icon: 'work', order: 1, createdAt: now },
        { id: 'daily', kind: 'scenario', name: { zh: '日常生活', en: 'Daily life' }, icon: 'home', order: 2, createdAt: now },
        { id: 'market', kind: 'scenario', name: { zh: '超市', en: 'Supermarket' }, icon: 'cart', order: 3, createdAt: now },
        { id: 'food', kind: 'scenario', name: { zh: '餐廳', en: 'Restaurant' }, icon: 'food', order: 4, createdAt: now },
        { id: INBOX, kind: 'inbox', name: { zh: '待整理', en: 'Inbox' }, order: 0, createdAt: now },
      ]
      tx.table('books').bulkAdd(seed)
    })
  }
}

export const INBOX = 'inbox'
export const db = new EDictionaryDB()

// ── 單字本 ──
export async function createBook(name: string) {
  const last = await db.books.orderBy('order').last()
  const id = `b${Date.now().toString(36)}`
  await db.books.add({ id, kind: 'scenario', name: { zh: name, en: name }, order: (last?.order ?? 0) + 1, createdAt: Date.now() })
  return id
}
export async function renameBook(id: string, name: string) {
  await db.books.update(id, { name: { zh: name, en: name } })
}
export async function deleteBook(id: string) {
  await db.transaction('rw', db.books, db.memberships, async () => {
    await db.memberships.where('bookId').equals(id).delete()
    await db.books.delete(id)
  })
}

// ── 條目與歸屬 ──
/** 確保條目存在資料庫（第一次存時用 make() 產生內容） */
export async function ensureEntry(id: string, make: () => EntryRec | Promise<EntryRec>) {
  const has = await db.entries.get(id)
  if (has) return has
  const rec = await make()
  await db.entries.put(rec)
  return rec
}

/** 設定一個條目屬於哪幾本（勾選結果整個覆蓋） */
export async function setBooks(entryId: string, bookIds: string[]) {
  await db.transaction('rw', [db.memberships, db.books, db.lessons, db.entries], async () => {
    const now = Date.now()
    const cur = await db.memberships.where('entryId').equals(entryId).toArray()
    const curIds = cur.map((m) => m.bookId)
    const del = curIds.filter((b) => !bookIds.includes(b))
    const add = bookIds.filter((b) => !curIds.includes(b))
    await db.memberships.bulkDelete(del.map((b) => [b, entryId] as [string, string]))
    await db.memberships.bulkPut(add.map((bookId) => ({ bookId, entryId, addedAt: now })))
    // 課程單字本：課程的字表（lessons.words）跟著加／移除
    const rec = await db.entries.get(entryId)
    for (const id of [...add, ...del].filter((b) => b.startsWith('lesson-'))) {
      const l = await db.lessons.get(id)
      if (!l) continue
      const has = l.words.some((w) => w.entryId === entryId)
      if (add.includes(id) && !has && rec) l.words.push({ entryId, text: rec.text, pos: rec.pos, zh: rec.zh, examples: [] })
      else if (del.includes(id) && has) l.words = l.words.filter((w) => w.entryId !== entryId)
      else continue
      await db.lessons.put(l)
    }
  })
}

export async function updateEntry(id: string, patch: Partial<EntryRec>) {
  await db.entries.update(id, patch)
}

// ── 例句 ──
export async function addExample(entryId: string, text: string, source: ExampleRec['source'], bookId?: string, zh?: string) {
  const t = text.trim()
  if (!t) return
  const dup = await db.examples.where('entryId').equals(entryId).filter((x) => x.text === t).count()
  if (dup) return
  await db.examples.add({ entryId, text: t, source, bookId, zh: zh?.trim() || undefined, createdAt: Date.now() })
}
export const deleteExample = (id: number) => db.examples.delete(id)
export const setExampleZh = (id: number, zh: string) => db.examples.update(id, { zh: zh.trim() || undefined })

// ── 複習 ──
const DAY = 24 * 60 * 60 * 1000
/** 「記得了」→ 隔幾天再出現（1、3、7、14…天）；「還不熟」→ 馬上還會出現 */
export async function recordReview(entryId: string, ok: boolean) {
  const r = (await db.reviews.get(entryId)) ?? { entryId, due: 0, right: 0, wrong: 0 }
  if (ok) {
    r.right += 1
    const days = [1, 3, 7, 14, 30][Math.min(r.right - 1, 4)]
    r.due = Date.now() + days * DAY
  } else {
    r.wrong += 1
    r.due = 0
  }
  await db.reviews.put(r)
}
export const isDue = (r?: ReviewRec) => !r || r.due <= Date.now()

// ── 最近搜尋（只留 8 筆） ──
export type Recent = { text: string; type: 'word' | 'phrase' }
export async function pushRecent(item: Recent) {
  const cur = ((await db.settings.get('recent'))?.value as Recent[] | undefined) ?? []
  const next = [item, ...cur.filter((x) => x.text !== item.text)].slice(0, 8)
  await db.settings.put({ key: 'recent', value: next })
}
