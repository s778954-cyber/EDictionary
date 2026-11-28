// 9 匯入預覽與勾選：每一列先比對字典，再由你勾選要存的，存進「待整理」。
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { BackButton, DictStatus } from '../components/Common'
import { IconCheck } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { lookup } from '../data/dict'
import { addExample, db, INBOX, type EntryRec } from '../data/db'
import { useBooks, useMemberships } from '../data/books'
import { recFromView, startDict, useDict, viewOf } from '../data/entry'
import { getPending, setPending, type ImportRow } from '../data/importFile'
import { bookName } from '../helpers'

export default function ImportPreview() {
  const { t, lang } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const { status } = useDict()
  const books = useBooks()
  const ms = useMemberships()
  const pending = getPending()
  const [off, setOff] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  if (!pending) return <Navigate to="/import" replace />
  const rows = pending.rows

  // 每一列的狀態：已在某本、字典查得到、看起來像人名
  const info = (r: ImportRow) => {
    const inBook = ms.find((m) => m.entryId === r.key)
    const d = status === 'ready' ? lookup(r.key) : undefined
    const looksName = !d && !r.zh && /^[A-Z]/.test(r.text)
    let note: string
    if (inBook) {
      const b = books.find((x) => x.id === inBook.bookId)
      note = t('noteAlready', { book: b ? (b.kind === 'inbox' ? t('inboxName') : bookName(b, lang)) : '' })
    } else if (looksName) note = t('noteName')
    else if (lang === 'en' && d?.en) note = d.en
    else if (r.weak && !d && !r.zh) note = t('noteGuess')
    else note = r.zh || (d ? d.zh.map((g) => g.text).join('；') : t('noteNotInDict'))
    return { note, defaultOn: !inBook && !looksName && !(r.weak && !d) }
  }
  const selected = rows.filter((r) => (off[r.key] === undefined ? info(r).defaultOn : !off[r.key]))
  const count = selected.length

  const save = async () => {
    setSaving(true)
    const now = Date.now()
    for (const r of selected) {
      const existing = await db.entries.get(r.key)
      if (!existing) {
        const v = viewOf(r.key)
        const base: EntryRec = v && v.type === r.type
          ? recFromView(v, 'import')
          : { id: r.key, text: r.text, type: r.type, pos: '', zh: '', en: '', source: 'import', createdAt: now }
        if (r.zh) {
          base.zh = r.zh
          base.zhEdited = true
        }
        if (r.pos) base.pos = r.pos
        await db.entries.put(base)
      } else if (r.zh && !existing.zh) await db.entries.update(r.key, { zh: r.zh })
      if (r.example) await addExample(r.key, r.example, 'import')
      await db.memberships.put({ bookId: INBOX, entryId: r.key, addedAt: now })
    }
    setPending(null)
    toast(t('savedN', { n: count }))
    nav(`/books/${INBOX}`, { replace: true })
  }

  return (
    <>
      <main className="screen g14">
        <div className="topbar" style={{ gap: 12 }}>
          <BackButton fallback="/import" />
          <h1 className="h1-sm">{t('previewTitle')}</h1>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-list)' }}>{t('saveToInboxFrom', { file: pending.name })}</span>
        </div>
        <DictStatus status={status} onRetry={startDict} />
        <div className="list">
          {rows.map((r) => {
            const i = info(r)
            const on = off[r.key] === undefined ? i.defaultOn : !off[r.key]
            return (
              <button key={r.key} type="button" className="list-row" style={{ gap: 14, padding: '12px 0' }} aria-pressed={on} onClick={() => setOff({ ...off, [r.key]: on })}>
                <span className={on ? 'checkbox on' : 'checkbox'}>{on && <IconCheck size={18} />}</span>
                <span className="grow stack" style={{ gap: 3 }}>
                  <span className="row-h" style={{ flexWrap: 'wrap' }}>
                    <span className="mono" style={{ fontSize: '1.0625rem', fontWeight: 700 }}>{r.text}</span>
                    <span className={r.type === 'phrase' ? 'tg' : 'tg muted'}>{r.type === 'phrase' ? t('tagPhrase') : t('tagWord')}</span>
                  </span>
                  <span className="sub">{i.note}</span>
                </span>
              </button>
            )
          })}
        </div>
      </main>
      <div className="bottom-bar">
        <div className="bar-meta">
          <span>{t('selectedOf', { n: count, total: rows.length })}</span>
          <span>{t('tapToToggle')}</span>
        </div>
        <button type="button" className="btn-big" disabled={!count || saving || status !== 'ready'} onClick={save}>
          {t('saveN', { n: count })}
        </button>
      </div>
    </>
  )
}
