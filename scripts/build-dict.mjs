// 在電腦上跑的「字典轉檔」腳本（不會放進 App 裡）。
// 做的事：
//   1. 讀 ECDICT 的 ecdict.csv，只留常用約 3.5 萬字＋它們的片語。
//   2. 中文釋義用 OpenCC 從簡體轉成台灣繁體，並精簡（拿掉 [網絡]、[計] 這類專業分類）。
//   3. 從 WordNet 3.1 抽出同義詞、反義詞、衍生詞（confidence、confidently 這類）。
//   4. 輸出兩個小檔到 public/dict/：words.tsv（字典本體）、wordnet.tsv（同反義詞、衍生詞）。
//
// 用法（ecdict.csv 從 https://github.com/skywind3000/ECDICT 下載）：
//   node scripts/build-dict.mjs 路徑/ecdict.csv
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import * as OpenCC from 'opencc-js'

const WORD_LIMIT = 35000
const csvPath = process.argv[2]
if (!csvPath) {
  console.error('請給 ecdict.csv 的路徑：node scripts/build-dict.mjs 路徑/ecdict.csv')
  process.exit(1)
}
const outDir = path.resolve('public/dict')
fs.mkdirSync(outDir, { recursive: true })
const toTw = OpenCC.Converter({ from: 'cn', to: 'twp' })

// ── 讀 CSV（ECDICT 的欄位裡不會有真的換行，換行是寫成 \n 兩個字元） ──
function parseLine(line) {
  const out = []
  let cur = ''
  let q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++ } else q = false
      } else cur += c
    } else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur)
  return out
}

const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/)
const head = parseLine(lines[0])
const col = Object.fromEntries(head.map((h, i) => [h, i]))
const rows = []
for (let i = 1; i < lines.length; i++) {
  if (!lines[i]) continue
  const f = parseLine(lines[i])
  rows.push({
    word: f[col.word],
    definition: f[col.definition] ?? '',
    pos: f[col.pos] ?? '',
    translation: f[col.translation] ?? '',
    collins: Number(f[col.collins]) || 0,
    oxford: Number(f[col.oxford]) || 0,
    tag: f[col.tag] ?? '',
    bnc: Number(f[col.bnc]) || 0,
    frq: Number(f[col.frq]) || 0,
    exchange: f[col.exchange] ?? '',
  })
}
console.log('ECDICT 總條目：', rows.length)

// ── 中文釋義精簡 ──
const POS_MAP = { 'a.': 'adj.', 'adj.': 'adj.', 'ad.': 'adv.', 'adv.': 'adv.', 'vt.': 'v.', 'vi.': 'v.', 'v.': 'v.', 'n.': 'n.', 'prep.': 'prep.', 'conj.': 'conj.', 'pron.': 'pron.', 'int.': 'int.', 'interj.': 'int.', 'num.': 'num.', 'art.': 'art.', 'aux.': 'aux.', 'abbr.': 'abbr.' }
function cleanZh(raw) {
  const groups = new Map() // 詞性 → 意思（去重複）
  for (let line of raw.split('\\n')) {
    line = line.trim()
    if (!line || line.startsWith('[')) continue // [网络] [计] [法] … 專業分類不要
    const m = line.match(/^([a-z]+\.)\s*(.*)$/)
    let pos = ''
    if (m && POS_MAP[m[1]]) { pos = POS_MAP[m[1]]; line = m[2] }
    const senses = line
      .split(/[,;，；]\s*/)
      .map((s) => s.replace(/\[[^\]]*\]/g, '').trim())
      .filter((s) => s && /[一-鿿]/.test(s))
    if (!senses.length) continue
    const list = groups.get(pos) ?? []
    for (const s of senses) if (!list.includes(s)) list.push(s)
    groups.set(pos, list)
  }
  const out = []
  for (const [pos, list] of groups) {
    if (out.length >= 3) break
    out.push({ pos, text: toTw(list.slice(0, 4).join('；')) })
  }
  return out
}

// ── 英文釋義：留前 2 條，拿掉開頭的詞性 ──
// ECDICT 英文釋義每行開頭是 WordNet 詞性：n、v、a／s（形容詞）、r（副詞）
const EN_POS = { n: 'n.', v: 'v.', a: 'adj.', s: 'adj.', r: 'adv.' }
// 主要詞性：ECDICT 的 pos 欄（例如 v:54/n:46）取最高的；沒有就用中文第一組的詞性
function mainPos(r, zh) {
  const best = r.pos.split('/').map((x) => x.split(':')).sort((a, b) => Number(b[1]) - Number(a[1]))[0]
  return (best && { n: 'n.', v: 'v.', j: 'adj.', r: 'adv.' }[best[0]]) || zh[0]?.pos || ''
}
function cleanEn(raw, pos) {
  const defs = raw.split('\\n').map((l) => {
    const m = l.match(/^(n|v|a|s|r)\.?\s+(.*)$/)
    return m ? { pos: EN_POS[m[1]], text: m[2].trim() } : { pos: '', text: l.trim() }
  }).filter((d) => d.text)
  const hit = defs.find((d) => d.pos === pos) ?? defs[0]
  return (hit ? [hit.text] : [])
    .map((l) => (l.length > 80 ? l.slice(0, l.lastIndexOf(' ', 78)) + '…' : l))
}

// ── 選常用字 ──
const INF = 1e9
const rankOf = (r) => Math.min(r.frq > 0 ? r.frq : INF, r.bnc > 0 ? r.bnc : INF)
const wordRe = /^[a-z][a-z'-]*[a-z]$|^[a-z]$/
const candidates = rows.filter((r) => wordRe.test(r.word) && r.translation)
for (const r of candidates) {
  r.rank = rankOf(r)
  if (r.rank === INF && (r.oxford || r.collins || r.tag)) r.rank = 60000
}
// 變化形（ran、colleagues…）不另外收：App 會從原形的詞形欄位反查（ran → run）。
const lemmaOf = (r) => r.exchange.match(/(?:^|\/)0:([^/]+)/)?.[1]
const allWords = new Set(candidates.map((r) => r.word))
const isInflection = (r) => {
  const l = lemmaOf(r)
  return !!l && l !== r.word && allWords.has(l)
}
const picked = candidates
  .filter((r) => r.rank < INF && r.rank <= 60000 && !isInflection(r))
  .sort((a, b) => a.rank - b.rank)
  .slice(0, WORD_LIMIT)
const wordSet = new Set(picked.map((r) => r.word))
console.log('選進來的單字：', picked.length)

// ── 片語：2–4 個字，每個字都是常用字（或 sb、sth、one's 這類代稱） ──
// 為了控制檔案大小，只留「裡面每個字都在最常用 PHRASE_RANK 名內」的片語。
const PHRASE_RANK = 2000
const FILLER = new Set(['sb', 'sth', "sb's", "one's", 'oneself', 'someone', 'something', "someone's", 'a', 'an', 'the'])
const phraseRe = /^[a-z][a-z' -]*[a-z]$/
const phrases = []
for (const r of rows) {
  if (!r.word.includes(' ') || !phraseRe.test(r.word) || !r.translation) continue
  const toks = r.word.split(' ')
  if (toks.length < 2 || toks.length > 4) continue
  if (toks[0] === 'to' && toks.length > 2) continue // ECDICT 有很多「to + 片語」的重複條目
  if (toks.every((t) => FILLER.has(t) || wordSet.has(t))) phrases.push(r)
}
// 片語的排序依「裡面最不常用的那個字」
const rankMap = new Map(picked.map((r) => [r.word, r.rank]))
for (const p of phrases) p.rank = Math.max(...p.word.split(' ').map((t) => rankMap.get(t) ?? 0))
phrases.splice(0, phrases.length, ...phrases.filter((p) => p.rank <= PHRASE_RANK))

// ── 輸出 words.tsv ──
// 欄位：英文 \t 類型(w/p) \t 中文（詞性|意思，多組用 ¦ 隔開） \t 英文釋義（多條用 ¦） \t 詞形（ECDICT exchange） \t 排名
const clean = (s) => s.replace(/[\t\r\n¦]/g, ' ')
const out = []
let skipped = 0
for (const [list, type] of [[picked, 'w'], [phrases, 'p']]) {
  for (const r of list) {
    const zh = cleanZh(r.translation)
    if (!zh.length) { skipped++; continue }
    const zhStr = zh.map((g) => `${g.pos}|${clean(g.text)}`).join('¦')
    const en = type === 'w' ? cleanEn(r.definition, mainPos(r, zh)).map(clean).join('¦') : ''
    out.push([r.word, type, zhStr, en, type === 'w' ? r.exchange.split('/').filter((x) => /^[pdi3rts]:/.test(x)).join('/') : '', r.rank].join('\t'))
  }
}
const nPhrases = out.filter((l) => l.split('\t')[1] === 'p').length
fs.writeFileSync(path.join(outDir, 'words.tsv'), out.join('\n') + '\n')
console.log(`words.tsv：單字 ${out.length - nPhrases}、片語 ${nPhrases}（略過沒有中文的 ${skipped} 條）`)

// ── WordNet：同義、反義、衍生詞 ──
const require = createRequire(import.meta.url)
const wnDir = path.join(path.dirname(require.resolve('wordnet-db/package.json')), 'dict')
const POS_FILES = { n: 'noun', v: 'verb', a: 'adj', r: 'adv' }
const synsets = new Map() // "pos:offset" → { words: [], ptrs: [] }
for (const [p, name] of Object.entries(POS_FILES)) {
  for (const line of fs.readFileSync(path.join(wnDir, `data.${name}`), 'utf8').split('\n')) {
    if (!line || line.startsWith(' ')) continue
    const parts = line.split(' | ')[0].split(' ')
    const offset = parts[0]
    const wCnt = parseInt(parts[3], 16)
    const words = []
    let i = 4
    for (let k = 0; k < wCnt; k++, i += 2) words.push(parts[i].replace(/\(.*\)$/, '').toLowerCase().replace(/_/g, ' '))
    const pCnt = Number(parts[i++])
    const ptrs = []
    for (let k = 0; k < pCnt; k++, i += 4) {
      const pos = parts[i + 2] === 's' ? 'a' : parts[i + 2]
      ptrs.push({ sym: parts[i], key: `${pos}:${parts[i + 1]}`, src: parseInt(parts[i + 3].slice(0, 2), 16), dst: parseInt(parts[i + 3].slice(2), 16) })
    }
    synsets.set(`${p}:${offset}`, { pos: p, words, ptrs })
  }
}
// 每個字在每種詞性的前幾個意思
const senses = new Map() // word → [{pos, key}]
for (const [p, name] of Object.entries(POS_FILES)) {
  for (const line of fs.readFileSync(path.join(wnDir, `index.${name}`), 'utf8').split('\n')) {
    if (!line || line.startsWith(' ')) continue
    const parts = line.trim().split(' ')
    const lemma = parts[0].replace(/_/g, ' ')
    const synCnt = Number(parts[2])
    const offs = parts.slice(parts.length - synCnt)
    const list = senses.get(lemma) ?? []
    offs.forEach((o, idx) => list.push({ pos: p, key: `${p}:${o}`, idx }))
    senses.set(lemma, list)
  }
}
const FORM_KEY = { n: 'n', v: 'v', a: 'adj', r: 'adv' }
const wnOut = []
let nSyn = 0, nAnt = 0, nForm = 0
for (const w of wordSet) {
  const list = (senses.get(w) ?? []).sort((a, b) => a.idx - b.idx)
  const syn = []
  const ant = []
  const forms = new Map()
  for (const s of list) {
    const ss = synsets.get(s.key)
    if (!ss) continue
    const me = ss.words.indexOf(w) + 1 // WordNet 的字從 1 開始數
    if (s.idx < 3) for (const o of ss.words) if (o !== w && wordSet.has(o) && !syn.includes(o)) syn.push(o)
    for (const ptr of ss.ptrs) {
      if (ptr.src !== 0 && ptr.src !== me) continue
      const target = synsets.get(ptr.key)
      if (!target) continue
      const tw = ptr.dst ? target.words[ptr.dst - 1] : undefined
      if (ptr.sym === '!' && tw && wordSet.has(tw) && !ant.includes(tw)) ant.push(tw)
      if (ptr.sym === '+' && tw && tw !== w && wordSet.has(tw) && !tw.includes(' ') && target.pos !== s.pos) {
        const k = FORM_KEY[target.pos]
        if (!forms.has(k)) forms.set(k, tw)
      }
    }
  }
  wnOut.push({ w, syn: syn.slice(0, 6), ant: ant.slice(0, 4), forms })
}
// 副詞：WordNet 用「\」指回形容詞（confidently → confident），倒過來記到形容詞上
const wnMap = new Map(wnOut.map((x) => [x.w, x]))
for (const ss of synsets.values()) {
  if (ss.pos !== 'r') continue
  for (const ptr of ss.ptrs) {
    if (ptr.sym !== '\\' || !ptr.dst) continue
    const adv = ss.words[ptr.src - 1]
    const adj = synsets.get(ptr.key)?.words[ptr.dst - 1]
    const rec = adj && wnMap.get(adj)
    if (rec && wordSet.has(adv) && !rec.forms.has('adv')) rec.forms.set('adv', adv)
  }
}
const wnLines = []
for (const x of wnOut) {
  if (!x.syn.length && !x.ant.length && !x.forms.size) continue
  if (x.syn.length) nSyn++
  if (x.ant.length) nAnt++
  if (x.forms.size) nForm++
  const forms = [...x.forms].map(([k, v]) => `${k}:${v}`).join(',')
  wnLines.push([x.w, x.syn.join(','), x.ant.join(','), forms].join('\t'))
}
fs.writeFileSync(path.join(outDir, 'wordnet.tsv'), wnLines.join('\n') + '\n')
console.log(`wordnet.tsv：有同義 ${nSyn}、有反義 ${nAnt}、有衍生詞 ${nForm}`)
for (const f of ['words.tsv', 'wordnet.tsv']) {
  console.log(f, (fs.statSync(path.join(outDir, f)).size / 1024 / 1024).toFixed(2), 'MB')
}
