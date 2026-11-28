// 10 複習首頁
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Page } from '../components/Page'
import { IconCards, IconCheck, IconDown, IconNext } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { ALL_BOOKS, useBookEntries, useBooks, useMemberships, useReviews, dueCount } from '../data/books'
import { bookName } from '../helpers'

export default function Review() {
  const { t, lang } = useSettings()
  const toast = useToast()
  const books = useBooks()
  const ms = useMemberships()
  const reviews = useReviews()
  // 可以選「全部單字」（預設，新加的字一定在裡面）或某一本
  const withItems = books.filter((b) => ms.some((m) => m.bookId === b.id))
  const [picked, setPicked] = useState<string | null>(null)
  const [scope, setScope] = useState<'due' | 'all'>('due')
  const bookId = picked ?? (withItems.length ? ALL_BOOKS : '')
  const entries = useBookEntries(bookId) ?? []
  const book = bookId === ALL_BOOKS ? { name: t('allWords') } : books.find((b) => b.id === bookId)
  const total = entries.length
  const due = dueCount(entries, reviews)
  const n = scope === 'due' ? due : total
  const href = `/flashcard?book=${bookId}&scope=${scope}`

  return (
    <Page tab="review" className="top g20">
      <div className="stack" style={{ gap: 6 }}>
        <span className="kicker">REVIEW</span>
        <h1 className="h1">{t('reviewTitle')}</h1>
      </div>

      {!book ? (
        <p className="hint">{t('reviewNoBooks')}</p>
      ) : (
      <>
      <div className="stack">
        <h2 className="lab">{t('pickBook')}</h2>
        <div className="card accent select-card">
          <div className="grow stack" style={{ gap: 3 }}>
            <span className="title-17">{'id' in book ? bookName(book, lang) : book.name}</span>
            <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>{t('bookStats', { n: total, due })}</span>
          </div>
          <span className="chev"><IconDown /></span>
          <select aria-label={t('pickBook')} value={bookId} onChange={(e) => setPicked(e.target.value)}>
            <option value={ALL_BOOKS}>{t('allWords')}</option>
            {withItems.map((b) => (
              <option key={b.id} value={b.id}>{bookName(b, lang)}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="stack">
        <h2 className="lab">{t('scope')}</h2>
        <div className="seg" role="group">
          <button type="button" className={scope === 'due' ? 'on' : ''} aria-pressed={scope === 'due'} onClick={() => setScope('due')}>{t('scopeDue', { n: due })}</button>
          <button type="button" className={scope === 'all' ? 'on' : ''} aria-pressed={scope === 'all'} onClick={() => setScope('all')}>{t('scopeAll', { n: total })}</button>
        </div>
      </div>

      <div className="stack g12">
        <h2 className="lab">{t('mode')}</h2>
        <Link to={href} className="card">
          <div className="ico-box"><IconCards /></div>
          <div className="grow stack" style={{ gap: 3 }}>
            <span className="title-17">{t('modeCard')}</span>
            <span className="sub">{t('modeCardSub')}</span>
          </div>
          <span className="chev"><IconNext /></span>
        </Link>
        <button type="button" className="card" onClick={() => toast(t('comingSoon'))}>
          <div className="ico-box dim"><IconCheck /></div>
          <div className="grow stack" style={{ gap: 3 }}>
            <span className="title-17">{t('modeQuiz')}</span>
            <span className="sub">{t('modeQuizSub')}</span>
          </div>
          <span className="chev"><IconNext /></span>
        </button>
      </div>

      {n > 0 ? (
        <Link to={href} className="btn-big push">{t('startN', { n })}</Link>
      ) : (
        <p className="hint push">{t('nothingDue')}</p>
      )}
      </>
      )}
    </Page>
  )
}
