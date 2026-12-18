// 6 單字本列表：依情境分類 + 待整理
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Page } from '../components/Page'
import { BookGlyph, IconBook, IconDownload, IconNext, IconPlus } from '../components/Icons'
import { NameSheet } from '../components/BookPicker'
import { CloudBook } from '../components/CloudBook'
import { SentenceBank } from '../components/SentenceBank'
import { cloudConfigured } from '../data/cloud'
import { useSettings } from '../settings'
import { createBook, db, INBOX } from '../data/db'
import { useBooks, useMemberships } from '../data/books'
import { bookName } from '../helpers'

export default function Books() {
  const { t, lang } = useSettings()
  const nav = useNavigate()
  const [adding, setAdding] = useState(false)
  // 上方分頁：雲端單字本／我的情境本（記在網址上，返回時停在同一頁）
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') ?? (cloudConfigured ? 'cloud' : 'local')) as 'cloud' | 'local' | 'sent'
  const books = useBooks()
  const ms = useMemberships()
  const types = new Map((useLiveQuery(() => db.entries.toArray(), []) ?? []).map((e) => [e.id, e.type]))
  const scen = books.filter((b) => b.kind === 'scenario')
  const countOf = (bookId: string) => {
    const ids = ms.filter((m) => m.bookId === bookId).map((m) => m.entryId)
    const p = ids.filter((id) => types.get(id) === 'phrase').length
    return { all: ids.length, w: ids.length - p, p }
  }
  const total = new Set(ms.filter((m) => m.bookId !== INBOX).map((m) => m.entryId)).size
  const inboxN = countOf(INBOX).all

  return (
    <Page tab="books" className="top g20">
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <div className="stack" style={{ gap: 6 }}>
          <span className="kicker">COLLECTION</span>
          <h1 className="h1">{t('booksTitle')}</h1>
        </div>
        <div className="row-h">
          <Link to="/import" className="btn-ghost">
            <IconDownload size={18} />
            {t('import')}
          </Link>
          <button type="button" className="btn-primary sm" onClick={() => setAdding(true)}>
            <IconPlus size={18} />
            {t('newBook')}
          </button>
        </div>
      </div>

      <div className="seg" role="group">
        <button type="button" className={tab === 'cloud' ? 'on' : ''} aria-pressed={tab === 'cloud'} onClick={() => setParams({ tab: 'cloud' }, { replace: true })}>{t('cloudTab')}</button>
        <button type="button" className={tab === 'local' ? 'on' : ''} aria-pressed={tab === 'local'} onClick={() => setParams({ tab: 'local' }, { replace: true })}>{t('localTab')}</button>
        <button type="button" className={tab === 'sent' ? 'on' : ''} aria-pressed={tab === 'sent'} onClick={() => setParams({ tab: 'sent' }, { replace: true })}>{t('sentTab')}</button>
      </div>

      {tab === 'cloud' ? (
        <CloudBook />
      ) : tab === 'sent' ? (
        <SentenceBank />
      ) : (
      <>
      <div className="stack">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span className="lab">{t('scenario')}</span>
          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
            {t('booksSummary', { books: scen.length, items: total })}
          </span>
        </div>
        <div className="stack">
          {scen.map((b) => {
            const c = countOf(b.id)
            return (
              <Link key={b.id} to={`/books/${b.id}`} className="book">
                <div className="book-ic">{b.icon ? <BookGlyph icon={b.icon} /> : <IconBook size={20} />}</div>
                <div className="grow stack" style={{ gap: 3 }}>
                  <span className="title-17">{bookName(b, lang)}</span>
                  <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>
                    {t('bookCounts', { w: c.w, p: c.p })}
                  </span>
                </div>
                <span style={{ color: 'var(--text-3)' }}><IconNext size={20} /></span>
              </Link>
            )
          })}
        </div>
      </div>

      <div className="stack">
        <span className="lab">{t('inbox')}</span>
        <div className="inbox-card">
          <div className="grow stack g4">
            <span style={{ fontSize: '1rem', fontWeight: 500 }}>{t('inboxName')}</span>
            <span className="sub">{inboxN ? t('inboxHint', { n: inboxN }) : t('inboxEmpty')}</span>
          </div>
          {inboxN > 0 && (
            <Link to={`/books/${INBOX}`} className="pill-cta" style={{ padding: '12px 14px' }}>
              {t('organize')}
            </Link>
          )}
        </div>
      </div>
      </>
      )}

      {adding && (
        <NameSheet
          title={t('newBookTitle')}
          onClose={() => setAdding(false)}
          onSave={async (name) => {
            const id = await createBook(name)
            setAdding(false)
            nav(`/books/${id}`)
          }}
        />
      )}
    </Page>
  )
}
