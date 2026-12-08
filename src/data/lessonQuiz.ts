// 課程測驗出題（不用 AI，全部用筆記裡的內容）：
// - cloze   克漏字：課堂例句把片語挖空，選出正確片語
// - meaning 看中文選片語
// - context 課堂情境：「你在課堂上描述○○時用了哪個？」
// - note    筆記附的選擇題（請 NotebookLM 出的課後測驗）
// 錯題再練：同一個字、同一種題型，換一句沒用過的例句（筆記的延伸例句 → 字典例句）。
import { dictExamplePairs, lookup, norm, phraseKeys } from './dict'
import type { EntryRec } from './db'
import type { LessonQ, LessonRec, LessonWord } from './lesson'

export type Kind = 'cloze' | 'meaning' | 'context' | 'note'
export type LQuestion = {
  kind: Kind
  word?: LessonWord // note 題沒有
  prompt: string // 題目（cloze 的句子已經挖空成 ____）
  hint?: string // 句子的中文（結果頁才顯示）
  options: string[]
  answer: number
  why?: string // 結果頁的解說
  sentence?: string // 這題用的英文句子（換句子時用來排除）
  lessonDate?: string
}

const shuffle = <T,>(a: T[]) => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const OWN = "(?:my|your|his|her|its|our|their|one's|someone's|\\w+'s)"

/** 片語在句子裡的寫法：be tied up 在「I am usually tied up with…」裡是 tied up */
export function findInSentence(sentence: string, phrase: string): string | null {
  let toks = norm(phrase).split(' ')
  if (toks.length > 1 && /^(be|to|get)$/.test(toks[0])) toks = toks.slice(1)
  const parts = toks.map((t, i) => {
    if (/^(one's|someone's|somebody's|sb's|my|your)$/.test(t)) return OWN
    if (i === 0) {
      const forms = new Set([t])
      const d = lookup(t)
      for (const p of (d?.exchange ?? '').split('/')) if (p.slice(2)) forms.add(p.slice(2))
      return `(?:${[...forms].map(esc).join('|')})`
    }
    // 名詞單複數：battery → batteries
    return t.length > 3 ? `${esc(t.replace(/y$/, ''))}\\w{0,3}` : esc(t)
  })
  const m = sentence.match(new RegExp(`\\b${parts.join('\\s+')}\\b`, 'i'))
  return m ? m[0] : null
}

/** 這個字所有可用的例句：筆記的（課堂句優先）→ 字典的 */
function sentencesOf(w: LessonWord) {
  const list = [...w.examples.filter((e) => e.fromClass), ...w.examples.filter((e) => !e.fromClass)]
  for (const k of [w.entryId, ...phraseKeys(w.entryId)]) for (const d of dictExamplePairs(k)) list.push({ en: d.en, zh: d.zh })
  const seen = new Set<string>()
  return list.filter((e) => !seen.has(e.en) && seen.add(e.en) && findInSentence(e.en, w.text))
}

type Ctx = { words: LessonWord[]; extra: string[]; zhOf: (w: LessonWord) => string }

/** 錯誤選項：同一堂／同一週的字優先，不夠再用其他課程、單字本的片語 */
function optionsFor(right: string, ctx: Ctx, pick: (w: LessonWord) => string) {
  const pool = shuffle([...new Set(ctx.words.map(pick).filter(Boolean))]).filter((x) => x !== right)
  const more = shuffle(ctx.extra.filter((x) => x !== right && !pool.includes(x)))
  const wrong = [...pool, ...more].slice(0, 3)
  const options = shuffle([right, ...wrong])
  return { options, answer: options.indexOf(right) }
}

function make(kind: Kind, w: LessonWord, ctx: Ctx, used: Set<string>): LQuestion | null {
  const zh = ctx.zhOf(w)
  if (kind === 'cloze') {
    const s = sentencesOf(w).find((e) => !used.has(e.en))
    if (!s) return null
    const hit = findInSentence(s.en, w.text)!
    used.add(s.en)
    return { kind, word: w, prompt: s.en.replace(hit, '_____'), hint: s.zh, sentence: s.en, why: [w.text + (zh ? `：${zh}` : ''), w.note].filter(Boolean).join('　'), ...optionsFor(w.text, ctx, (x) => x.text) }
  }
  if (kind === 'meaning') {
    if (!zh) return null
    return { kind, word: w, prompt: zh, why: w.note, ...optionsFor(w.text, ctx, (x) => x.text) }
  }
  if (!w.context) return null
  return { kind, word: w, prompt: w.context, why: zh ? `${w.text}：${zh}` : w.text, ...optionsFor(w.text, ctx, (x) => x.text) }
}

const fromNote = (q: LessonQ, date?: string): LQuestion => {
  const order = shuffle(q.options.map((_, i) => i))
  return { kind: 'note', prompt: q.q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer), why: q.why, lessonDate: date }
}

export type Built = { list: LQuestion[]; used: Set<string> }

/**
 * 出一輪題。single = 單堂課：每個字出克漏字＋（看中文或情境）；
 * 一週：每個字一題（輪流題型），筆記選擇題最多 10 題。
 */
export function buildLessonQuiz(lessons: LessonRec[], entries: EntryRec[], extraPhrases: string[], single: boolean): Built {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const words: (LessonWord & { date: string })[] = []
  for (const l of lessons) for (const w of l.words) if (!words.some((x) => x.entryId === w.entryId)) words.push({ ...w, date: l.date })
  const ctx: Ctx = { words, extra: extraPhrases, zhOf: (w) => byId.get(w.entryId)?.zh || w.zh }
  const used = new Set<string>()
  const list: LQuestion[] = []
  words.forEach((w, i) => {
    const second: Kind = w.context && i % 2 === 0 ? 'context' : 'meaning'
    const kinds: Kind[] = single ? ['cloze', second] : [(['cloze', 'meaning', 'context'] as Kind[])[i % 3]]
    for (const k of kinds) {
      const q = make(k, w, ctx, used) ?? make(k === 'cloze' ? 'meaning' : 'cloze', w, ctx, used) ?? make('meaning', w, ctx, used)
      if (q && !list.some((x) => x.word?.entryId === w.entryId && x.kind === q.kind)) list.push({ ...q, lessonDate: w.date })
    }
  })
  const notes = shuffle(lessons.flatMap((l) => l.questions.map((q) => fromNote(q, l.date))))
  list.push(...(single ? notes : notes.slice(0, 10)))
  return { list: single ? [...shuffle(list.filter((q) => q.kind !== 'note')), ...list.filter((q) => q.kind === 'note')] : shuffle(list), used }
}

/** 錯題再練：同一種題型，換一句沒出過的句子；沒有新句子就換成另一種題型 */
export function buildRetry(wrong: LQuestion[], lessons: LessonRec[], entries: EntryRec[], extraPhrases: string[], used: Set<string>): LQuestion[] {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const words = lessons.flatMap((l) => l.words)
  const ctx: Ctx = { words, extra: extraPhrases, zhOf: (w) => byId.get(w.entryId)?.zh || w.zh }
  return shuffle(
    wrong.map((q) => {
      if (!q.word) {
        // 筆記的選擇題沒辦法換句子：選項換順序再考一次
        const o = shuffle(q.options.map((_, i) => i))
        return { ...q, options: o.map((i) => q.options[i]), answer: o.indexOf(q.answer) }
      }
      // 都先試「換一句新句子的克漏字」，沒有新句子才換題型
      const order: Kind[] = q.kind === 'context' ? ['cloze', 'meaning', 'context'] : ['cloze', 'context', 'meaning']
      for (const k of order) {
        const n = make(k, q.word, ctx, used)
        if (n) return { ...n, lessonDate: q.lessonDate }
      }
      return q
    }),
  )
}
