// 把「字典內容」和「你存的內容」合在一起，給畫面使用。
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  dictExamplePairs, dictReady, exchangeForms, loadExamples, isVerbPhrase, loadDict, loadWordnet, lookup, mainPos, norm,
  phraseForms, sortForms, syllables, wordnet, zhText, type Form,
} from './dict'
import { addExample, db, ensureEntry, setBooks, updateEntry, type EntryRec, type ExampleRec } from './db'
import { fetchAudio, fetchOnline } from './online'
import { countability } from './countable'

export type EntryView = {
  id: string
  text: string
  type: 'word' | 'phrase'
  pos: string
  zh: string
  en: string
  syllables: string[]
  forms: Form[]
  syn: string[]
  ant: string[]
  phraseKind: 'phraseVerb' | 'phraseOther'
  rec?: EntryRec
}

export const entryId = (text: string) => norm(text)
export const entryPath = (e: { type: 'word' | 'phrase'; id: string }) => `/${e.type}/${encodeURIComponent(e.id)}`

/** 片語：輸入含空白就當片語 */
export const guessType = (text: string): 'word' | 'phrase' => (norm(text).includes(' ') ? 'phrase' : 'word')

export function viewOf(id: string, rec?: EntryRec | null): EntryView | undefined {
  const d = lookup(id)
  if (!d && !rec) return undefined
  const text = rec?.text ?? d!.text
  const type = rec?.type ?? d!.type
  const wn = type === 'word' ? wordnet(id) : undefined
  let forms: Form[] = []
  if (type === 'word') {
    const all = [...exchangeForms(d?.exchange ?? ''), ...(wn?.forms ?? [])]
    const uncount = ['U', 'P'].includes(countability(text)?.kind ?? '') // 不可數、只有複數：字典列的複數（equipments）是錯的，不顯示
    forms = sortForms(all.filter((f, i) => f.v !== text && all.findIndex((x) => x.k === f.k) === i && !(uncount && f.k === 'formPlural')))
  } else forms = phraseForms(text)
  return {
    id,
    text,
    type,
    pos: rec?.pos || (d ? mainPos(d.zh) : ''),
    zh: rec?.zh ?? (d ? zhText(d.zh) : ''),
    en: rec?.en || d?.en || '',
    syllables: type === 'word' ? syllables(text) : [],
    forms,
    syn: wn?.syn ?? [],
    ant: wn?.ant ?? [],
    phraseKind: type === 'phrase' && isVerbPhrase(text) ? 'phraseVerb' : 'phraseOther',
    rec: rec ?? undefined,
  }
}

export function recFromView(v: EntryView, source: EntryRec['source'] = 'dict'): EntryRec {
  return { id: v.id, text: v.text, type: v.type, pos: v.pos, zh: v.zh, en: v.en, source, createdAt: Date.now() }
}

// ── 字典載入狀態（每個畫面共用） ──
type Status = 'loading' | 'ready' | 'error'
let status: Status = 'loading'
let version = 0
const subs = new Set<() => void>()
const bump = () => {
  version++
  subs.forEach((f) => f())
}
export function startDict() {
  status = 'loading'
  bump()
  loadDict().then(
    () => {
      status = 'ready'
      bump()
    },
    () => {
      status = 'error'
      bump()
    },
  )
  loadWordnet().then(bump, () => {})
  loadExamples().then(bump, () => {})
}
/** 字典載好、或 WordNet 載好時讓畫面重畫 */
export function useDict() {
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => version,
  )
  return { status: dictReady() ? 'ready' : status, version }
}

// ── 一個條目的全部資料 ──
export function useEntry(id: string) {
  const { status: dict, version: v } = useDict()
  const rec = useLiveQuery(() => db.entries.get(id).then((r) => r ?? null), [id])
  const examples = useLiveQuery(() => db.examples.where('entryId').equals(id).sortBy('createdAt'), [id]) ?? []
  const bookIds = useLiveQuery(() => db.memberships.where('entryId').equals(id).toArray().then((ms) => ms.map((m) => m.bookId)), [id]) ?? []
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const view = useMemo(() => (rec === undefined ? undefined : viewOf(id, rec)), [id, rec, v])
  const loading = rec === undefined || (!view && dict === 'loading')
  return { view, examples, bookIds, loading }
}

/**
 * 額外例句：先用離線例句（Tatoeba）；離線沒有、自己也沒存例句時，才連網找。
 * 還沒存的字連網找到的只顯示不存；已存的字抓一次並存起來。
 */
export function useOnlineExamples(view: EntryView | undefined, stored: ExampleRec[]) {
  const [found, setFound] = useState<{ id: string; list: string[] } | null>(null)
  useDict() // 離線例句載好時重畫
  const id = view?.id
  const saved = !!view?.rec
  const checked = !!view?.rec?.onlineChecked
  const offline = view ? dictExamplePairs(view.text).filter((x) => !stored.some((s) => s.text === x.en)) : []
  const need = !!view && stored.length === 0 && offline.length === 0 && !checked
  useEffect(() => {
    if (!need || !view) return
    let stop = false
    if (saved) enrichOnline(view.id)
    else fetchOnline(view.text, view.pos).then((r) => !stop && setFound({ id: view.id, list: r?.examples.slice(0, 2) ?? [] }))
    return () => {
      stop = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, need, saved])
  if (offline.length) return offline.map((x) => ({ text: x.en, zh: x.zh || undefined }))
  return found && found.id === id && !saved ? found.list.map((text) => ({ text, zh: undefined as string | undefined })) : []
}

/** 存進單字本後，在背景連網補抓例句與音檔（只做一次；沒網路下次再試） */
export async function enrichOnline(id: string) {
  const rec = await db.entries.get(id)
  if (!rec || rec.onlineChecked || !navigator.onLine) return
  const r = await fetchOnline(rec.text, rec.pos)
  const patch: Partial<EntryRec> = { onlineChecked: true }
  if (r) {
    for (const ex of r.examples.slice(0, 2)) await addExample(id, ex, 'online')
    if (rec.type === 'word') patch.audio = await fetchAudio(r.audio)
    if (!rec.en && r.en) patch.en = r.en
  }
  await updateEntry(id, patch)
}

/** 存進（或移出）單字本 */
export async function saveToBooks(view: EntryView, bookIds: string[]) {
  await ensureEntry(view.id, () => recFromView(view))
  await setBooks(view.id, bookIds)
  if (bookIds.length) void enrichOnline(view.id)
}
