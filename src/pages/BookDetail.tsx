// 7 情境單字本內頁：全部／單字／片語篩選
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Page } from '../components/Page'
import { BackButton, PhraseTag } from '../components/Common'
import { IconSpeakerSm } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { entriesOf, getBook } from '../data/mock'
import { bookName } from '../helpers'

type F = 'all' | 'word' | 'phrase'

export default function BookDetail() {
  const { id = '' } = useParams()
  const { t, lang } = useSettings()
  const toast = useToast()
  const [f, setF] = useState<F>('all')
  const book = getBook(id)
  if (!book) return <Navigate to="/books" replace />
  const all = entriesOf(book.id)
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
          <span className="kicker" style={{ fontSize: '0.6875rem' }}>{book.kind === 'inbox' ? t('inboxLabel') : 'SCENARIO'}</span>
          <h1 style={{ fontSize: book.kind === 'inbox' ? '1.25rem' : '1.625rem', fontWeight: 700 }}>{bookName(book, lang)}</h1>
        </div>
        <Link to={`/flashcard?book=${book.id}`} className="btn-primary sm">{t('reviewThisBook')}</Link>
      </div>

      <div className="filters" role="group">
        {filters.map((x) => (
          <button key={x.id} type="button" className={x.id === f ? 'filter on' : 'filter'} aria-pressed={x.id === f} onClick={() => setF(x.id)}>
            {x.label}
            <span className="n">{x.n}</span>
          </button>
        ))}
      </div>

      <div className="list">
        {list.map((e) => (
          <div key={e.id} className="list-row" style={{ padding: '13px 0' }}>
            <Link to={`/${e.type}/${e.id}`} className="grow stack" style={{ gap: 3 }}>
              <span className="row-h">
                <span className="w18">{e.text}</span>
                {e.type === 'phrase' && <PhraseTag />}
              </span>
              <span className="def">{lang === 'en' ? e.en : e.zh}</span>
            </Link>
            <button type="button" className="row-speaker" aria-label={t('play')} onClick={() => toast(t('comingSoon'))}>
              <IconSpeakerSm size={20} />
            </button>
          </div>
        ))}
      </div>
    </Page>
  )
}
