// JSON 備份：把「你的東西」（單字本、收進去的字、例句、複習紀錄、最近搜尋）存成一個檔，或從檔案還原。
// 不備份：字典（本來就在 App 裡）、雲端單字本副本（連網會重抓）、連網抓到的音檔（會自動改用手機語音）。
import { db, type Book, type EntryRec, type ExampleRec, type Membership, type ReviewRec } from './db'
import type { LessonRec } from './lesson'

const FORMAT = 'edictionary-backup'
const VERSION = 1

type BackupFile = {
  format: typeof FORMAT
  version: number
  exportedAt: string
  books: Book[]
  entries: Omit<EntryRec, 'audio'>[]
  examples: Omit<ExampleRec, 'id'>[]
  memberships: Membership[]
  reviews: ReviewRec[]
  recent: unknown[]
  lessons?: LessonRec[] // 課程（2026-12 加入；舊備份沒有）
}

export async function buildBackup(): Promise<BackupFile> {
  const [books, entries, examples, memberships, reviews, recent, lessons] = await Promise.all([
    db.books.toArray(),
    db.entries.toArray(),
    db.examples.toArray(),
    db.memberships.toArray(),
    db.reviews.toArray(),
    db.settings.get('recent'),
    db.lessons.toArray(),
  ])
  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    books,
    // 音檔太大，不放進備份；onlineChecked 清掉，之後連網時會重新抓
    entries: entries.map(({ audio: _audio, ...rest }) => ({ ...rest, onlineChecked: false })),
    examples: examples.map(({ id: _id, ...rest }) => rest),
    memberships,
    reviews,
    recent: (recent?.value as unknown[] | undefined) ?? [],
    lessons,
  }
}

/** 產生檔案並下載（iPhone 會跳出「儲存到檔案」） */
export async function downloadBackup() {
  const data = await buildBackup()
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const name = `edictionary-backup-${new Date().toISOString().slice(0, 10)}.json`
  const file = new File([blob], name, { type: 'application/json' })
  // iPhone：優先用分享面板（可選「儲存到檔案」）；不支援就用一般下載
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return data
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return data
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return data
}

export type RestoreResult = { entries: number; books: number; examples: number }

const isArr = (x: unknown): x is unknown[] => Array.isArray(x)

/** 還原：用「合併」的方式，不會蓋掉手機上現有的資料，只補上手機沒有的 */
export async function restoreBackup(text: string): Promise<RestoreResult> {
  let data: Partial<BackupFile>
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('bad')
  }
  if (data.format !== FORMAT || !isArr(data.books) || !isArr(data.entries)) throw new Error('bad')
  const books = data.books as Book[]
  const entries = data.entries as EntryRec[]
  const examples = (isArr(data.examples) ? data.examples : []) as ExampleRec[]
  const memberships = (isArr(data.memberships) ? data.memberships : []) as Membership[]
  const reviews = (isArr(data.reviews) ? data.reviews : []) as ReviewRec[]
  const lessons = (isArr(data.lessons) ? data.lessons : []) as LessonRec[]
  const res: RestoreResult = { entries: 0, books: 0, examples: 0 }

  await db.transaction('rw', [db.books, db.entries, db.examples, db.memberships, db.reviews, db.settings, db.lessons], async () => {
    const haveBooks = new Set(await db.books.toCollection().primaryKeys())
    const newBooks = books.filter((b) => b?.id && !haveBooks.has(b.id))
    await db.books.bulkPut(newBooks)
    res.books = newBooks.length

    const haveEntries = new Set(await db.entries.toCollection().primaryKeys())
    const newEntries = entries.filter((e) => e?.id && !haveEntries.has(e.id))
    await db.entries.bulkPut(newEntries)
    res.entries = newEntries.length

    await db.memberships.bulkPut(memberships.filter((m) => m?.bookId && m?.entryId))

    const haveEx = new Set((await db.examples.toArray()).map((x) => `${x.entryId}\n${x.text}`))
    const newEx = examples
      .filter((x) => x?.entryId && x?.text && !haveEx.has(`${x.entryId}\n${x.text}`))
      .map(({ id: _id, ...rest }) => rest as ExampleRec)
    await db.examples.bulkAdd(newEx)
    res.examples = newEx.length

    const haveRev = new Set(await db.reviews.toCollection().primaryKeys())
    await db.reviews.bulkPut(reviews.filter((r) => r?.entryId && !haveRev.has(r.entryId)))

    const haveLessons = new Set(await db.lessons.toCollection().primaryKeys())
    await db.lessons.bulkPut(lessons.filter((l) => l?.id && !haveLessons.has(l.id)))

    if (!(await db.settings.get('recent')) && isArr(data.recent)) {
      await db.settings.put({ key: 'recent', value: data.recent })
    }
  })
  return res
}
