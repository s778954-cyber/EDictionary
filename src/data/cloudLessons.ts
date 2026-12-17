// 雲端課程：Supabase 的 lessons 表（Claude 整理好課堂筆記後寫進去），打開課程頁時自動抓到手機。
// 每堂課只在雲端有更新時（updated_at 變了）才存一次；在手機刪掉的課，雲端沒更新就不會再跑回來。
import { db } from './db'
import { cloudConfigured, cloudGet } from './cloud'
import { saveLesson, type LessonRec } from './lesson'

type CloudLesson = { id: string; date: string; data: Omit<LessonRec, 'id' | 'createdAt'>; updated_at: string }
const SEEN = 'cloudLessonsSeen'

/** 抓雲端課程，存進手機。回傳這次新加入或更新的堂數 */
export async function syncCloudLessons(): Promise<number> {
  if (!cloudConfigured || !navigator.onLine) return 0
  const rows = await cloudGet<CloudLesson[]>('lessons?select=id,date,data,updated_at&order=date.asc')
  const seen = ((await db.settings.get(SEEN))?.value ?? {}) as Record<string, string>
  let n = 0
  for (const r of rows) {
    if (seen[r.id] === r.updated_at) continue
    await saveLesson({ ...r.data, date: r.date })
    seen[r.id] = r.updated_at
    n++
  }
  if (n) await db.settings.put({ key: SEEN, value: seen })
  return n
}
