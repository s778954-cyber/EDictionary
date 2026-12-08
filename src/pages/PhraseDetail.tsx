// 4 片語詳情：多句例句、所屬單字本、變化。中文意思可以自己改。
import { Navigate, useParams } from 'react-router-dom'
import { Page } from '../components/Page'
import { AddExample, BackButton, EditableZh, EyeToggle, LangToggle, MySentence, Speaker } from '../components/Common'
import { BookPicker } from '../components/BookPicker'
import { LessonNotes } from '../components/LessonNotes'
import { IconPlus } from '../components/Icons'
import { useSettings } from '../settings'
import { deleteExample, type Book } from '../data/db'
import { useBooks } from '../data/books'
import { entryPath } from '../data/entry'
import { bookName, useShowZh } from '../helpers'
import { ExampleList, useDetail } from './Detail'

export default function PhraseDetail() {
  const { id = '' } = useParams()
  const { t, lang } = useSettings()
  const [showZh, toggleZh] = useShowZh(lang)
  const d = useDetail(id)
  const books = useBooks()
  const e = d.view
  if (d.loading) return <Page tab="search">{null}</Page>
  if (!e) return <Navigate to={`/search?q=${encodeURIComponent(id)}`} replace />
  if (e.type === 'word') return <Navigate to={entryPath(e)} replace />

  const en = lang === 'en'
  const zhText = showZh ? e.zh || t('noZh') : t('stars')
  const myBooks = d.bookIds.map((b) => books.find((x) => x.id === b)).filter((b): b is Book => !!b)
  const targets = [e.text, ...e.forms.map((f) => f.v)]
  const bookLabel = (bid?: string) => {
    const b = bid ? books.find((x) => x.id === bid) : undefined
    return b ? bookName(b, lang) : undefined
  }

  return (
    <Page tab="search">
      <div className="topbar">
        <BackButton fallback="/" />
        <EyeToggle show={showZh} onToggle={toggleZh} />
        <LangToggle />
        {myBooks.length === 0 && (
          <button type="button" className="btn-primary" onClick={() => d.setPicking(true)}>
            <IconPlus size={18} />
            {t('notInBook')}
          </button>
        )}
      </div>

      <div className="stack g12">
        <div className="row-h" style={{ gap: 10 }}>
          <span className="lab" style={{ color: 'var(--accent)' }}>PHRASE</span>
          <span className="pos lg" style={{ fontFamily: 'var(--font-body)' }}>{t(e.phraseKind)}</span>
          <span className="pos lg">US</span>
        </div>
        <div className="row-h" style={{ gap: 12 }}>
          <h1 className="phrase-h1">{e.text}</h1>
          <Speaker text={e.text} />
        </div>
      </div>

      <div className="stack">
        <div className="row-h" style={{ justifyContent: 'space-between' }}>
          <span className="lab">{t('meaningPhrase')}</span>
          {!d.editing && <button type="button" className="link-btn" onClick={() => d.setEditing(true)}>{t('editZh')}</button>}
        </div>
        {d.editing ? (
          <EditableZh value={e.zh} onSave={d.saveZh} onCancel={() => d.setEditing(false)} />
        ) : (
          <div className="panel tight stack g8">
            <div className="meaning-1">{en ? e.en || zhText : zhText}</div>
            {!!e.en && <div className="meaning-2">{en ? t('zhPrefix') + zhText : e.en}</div>}
          </div>
        )}
      </div>

      <LessonNotes entryId={e.id} />

      <div className="stack">
        <span className="lab">{t('booksOf')}</span>
        <div className="wrap">
          {myBooks.map((b) => <span key={b.id} className="sc">{bookName(b, lang)}</span>)}
          <button type="button" className="chip dashed" onClick={() => d.setPicking(true)}>{t('addOtherBook')}</button>
        </div>
      </div>

      <div className="stack">
        <span className="lab">{t('examples')}</span>
        <ExampleList key={String(showZh)} examples={d.examples} online={d.online} targets={targets} showZh={showZh} onDelete={deleteExample} onSaveZh={d.saveExZh} bookLabel={bookLabel} />
        <AddExample onAdd={d.addEx} />
      </div>

      {e.forms.length > 0 && (
        <div className="stack g4">
          <span className="lab">{t('phraseForms')}</span>
          <div>
            {e.forms.map((f) => (
              <div key={f.k} className="kv" style={{ padding: '10px 0' }}>
                <span>{t(f.k)}</span>
                <span className="mono">{f.v}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <MySentence key={e.id} phrase initial={e.rec?.mine ?? ''} targets={targets} onSave={d.saveMine} />

      {d.picking && <BookPicker initial={d.bookIds} onClose={() => d.setPicking(false)} onSave={d.saveBooks} />}
    </Page>
  )
}
