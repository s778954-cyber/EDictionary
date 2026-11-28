// Excel（.xlsx）／CSV 匯入：在手機上讀檔，不會上傳。
// 欄位：英文、中文、詞性、例句、類型（單字／片語）。第一列是標題就照標題找欄位；沒有標題就照這個順序。
import { norm } from './dict'

export type ImportRow = { key: string; text: string; zh: string; pos: string; example: string; type: 'word' | 'phrase'; weak?: boolean }

const ALIASES: Record<'text' | 'zh' | 'pos' | 'example' | 'type', string[]> = {
  text: ['英文', '單字', '单词', '片語', '單字/片語', 'english', 'word', 'phrase', 'vocabulary', 'term'],
  zh: ['中文', '意思', '中文意思', '翻譯', '解釋', 'chinese', 'meaning', 'translation'],
  pos: ['詞性', 'pos', 'part of speech'],
  example: ['例句', 'example', 'sentence', 'examples'],
  type: ['類型', '種類', 'type', 'kind'],
}
const ORDER = ['text', 'zh', 'pos', 'example', 'type'] as const

const cell = (v: unknown) => (v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 10) : String(v)).trim()

export function rowsFromTable(table: unknown[][]): ImportRow[] {
  const rows = table.map((r) => r.map(cell)).filter((r) => r.some(Boolean))
  if (!rows.length) return []
  const head = rows[0].map((h) => h.toLowerCase())
  const cols: Partial<Record<(typeof ORDER)[number], number>> = {}
  for (const k of ORDER) {
    const i = head.findIndex((h) => ALIASES[k].includes(h))
    if (i >= 0) cols[k] = i
  }
  const hasHeader = cols.text !== undefined || cols.zh !== undefined
  if (!hasHeader) ORDER.forEach((k, i) => (cols[k] = i))
  const out: ImportRow[] = []
  const seen = new Set<string>()
  for (const r of hasHeader ? rows.slice(1) : rows) {
    const get = (k: (typeof ORDER)[number]) => (cols[k] !== undefined ? r[cols[k]!] ?? '' : '')
    const text = get('text').replace(/\s+/g, ' ')
    if (!text || !/[a-z]/i.test(text)) continue
    const key = norm(text)
    if (seen.has(key)) continue
    seen.add(key)
    const typ = get('type').toLowerCase()
    const type = /片語|片语|phrase/.test(typ) ? 'phrase' : /單字|单词|word/.test(typ) ? 'word' : key.includes(' ') ? 'phrase' : 'word'
    out.push({ key, text, zh: get('zh'), pos: get('pos'), example: get('example'), type })
  }
  return out
}

/** 簡單的 CSV 讀取（支援雙引號包住的欄位） */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++ } else q = false
      } else cur += c
    } else if (c === '"') q = true
    else if (c === ',' || c === '\t') { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cur)
      rows.push(row)
      row = []
      cur = ''
    } else cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows
}

/** Word（.docx）：真正的表格當表格讀，其他段落交給文字分析 */
async function readDocx(file: File): Promise<ImportRow[]> {
  const mammoth = await import('mammoth')
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const out: ImportRow[] = []
  const tables = [...doc.querySelectorAll('table')]
  for (const tb of tables) {
    out.push(...rowsFromTable([...tb.querySelectorAll('tr')].map((tr) => [...tr.querySelectorAll('th,td')].map((c) => c.textContent ?? ''))))
    tb.remove()
  }
  const text = [...doc.body.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6')].map((e) => e.textContent ?? '').join('\n')
  const { rowsFromText } = await import('./importText')
  const seen = new Set(out.map((r) => r.key))
  for (const r of rowsFromText(text)) if (!seen.has(r.key)) out.push(r)
  return out
}

export async function readImportFile(file: File): Promise<ImportRow[]> {
  if (/\.docx$/i.test(file.name)) return readDocx(file)
  if (/\.(csv|tsv|txt)$/i.test(file.name)) return rowsFromTable(parseCsv((await file.text()).replace(/^﻿/, '')))
  const { readSheet } = await import('read-excel-file/browser')
  return rowsFromTable((await readSheet(file)) as unknown[][])
}

// 讀好的資料暫存在記憶體，給「預覽與勾選」畫面用
let pending: { name: string; rows: ImportRow[] } | null = null
export const setPending = (p: typeof pending) => (pending = p)
export const getPending = () => pending
