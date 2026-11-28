// 從一段文字（貼上的筆記，或 Word 轉出來的段落）裡找出單字和片語。
// 全部是規則比對，不連網；抓不準的列會標成 weak，預覽時預設不勾，由你決定。
import { norm } from './dict'
import type { ImportRow } from './importFile'

const POS = /^(n|v|adj|adv|prep|conj|pron|det|interj|phr|aux|num)\b/i
const EN_TERM = /^[A-Za-z][A-Za-z'’ -]{0,48}[A-Za-z]$|^[A-Za-z]$/
const HAS_ZH = /[㐀-鿿]/
const SPLIT = /[,\t|｜]/ // 只用半形逗號：全形「，」常出現在中文說明裡

const clean = (s: string) => s.replace(/\s+/g, ' ').replace(/^[\s•·*\-–—\d.)、]+/, '').trim()
const stripParen = (s: string) => s.replace(/[（(][^）)]*[）)]/g, ' ').replace(/\s+/g, ' ').trim()
/** 「難堪的、尷尬的 指因某事…」只留開頭那段中文意思（遇到空白就停，但「 / 」後面的繼續算） */
const leadZh = (s: string) => {
  const t = s.trim().split(/\s+/)
  let out = t[0] ?? ''
  for (let i = 1; i + 1 < t.length && /^[/／]$/.test(t[i]); i += 2) out += ' / ' + t[i + 1]
  return out.replace(/[、；;，,/／\s]+$/, '')
}
const typeOf = (text: string): 'word' | 'phrase' => (text.includes(' ') ? 'phrase' : 'word')
const posOf = (s: string) => {
  const m = s.match(/\b(n|v|adj|adv|prep|conj|pron)\b/i)
  return m ? m[1].toLowerCase() + '.' : ''
}

type Draft = ImportRow & { weak?: boolean }

export function rowsFromText(raw: string): Draft[] {
  const rows = new Map<string, Draft>()
  let last: Draft | undefined
  const add = (text: string, f: Partial<Draft>) => {
    const t = clean(text)
    if (!EN_TERM.test(t) || t.length < 2 || t.split(' ').length > 5) return undefined
    const key = norm(t)
    const cur = rows.get(key)
    if (cur) {
      // 已經有了：只補沒有的欄位；有一次是明確抓到的，就不再算「猜的」
      for (const k of ['zh', 'pos', 'example'] as const) if (!cur[k] && f[k]) cur[k] = f[k] as string
      if (!f.weak) cur.weak = false
      return cur
    }
    const row: Draft = { key, text: t, zh: '', pos: '', example: '', type: typeOf(t), ...f }
    rows.set(key, row)
    return row
  }

  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  for (const line of lines) {
    // 1. 例句行：「例： I am … .」接到上一個字
    const ex = line.match(/(?:例句?|e\.g\.|Ex(?:ample)?)\s*[：:]\s*[（(]?\s*([A-Za-z][^）)]*?)\s*[）)]?[。.]?\s*$/i)
    if (ex && last && !last.example) {
      last.example = ex[1].trim()
      continue
    }

    // 2. 表格式一行：英文, 詞性, …, 中文（逗號、Tab、| 分隔）
    const cells = line.split(SPLIT).map((c) => c.trim())
    if (cells.length >= 2 && EN_TERM.test(stripParen(cells[0])) && !HAS_ZH.test(stripParen(cells[0]))) {
      const head = stripParen(cells[0])
      const pos = POS.test(cells[1]) ? posOf(cells[1]) : ''
      const zhCell = [...cells].reverse().find((c) => HAS_ZH.test(c) && !/^[A-Za-z]/.test(c))
      const exCell = cells.find((c, i) => i > 0 && /^[A-Za-z][^㐀-鿿]{12,}$/.test(c))
      if (pos || zhCell) {
        last = add(head, { pos, zh: zhCell ? leadZh(zhCell) : '', example: exCell ?? '' })
        if (last) continue
      }
    }

    // 3. 「Delighted (adj.) 欣喜的、愉快的：」，同一行可以有好幾個（Frustrated … vs. Irritated …）
    const inl = [...line.matchAll(/([A-Za-z][A-Za-z'’ -]{0,40}?)\s*[（(]\s*((?:n|v|adj|adv|prep|conj|pron|phr)\b[^）)]*)[）)]\s*([\u3400-\u9fff][\u3400-\u9fff、；;/／的 ]*)?/gi)]
    if (inl.length) {
      for (const m of inl) last = add(m[1], { pos: posOf(m[2]), zh: m[3] ? leadZh(m[3]) : '' }) ?? last
      // 同一行後面接著的「（例： …）」
      const e2 = line.match(/[（(]例句?[：:]\s*([^）)]+)[）)]/)
      if (e2 && last && !last.example) last.example = e2[1].trim()
      continue
    }

    // 4. 「apple - 蘋果」「apple：蘋果」「apple 蘋果」
    // 空白也算分隔，只限短行（長句子裡「Clinton 老師…」這種不是單字）
    const pair = line.match(line.length <= 30 ? /^[•·*\-\s]*([A-Za-z][A-Za-z'’ -]{0,40}?)\s*(?:[-–—:：=]|\s)\s*([㐀-鿿].*)$/ : /^[•·*\-\s]*([A-Za-z][A-Za-z'’ -]{0,40}?)\s*[-–—:：=]\s*([㐀-鿿].*)$/)
    if (pair) {
      last = add(pair[1], { zh: leadZh(pair[2]) })
      if (last) continue
    }

    // 5. 只有英文的短行（一行一個字或片語）
    const bare = clean(line)
    if (EN_TERM.test(bare) && bare.split(' ').length <= 4) {
      last = add(bare, {})
      if (last) continue
    }

    // 6. 句子裡用括號標出來的英文：「…（ power cord ）…」→ 猜的，預設不勾
    for (const m of line.matchAll(/[（(]\s*([A-Za-z][A-Za-z'’ -]{2,40}[A-Za-z])\s*[）)]/g)) {
      if (POS.test(m[1]) && /^[a-z]+\.?$/i.test(m[1])) continue
      const w = m[1].trim().split(/\s+/)
      if (w.length > 1 && w.every((x) => /^[A-Z]/.test(x))) continue // 標題（每個字都大寫），不是要學的字
      add(m[1], { weak: true })
    }
  }
  return [...rows.values()]
}
