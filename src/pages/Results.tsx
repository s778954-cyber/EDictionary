// 2 搜尋結果（含片語）。英文、中文都可以查，全部在手機上離線查。
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Page } from '../components/Page'
import { BackButton, DictStatus, PhraseTag } from '../components/Common'
import { BookPicker } from '../components/BookPicker'
import { IconCheck, IconClose, IconPlus } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { mainPos, norm, phraseKeys, searchDict, suggestPhrases, zhText } from '../data/dict'
import { db, ensureEntry } from '../data/db'
import { useMemberships } from '../data/books'
import { entryPath, guessType, saveToBooks, startDict, useDict, viewOf } from '../data/entry'
import { fetchOnline } from '../data/online'

type Row = { id: string; text: string; type: 'word' | 'phrase'; pos: string; zh: string; en: string }

export default function Results() {
  const { t, lang } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const input = useRef<HTMLInputElement>(null)
  const { status } = useDict()
  const ms = useMemberships()
  const mine = useLiveQuery(() => db.entries.toArray(), []) ?? []
  const [picking, setPicking] = useState<Row | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (params.get('focus')) input.current?.focus()
  }, [params])
  const setQ = (v: string) => setParams({ q: v }, { replace: true })
  // 輸入框自己記住正在打的字：注音、拼音選字時（composition）先不搜尋，
  // 選好字才更新搜尋。不然每打一個注音畫面就重畫，選字會被打斷變成ㄕㄕㄡ。
  const [text, setText] = useState(q)
  const composing = useRef(false)

  const s = norm(q)
  // 自己存的（含連網補查、手動新增的）先比對，再接字典結果
  const own: Row[] = s
    ? mine.filter((e) => e.id.startsWith(s) || sameKeys(e.id, s) || (e.zh && e.zh.includes(q.trim()))).map((e) => ({ id: e.id, text: e.text, type: e.type, pos: e.pos, zh: e.zh, en: e.en }))
    : []
  const fromDict: Row[] = searchDict(q).map((d) => {
    const rec = mine.find((m) => m.id === d.text)
    return { id: d.text, text: d.text, type: d.type, pos: mainPos(d.zh), zh: rec?.zh ?? zhText(d.zh), en: d.en }
  })
  const results = [...own.filter((o) => !fromDict.some((d) => d.id === o.id)).slice(0, 10), ...fromDict]
  const saved = new Set(ms.map((m) => m.entryId))
  const exact = !!s && results.some((r) => r.id === s)
  const isEnglish = !!s && /^[a-z][a-z' -]*$/.test(s)
  // 片語拼錯（be tired up）→ 找只差一兩個字母的片語給你點
  const close = results.some((r) => r.id === s || sameKeys(r.id, s))
  const suggest = s && status === 'ready' && !close && isEnglish && s.includes(' ')
    ? suggestPhrases(s, mine.filter((e) => e.type === 'phrase').map((e) => e.text)).filter((x) => !results.some((r) => r.id === x))
    : []

  const addManual = async () => {
    const type = guessType(s)
    await ensureEntry(s, () => ({ id: s, text: q.trim(), type, pos: '', zh: '', en: '', source: 'manual', createdAt: Date.now() }))
    nav(`${entryPath({ type, id: s })}?edit=1`)
  }
  const onlineLookup = async () => {
    if (!navigator.onLine) return toast(t('needOnline'))
    setBusy(true)
    const r = await fetchOnline(s)
    setBusy(false)
    if (!r || !r.en) return toast(t('onlineNotFound', { word: q.trim() }))
    const type = guessType(s)
    await ensureEntry(s, () => ({ id: s, text: q.trim(), type, pos: r.pos, zh: '', en: r.en, source: 'online', createdAt: Date.now() }))
    for (const ex of r.examples.slice(0, 2)) await db.examples.add({ entryId: s, text: ex, source: 'online', createdAt: Date.now() })
    nav(entryPath({ type, id: s }))
  }

  return (
    <Page tab="search" className="g16">
      <div className="topbar">
        <BackButton fallback="/" />
        <div className="searchbox sm grow">
          <label htmlFor="q" className="vh">
            {t('searchPlaceholder')}
          </label>
          <input
            id="q"
            ref={input}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              if (!composing.current) setQ(e.target.value)
            }}
            onCompositionStart={() => (composing.current = true)}
            onCompositionEnd={(e) => {
              composing.current = false
              setQ(e.currentTarget.value)
            }} placeholder={t('searchPlaceholder')} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
          {text && (
            <button type="button" className="clear-btn" aria-label={t('clear')} onClick={() => { setText(''); setQ(''); input.current?.focus() }}>
              <IconClose size={20} />
            </button>
          )}
        </div>
      </div>

      <DictStatus status={status} onRetry={startDict} />
      {s && status === 'ready' && <div className="results-head">{t('resultsCount', { n: results.length })}</div>}

      <div className="list">
        {results.map((e) => {
          const isSaved = saved.has(e.id)
          return (
            <div key={e.id} className="list-row">
              <Link to={entryPath(e)} className="grow stack g4">
                <span className="row-h" style={{ flexWrap: 'wrap' }}>
                  <span className="w19 mono">{e.text}</span>
                  {e.pos && e.type === 'word' && <span className="pos">{e.pos}</span>}
                  {e.type === 'phrase' && <PhraseTag />}
                </span>
                <span className="def">{lang === 'en' ? e.en || e.zh : e.zh || e.en}</span>
              </Link>
              <button type="button" className={isSaved ? 'ico-box done' : 'ico-box'} aria-label={isSaved ? t('inBook') : t('addToBook')} onClick={() => setPicking(e)}>
                {isSaved ? <IconCheck /> : <IconPlus />}
              </button>
            </div>
          )
        })}
        {s && status === 'ready' && results.length === 0 && <p className="hint">{t('noResults')}</p>}
      </div>

      {suggest.length > 0 && (
        <div className="stack g8">
          <span className="lab">{t('didYouMean')}</span>
          <div className="row-h" style={{ flexWrap: 'wrap' }}>
            {suggest.map((x) => (
              <button key={x} type="button" className="btn-outline mono" onClick={() => { setText(x); setQ(x) }}>{x}</button>
            ))}
          </div>
        </div>
      )}

      {s && status === 'ready' && !exact && isEnglish && (
        <div className="dashed-box" style={{ marginTop: 6 }}>
          <span className="intro">{t(guessType(s) === 'phrase' ? 'notFoundPhrase' : 'notFoundHint', { word: q.trim() })}</span>
          <div className="row-h" style={{ flexWrap: 'wrap' }}>
            {guessType(s) === 'word' && (
              <button type="button" className="btn-outline" disabled={busy} onClick={onlineLookup}>
                {busy ? t('looking') : t('onlineLookup')}
              </button>
            )}
            <button type="button" className="btn-outline" onClick={addManual}>
              {t(guessType(s) === 'phrase' ? 'addPhraseManual' : 'addWordManual')}
            </button>
          </div>
        </div>
      )}

      {picking && (
        <PickFor row={picking} onDone={() => setPicking(null)} />
      )}
    </Page>
  )
}

/** 兩個寫法是不是同一個片語（be tied up ＝ tied up ＝ tie up） */
function sameKeys(a: string, b: string) {
  const ka = [a, ...phraseKeys(a)]
  return [b, ...phraseKeys(b)].some((k) => ka.includes(k))
}

/** 在搜尋結果直接加入單字本 */
function PickFor({ row, onDone }: { row: Row; onDone: () => void }) {
  const toast = useToast()
  const { t } = useSettings()
  const current = useLiveQuery(() => db.memberships.where('entryId').equals(row.id).toArray().then((m) => m.map((x) => x.bookId)), [row.id])
  if (!current) return null
  return (
    <BookPicker
      initial={current}
      onClose={onDone}
      onSave={async (ids) => {
        const rec = await db.entries.get(row.id)
        const view = viewOf(row.id, rec ?? null)
        if (view) await saveToBooks(view, ids)
        toast(ids.length ? t('savedToBooks', { n: ids.length }) : t('removedFromBooks'))
        onDone()
      }}
    />
  )
}
