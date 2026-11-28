// 在電腦上跑的「離線例句」轉檔腳本（不會放進 App 裡）。
// 從 Tatoeba 的英文句子（CC BY 2.0 FR）幫字典裡每個字、片語挑 1–2 句：
//   - 句子 4–14 個字（7–10 個字優先），兩句不要太像、完整的一句話（大寫開頭、句點／問號／驚嘆號結尾）
//   - 句子裡其他字越常用越好（A2–B1 讀得懂），再來越短越好
//   - 有中文翻譯的句子優先（Tatoeba 的 eng-cmn 配對；中文用 OpenCC 轉成台灣繁體）
// 輸出 public/dict/examples.tsv：英文 \t 例句1 \t 翻譯1 \t 例句2 \t 翻譯2（沒有翻譯就留空）
//
// 用法（先跑過 build-dict.mjs）：從 https://downloads.tatoeba.org/exports/per_language/ 下載並解壓縮
//   eng/eng_sentences.tsv.bz2、eng/eng-cmn_links.tsv.bz2、cmn/cmn_sentences.tsv.bz2
//   node scripts/build-examples.mjs 路徑/eng_sentences.tsv 路徑/eng-cmn_links.tsv 路徑/cmn_sentences.tsv
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

import * as OpenCC from 'opencc-js'

const [src, linksFile, cmnFile] = process.argv.slice(2)
if (!src || !linksFile || !cmnFile) {
  console.error('請依序給 eng_sentences.tsv、eng-cmn_links.tsv、cmn_sentences.tsv 的路徑')
  process.exit(1)
}
const toTw = OpenCC.Converter({ from: 'cn', to: 'twp' })
const dictDir = path.resolve('public/dict')

// ── 讀字典：單字排名、變化形 → 原形、片語 ──
const rank = new Map() // 單字 → 常用排名
const formsOf = new Map() // 原形 → [變化形…]
const phrases = []
for (const line of fs.readFileSync(path.join(dictDir, 'words.tsv'), 'utf8').split('\n')) {
  if (!line) continue
  const [text, t, , , exchange, r] = line.split('\t')
  if (t === 'p') {
    phrases.push(text)
    continue
  }
  rank.set(text, Number(r) || 99999)
  const forms = [text]
  for (const part of (exchange || '').split('/')) {
    const v = part.slice(2)
    if (v && !forms.includes(v)) forms.push(v)
  }
  formsOf.set(text, forms)
}
const formToLemma = new Map()
for (const [lemma, forms] of formsOf) for (const f of forms) if (!formToLemma.has(f)) formToLemma.set(f, lemma)
const rankOfToken = (tok) => rank.get(tok) ?? rank.get(formToLemma.get(tok)) ?? 99999

// ── 中文翻譯：英文句編號 → 中文句編號 → 中文（同一句有好幾個翻譯時取最短的，通常最口語） ──
const cmnText = new Map()
for (const line of fs.readFileSync(cmnFile, 'utf8').split('\n')) {
  const [id, , text] = line.split('\t')
  if (id && text) cmnText.set(id, text)
}
const zhOf = new Map() // 英文句編號 → 中文
for (const line of fs.readFileSync(linksFile, 'utf8').split('\n')) {
  const [e, c] = line.split('\t')
  const text = cmnText.get(c)
  if (!text || text.length > 60) continue
  const cur = zhOf.get(e)
  if (!cur || text.length < cur.length) zhOf.set(e, text)
}

// ── 讀句子，替每個句子算「難度」＝句中最難的字的排名 ──
const tokenize = (s) => s.toLowerCase().match(/[a-z]+(?:['-][a-z]+)*/g) ?? []
const sentences = []
const rl = readline.createInterface({ input: fs.createReadStream(src) })
for await (const line of rl) {
  const [id, , s] = line.split('\t')
  if (!s || s.length > 90 || !/^[A-Z"]/.test(s) || !/[.?!]"?$/.test(s)) continue
  if (/\b(Tom|Mary|John|Muiriel)\b|[0-9]|\s{2}/.test(s)) continue // 避開人名重複太多、數字
  const toks = tokenize(s)
  if (toks.length < 4 || toks.length > 14) continue
  sentences.push({ s, toks, zh: zhOf.has(id) ? toTw(zhOf.get(id)) : '' })
}
console.log('可用句子：', sentences.length)

// ── 單字：倒排索引（字 → 句子編號） ──
const index = new Map()
sentences.forEach((x, i) => {
  for (const t of new Set(x.toks)) {
    const l = formToLemma.get(t)
    if (!l) continue
    const list = index.get(l) ?? []
    if (list.length < 400) list.push(i) // 太常見的字只看前 400 句就夠
    index.set(l, list)
  }
})

function pick(ids, target) {
  const scored = []
  for (const i of ids) {
    const { s, toks, zh } = sentences[i]
    let hard = 0
    for (const t of toks) if (!target.has(t)) hard = Math.max(hard, rankOfToken(t))
    // 7–10 個字最好；太短的句子（She was very active.）學不到用法
    const len = toks.length
    const lenPenalty = len < 7 ? (7 - len) * 900 : len > 10 ? (len - 10) * 600 : 0
    // 有中文翻譯的優先（沒有的加一點分數，但不會輸給太難的句子）
    scored.push({ s, toks, zh, score: hard + lenPenalty + (zh ? 0 : 6000) })
  }
  scored.sort((a, b) => a.score - b.score)
  const out = []
  for (const x of scored) {
    if (out.length >= 2) break
    // 第二句要和第一句不太一樣（相同的字不超過一半）
    const similar = out.some((o) => {
      const a = new Set(o.toks)
      return x.toks.filter((t) => a.has(t)).length > Math.min(a.size, x.toks.length) / 2
    })
    if (!similar) out.push(x)
  }
  return out.flatMap((x) => [x.s, x.zh])
}

const lines = []
let nWord = 0
for (const [lemma, forms] of formsOf) {
  const ids = index.get(lemma)
  if (!ids?.length) continue
  // 常用字（前 1.5 萬）給 2 句，其他給 1 句，控制檔案大小
  const ex = pick(ids, new Set(forms)).slice(0, (rank.get(lemma) <= 15000 ? 2 : 1) * 2)
  if (!ex.length) continue
  lines.push([lemma, ...ex].join('\t'))
  nWord++
}

// ── 片語：句子裡要有整個片語（第一個字可以是變化形，例如 ran out of） ──
let nPhrase = 0
const fillers = new Set(['sb', 'sth', "sb's", "one's", 'oneself', 'someone', 'something', "someone's"])
for (const p of phrases) {
  const toks = p.split(' ')
  if (toks.some((t) => fillers.has(t))) continue
  const heads = formsOf.get(toks[0]) ?? [toks[0]]
  const rest = toks.slice(1).join(' ')
  const re = new RegExp(`\\b(${heads.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}) ${rest.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
  const cand = (index.get(formToLemma.get(toks[0]) ?? toks[0]) ?? []).filter((i) => re.test(sentences[i].s))
  if (!cand.length) continue
  const ex = pick(cand, new Set([...heads, ...toks])).slice(0, 2)
  lines.push([p, ...ex].join('\t'))
  nPhrase++
}

fs.writeFileSync(path.join(dictDir, 'examples.tsv'), lines.join('\n') + '\n')
console.log(`examples.tsv：單字 ${nWord}、片語 ${nPhrase}，${(fs.statSync(path.join(dictDir, 'examples.tsv')).size / 1024 / 1024).toFixed(2)} MB`)
