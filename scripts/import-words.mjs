// 把 data/edictionary_words.json 的單字匯入 Supabase 的 words 資料表。
// 已經存在的英文會跳過（不會重複新增、也不會覆蓋）。
//
// 兩種用法：
//   1) 不用金鑰（推薦給新手）：
//        node scripts/import-words.mjs --sql
//      會產生 supabase/setup.sql（建表＋全部單字），貼到 Supabase 的 SQL Editor 執行即可。
//   2) 直接上傳（需要 secret 金鑰，只在自己電腦用，絕對不要放進 App 或 commit）：
//        SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SECRET_KEY=... node scripts/import-words.mjs
import fs from 'node:fs'
import path from 'node:path'

const file = process.argv.find((a) => a.endsWith('.json')) ?? 'data/edictionary_words.json'
const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
const FIELDS = ['english', 'chinese', 'pos', 'example', 'type', 'category', 'subcategory']

// 整理資料：去掉前後空白、英文空白合併；同一個英文只留第一筆
const seen = new Set()
const words = []
for (const r of raw) {
  const english = String(r.english ?? '').trim().replace(/\s+/g, ' ')
  if (!english) continue
  const key = english.toLowerCase()
  if (seen.has(key)) continue
  seen.add(key)
  const w = Object.fromEntries(FIELDS.map((f) => [f, String(r[f] ?? '').trim()]))
  w.english = english
  if (w.type !== '片語' && w.type !== '單字') w.type = english.includes(' ') ? '片語' : '單字'
  words.push(w)
}
console.log(`讀到 ${raw.length} 筆，整理後 ${words.length} 筆`)

if (process.argv.includes('--sql')) {
  const q = (s) => `'${s.replace(/'/g, "''")}'`
  const schema = fs.readFileSync('supabase/schema.sql', 'utf8')
  const values = words.map((w) => `  (${FIELDS.map((f) => q(w[f])).join(', ')})`).join(',\n')
  const sql = `${schema}
-- ── 匯入 ${words.length} 筆單字（已存在的英文會跳過）──
insert into public.words (${FIELDS.join(', ')}) values
${values}
on conflict (english) do nothing;

select count(*) as "words 總筆數" from public.words;
`
  const out = path.join('supabase', 'setup.sql')
  fs.writeFileSync(out, sql)
  console.log(`已產生 ${out}：到 Supabase → SQL Editor 貼上全部內容 → Run`)
  process.exit(0)
}

const url = process.env.SUPABASE_URL?.replace(/\/$/, '')
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('缺少 SUPABASE_URL 或 SUPABASE_SECRET_KEY。不想用金鑰的話，改用：node scripts/import-words.mjs --sql')
  process.exit(1)
}
const headers = { apikey: key, 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=representation' }
if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}` // 舊版 JWT 金鑰要多帶這個
const res = await fetch(`${url}/rest/v1/words?on_conflict=english`, { method: 'POST', headers, body: JSON.stringify(words) })
if (!res.ok) {
  console.error('匯入失敗：', res.status, await res.text())
  process.exit(1)
}
const inserted = await res.json()
console.log(`新增 ${inserted.length} 筆，跳過 ${words.length - inserted.length} 筆（已經存在）`)
