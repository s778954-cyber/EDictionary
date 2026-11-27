// 6 單字本列表：依情境分類 + 待整理
import { Link } from 'react-router-dom'
import { Page } from '../components/Page'
import { BookGlyph, IconDownload, IconNext, IconPlus } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { books, entriesOf } from '../data/mock'
import { bookName } from '../helpers'

export default function Books() {
  const { t, lang } = useSettings()
  const toast = useToast()
  const scen = books.filter((b) => b.kind === 'scenario')
  const inbox = books.find((b) => b.kind === 'inbox')!
  const total = scen.reduce((n, b) => n + entriesOf(b.id).length, 0)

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
          <button type="button" className="btn-primary sm" onClick={() => toast(t('comingSoon'))}>
            <IconPlus size={18} />
            {t('newBook')}
          </button>
        </div>
      </div>

      <div className="stack">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span className="lab">{t('scenario')}</span>
          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>
            {t('booksSummary', { books: scen.length, items: total })}
          </span>
        </div>
        <div className="stack">
          {scen.map((b) => {
            const items = entriesOf(b.id)
            const p = items.filter((e) => e.type === 'phrase').length
            return (
              <Link key={b.id} to={`/books/${b.id}`} className="book">
                <div className="book-ic">{b.icon && <BookGlyph icon={b.icon} />}</div>
                <div className="grow stack" style={{ gap: 3 }}>
                  <span className="title-17">{bookName(b, lang)}</span>
                  <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>
                    {t('bookCounts', { w: items.length - p, p })}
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
            <span style={{ fontSize: '1rem', fontWeight: 500 }}>{bookName(inbox, lang)}</span>
            <span className="sub">{t('inboxHint', { n: entriesOf(inbox.id).length })}</span>
          </div>
          <Link to={`/books/${inbox.id}`} className="pill-cta" style={{ padding: '12px 14px' }}>
            {t('organize')}
          </Link>
        </div>
      </div>
    </Page>
  )
}
