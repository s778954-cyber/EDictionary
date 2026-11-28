// 在電腦上跑的「離線例句」轉檔腳本（不會放進 App 裡）。
// 從 Tatoeba 的英文句子（CC BY 2.0 FR）幫字典裡每個字、片語挑 1–2 句：
//   - 句子 4–14 個字（7–10 個字優先），兩句不要太像、完整的一句話（大寫開頭、句點／問號／驚嘆號結尾）
//   - 句子裡其他字越常用越好（A2–B1 讀得懂），再來越短越好
// 輸出 public/dict/examples.tsv：英文 \t 例句1 \t 例句2
//
// 用法（先跑過 build-dict.mjs）：
//   下載 https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences.tsv.bz2 並解壓縮
//   node scripts/build-examples.mjs 路徑/eng_sentences.tsv
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const src = process.argv[2]
if (!src) {
  console.error('請給 eng_sentences.tsv 的路徑')
  process.exit(1)
}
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

// ── 讀句子，替每個句子算「難度」＝句中最難的字的排名 ──
const tokenize = (s) => s.toLowerCase().match(/[a-z]+(?:['-][a-z]+)*/g) ?? []
const sentences = []
const rl = readline.createInterface({ input: fs.createReadStream(src) })
for await (const line of rl) {
  const s = line.split('\t')[2]
  if (!s || s.length > 90 || !/^[A-Z"]/.test(s) || !/[.?!]"?$/.test(s)) continue
  if (/\b(Tom|Mary|John|Muiriel)\b|[0-9]|\s{2}/.test(s)) continue // 避開人名重複太多、數字
  const toks = tokenize(s)
  if (toks.length < 4 || toks.length > 14) continue
  sentences.push({ s, toks })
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
    const { s, toks } = sentences[i]
    let hard = 0
    for (const t of toks) if (!target.has(t)) hard = Math.max(hard, rankOfToken(t))
    // 7–10 個字最好；太短的句子（She was very active.）學不到用法
    const len = toks.length
    const lenPenalty = len < 7 ? (7 - len) * 900 : len > 10 ? (len - 10) * 600 : 0
    scored.push({ s, toks, score: hard + lenPenalty })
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
  return out.map((x) => x.s)
}

const lines = []
let nWord = 0
for (const [lemma, forms] of formsOf) {
  const ids = index.get(lemma)
  if (!ids?.length) continue
  // 常用字（前 1.5 萬）給 2 句，其他給 1 句，控制檔案大小
  const ex = pick(ids, new Set(forms)).slice(0, rank.get(lemma) <= 15000 ? 2 : 1)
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
  const ex = pick(cand, new Set([...heads, ...toks])).slice(0, 1)
  lines.push([p, ...ex].join('\t'))
  nPhrase++
}

fs.writeFileSync(path.join(dictDir, 'examples.tsv'), lines.join('\n') + '\n')
console.log(`examples.tsv：單字 ${nWord}、片語 ${nPhrase}，${(fs.statSync(path.join(dictDir, 'examples.tsv')).size / 1024 / 1024).toFixed(2)} MB`)
