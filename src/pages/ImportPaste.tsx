// 8b 貼上文字：貼上筆記，找出單字與片語，再到預覽勾選。
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Page } from '../components/Page'
import { BackButton } from '../components/Common'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { setPending } from '../data/importFile'
import { rowsFromText } from '../data/importText'

export default function ImportPaste() {
  const { t } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const [text, setText] = useState('')

  const go = () => {
    const rows = rowsFromText(text)
    if (!rows.length) {
      toast(t('importEmpty'))
      return
    }
    setPending({ name: t('pasteTitle'), rows })
    nav('/import/preview')
  }
  return (
    <Page tab="books" className="g16">
      <div className="topbar" style={{ gap: 12 }}>
        <BackButton fallback="/import" />
        <h1 className="h1-sm">{t('pasteTitle')}</h1>
      </div>
      <textarea className="paste-box" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('pastePlaceholder')} rows={12} />
      <button type="button" className="btn-big" disabled={!text.trim()} onClick={go}>{t('pasteAnalyze')}</button>
    </Page>
  )
}
