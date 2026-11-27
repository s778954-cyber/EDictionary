// 9 匯入預覽與勾選
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BackButton } from '../components/Common'
import { IconCheck } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { getBook, importPreview } from '../data/mock'
import { bookName } from '../helpers'

export default function ImportPreview() {
  const { t, lang } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const [sel, setSel] = useState<Record<string, boolean>>(() => Object.fromEntries(importPreview.map((x) => [x.id, x.on])))
  const count = Object.values(sel).filter(Boolean).length

  const noteText = (n: (typeof importPreview)[number]['note']) => {
    if ('key' in n) {
      if (n.key === 'noteName') return t('noteName')
      const b = getBook(n.book)
      return t('noteAlready', { book: b ? bookName(b, lang) : '' })
    }
    return n[lang]
  }

  return (
    <>
      <main className="screen g14">
        <div className="topbar" style={{ gap: 12 }}>
          <BackButton fallback="/import" />
          <h1 className="h1-sm">{t('previewTitle')}</h1>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-list)' }}>{t('saveToInbox')}</span>
        </div>
        <div className="list">
          {importPreview.map((x) => {
            const on = sel[x.id]
            return (
              <button key={x.id} type="button" className="list-row" style={{ gap: 14, padding: '12px 0' }} aria-pressed={on} onClick={() => setSel({ ...sel, [x.id]: !on })}>
                <span className={on ? 'checkbox on' : 'checkbox'}>{on && <IconCheck size={18} />}</span>
                <span className="grow stack" style={{ gap: 3 }}>
                  <span className="row-h">
                    <span className="mono" style={{ fontSize: '1.0625rem', fontWeight: 700 }}>{x.en}</span>
                    <span className={x.type === 'phrase' ? 'tg' : 'tg muted'}>{x.type === 'phrase' ? t('tagPhrase') : t('tagWord')}</span>
                  </span>
                  <span className="sub">{noteText(x.note)}</span>
                </span>
              </button>
            )
          })}
        </div>
      </main>
      <div className="bottom-bar">
        <div className="bar-meta">
          <span>{t('selectedOf', { n: count, total: importPreview.length })}</span>
          <span>{t('tapToToggle')}</span>
        </div>
        <button
          type="button"
          className="btn-big"
          onClick={() => {
            toast(t('savedN', { n: count }))
            nav('/books')
          }}
        >
          {t('saveN', { n: count })}
        </button>
      </div>
    </>
  )
}
