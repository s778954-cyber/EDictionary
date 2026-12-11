// 課程：把 NotebookLM 整理好的課堂筆記（.docx／文字）變成「一堂課」。
// 一堂課 ＝ 一本 kind: 'lesson' 的單字本（放字，閃卡、詳情頁都能用）＋ 一筆 LessonRec（語境、解析、例句、課堂摘要、測驗題）。
// 課程依「週」分組（週一到週日），可以複習單堂或整週。
import { useLiveQuery } from 'dexie-react-hooks'
import { db, ensureEntry, type Book, type EntryRec } from './db'
import { lookup, mainPos, norm, zhText } from './dict'

export type LessonExample = { en: string; zh: string; fromClass?: boolean }
export type LessonWord = {
  entryId: string
  text: string
  pos: string
  zh: string
  context?: string // 課堂發問語境
  note?: string // 詳細解析
  examples: LessonExample[]
}
export type LessonGroup = { head?: string; lines: string[] }
export type LessonSection = { title: string; intro?: string; groups: LessonGroup[] }
/** 筆記裡附的選擇題（請 NotebookLM 出的「課後測驗」） */
export type LessonQ = { q: string; options: string[]; answer: number; why?: string }
export type LessonRec = {
  id: string // 同時也是那本單字本的 id：lesson-2026-12-07
  date: string // 2026-12-07
  title: string
  summary?: string
  words: LessonWord[]
  sections: LessonSection[]
  questions: LessonQ[]
  fileName?: string
  createdAt: number
}

// ───────────────────────── 讀筆記 ─────────────────────────

type Block = { tag: string; text: string; strong: string; em: string; plain?: boolean }

const clean = (s: string) => s.replace(/ /g, ' ').replace(/[ \t]+/g, ' ').trim()
const hasZh = (s: string) => /[㐀-鿿]/.test(s)
const LABEL = {
  context: /^(課堂)?(發問)?(語境|情境|情況|使用情境)$/,
  note: /^(詳細)?(解析|說明|用法|解釋|補充)$/,
  example: /^(課堂|延伸|額外|更多|新)?(句型|例句)\d*$/,
}
const QUIZ_HEAD = /測驗|測試|考題|練習題|小考|quiz/i
/** NotebookLM 畫面上的字（「36 個來源」「Saved responses are view only」），不是筆記內容 */
const UI_LINE = /^\d+\s*個來源$|^\d+\s*sources?$|^(來源|工作室|對話|Studio|Chat|Sources|筆記|Note)$/i
const VOCAB_SEC = /單字|片語|詞彙解析|vocab/i

/** 「標籤：內容」→ [標籤, 內容]；不是就回傳 null */
function splitLabel(text: string): [string, string] | null {
  const m = text.match(/^([^：:]{1,12}?)\s*[：:]\s*(.*)$/)
  return m ? [m[1].trim(), m[2].trim()] : null
}

/** 例句：英文在前、中文翻譯在後面的（ ）裡 */
function parseExample(text: string, em: string): LessonExample | null {
  let en = clean(em)
  let zh = ''
  const m = text.match(/^(.*?)[（(]([^（()）]*[㐀-鿿][^（()）]*)[)）]\s*$/)
  if (m) {
    zh = m[2].trim()
    if (!en) en = m[1].trim()
  } else if (!en) {
    const i = text.search(/[㐀-鿿]/)
    en = i > 0 ? text.slice(0, i).trim() : text
    zh = i > 0 ? text.slice(i).trim() : ''
  }
  en = en.replace(/^[-–•*\d.)\s]+/, '').replace(/^["“]|["”]$/g, '').trim()
  return /[a-z]/i.test(en) && en.split(' ').length >= 3 ? { en, zh } : null
}

/** 單字／片語的標題行：Be tied up (phr.) 忙得不可開交 */
function parseHead(b: Block): { text: string; pos: string; zh: string } | null {
  if (!b.strong || hasZh(b.strong.split(/[（(]/)[0])) return null
  const text = b.text.replace(/^\d+[.)、]\s*/, '')
  const m = text.match(/^([A-Za-z][A-Za-z0-9'’ \-./!?]*?)\s*[（(]([^)）]{1,20})[)）]\s*[-–:：]?\s*(.*)$/)
  if (m && /^[a-z .\/&,()]+$/i.test(m[2]) && hasZh(m[3])) return { text: m[1].trim().replace(/’/g, "'"), pos: m[2].trim(), zh: m[3].trim().replace(/[：:]\s*$/, '') }
  const m2 = text.match(/^([A-Za-z][A-Za-z0-9'’ \-./!?]*?)\s*[-–:：｜|]\s*([^A-Za-z].*[㐀-鿿].*)$/)
  // 沒有粗體的純文字（手機複製貼上）不接受「英文：中文」，免得把「Reid：…」當成單字
  if (m2 && !(b.plain && /[:：]/.test(text.slice(m2[1].length, m2[1].length + 3)))) return { text: m2[1].trim().replace(/’/g, "'"), pos: '', zh: m2[2].trim() }
  return null
}

/** 日期：「2026 年 12 月 07 日」、2026-12-07、Class 1207（年用今年；在未來就算去年） */
export function findDate(...texts: string[]): string | null {
  const pad = (n: number | string) => String(n).padStart(2, '0')
  for (const t of texts) {
    const a = t.match(/(20\d\d)\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/) ?? t.match(/(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})/)
    if (a) return `${a[1]}-${pad(a[2])}-${pad(a[3])}`
  }
  for (const t of texts) {
    const b = t.match(/class[\s_-]*(\d{2})(\d{2})(?!\d)/i) ?? t.match(/(?<!\d)(\d{1,2})\s*[/月]\s*(\d{1,2})\s*日?/)
    if (b && +b[1] >= 1 && +b[1] <= 12 && +b[2] >= 1 && +b[2] <= 31) {
      const now = new Date()
      let y = now.getFullYear()
      if (new Date(y, +b[1] - 1, +b[2]).getTime() > now.getTime() + 7 * 864e5) y -= 1
      return `${y}-${pad(b[1])}-${pad(b[2])}`
    }
  }
  return null
}

function parseBlocks(blocks: Block[], fileName: string): Omit<LessonRec, 'id' | 'createdAt'> {
  let title = ''
  let summary = ''
  const words: LessonWord[] = []
  const sections: LessonSection[] = []
  const questions: LessonQ[] = []
  let sec: LessonSection | null = null
  let word: LessonWord | null = null
  let sameLine: LessonWord[] = []
  let exMode = false // 剛看到「延伸例句：」這種空標籤，下面幾行都是例句
  let quiz = false
  let q: LessonQ | null = null
  const vocabSecs = new Set<LessonSection>()

  for (const b of blocks) {
    const text = clean(b.text)
    if (!text) continue
    if (/^h\d$/.test(b.tag)) {
      word = null
      exMode = false
      if (!title && UI_LINE.test(text)) continue
      if (!title) { title = text; continue }
      quiz = QUIZ_HEAD.test(text)
      if (quiz) { sec = null; continue }
      sec = { title: text.replace(/^\d+[.、]\s*/, ''), groups: [] }
      sections.push(sec)
      continue
    }

    if (quiz) {
      const opt = [...text.matchAll(/(?:^|\s)[（(]?([A-Da-d])[)）.、:：]\s*(.+?)(?=\s+[（(]?[A-Da-d][)）.、:：]\s|$)/g)]
      const ans = text.match(/^(?:正確)?(?:答案|解答|answer)\s*[：:]\s*[（(]?([A-Da-d])/i)
      const why = text.match(/^(?:解析|說明|解釋|explanation)\s*[：:]\s*(.+)$/i)
      if (ans && q) q.answer = 'abcd'.indexOf(ans[1].toLowerCase())
      else if (why && q) q.why = why[1]
      else if (opt.length && q && /^[（(]?[A-Da-d][)）.、:：]/.test(text)) for (const o of opt) q.options.push(o[2].trim())
      else {
        q = { q: text.replace(/^(?:Q\s*)?\d+\s*[.、:：)]\s*|^(?:題目|問題)\s*[：:]\s*/i, ''), options: [], answer: -1 }
        questions.push(q)
      }
      continue
    }

    // 一行兩個字：「Frustrated (adj.) 挫敗的 vs. Irritated (adj.) 煩躁的：」
    const parts = /\s+vs\.?\s+[A-Za-z]/i.test(text) ? text.split(/\s+vs\.?\s+/i) : [text]
    const heads = parts
      .map((p) => parseHead(parts.length > 1 ? { ...b, text: p, strong: b.strong || p.split(/[（(]/)[0] } : b))
      .filter((h): h is NonNullable<typeof h> => !!h)
    if (heads.length) {
      sameLine = []
      for (const head of heads) {
        word = words.find((w) => w.entryId === norm(head.text)) ?? null
        if (!word) {
          word = { entryId: norm(head.text), text: head.text, pos: head.pos, zh: head.zh === NOZH ? '' : head.zh, examples: [] }
          words.push(word)
        }
        sameLine.push(word)
      }
      exMode = false
      // 標題像「單字解析專區」的段落整段是單字區，不放進課堂內容；其他段落（如核心主題）裡的字照收，內容也保留
      if (sec && VOCAB_SEC.test(sec.title) && !/主題/.test(sec.title)) vocabSecs.add(sec)
      if (!sec || vocabSecs.has(sec)) continue
    }

    const lab = splitLabel(text)
    if (word && lab) {
      const [k, v] = lab
      if (LABEL.context.test(k)) { word.context = v; exMode = false; continue }
      if (LABEL.note.test(k)) { word.note = v; exMode = false; continue }
      if (LABEL.example.test(k)) {
        const extra = /延伸|額外|更多|新/.test(k)
        const ex = v ? parseExample(v, b.em) : null
        if (ex) word.examples.push({ ...ex, fromClass: !extra })
        exMode = extra || !v
        continue
      }
    }
    if (word && exMode) {
      const ex = parseExample(text, b.em)
      if (ex) { word.examples.push(ex); continue }
    }
    // 沒有標籤的說明行：「用於表達非常高興的心情（例：I am delighted that…）」→ 例句＋解析
    if (word && !heads.length) {
      const exm = text.match(/[（(]\s*例\s*[：:]\s*(.+?)[)）]\s*[。.]?\s*$/)
      const ex = exm ? parseExample(exm[1], '') : null
      if (ex && !word.examples.some((x) => x.en === ex.en)) word.examples.push({ ...ex, fromClass: true })
      // 同一行的兩個字（A vs. B）共用這段說明
      for (const w of sameLine.includes(word) ? sameLine : [word]) {
        if (!w.note && (exm || b.tag === 'li')) w.note = text.replace(exm?.[0] ?? '', '').replace(/[。.]\s*$/, '').trim()
      }
    }
    if (word && sec && vocabSecs.has(sec)) continue // 單字區裡其他說明行，略過

    // 一般內容：放進摘要段落
    if (!sec) {
      if (!summary && b.tag === 'p') summary = text
      continue
    }
    // 只有粗體小標題的一行（「科技對生活界線的侵蝕 (Technology Overlap) ：」）→ 新的一組
    const onlyLabel = b.strong && /[：:]\s*$/.test(text) && clean(text.replace(/[：:]\s*$/, '')) === b.strong
    if (onlyLabel) sec.groups.push({ head: b.strong, lines: [] })
    else if (b.tag === 'p' && !sec.groups.length) sec.intro = sec.intro ? `${sec.intro}\n${text}` : text
    else {
      const g = sec.groups[sec.groups.length - 1]
      if (g) g.lines.push(text)
      else sec.groups.push({ lines: [text] })
    }
  }

  return {
    date: findDate(title, summary, fileName, blocks.slice(0, 30).map((b) => b.text).join(' ')) ?? today(),
    title: title || clean(blocks.find((b) => clean(b.text) && !UI_LINE.test(clean(b.text)))?.text ?? '') || fileName.replace(/\.[a-z]+$/i, ''),
    summary,
    words,
    sections: sections.filter((s) => !vocabSecs.has(s) && (s.groups.length || s.intro)),
    questions: questions.filter((x) => x.options.length >= 2 && x.answer >= 0 && x.answer < x.options.length),
    fileName,
  }
}

/** 讀筆記規則的版本（貼上頁顯示，確認手機上是不是新版） */
export const PARSER_VERSION = '2026-12-11a'

export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 讀 Word（.docx）或文字檔（.txt／.md）的課堂筆記 */
export async function readLessonFile(file: File) {
  if (/\.docx$/i.test(file.name)) {
    const mammoth = await import('mammoth')
    const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })
    return parseLessonHtml(html, file.name)
  }
  return parseLessonText(await file.text(), file.name)
}


// ── 表格（單字｜詞性｜課堂語境｜中文與解析）──
type Row = { text: string; pos: string; zh: string; context?: string; note?: string; examples?: string[] }
/** 表格沒給中文時先放這個（標題行要有中文才認得出來），存的時候改用字典的中文 */
const NOZH = '（字典）'
const POS_HEAD = /^((?:adj|adv|n|v|phr|prep|conj|pron)\.(?:\s*[/／]?\s*(?:adj|adv|n|v|phr)\.)*)/i

/** 「難堪的、尷尬的指因某事…」→ 中文意思＋解析 */
function splitMeaning(s: string): { zh: string; note: string } {
  const m = s.match(/^([^。，,]{1,40}?)(指|比|用於|表示|形容|意指|意思是)(.+)$/)
  return m ? { zh: m[1].trim(), note: (m[2] + m[3]).trim() } : { zh: s.trim(), note: '' }
}

function rowToWord(cells: string[], header: string[]): Row | null {
  const c = cells.map((x) => x.replace(/\*\*|`/g, '').replace(/^\*(.+)\*$/, '$1').trim())
  // 有表頭時，第一欄要像「單字／片語」才算單字表（排除「直接問句 vs. 間接問句」這種對照表）
  if (header.length && !/單字|片語|詞彙|word|vocab|phrase/i.test(header[0] ?? '')) return null
  if (c.filter(Boolean).length < 2 || !/^[A-Za-z]/.test(c[0]) || hasZh(c[0])) return null
  // 「Mind if... / Do you mind if...」→ 第一個寫法當單字，其他放解析
  const [first, ...alts] = c[0].split(/\s+[/／]\s+/)
  const m = first.match(/^([A-Za-z][A-Za-z'’ .-]*?)\s*(?:\(([A-Za-z'’ -]+)\))?$/)
  if (!m) return null
  const text = m[1].replace(/\.{2,}|…/g, '').trim()
  const posI = c.findIndex((x, i) => i > 0 && x.length < 30 && !hasZh(x) && POS_HEAD.test(x))
  const pos = posI > 0 ? c[posI].match(POS_HEAD)![1].replace(/\s*[/／]\s*/g, '/').replace(/\.(?=[a-z])/gi, '. ') : ''
  const skip = posI > 0 ? posI + 1 : 1
  const rest = c.slice(skip)
  const h = header.slice(skip)
  let context = ''
  let mean = ''
  const examples: string[] = []
  rest.forEach((x, i) => {
    if (!x) return
    const hh = h[i] ?? ''
    if (/例句|語料|例子|example/i.test(hh) || (!hasZh(x) && /^["“]?[A-Z]/.test(x) && x.split(' ').length >= 3)) examples.push(x.replace(/^["“]|["”]$/g, ''))
    else if (/語境|情境|案例/.test(hh)) context = x
    else if (/解析|意涵|中文|意思|意義/.test(hh)) mean = x
    else if (!context && rest.length > 1 && i === 0) context = x
    else mean = mean ? `${mean} ${x}` : x
  })
  const { zh, note } = splitMeaning(mean)
  const extra = [m[2] ? `相關詞：${m[2]}。` : '', alts.length ? `也可以說：${alts.join(' / ')}。` : '', note].join('')
  return { text, pos, zh, context, note: extra, examples }
}

function wordBlocks(r: Row): Block[] {
  const b = (text: string): Block => ({ tag: 'li', text, strong: '', em: '' })
  return [
    { tag: 'li', text: `${r.text} (${(r.pos || 'phr.').replace(/\s*\(([^)]+)\)/g, '/$1')}) ${r.zh || NOZH}`, strong: r.text, em: '' },
    ...(r.context ? [b(`課堂發問語境：${r.context}`)] : []),
    ...(r.note ? [b(`詳細解析：${r.note}`)] : []),
    ...(r.examples ?? []).map((x) => b(`課堂句型：${x}`)),
  ]
}



/**
 * 手機複製表格常變成：一列一行、格子用 Tab 隔開；或每一格自己一行。都轉回 Markdown 表格（| a | b |）。
 * 只處理表頭第一格是「單字 / 片語」這種單字表。
 */
function looseTables(t: string): string {
  const lines = t.split('\n')
  const out: string[] = []
  const isHead = (x: string) => /^\s*單字\s*[/／]?\s*片語/.test(x)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    // Tab 隔開：表頭那一行有 Tab，往下每行有 Tab 的都是一列
    if (isHead(line) && line.includes('\t')) {
      while (i < lines.length && lines[i].includes('\t')) {
        out.push(`| ${lines[i].split('\t').map((x) => x.trim()).join(' | ')} |`)
        i++
      }
      i--
      continue
    }
    // 每格一行：表頭「單字 / 片語」下面幾行也是表頭（到第一個英文開頭的行為止）
    if (isHead(line) && !line.includes('|')) {
      const head = [line.trim()]
      let j = i + 1
      while (j < lines.length && lines[j].trim() && !/^[A-Za-z*"“]/.test(lines[j].trim()) && head.length < 6) head.push(lines[j++].trim())
      const k = head.length
      if (k < 2) { out.push(line); continue }
      const cells: string[] = []
      while (j < lines.length) {
        const x = lines[j].trim()
        if (!x) { j++; continue }
        // 每列的第一格要是英文、下一格看起來像詞性，不然表格結束
        if (cells.length % k === 0 && !(/^[*]*[A-Za-z]/.test(x) && /^(adj|adv|n|v|phr|prep|conj|pron)\./i.test((lines[j + 1] ?? '').trim()))) break
        cells.push(x)
        j++
      }
      if (cells.length < k) { out.push(line); continue }
      out.push(`| ${head.join(' | ')} |`)
      for (let r = 0; r + k <= cells.length; r += k) out.push(`| ${cells.slice(r, r + k).join(' | ')} |`)
      i = j - 1
      continue
    }
    out.push(line)
  }
  return out.join('\n')
}

/** Markdown 表格（| 單字 | 詞性 | … |）：單字表變成一般單字格式；其他表格（對照表）變成一行一列 */
function mdTables(t: string): string {
  const lines = t.split('\n')
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*\|.*\|\s*$/.test(lines[i])) { out.push(lines[i]); continue }
    const rows: string[][] = []
    while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
      const cells = lines[i].trim().slice(1, -1).split('|').map((x) => x.trim())
      if (!cells.every((x) => /^:?-{2,}:?$/.test(x))) rows.push(cells)
      i++
    }
    i--
    const [header, ...body] = rows
    for (const r of body) {
      const w = rowToWord(r, header)
      if (w) out.push(...wordBlocks(w).map((b, k) => (k ? `  - ${b.text}` : `- **${w.text}** ${b.text.slice(w.text.length).trim()}`)))
      else out.push(`- ${r.map((x) => x.replace(/\*\*|`/g, '')).filter(Boolean).join(' → ')}`)
    }
  }
  return out.join('\n')
}

/** 複製時表格被壓成一串字：「單字 / 片語詞性…Embarrassed(Embarrassment)adj.(n.)Reid 在…」→ 一列一個字 */
function tableText(t: string): string {
  const start = t.search(/單字\s*[/／]\s*片語/)
  if (start < 0) return t
  // 一列：英文（可有「Mind if... / Do you mind if...」）＋緊接詞性（n. phr.、adv. / n.、v. (3rd person)、adj.(n.)）
  const ROW = /([A-Z][A-Za-z'’-]*(?:(?:\.{3}|…)?(?:\s[/／])?\s[A-Za-z'’-]+)*?(?:\.{3}|…)?)(?:\(([A-Za-z'’ -]+)\))?((?:(?:adj|adv|n|v|phr|prep|conj|pron)\.\s*(?:[/／]\s*)?)+(?:\([^)（）]{1,15}\))?)(?=\S)/g
  ROW.lastIndex = start
  const first = ROW.exec(t)
  if (!first || first.index - start > 120) return t
  // 表格到下一個段落編號（「2. 課前交流…」）為止
  const endRel = t.slice(first.index).search(/(?<=[^\d])\d{1,2}\.\s*\S{0,3}[㐀-鿿]/)
  const end = endRel < 0 ? t.length : first.index + endRel
  const body = t.slice(first.index, end)
  const rows: Row[] = []
  const re = new RegExp(ROW.source, 'g')
  const hits = [...body.matchAll(re)]
  hits.forEach((h, i) => {
    let after = body.slice(h.index! + h[0].length, i + 1 < hits.length ? hits[i + 1].index : body.length).trim()
    // 例句欄：引號包起來的英文句子
    const examples: string[] = []
    after = after.replace(/[*_]?["“]([^"“”]{8,}?)["”][*_]?\s*(?:[/／]\s*)?/g, (_, x: string) => {
      if (/[a-z]/i.test(x) && !hasZh(x)) { examples.push(x.trim()); return '' }
      return _
    }).trim()
    const m0 = after.match(/^(.*?。)([^。，,]{1,40}?)((?:指|比|用於|表示|形容|意指|意思是).*)$/)
    // 「老師解析為比一般…」不是中文意思
    const mm = m0 && !/解析|老師|說明|Reid|Clinton|[A-Za-z]{3}/.test(m0[2]) ? m0 : null
    let [word, ...alts] = h[1].split(/\s+[/／]\s+/)
    let pos = h[3]
    // 「Upstairsadv.」會被切成 Upstairsad＋v.，補回 adv.
    if (/ad$/.test(word) && /^v\./.test(pos)) { word = word.slice(0, -2); pos = `ad${pos}` }
    rows.push({
      text: word.replace(/\.{3}|…/g, '').trim(),
      pos: pos.replace(/\s*\(([a-z]+\.)\)\s*$/i, '/$1').replace(/\s*\([^)]*\)\s*$/, '').replace(/\s*[/／]\s*/g, '/').trim(),
      context: mm ? mm[1] : after,
      zh: mm ? mm[2].trim() : '',
      note: (h[2] ? `相關詞：${h[2]}。` : '') + (alts.length ? `也可以說：${alts.join(' / ')}。` : '') + (mm ? mm[3] : ''),
      examples,
    })
  })
  if (!rows.length) return t
  const lines = rows.flatMap((r) => wordBlocks(r).map((b, i) => `${i ? '◦' : '•'} ${b.text}`))
  return `${t.slice(0, start)}\n${lines.join('\n')}\n${t.slice(end)}`
}

export function parseLessonHtml(html: string, fileName = '') {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const blocks: Block[] = []
  let header: string[] = []
  for (const e of doc.body.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,tr')) {
    if (e.tagName === 'TR') {
      // 表格：一列一個字（單字｜詞性｜語境｜解析與中文）
      const cells = [...e.querySelectorAll('td,th')].map((c) => clean(c.textContent ?? ''))
      const row = rowToWord(cells, header)
      if (row) blocks.push(...wordBlocks(row))
      else header = cells
      continue
    }
    if (e.closest('table') || e.querySelector('p,li')) continue
    blocks.push({
      tag: e.tagName.toLowerCase(),
      text: e.textContent ?? '',
      strong: clean(e.querySelector('strong,b')?.textContent ?? ''),
      em: [...e.querySelectorAll('em,i')].map((x) => x.textContent ?? '').join(' '),
    })
  }
  return parseBlocks(blocks, fileName)
}

/** 純文字／Markdown（從 NotebookLM 直接複製貼上也可以） */
export function parseLessonText(txt: string, fileName = '') {
  // 看不見的方向符號、零寬字元（iPhone 複製常夾帶）會讓「英文開頭」之類的判斷失效，先拿掉
  txt = txt.replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufe0e\ufe0f]/g, '')
  // NotebookLM 畫面字（「36 個來源」）整行拿掉
  txt = txt.split(/\r\n?|\n/).filter((l) => !UI_LINE.test(l.trim())).join('\n')
  // iPhone 複製的文字可能用特殊換行、不斷行空白、引用編號 [1]，先整理乾淨
  const squashed = txt.split(/\r\n?|\n|[\u2028\u2029\u0085]/).filter((x) => x.trim()).length <= 3
  const t0 = txt
    // HTML 字元（&amp;）、Markdown 跳脫（1\.）
    .replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\\([.\-*_#|()[\]!`])/g, '$1')
    .replace(/\r\n?|[\u2028\u2029\u0085]/g, '\n')
    .replace(/[\u00a0\u2000-\u200b\u202f\u3000\ufeff]/g, ' ')
    .replace(/\s*\[\d+(?:[,，、-]\s*\d+)*\]/g, '')
    .replace(/[（]/g, '（').replace(/[）]/g, '）')
    // 項目符號（• ◦ ▪）前面一定換行：iPhone 複製 NotebookLM 時常常整份變成一行
    .replace(/\s*([•◦▪●○■□])\s*/g, '\n$1 ')
  const t1 = tableText(mdTables(looseTables(t0)))
    // 開頭的「1 天前」「3 小時前」是 NotebookLM 畫面字
    .replace(/(^|\n)([•◦]\s*)?\d+\s*(?:天|小時|分鐘|週|個月)前\s*/g, '$1')
  const t = squashed ? oneLine(t1) : t1
  // 兩種規則都讀一次（照原文有沒有 Markdown 決定先後），取找到比較多字、段落的那個
  const hasMd = /\*\*|^#{1,6}\s/m.test(t0)
  const a = parseTextAs(t, fileName, !hasMd)
  const b = parseTextAs(hasMd ? t.replace(/^#{1,6}\s+/gm, '') : t, fileName, hasMd)
  const score = (r: typeof a) => r.words.length * 100 + r.sections.length
  return addLoose(score(b) > score(a) ? b : a, t0)
}

// ── 保底：筆記沒照固定格式時，直接從整份文字找 ──
type Parsed = ReturnType<typeof parseBlocks>
const ENG = "[A-Z][A-Za-z'’]*(?:[ -][A-Za-z'’]+){0,4}"
/** 間接問句的開頭（Could you tell me…、Do you know…、I was wondering if…） */
const INDIRECT = /^((?:Could|Can|Would) you (?:please )?(?:tell|explain to) me|Would you mind (?:telling|explaining to) me|Do you mind telling me|Do you know|Do you have any idea|I was wondering if you could tell me|I was wondering(?: if| whether)?)\s+(.+)$/i
const lowFirst = (s: string) => (/^I\b/.test(s) ? s : s[0].toLowerCase() + s.slice(1))
/** 「說明到第一個句號」：去掉引號裡的英文以外，最多 80 字 */
const upToStop = (s: string) => (s.match(/^[^。]{1,80}。?/)?.[0] ?? '').replace(/[：:]\s*$/, '').trim()

/**
 * 1. 單字：「Pharmacy (n.) 藥局、藥房：…」「Nearest / Closest (adj.) 最接近的」
 * 2. 片語：「Would you mind telling me... / Do you mind telling me...（您介意告訴我……嗎？）」
 * 3. 例句：引號裡的英文句子，後面（中文）當翻譯；放進用到的片語，沒對到的放「課堂例句」
 * 4. 改寫題：「直接問句？間接問句？」連在一起的對照 → 選出正確的間接問句
 * 單字和片語只在原本規則找到不到 3 個時才補；例句、改寫題一律補（重複的不加）。
 */
function addLoose(r: Parsed, raw: string): Parsed {
  const t = raw.replace(/\s*\n\s*/g, ' ')
  const words = [...r.words]
  const add = (text: string, pos: string, zh: string, note = '') => {
    const id = norm(text)
    if (!id || words.some((w) => w.entryId === id)) return
    words.push({ entryId: id, text, pos, zh, note: note || undefined, examples: [] })
  }
  if (words.length < 3) {
    // 1. 單字
    const W = new RegExp(`(?<![A-Za-z])(${ENG}(?:\\s*[/／]\\s*${ENG})*)\\s*[（(]((?:adj|adv|n|v|phr|prep|conj|pron)\\.(?:\\s*[/／]\\s*(?:adj|adv|n|v|phr)\\.)*)[)）]\\s*([㐀-鿿][^：:。（(“"]{0,30})[：:]?([^。]{0,80})`, 'g')
    for (const m of t.matchAll(W)) {
      const names = m[1].split(/\s*[/／]\s*/).map((x) => x.trim())
      for (const n of names) add(n, m[2].replace(/\s+/g, ''), m[3].trim(), [names.length > 1 ? `也可以說：${names.filter((x) => x !== n).join(' / ')}。` : '', m[4].trim()].join(''))
    }
    // 2. 片語（以 ... 結尾，後面接（中文））
    const P = /(?<![A-Za-z])([A-Z][A-Za-z'’]*(?:\s+[A-Za-z'’]+)*(?:\.{3}|…)?(?:\s*[/／]\s*[A-Za-z'’]+(?:\s+[A-Za-z'’]+)*(?:\.{3}|…)?)*)\s*[（(]([^（()）]*[㐀-鿿][^（()）]*)[)）][：:]?([^。]{0,80})/g
    for (const m of t.matchAll(P)) {
      if (!/(\.{3}|…)$/.test(m[1])) continue
      const alts = m[1].split(/\s*[/／]\s*/).map((x) => x.replace(/\.{3}|…/g, '').trim()).filter(Boolean)
      // 「I was wondering if / whether」：小寫開頭的單字是同一句的另一種寫法
      const main = alts.filter((x) => /^[A-Z]/.test(x))
      const minor = alts.filter((x) => !/^[A-Z]/.test(x))
      const note = (x: string) => [minor.length ? `也可以把最後換成：${minor.join(' / ')}。` : '', main.length > 1 ? `也可以說：${main.filter((y) => y !== x).join(' / ')}。` : '', m[3].trim()].join('')
      for (const x of main) if (x.split(' ').length >= 2) add(x, 'phr.', m[2].trim(), note(x))
    }
  }

  // 3. 例句
  const loose: LessonExample[] = []
  const seen = new Set(words.flatMap((w) => w.examples.map((e) => e.en)))
  for (const m of t.matchAll(/[“"]([A-Z][^“”"]{6,}?[.?!])[”"]\s*(?:[（(]([^（()）]*[㐀-鿿][^（()）]*)[)）])?/g)) {
    const ex: LessonExample = { en: m[1].trim(), zh: (m[2] ?? '').replace(/^.{0,8}?：/, '').trim(), fromClass: true }
    if (ex.en.split(' ').length < 3 || /(\.{2,}|…)$/.test(ex.en) || seen.has(ex.en)) continue
    seen.add(ex.en)
    const low = ex.en.toLowerCase()
    const hits = words.filter((w) => low.includes(w.text.toLowerCase()))
    if (hits.length) for (const w of hits) w.examples.push(ex)
    else loose.push(ex)
  }

  // 4. 改寫題：直接問句後面緊接著間接問句
  const questions = [...r.questions]
  const PAIR = /(?<![A-Za-z])([A-Z][^?？。“”"㐀-鿿]{3,80}\?)\s*([A-Z][^?？。“”"㐀-鿿]{3,120}\?)(?=\s*([^?？]{0,120}))/g
  for (const m of t.matchAll(PAIR)) {
    const [direct, right] = [m[1].trim(), m[2].trim()]
    const p = right.match(INDIRECT)
    if (INDIRECT.test(direct) || !p) continue
    const body = lowFirst(direct)
    const wrong = new Set<string>([`${p[1]} ${body}`])
    // 有 does／do／did：拿掉了但動詞沒變回去（Do you know how much it cost?）
    const aux = direct.match(/^(.*?)\s(does|do|did)\s(.+)$/i)
    if (aux) wrong.add(`${p[1]} ${lowFirst(aux[1])} ${aux[3]}`)
    // Yes/No 問句：少了 if
    else if (/^(if|whether)\s/i.test(p[2])) wrong.add(`${p[1]} ${p[2].replace(/^(if|whether)\s+/i, '')}`)
    wrong.add(direct) // 沒改成間接問句
    wrong.delete(right)
    const options = [right, ...wrong].slice(0, 4)
    const why = upToStop(m[3])
    const q: LessonQ = { q: `改成間接問句：${direct}`, options, answer: 0, why: hasZh(why) ? why : `正確：${right}` }
    if (!questions.some((x) => x.q === q.q)) questions.push(q)
  }

  const sections = [...r.sections]
  if (loose.length) sections.push({ title: '課堂例句', groups: [{ lines: loose.map((e) => (e.zh ? `${e.en}（${e.zh}）` : e.en)) }] })
  return { ...r, words, sections, questions }
}

/** 整份幾乎沒換行時，自己切開：段落編號「1. 」、英文括號標題後面直接接中文、第一行標題 */
function oneLine(t: string) {
  let out = t
    .replace(/([^\d\s,.])\s*(?=\d{1,2}\.\s)/g, '$1\n') // 「…演練。1. Reid…」→ 換行
    .replace(/\)(?=[㐀-鿿A-Z])/g, ')\n') // 「(Daily Chat)本專區…」→ 換行
    .replace(/\s*(?=\p{Extended_Pictographic})/gu, '\n') // 🎉 這類符號開頭的小標題
    .replace(/(?<=[^\n]{15})：(?=[^：。\n]{2,40}\([^)\n]*\)\n)/g, '：\n') // 「…兩項動態：職場戰績 (Workplace…)」→ 小標題自己一行
  const i = out.search(/）(?=[㐀-鿿])/)
  if (i > 0 && i < 100 && !out.slice(0, i).includes('\n')) out = `${out.slice(0, i + 1)}\n${out.slice(i + 1)}`
  return out
}

function parseTextAs(txt: string, fileName: string, plain: boolean) {
  // 從 NotebookLM 直接複製貼上時常常沒有 Markdown 粗體（**）和 #，改用「看起來像什麼」來判斷
  let first = true
  const blocks: Block[] = []
  for (const raw of txt.split('\n')) {
    const line = raw.trim()
    if (!line || UI_LINE.test(line)) continue
    const h = line.match(/^#{1,6}\s+(.*)$/)
    const li = line.match(/^(?:[-*•‧·◦▪●○■□]|\d+\.)\s*(.*)$/)
    const body = h?.[1] ?? li?.[1] ?? line
    const em = body.match(/(?<!\*)\*([^*]+)\*(?!\*)|_([^_]+)_/)
    let text = body.replace(/\*\*|__/g, '').replace(/(?<!\w)[*_]([^*_]+)[*_](?!\w)/g, '$1')
    let tag = h ? 'h3' : li ? 'li' : 'p'
    let strong = (body.match(/^\*\*(.+?)\*\*/)?.[1] ?? '').replace(/\*/g, '')
    if (plain) {
      // 第一行是標題；「1. 單字與片語」「課後測驗」這種有中文、沒有問號的短行是段落標題
      const numbered = /^\d+\.\s*\S/.test(line)
      if (first || (numbered && hasZh(line) && !/[?？。]/.test(line) && line.length < 80 && !/[：:]\s*$/.test(line)) || (QUIZ_HEAD.test(line) && line.length < 20)) tag = 'h3'
      else if (/[：:]\s*$/.test(text) && text.length < 40) strong = text.replace(/[：:]\s*$/, '').trim()
      // 沒有冒號的短標題（「職場戰績與雙重報告 (Workplace Double Presentations)」）也當小標題
      else if (tag === 'p' && !/^[A-Za-z]/.test(text) && text.length < 60 && !/[。，,！!？?]/.test(text) && !/[：:]\s*$/.test(text)) {
        strong = text.trim()
        text = `${strong}：`
      }
      else if (/^[A-Za-z]/.test(text)) strong = text.split(/[（(㐀-鿿]/)[0].trim()
    }
    first = false
    blocks.push({ tag, text, strong, em: em ? (em[1] ?? em[2]) : '', plain })
  }
  return parseBlocks(blocks, fileName)
}

// 讀好的筆記暫存在記憶體，給預覽畫面用
let pending: Omit<LessonRec, 'id' | 'createdAt'> | null = null
export const setPendingLesson = (p: typeof pending) => (pending = p)
export const getPendingLesson = () => pending

// ───────────────────────── 存 ─────────────────────────

export const lessonId = (date: string) => `lesson-${date}`
const md = (date: string) => `${+date.slice(5, 7)}/${+date.slice(8, 10)}`

/** 一個字放進一本單字本（不動它在其他單字本的歸屬） */
async function addMembership(bookId: string, entryId: string) {
  if (!(await db.memberships.get([bookId, entryId]))) await db.memberships.put({ bookId, entryId, addedAt: Date.now() })
}

function entryFor(w: { text: string; pos: string; zh: string }): EntryRec {
  const id = norm(w.text)
  const d = lookup(id)
  return {
    id,
    text: w.text,
    type: id.includes(' ') ? 'phrase' : 'word',
    pos: w.pos || (d ? mainPos(d.zh) : ''),
    zh: w.zh || (d ? zhText(d.zh) : ''),
    en: d?.en ?? '',
    source: 'import',
    createdAt: Date.now(),
  }
}

/** 存一堂課。同一天已經有課就合併（字、例句補上新的，摘要和測驗用新的） */
export async function saveLesson(input: Omit<LessonRec, 'id' | 'createdAt'>) {
  // 筆記沒寫中文的字（表格只有英文解析）用字典的中文
  const data = { ...input, words: input.words.map((w) => (w.zh ? w : { ...w, zh: entryFor(w).zh })) }
  const id = lessonId(data.date)
  await db.transaction('rw', [db.lessons, db.books, db.entries, db.examples, db.memberships], async () => {
    const old = await db.lessons.get(id)
    const words = [...(old?.words ?? [])]
    for (const w of data.words) {
      const i = words.findIndex((x) => x.entryId === w.entryId)
      if (i < 0) words.push(w)
      else words[i] = { ...words[i], ...w, examples: [...words[i].examples, ...w.examples.filter((e) => !words[i].examples.some((x) => x.en === e.en))] }
    }
    await db.lessons.put({ ...data, id, words, createdAt: old?.createdAt ?? Date.now() })
    if (!(await db.books.get(id))) {
      const book: Book = { id, kind: 'lesson', name: { zh: `${md(data.date)} 課程`, en: `Class ${md(data.date)}` }, order: 1000, createdAt: Date.now() }
      await db.books.put(book)
    }
    for (const w of data.words) {
      const rec = await ensureEntry(w.entryId, () => entryFor(w))
      if (!rec.zh && w.zh) await db.entries.update(w.entryId, { zh: w.zh })
      await addMembership(id, w.entryId)
      for (const ex of w.examples) {
        const dup = await db.examples.where('entryId').equals(w.entryId).filter((x) => x.text === ex.en).count()
        if (!dup) await db.examples.add({ entryId: w.entryId, text: ex.en, zh: ex.zh || undefined, source: 'import', bookId: id, createdAt: Date.now() })
      }
    }
  })
  return id
}

/** 在課程頁自己加一個字（LM 沒收到的）：字典有就用字典的中文 */
export async function addWordToLesson(id: string, text: string, zh = '') {
  const t = text.trim().replace(/\s+/g, ' ')
  if (!t) return null
  const entryId = norm(t)
  const rec = await ensureEntry(entryId, () => ({ ...entryFor({ text: t, pos: '', zh }), source: lookup(entryId) ? 'dict' : 'manual' }))
  if (zh && !rec.zh) await db.entries.update(entryId, { zh })
  await addMembership(id, entryId)
  const lesson = await db.lessons.get(id)
  if (lesson && !lesson.words.some((w) => w.entryId === entryId)) {
    lesson.words.push({ entryId, text: rec.text, pos: rec.pos, zh: zh || rec.zh, examples: [] })
    await db.lessons.put(lesson)
  }
  return (await db.entries.get(entryId)) ?? rec
}

export async function removeWordFromLesson(id: string, entryId: string) {
  await db.memberships.delete([id, entryId])
  const lesson = await db.lessons.get(id)
  if (lesson) await db.lessons.put({ ...lesson, words: lesson.words.filter((w) => w.entryId !== entryId) })
}

/** 刪掉一堂課：課程、那本課程單字本拿掉；字本身還在（在其他單字本的不受影響） */
export async function deleteLesson(id: string) {
  await db.transaction('rw', [db.lessons, db.books, db.memberships], async () => {
    await db.memberships.where('bookId').equals(id).delete()
    await db.books.delete(id)
    await db.lessons.delete(id)
  })
}

// ───────────────────────── 週 ─────────────────────────

const parse = (date: string) => new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10))
const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** 這天那一週的星期一 */
export function weekOf(date: string) {
  const d = parse(date)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return fmt(d)
}
export function weekRange(monday: string) {
  const end = parse(monday)
  end.setDate(end.getDate() + 6)
  return `${md(monday)} – ${md(fmt(end))}`
}
export const weekday = (date: string) => parse(date).getDay() // 0 = 週日
export const monthDay = md

export const useLessons = () => useLiveQuery(() => db.lessons.orderBy('date').reverse().toArray(), [])

export type Week = { monday: string; lessons: LessonRec[] }
export function groupWeeks(lessons: LessonRec[]): Week[] {
  const map = new Map<string, LessonRec[]>()
  for (const l of lessons) {
    const k = weekOf(l.date)
    map.set(k, [...(map.get(k) ?? []), l])
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([monday, ls]) => ({ monday, lessons: ls.sort((a, b) => a.date.localeCompare(b.date)) }))
}
