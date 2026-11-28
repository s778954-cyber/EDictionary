// 8 匯入：Excel、Word（.docx）、貼上文字。PDF 還沒做。
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Page } from '../components/Page'
import { BackButton } from '../components/Common'
import { IconClipboard, IconDoc, IconNext, IconTable } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { readImportFile, setPending } from '../data/importFile'

export default function Import() {
  const { t } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const onFile = async (f?: File) => {
    if (!f) return
    setBusy(true)
    try {
      const rows = await readImportFile(f)
      if (!rows.length) {
        toast(t('importEmpty'))
        return
      }
      setPending({ name: f.name, rows })
      nav('/import/preview')
    } catch {
      toast(t('importFailed'))
    } finally {
      setBusy(false)
      if (file.current) file.current.value = ''
    }
  }

  const ways = [
    { Icon: IconTable, title: t('importExcel'), sub: t('importExcelSub'), note: t('importExcelNote'), go: () => file.current?.click() },
    { Icon: IconDoc, title: t('importDoc'), sub: t('importDocSub'), note: t('importDocNote'), go: () => file.current?.click() },
    { Icon: IconClipboard, title: t('importPaste'), sub: t('importPasteSub'), note: t('importPasteNote'), go: () => nav('/import/paste') },
  ]
  return (
    <Page tab="books" className="g16">
      <div className="topbar" style={{ gap: 12 }}>
        <BackButton fallback="/books" />
        <h1 className="h1-sm">{t('importTitle')}</h1>
      </div>
      <p className="intro" style={{ margin: 0 }}>{t('importIntro')}</p>
      <input ref={file} type="file" accept=".xlsx,.csv,.docx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/csv" className="vh" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />
      {ways.map(({ Icon, title, sub, note, go }) => (
        <button key={title} type="button" className="card col" disabled={busy} onClick={go}>
          <div className="row-h" style={{ gap: 12 }}>
            <div className="ico-box"><Icon /></div>
            <div className="grow stack" style={{ gap: 2 }}>
              <span className="title-17">{title}</span>
              <span className="sub">{sub}</span>
            </div>
            <span className="chev"><IconNext /></span>
          </div>
          <span className="sub">{note}</span>
        </button>
      ))}
      {busy && <p className="hint" role="status">{t('importReading')}</p>}
      <div className="push stack g8">
        <span className="lab">{t('saveTo')}</span>
        <div className="card">
          <span className="grow" style={{ fontSize: '1rem' }}>{t('inboxName')}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>{t('inboxLater')}</span>
        </div>
      </div>
    </Page>
  )
}
