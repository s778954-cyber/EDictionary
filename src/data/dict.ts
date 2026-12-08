// 離線字典：讀 public/dict/words.tsv（ECDICT 精簡版）和 wordnet.tsv（同反義詞、衍生詞）。
// 第一次打開會下載一次，之後由 PWA 存在手機裡，沒網路也能查。
import Hypher from 'hypher'
import english from 'hyphenation.en-us'

export type FormKey =
  | 'formComp' | 'formSup' | 'formNoun' | 'formAdv' | 'formAdj' | 'formVerb'
  | 'formPlural' | 'formThird' | 'formPast' | 'formPastPart' | 'formIng'
export type Form = { k: FormKey; v: string }
export type ZhGroup = { pos: string; text: string }

export type DictEntry = {
  text: string
  type: 'word' | 'phrase'
  zh: ZhGroup[]
  en: string
  exchange: string
  rank: number
}

export type WordnetInfo = { syn: string[]; ant: string[]; forms: Form[] }

let words: DictEntry[] = []
let byText = new Map<string, DictEntry>()
let lemmaOf = new Map<string, string>() // ran → run
let loading: Promise<void> | null = null

const url = (f: string) => `${import.meta.env.BASE_URL}dict/${f}`

/** 載入字典（只會真的下載一次） */
export function loadDict() {
  loading ??= fetch(url('words.tsv'))
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.text()
    })
    .then((txt) => {
      const list: DictEntry[] = []
      const map = new Map<string, DictEntry>()
      const lem = new Map<string, string>()
      for (const line of txt.split('\n')) {
        if (!line) continue
        const [text, t, zh, en, exchange, rank] = line.split('\t')
        const e: DictEntry = {
          text,
          type: t === 'p' ? 'phrase' : 'word',
          zh: zh.split('¦').map((g) => {
            const i = g.indexOf('|')
            return { pos: g.slice(0, i), text: g.slice(i + 1) }
          }),
          en: en.split('¦')[0] ?? '',
          exchange,
          rank: Number(rank) || 99999,
        }
        list.push(e)
        map.set(text, e)
        if (exchange) for (const part of exchange.split('/')) {
          const v = part.slice(2)
          if (v && v !== text && !lem.has(v)) lem.set(v, text)
        }
      }
      words = list
      byText = map
      lemmaOf = lem
    })
    .catch((err) => {
      loading = null
      throw err
    })
  return loading
}
export const dictReady = () => words.length > 0
/** 測驗的備用錯誤選項：最常用的單字（不含片語） */
export const commonWords = (maxRank: number) => words.filter((w) => w.type === 'word' && w.rank <= maxRank)

export const lookup = (text: string) => byText.get(norm(text))
export const lemma = (text: string) => lemmaOf.get(norm(text))
export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

/** 中文顯示：每個詞性一行，例如「adj. 有信心的；有把握的」 */
export const zhText = (zh: ZhGroup[]) => [...new Set(zh.flatMap((g) => g.text.split('；')))].join('；') // 不同詞性重複的意思只留一次
export const mainPos = (zh: ZhGroup[]) => zh.find((g) => g.pos)?.pos ?? ''

const isZh = (s: string) => /[㐀-鿿]/.test(s)

/**
 * 搜尋：英文找「完全相同 → 原形（ran→run）→ 開頭相同 → 含這個字的片語」；
 * 中文找釋義裡的短詞（「自信」→ confident），完全相同的排前面，再依常用程度排。
 */
export function searchDict(q: string, limit = 40): DictEntry[] {
  const s = norm(q)
  if (!s || !words.length) return []
  if (isZh(s)) {
    const scored: { e: DictEntry; score: number }[] = []
    for (const e of words) {
      let best = 9
      for (const g of e.zh) {
        if (!g.text.includes(s)) continue
        for (const sense of g.text.split('；')) {
          const clean = sense.replace(/[（(][^）)]*[）)]/g, '').replace(/的$/, '')
          const sc = sense === s || clean === s ? 0 : sense.startsWith(s) ? 1 : sense.includes(s) ? 2 : 9
          if (sc < best) best = sc
        }
      }
      if (best < 9) scored.push({ e, score: best + (e.type === 'phrase' ? 0.5 : 0) })
    }
    scored.sort((a, b) => a.score - b.score || a.e.rank - b.e.rank)
    return scored.slice(0, limit).map((x) => x.e)
  }
  const out: DictEntry[] = []
  const seen = new Set<string>()
  const add = (e?: DictEntry) => {
    if (e && !seen.has(e.text)) { seen.add(e.text); out.push(e) }
  }
  add(byText.get(s))
  const l = lemmaOf.get(s)
  if (l) add(byText.get(l))
  // 片語的其他寫法：be tied up → tied up → tie up；recharge my battery → recharge one's battery
  for (const v of phraseKeys(s)) add(byText.get(v))
  const prefix: DictEntry[] = []
  const inPhrase: DictEntry[] = []
  const token = new RegExp(`(^| )${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`)
  for (const e of words) {
    if (seen.has(e.text)) continue
    if (e.text.startsWith(s)) prefix.push(e)
    else if (e.type === 'phrase' && token.test(e.text)) inPhrase.push(e)
  }
  // 單字和片語各自依常用程度排；開頭相同的單字先，再來片語
  const byRank = (a: DictEntry, b: DictEntry) => a.rank - b.rank || a.text.length - b.text.length
  prefix.sort((a, b) => (a.type === b.type ? byRank(a, b) : a.type === 'word' ? -1 : 1))
  inPhrase.sort(byRank)
  for (const e of [...prefix.slice(0, 25), ...inPhrase]) add(e)
  return out.slice(0, limit)
}

// ── 片語的其他寫法 ──
const OWNERS = /\b(my|your|his|her|its|our|their|one's|someone's|somebody's|sb's)\b/g
/**
 * 一個片語可能的寫法（不含自己）：
 * 1. 拿掉開頭的 be／to／get（be tied up → tied up）
 * 2. 第一個字換成原形（tied up → tie up）
 * 3. my、your…和 one's、someone's 互換（recharge my battery ↔ recharge one's battery）
 */
export function phraseKeys(text: string): string[] {
  const s = norm(text)
  if (!s.includes(' ')) return []
  const base = [s]
  const stripped = s.replace(/^(be|to|get) /, '')
  if (stripped !== s && stripped.includes(' ')) base.push(stripped)
  const withLemma = base.flatMap((p) => {
    const [head, ...rest] = p.split(' ')
    const l = lemmaOf.get(head)
    return l ? [p, [l, ...rest].join(' ')] : [p]
  })
  const out = withLemma.flatMap((p) => (p.search(OWNERS) >= 0 ? [p, p.replace(OWNERS, "one's"), p.replace(OWNERS, "someone's")] : [p]))
  return [...new Set(out)].filter((p) => p !== s)
}

/** 兩個字串差幾個字母（編輯距離），超過 max 就提早放棄 */
function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (cur[j] < best) best = cur[j]
    }
    if (best > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

/** 拼錯的片語：找字典裡只差 1–2 個字母的片語（be tired up → tied up），最多 3 個 */
export function suggestPhrases(text: string, extra: string[] = []): string[] {
  const s = norm(text)
  if (!s.includes(' ') || s.length < 5) return []
  const tries = [s, ...phraseKeys(s)]
  const found: { t: string; d: number; r: number }[] = []
  const check = (t: string, r: number) => {
    let d = 9
    for (const q of tries) d = Math.min(d, distance(q, t, 2))
    if (d > 0 && d <= 2) found.push({ t, d, r })
  }
  for (const e of words) if (e.type === 'phrase') check(e.text, e.rank)
  for (const t of extra) check(norm(t), 0)
  found.sort((a, b) => a.d - b.d || a.r - b.r)
  return [...new Set(found.map((f) => f.t))].slice(0, 3)
}

// ── 詞形變化 ──
const EXCHANGE: Record<string, FormKey> = { r: 'formComp', t: 'formSup', s: 'formPlural', '3': 'formThird', p: 'formPast', d: 'formPastPart', i: 'formIng' }
const ORDER: FormKey[] = ['formComp', 'formSup', 'formPlural', 'formThird', 'formPast', 'formPastPart', 'formIng', 'formNoun', 'formVerb', 'formAdj', 'formAdv']
export function exchangeForms(exchange: string): Form[] {
  const out: Form[] = []
  for (const part of exchange.split('/')) {
    const k = EXCHANGE[part[0]]
    const v = part.slice(2)
    if (k && v && !out.some((f) => f.k === k)) out.push({ k, v })
  }
  return out
}
export const sortForms = (f: Form[]) => [...f].sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k))

/** 片語的變化：把第一個字（動詞）換成它的變化形，例如 run out of → ran out of */
export function phraseForms(text: string): Form[] {
  const [head, ...rest] = text.split(' ')
  const e = byText.get(head)
  if (!e || !rest.length) return []
  return exchangeForms(e.exchange)
    .filter((f) => f.k === 'formThird' || f.k === 'formPast' || f.k === 'formIng')
    .map((f) => ({ k: f.k, v: [f.v, ...rest].join(' ') }))
}
/** 片語第一個字是動詞 → 動詞片語 */
export function isVerbPhrase(text: string) {
  const head = byText.get(text.split(' ')[0])
  return !!head && head.zh.some((g) => g.pos === 'v.')
}

// ── WordNet（同反義詞、衍生詞），進入詳情頁才載入 ──
let wn: Map<string, WordnetInfo> | null = null
let wnLoading: Promise<Map<string, WordnetInfo>> | null = null
const WN_FORM: Record<string, FormKey> = { n: 'formNoun', v: 'formVerb', adj: 'formAdj', adv: 'formAdv' }
export function loadWordnet() {
  wnLoading ??= fetch(url('wordnet.tsv'))
    .then((r) => r.text())
    .then((txt) => {
      const m = new Map<string, WordnetInfo>()
      for (const line of txt.split('\n')) {
        if (!line) continue
        const [w, syn, ant, forms] = line.split('\t')
        m.set(w, {
          syn: syn ? syn.split(',') : [],
          ant: ant ? ant.split(',') : [],
          forms: forms
            ? forms.split(',').map((x) => {
                const [k, v] = x.split(':')
                return { k: WN_FORM[k], v }
              }).filter((f) => f.k)
            : [],
        })
      }
      wn = m
      return m
    })
    .catch((err) => {
      wnLoading = null
      throw err
    })
  return wnLoading
}
export const wordnet = (text: string) => wn?.get(norm(text))

// ── 拆音節（Hypher，近似結果） ──
const hypher = new Hypher(english)
export function syllables(word: string): string[] {
  return word.split('-').flatMap((part) => (part ? hypher.hyphenate(part) : []))
}

// ── 離線例句（Tatoeba，CC BY 2.0 FR），背景載入 ──
export type DictExample = { en: string; zh: string }
let ex: Map<string, DictExample[]> | null = null
let exLoading: Promise<Map<string, DictExample[]>> | null = null
export function loadExamples() {
  exLoading ??= fetch(url('examples.tsv'))
    .then((r) => r.text())
    .then((txt) => {
      // 每行：字 \t 例句1 \t 翻譯1 \t 例句2 \t 翻譯2（沒有翻譯就是空的）
      const m = new Map<string, DictExample[]>()
      for (const line of txt.split('\n')) {
        if (!line) continue
        const [w, ...cols] = line.split('\t')
        const list: DictExample[] = []
        for (let i = 0; i < cols.length; i += 2) if (cols[i]) list.push({ en: cols[i], zh: cols[i + 1] ?? '' })
        m.set(w, list)
      }
      ex = m
      return m
    })
    .catch((err) => {
      exLoading = null
      throw err
    })
  return exLoading
}
/** 字典例句：先找這個字本身，沒有就找原形（ran → run） */
export function dictExamplePairs(text: string): DictExample[] {
  const k = norm(text)
  return ex?.get(k) ?? ex?.get(lemmaOf.get(k) ?? '') ?? []
}
export const dictExamples = (text: string): string[] => dictExamplePairs(text).map((x) => x.en)
