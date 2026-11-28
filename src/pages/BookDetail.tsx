// 7 情境單字本內頁：全部／單字／片語篩選。
// 「待整理」也用這頁：每一條旁邊有「分類」，點了選要放進哪幾本情境單字本。
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Page } from '../components/Page'
import { BackButton, EyeToggle, PhraseTag, Speaker } from '../components/Common'
import { BookPicker, NameSheet } from '../components/BookPicker'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { db, deleteBook, INBOX, renameBook, setBooks, type EntryRec } from '../data/db'
import { useBookEntries } from '../data/books'
import { enrichOnline, entryPath } from '../data/entry'
import { bookName, useShowZh } from '../helpers'

type F = 'all' | 'word' | 'phrase'

export default function BookDetail() {
  const { id = '' } = useParams()
  const { t, lang } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const [f, setF] = useState<F>('all')
  const [sorting, setSorting] = useState<EntryRec | null>(null)
  const [renaming, setRenaming] = useState(false)
  // 隱藏中文：右上眼睛切換全部；隱藏時點某一條的＊＊＊可以單獨偷看
  const [showZh, toggleZh] = useShowZh(lang)
  const [peek, setPeek] = useState<Set<string>>(new Set())
  const book = useLiveQuery(() => db.books.get(id).then((b) => b ?? null), [id])
  const all = useBookEntries(id)
  const current = useLiveQuery(async (): Promise<string[] | null> => {
    if (!sorting) return null
    const m = await db.memberships.where('entryId').equals(sorting.id).toArray()
    return m.map((x) => x.bookId)
  }, [sorting?.id])
  if (book === null) return <Navigate to="/books" replace />
  if (!book || !all) return <Page tab="books">{null}</Page>
  const inbox = book.kind === 'inbox'

  const filters: { id: F; label: string; n: number }[] = [
    { id: 'all', label: t('filterAll'), n: all.length },
    { id: 'word', label: t('filterWord'), n: all.filter((e) => e.type === 'word').length },
    { id: 'phrase', label: t('filterPhrase'), n: all.filter((e) => e.type === 'phrase').length },
  ]
  const list = f === 'all' ? all : all.filter((e) => e.type === f)

  return (
    <Page tab="books" className="g16">
      <div className="topbar" style={{ gap: 6 }}>
        <BackButton fallback="/books" />
        <div className="grow stack" style={{ gap: 2 }}>
          <span className="kicker" style={{ fontSize: '0.6875rem' }}>{inbox ? t('inboxLabel') : 'SCENARIO'}</span>
          <h1 style={{ fontSize: inbox ? '1.25rem' : '1.625rem', fontWeight: 700 }}>{inbox ? t('inboxName') : bookName(book, lang)}</h1>
        </div>
        {all.length > 0 && <EyeToggle show={showZh} onToggle={() => { toggleZh(); setPeek(new Set()) }} />}
        {all.length > 0 && <Link to={`/flashcard?book=${book.id}`} className="btn-primary sm">{t('reviewThisBook')}</Link>}
      </div>

      {inbox && all.length > 0 && <p className="hint" style={{ margin: 0 }}>{t('inboxHowTo')}</p>}

      {all.length > 0 && (
        <div className="filters" role="group">
          {filters.map((x) => (
            <button key={x.id} type="button" className={x.id === f ? 'filter on' : 'filter'} aria-pressed={x.id === f} onClick={() => setF(x.id)}>
              {x.label}
              <span className="n">{x.n}</span>
            </button>
          ))}
        </div>
      )}

      <div className="list">
        {list.map((e) => (
          <div key={e.id} className="list-row" style={{ padding: '13px 0' }}>
            <Link to={entryPath(e)} className="grow stack" style={{ gap: 3 }}>
              <span className="row-h">
                <span className="w18">{e.text}</span>
                {e.type === 'phrase' && <PhraseTag />}
              </span>
              {showZh || peek.has(e.id) || (lang === 'en' && e.en) ? (
                <span className="def">{lang === 'en' ? e.en || e.zh : e.zh || e.en}</span>
              ) : (
                <span
                  className="def peek"
                  role="button"
                  tabIndex={0}
                  aria-label={t('tapToShowZh')}
                  onClick={(ev) => {
                    ev.preventDefault()
                    setPeek(new Set(peek).add(e.id))
                  }}
                >
                  {t('stars')}
                </span>
              )}
            </Link>
            {inbox ? (
              <button type="button" className="sort-btn" onClick={() => setSorting(e)}>{t('sortTo')}</button>
            ) : (
              <Speaker text={e.text} audio={e.audio} className="row-speaker" />
            )}
          </div>
        ))}
        {all.length === 0 && <p className="hint">{inbox ? t('inboxEmpty') : t('bookEmpty')}</p>}
      </div>

      {!inbox && (
        <div className="row-h push" style={{ justifyContent: 'center', gap: 20, paddingTop: 12 }}>
          <button type="button" className="link-btn" onClick={() => setRenaming(true)}>{t('renameBook')}</button>
          <button
            type="button"
            className="link-btn danger"
            onClick={async () => {
              if (!window.confirm(t('deleteBookConfirm', { name: bookName(book, lang) }))) return
              await deleteBook(book.id)
              toast(t('bookDeleted'))
              nav('/books', { replace: true })
            }}
          >
            {t('deleteBook')}
          </button>
        </div>
      )}

      {sorting && current && (
        <BookPicker
          title={t('sortTitle', { word: sorting.text })}
          hideInbox
          initial={current.filter((b) => b !== INBOX)}
          onClose={() => setSorting(null)}
          onSave={async (ids) => {
            // 分到情境本後就離開「待整理」；一本都沒選就留在待整理
            await setBooks(sorting.id, ids.length ? ids : [INBOX])
            if (ids.length) {
              toast(t('sortedTo', { word: sorting.text, n: ids.length }))
              void enrichOnline(sorting.id)
            }
            setSorting(null)
          }}
        />
      )}
      {renaming && (
        <NameSheet
          title={t('renameBook')}
          initial={bookName(book, lang)}
          onClose={() => setRenaming(false)}
          onSave={async (name) => {
            await renameBook(book.id, name)
            setRenaming(false)
          }}
        />
      )}
    </Page>
  )
}
