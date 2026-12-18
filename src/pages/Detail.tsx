// 3 單字詳情：右上角中／EN 切換（切整個 App）、可隱藏中文。
import { useEffect, useState } from 'react'
import { useAutoZh } from '../data/translate'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Page } from '../components/Page'
import { AddExample, BackButton, EditableZh, EyeToggle, Highlight, LangToggle, MySentence, Speaker, Syllables } from '../components/Common'
import { BookPicker } from '../components/BookPicker'
import { LessonNotes } from '../components/LessonNotes'
import { IconBook, IconClose, IconPlus } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { addExample, deleteExample, ensureEntry, setExampleZh, pushRecent, updateEntry, type Book } from '../data/db'
import { useBooks } from '../data/books'
import { entryPath, recFromView, saveToBooks, useEntry, useOnlineExamples, type EntryView } from '../data/entry'
import { bookName, useShowZh } from '../helpers'
import { countability, type CountInfo } from '../data/countable'

/** 詳情頁共用：開頁記到「最近搜尋」、存例句、改中文、選單字本 */
export function useDetail(id: string) {
  const data = useEntry(id)
  const { view } = data
  const toast = useToast()
  const { t } = useSettings()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(params.get('edit') === '1')
  const [picking, setPicking] = useState(false)
  const online = useOnlineExamples(view, data.examples)
  const text = view?.text
  const type = view?.type
  useEffect(() => {
    if (text && type) void pushRecent({ text, type })
  }, [text, type])

  const ensure = async (v: EntryView) => ensureEntry(v.id, () => recFromView(v))
  return {
    ...data,
    online,
    editing,
    setEditing: (on: boolean) => {
      setEditing(on)
      if (!on && params.get('edit')) setParams({}, { replace: true })
    },
    picking,
    setPicking,
    saveZh: async (zh: string) => {
      if (!view) return
      await ensure(view)
      await updateEntry(view.id, { zh, zhEdited: true })
      setEditing(false)
      if (params.get('edit')) setParams({}, { replace: true })
    },
    saveMine: async (mine: string) => {
      if (!view) return
      await ensure(view)
      await updateEntry(view.id, { mine })
    },
    addEx: async (ex: string) => {
      if (!view) return
      await ensure(view)
      await addExample(view.id, ex, 'mine')
    },
    /** 存例句的中文翻譯：已存的例句直接改；字典或連網來的例句還沒存，就連同翻譯存成一筆 */
    saveExZh: async (x: { id?: number; text: string }, zh: string) => {
      if (!view) return
      await ensure(view)
      if (x.id !== undefined) await setExampleZh(x.id, zh)
      else await addExample(view.id, x.text, 'online', undefined, zh)
    },
    saveBooks: async (ids: string[]) => {
      if (!view) return
      await saveToBooks(view, ids)
      setPicking(false)
      toast(ids.length ? t('savedToBooks', { n: ids.length }) : t('removedFromBooks'))
    },
  }
}

export default function Detail() {
  const { id = '' } = useParams()
  const { t, lang } = useSettings()
  const [showZh, toggleZh] = useShowZh(lang)
  const d = useDetail(id)
  const books = useBooks()
  const e = d.view
  if (d.loading) return <Page tab="search">{null}</Page>
  if (!e) return <Navigate to={`/search?q=${encodeURIComponent(id)}`} replace />
  if (e.type === 'phrase') return <Navigate to={entryPath(e)} replace />

  const en = lang === 'en'
  const zhText = showZh ? e.zh || t('noZh') : t('stars')
  const inBooks = d.bookIds.map((b) => books.find((x) => x.id === b)).filter((b): b is Book => !!b)
  const targets = [e.text, ...e.forms.map((f) => f.v)]

  return (
    <Page tab="search">
      <div className="topbar">
        <BackButton fallback="/" />
        <EyeToggle show={showZh} onToggle={toggleZh} />
        <LangToggle />
        {inBooks.length === 0 && (
          <button type="button" className="btn-primary" onClick={() => d.setPicking(true)}>
            <IconPlus size={18} />
            {t('add')}
          </button>
        )}
      </div>

      <div className="stack g12">
        <div className="row-h" style={{ gap: 10 }}>
          <span className="lab" style={{ color: 'var(--accent)' }}>WORD</span>
          {e.pos && <span className="pos lg">{e.pos}</span>}
          <span className="pos lg">US</span>
        </div>
        <div className="row-h" style={{ gap: 12 }}>
          <h1 className="word-h1">{e.text}</h1>
          <Speaker text={e.text} audio={e.rec?.audio} />
        </div>
        {e.syllables.length > 1 && <Syllables parts={e.syllables} />}
        <CountTag info={countability(e.text)} />
        {inBooks.length > 0 && (
          <button type="button" className="in-books" onClick={() => d.setPicking(true)}>
            <IconBook size={14} />
            {inBooks.map((b) => bookName(b, lang)).join(' · ')}
          </button>
        )}
      </div>

      <div className="stack">
        <div className="row-h" style={{ justifyContent: 'space-between' }}>
          <span className="lab">{t('meaningWord')}</span>
          {!d.editing && <button type="button" className="link-btn" onClick={() => d.setEditing(true)}>{t('editZh')}</button>}
        </div>
        {d.editing ? (
          <EditableZh value={e.zh} onSave={d.saveZh} onCancel={() => d.setEditing(false)} />
        ) : (
          <div className="panel stack">
            <div className="meaning-1">{en ? e.en || zhText : zhText}</div>
            {!!e.en && <div className="meaning-2">{en ? t('zhPrefix') + zhText : e.en}</div>}
          </div>
        )}
      </div>

      <LessonNotes entryId={e.id} />

      {e.forms.length > 0 && (
        <div className="stack g4">
          <span className="lab">{t('forms')}</span>
          <div>
            {e.forms.map((f) => (
              <div key={f.k} className="kv">
                <span>{t(f.k)}</span>
                <span className="mono">{f.v}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="stack">
        <span className="lab">{t('example')}</span>
        <ExampleList key={String(showZh)} examples={d.examples} online={d.online} targets={targets} showZh={showZh} onDelete={deleteExample} onSaveZh={d.saveExZh} />
        <AddExample onAdd={d.addEx} />
      </div>

      {(e.syn.length > 0 || e.ant.length > 0) && (
        <div className="two-col">
          {e.syn.length > 0 && (
            <div className="stack">
              <span className="lab">{t('syn')}</span>
              <div className="wrap">{e.syn.map((s) => <Link key={s} to={`/word/${encodeURIComponent(s)}`} className="chip mono">{s}</Link>)}</div>
            </div>
          )}
          {e.ant.length > 0 && (
            <div className="stack">
              <span className="lab">{t('ant')}</span>
              <div className="wrap">{e.ant.map((s) => <Link key={s} to={`/word/${encodeURIComponent(s)}`} className="chip mono">{s}</Link>)}</div>
            </div>
          )}
        </div>
      )}

      <MySentence key={e.id} initial={e.rec?.mine ?? ''} targets={targets} onSave={d.saveMine} />

      {d.picking && <BookPicker initial={d.bookIds} onClose={() => d.setPicking(false)} onSave={d.saveBooks} />}
    </Page>
  )
}

/** 名詞可數／不可數標籤＋一句話規則 */
function CountTag({ info }: { info?: CountInfo }) {
  const { t, lang } = useSettings()
  if (!info) return null
  const label = { C: t('countC'), U: t('countU'), CU: t('countCU'), P: t('countP') }[info.kind]
  const hint = { C: t('countCHint'), U: t('countUHint'), CU: t('countCUHint'), P: t('countPHint') }[info.kind]
  return (
    <div className="row-h" style={{ gap: 8, alignItems: 'flex-start' }}>
      <span className="tg" style={{ marginTop: 2 }}>{label}</span>
      <span className="hint">
        {hint}
        {info.note && (lang === 'en' ? ` ${info.note.en}` : info.note.zh)}
      </span>
    </div>
  )
}

/** 例句清單：英文下面有中文翻譯（跟著眼睛隱藏）；自己寫的、匯入的、連網抓的可以刪 */
export function ExampleList({
  examples,
  online,
  targets,
  showZh,
  onDelete,
  onSaveZh,
  bookLabel,
}: {
  examples: { id?: number; text: string; zh?: string; bookId?: string }[]
  online: { text: string; zh?: string }[]
  targets: string[]
  showZh: boolean
  onDelete: (id: number) => void
  onSaveZh: (x: { id?: number; text: string }, zh: string) => void
  bookLabel?: (bookId?: string) => string | undefined
}) {
  const { t } = useSettings()
  const [editing, setEditing] = useState<string | null>(null) // 正在改翻譯的那句（用英文當識別）
  const [peek, setPeek] = useState<Set<string>>(new Set()) // 隱藏時點一下偷看的
  const list = [...examples, ...online.map((o) => ({ text: o.text, zh: o.zh, id: undefined, bookId: undefined }))]
  // 沒有中文的例句自動翻譯（機器翻譯，跟著眼睛一起隱藏）
  const auto = useAutoZh(list.filter((x) => !x.zh).map((x) => x.text))
  if (!list.length) return <p className="hint" style={{ margin: 0 }}>{t('noExamples')}</p>
  const hl = (s: string) => targets.find((w) => s.toLowerCase().includes(w.toLowerCase()))
  return (
    <div className="stack g8">
      {list.map((x, i) => {
        const label = bookLabel?.(x.bookId)
        const open = showZh || peek.has(x.text)
        const mt = !x.zh ? auto.map.get(x.text) : undefined
        const zh = x.zh || mt
        return (
          <div key={x.id ?? `o${i}`} className="panel tight example-row">
            <div className="grow stack g8">
              <span className="example" style={{ lineHeight: 1.5 }}>
                <Highlight text={x.text} hl={hl(x.text)} />
              </span>
              {editing === x.text ? (
                <EditableZh
                  id={`exzh${i}`}
                  value={x.zh ?? auto.map.get(x.text) ?? ''}
                  label={t('exZhLabel')}
                  placeholder={t('exZhPlaceholder')}
                  onCancel={() => setEditing(null)}
                  onSave={(zh) => {
                    onSaveZh(x, zh)
                    setEditing(null)
                  }}
                />
              ) : zh ? (
                open ? (
                  <span className="ex-zh">
                    {zh}
                    {mt && <span className="tg muted">{t('machineZh')}</span>}
                    <button type="button" className="link-btn" onClick={() => setEditing(x.text)}>{t('editExZh')}</button>
                  </span>
                ) : (
                  <button type="button" className="ex-zh masked" aria-label={t('showZh')} onClick={() => setPeek(new Set(peek).add(x.text))}>{t('stars')}</button>
                )
              ) : auto.busy ? (
                <span className="ex-zh-add sub">{t('translating')}</span>
              ) : (
                <button type="button" className="link-btn ex-zh-add" onClick={() => setEditing(x.text)}>{t('addExZh')}</button>
              )}
              {label && <span><span className="tg">{label}</span></span>}
            </div>
            <Speaker text={x.text} className="ex-speak" size={18} />
            {x.id !== undefined && (
              <button type="button" className="ex-del" aria-label={t('deleteExample')} onClick={() => x.id !== undefined && onDelete(x.id)}>
                <IconClose size={16} />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
