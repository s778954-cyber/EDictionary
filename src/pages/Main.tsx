// 1 搜尋首頁
import { Link, useNavigate } from 'react-router-dom'
import { Page } from '../components/Page'
import { useSettings } from '../settings'
import { books, dueOf, entries, entriesOf, getBook, recentSearches, getEntry } from '../data/mock'
import { bookName } from '../helpers'
import { PhraseTag } from '../components/Common'

export default function Main() {
  const { t, lang } = useSettings()
  const nav = useNavigate()
  const totalDue = books.filter((b) => b.kind === 'scenario').reduce((n, b) => n + dueOf(b.id), 0)
  const inbox = getBook('inbox')!
  const inboxTotal = entriesOf('inbox').length
  const done = Math.floor(inboxTotal / 2)
  const pct = Math.round((done / inboxTotal) * 100)
  const C = 151
  return (
    <Page tab="search" className="top">
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <div className="stack g8" style={{ gap: 6 }}>
          <span className="kicker">EDICTIONARY</span>
          <h1 className="h1">{t('mainTitle')}</h1>
        </div>
        <span className="ready mono">
          <i />
          {t('mainReady')}
        </span>
      </div>

      <div className="stack">
        <button type="button" className="searchbox" onClick={() => nav('/search?focus=1')}>
          <span className="gt">›</span>
          <span className="ph">{t('searchPlaceholder')}</span>
          <span className="swap">{t('searchSwap')}</span>
        </button>
        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
          {t('searchExample')}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <div className="stat">
          <span className="lab">{t('statSaved')}</span>
          <b>{entries.filter((e) => e.bookIds.length > 0).length}</b>
        </div>
        <div className="stat accent">
          <span className="lab">{t('statDue')}</span>
          <b>{totalDue}</b>
        </div>
      </div>

      <div className="stack">
        <span className="lab">{t('recent')}</span>
        <div className="wrap">
          {recentSearches.map((r) => {
            const e = r.entryId ? getEntry(r.entryId) : undefined
            const to = e ? `/${e.type}/${e.id}` : `/search?q=${encodeURIComponent(r.q)}`
            return (
              <Link key={r.q} to={to} className={e ? 'tag mono' : 'tag'}>
                {r.q}
                {e?.type === 'phrase' && <PhraseTag />}
              </Link>
            )
          })}
        </div>
      </div>

      <Link to="/flashcard?book=inbox" className="ring-card">
        <svg width="60" height="60" viewBox="0 0 60 60" role="img" aria-label={t('progressAria', { pct })}>
          <circle cx="30" cy="30" r="24" fill="none" className="ring-track" strokeWidth="5" />
          <circle cx="30" cy="30" r="24" fill="none" className="ring-fill" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - (C * pct) / 100} transform="rotate(-90 30 30)" />
          <text x="30" y="35" textAnchor="middle" fontSize="14" fontWeight="700" className="ring-text">
            {pct}%
          </text>
        </svg>
        <div className="grow stack" style={{ gap: 3 }}>
          <span style={{ fontSize: '1.0625rem', fontWeight: 500 }}>{bookName(inbox, lang).replace(/（.*）|\s*\(.*\)/, '')}</span>
          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>
            {t('reviewedOf', { done, total: inboxTotal })}
          </span>
        </div>
        <span className="pill-cta">{t('continue')}</span>
      </Link>
    </Page>
  )
}
