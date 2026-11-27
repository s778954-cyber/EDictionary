// 單字本相關的「即時資料」：資料庫一改，畫面自動更新。
import { useLiveQuery } from 'dexie-react-hooks'
import { db, isDue, type EntryRec, type ReviewRec } from './db'

export const useBooks = () => useLiveQuery(() => db.books.orderBy('order').toArray(), []) ?? []
export const useMemberships = () => useLiveQuery(() => db.memberships.toArray(), []) ?? []
export const useReviews = () => {
  const list = useLiveQuery(() => db.reviews.toArray(), [])
  return new Map<string, ReviewRec>((list ?? []).map((r) => [r.entryId, r]))
}

/** 一本單字本裡的條目（新加的在前面）；還在讀取時是 undefined */
export function useBookEntries(bookId: string): EntryRec[] | undefined {
  return useLiveQuery(async () => {
    const ms = await db.memberships.where('bookId').equals(bookId).toArray()
    ms.sort((a, b) => b.addedAt - a.addedAt)
    const recs = await db.entries.bulkGet(ms.map((m) => m.entryId))
    return recs.filter((r): r is EntryRec => !!r)
  }, [bookId])
}

export const dueCount = (recs: EntryRec[], reviews: Map<string, ReviewRec>) => recs.filter((r) => isDue(reviews.get(r.id))).length
