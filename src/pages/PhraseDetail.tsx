// 4 片語詳情：多句例句、所屬單字本、變化。
import { Navigate, useParams } from 'react-router-dom'
import { Page } from '../components/Page'
import { BackButton, Highlight, LangToggle, Speaker } from '../components/Common'
import { IconCheck, IconPlus } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { getBook, getEntry } from '../data/mock'
import { bookName, useShowZh } from '../helpers'

export default function PhraseDetail() {
  const { id = '' } = useParams()
  const { t, lang } = useSettings()
  const toast = useToast()
  const [showZh, toggleZh] = useShowZh(lang)
  const e = getEntry(id)
  if (!e) return <Navigate to="/" replace />
  if (e.type === 'word') return <Navigate to={`/word/${e.id}`} replace />

  const en = lang === 'en'
  const zhText = showZh ? e.zh : t('stars')
  const myBooks = e.bookIds.map(getBook).filter((b) => b && b.kind === 'scenario')
  const soon = () => toast(t('comingSoon'))

  return (
    <Page tab="books">
      <div className="topbar">
        <BackButton fallback="/books" />
        <LangToggle />
        <button type="button" className="btn-outline" onClick={soon}>
          {myBooks.length ? <IconCheck size={18} /> : <IconPlus size={18} />}
          {myBooks.length ? t('inBooks', { n: myBooks.length }) : t('notInBook')}
        </button>
      </div>

      <div className="stack g12">
        <div className="row-h" style={{ gap: 10 }}>
          <span className="lab" style={{ color: 'var(--accent)' }}>PHRASE</span>
          <span className="pos lg" style={{ fontFamily: 'var(--font-body)' }}>{t(e.phraseKind ?? 'phraseOther')}</span>
          <span className="pos lg">US</span>
        </div>
        <div className="row-h" style={{ gap: 12 }}>
          <h1 className="phrase-h1">{e.text}</h1>
          <Speaker />
        </div>
      </div>

      <div className="stack">
        <div className="row-h" style={{ justifyContent: 'space-between' }}>
          <span className="lab">{t('meaningPhrase')}</span>
          <button type="button" className="toggle-zh" onClick={toggleZh}>
            {showZh ? t('hideZh') : t('showZh')}
          </button>
        </div>
        <div className="panel tight stack g8">
          <div className="meaning-1">{en ? e.en : zhText}</div>
          <div className="meaning-2">{en ? t('zhPrefix') + zhText : e.en}</div>
        </div>
      </div>

      <div className="stack">
        <span className="lab">{t('booksOf')}</span>
        <div className="wrap">
          {myBooks.map((b) => <span key={b!.id} className="sc">{bookName(b!, lang)}</span>)}
          <button type="button" className="chip dashed" onClick={soon}>{t('addOtherBook')}</button>
        </div>
      </div>

      <div className="stack">
        <span className="lab">{t('examples')}</span>
        <div className="stack g8">
          {e.examples?.map((x, i) => {
            const b = x.bookId ? getBook(x.bookId) : undefined
            return (
              <div key={i} className="panel tight stack g8">
                <span className="example" style={{ lineHeight: 1.5 }}>
                  <Highlight text={x.text} hl={x.hl} />
                </span>
                {b && <span><span className="tg">{bookName(b, lang)}</span></span>}
              </div>
            )
          })}
          <button type="button" className="add-ex" onClick={soon}>{t('addExample')}</button>
        </div>
      </div>

      {e.forms && (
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

      {e.similar && (
        <div className="stack">
          <span className="lab">{t('similar')}</span>
          <div className="wrap">{e.similar.map((s) => <span key={s} className="chip mono">{s}</span>)}</div>
        </div>
      )}

      <div className="stack">
        <label htmlFor="mine" className="lab">{t('mine')}</label>
        <textarea id="mine" className="mine" style={{ minHeight: 66 }} defaultValue={e.mine ?? ''} key={e.id} />
        {e.mine && (
          <div className="check">
            <div>{t('chkGrammar')}</div>
            <div>{t('chkPhrase', { word: e.forms?.find((f) => f.k === 'formPast')?.v ?? e.text })}</div>
          </div>
        )}
      </div>
    </Page>
  )
}
