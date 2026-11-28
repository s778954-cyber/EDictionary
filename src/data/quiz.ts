// 測驗出題：看英文，四選一選意思。錯誤選項優先從同一批字挑，不夠再用你存過的字、最後才用字典常用字。
import { commonWords } from './dict'
import type { EntryRec } from './db'
import type { Lang } from '../settings'

export type Question = { entry: EntryRec; options: string[]; answer: number }

const shuffle = <T,>(a: T[]) => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}
const short = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

/** 選項上顯示的意思：中文取前兩個，英文取第一句，都截短 */
export function meaningOf(e: { zh: string; en: string }, lang: Lang) {
  const zh = e.zh.split('；').slice(0, 2).join('；').trim()
  const en = e.en.split(/[;¦]/)[0].trim()
  return lang === 'en' ? short(en || zh, 60) : short(zh || en, 24)
}

export function buildQuestions(deck: EntryRec[], extra: EntryRec[], lang: Lang): Question[] {
  const usable = deck.filter((e) => meaningOf(e, lang))
  const pool = (list: { text?: string; zh: string; en: string }[]) => list.map((x) => meaningOf(x, lang)).filter(Boolean)
  const filler = shuffle([...pool(extra), ...pool(shuffle(commonWords(3000).filter((d) => !/男子名|女子名|縮寫|姓氏|\(美\)|\(英\)/.test(d.zh.map((g) => g.text).join('；')))).slice(0, 60).map((d) => ({ zh: d.zh.map((g) => g.text).join('；'), en: d.en })))])
  return shuffle(usable).map((entry) => {
    const right = meaningOf(entry, lang)
    const others = shuffle([...pool(usable.filter((u) => u.id !== entry.id)), ...filler])
    const wrong: string[] = []
    for (const o of others) {
      if (o !== right && !wrong.includes(o)) wrong.push(o)
      if (wrong.length === 3) break
    }
    const options = shuffle([right, ...wrong])
    return { entry, options, answer: options.indexOf(right) }
  })
}
