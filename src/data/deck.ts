// 閃卡和測驗共用：決定這一輪要練哪些字。
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, isDue, type EntryRec } from './db'
import { useBookEntries } from './books'

/** 開始時決定這一輪的牌，之後複習結果改變也不會讓牌跳掉；還在讀取時是 null */
export function useDeck(): EntryRec[] | null {
  const [params] = useSearchParams()
  const all = useBookEntries(params.get('book') ?? '')
  // 等複習紀錄讀好再決定牌組，不然還沒讀到的字會被當成「待複習」
  const reviewList = useLiveQuery(() => db.reviews.toArray(), [])
  const [deck, setDeck] = useState<EntryRec[] | null>(null)
  if (all && reviewList && !deck) {
    const reviews = new Map(reviewList.map((r) => [r.entryId, r]))
    const list = params.get('scope') === 'all' ? all : all.filter((e) => isDue(reviews.get(e.id)))
    setDeck(list.length ? list : all)
  }
  return deck
}
