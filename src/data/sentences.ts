// 句子庫：兩個來源合在一起。
//   1. 基本句子（coreSentences.ts）：面試、餐廳、日常。
//   2. 課堂句子：直接從手機裡的課程讀，不用另外輸入。
//      「我說錯的句子」段落：`32:50 → 錯的句子 → 正確句子 → 原因`
//      「今天要大聲念的句子」段落：`英文句子（中文）`
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import CORE from './coreSentences'

export type SentenceCat = 'interview' | 'restaurant' | 'daily' | 'mistake' | 'lesson'
export type CoreSentence = { cat: 'interview' | 'restaurant' | 'daily'; en: string; zh: string; tip?: string }
export type Sentence = {
  key: string
  cat: SentenceCat
  en: string
  zh?: string
  tip?: string
  wrong?: string // 課堂上原本講錯的句子
  date?: string // 哪一堂課
}

export const SENTENCE_CATS: SentenceCat[] = ['interview', 'restaurant', 'daily', 'mistake', 'lesson']

const ARROW = /\s*(?:→|->)\s*/
const TIME = /^\d{1,2}:\d{2}$/

/** 從一堂課的段落讀出錯句和要大聲念的句子 */
export function lessonSentences(l: { date: string; sections: { title: string; groups: { lines: string[] }[] }[] }): Sentence[] {
  const out: Sentence[] = []
  for (const s of l.sections) {
    const lines = s.groups.flatMap((g) => g.lines)
    if (/說錯|錯句|講錯/.test(s.title)) {
      for (const line of lines) {
        const parts = line.split(ARROW).map((x) => x.trim()).filter(Boolean)
        if (parts.length && TIME.test(parts[0])) parts.shift()
        if (parts.length < 2) continue
        const [wrong, en, ...why] = parts
        out.push({ key: `m|${l.date}|${en}`, cat: 'mistake', en, wrong, tip: why.join(' ') || undefined, date: l.date })
      }
    } else if (/大聲|要念|跟讀|朗讀/.test(s.title)) {
      for (const line of lines) {
        const m = line.match(/^(.*?)\s*[（(]([^（）()]*[㐀-鿿][^（）()]*)[）)]\s*$/)
        const en = (m ? m[1] : line).trim()
        if (!/[a-z]/i.test(en)) continue
        out.push({ key: `l|${l.date}|${en}`, cat: 'lesson', en, zh: m?.[2], date: l.date })
      }
    }
  }
  return out
}

/** 全部句子：基本句子在前，課堂句子新的課排前面 */
export function useSentences(): Sentence[] | undefined {
  const lessons = useLiveQuery(() => db.lessons.orderBy('date').reverse().toArray(), [])
  if (!lessons) return undefined
  const core: Sentence[] = CORE.map((c) => ({ ...c, key: `c|${c.en}` }))
  return [...core, ...lessons.flatMap(lessonSentences)]
}
