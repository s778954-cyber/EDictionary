// 1 搜尋首頁
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Page } from '../components/Page'
import { useSettings } from '../settings'
import { PhraseTag } from '../components/Common'
import { db, INBOX, isDue, type Recent } from '../data/db'
import { useBookEntries, useMemberships, useReviews } from '../data/books'
import { entryId, entryPath } from '../data/entry'

export default function Main() {
  const { t } = useSettings()
  const nav = useNavigate()
  const ms = useMemberships()
  const reviews = useReviews()
  const recent = (useLiveQuery(() => db.settings.get('recent'), [])?.value as Recent[] | undefined) ?? []
  const inbox = useBookEntries(INBOX) ?? []

  const saved = new Set(ms.map((m) => m.entryId))
  const due = [...saved].filter((id) => isDue(reviews.get(id))).length
  const inboxTotal = inbox.length
  const done = inbox.filter((e) => !isDue(reviews.get(e.id))).length
  const pct = inboxTotal ? Math.round((done / inboxTotal) * 100) : 0
  const C = 151
  return (
    <Page tab="search" className="top">
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <div className="stack g8" style={{ gap: 6 }}>
          <span className="kicker">EDICTIONARY</span>
          <h1 className="h1">{t('mainTitle')}</h1>
        </div>
      </div>

      <div className="stack">
        <button type="button" className="searchbox" onClick={() => nav('/search?focus=1')}>
          <span className="gt">›</span>
          <span className="ph">{t('searchPlaceholder')}</span>
          <span className="swap">{t('searchSwap')}</span>
        </button>
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <div className="stat">
          <span className="lab">{t('statSaved')}</span>
          <b>{saved.size}</b>
        </div>
        <div className="stat accent">
          <span className="lab">{t('statDue')}</span>
          <b>{due}</b>
        </div>
      </div>

      {recent.length > 0 && (
        <div className="stack">
          <span className="lab">{t('recent')}</span>
          <div className="wrap">
            {recent.map((r) => (
              <Link key={r.text} to={entryPath({ type: r.type, id: entryId(r.text) })} className="tag mono">
                {r.text}
                {r.type === 'phrase' && <PhraseTag />}
              </Link>
            ))}
          </div>
        </div>
      )}

      {inboxTotal > 0 && (
        <Link to={`/flashcard?book=${INBOX}`} className="ring-card">
          <svg width="60" height="60" viewBox="0 0 60 60" role="img" aria-label={t('progressAria', { pct })}>
            <circle cx="30" cy="30" r="24" fill="none" className="ring-track" strokeWidth="5" />
            <circle cx="30" cy="30" r="24" fill="none" className="ring-fill" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C - (C * pct) / 100} transform="rotate(-90 30 30)" />
            <text x="30" y="35" textAnchor="middle" fontSize="14" fontWeight="700" className="ring-text">
              {pct}%
            </text>
          </svg>
          <div className="grow stack" style={{ gap: 3 }}>
            <span style={{ fontSize: '1.0625rem', fontWeight: 500 }}>{t('inboxName')}</span>
            <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>
              {t('reviewedOf', { done, total: inboxTotal })}
            </span>
          </div>
          <span className="pill-cta">{t('continue')}</span>
        </Link>
      )}
    </Page>
  )
}
