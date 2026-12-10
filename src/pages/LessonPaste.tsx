// 18 貼上課堂筆記：手機上不用下載檔案，直接從 NotebookLM 複製貼上
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Page } from '../components/Page'
import { BackButton } from '../components/Common'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { PARSER_VERSION, parseLessonText, setPendingLesson } from '../data/lesson'

export default function LessonPaste() {
  const { t } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const [text, setText] = useState('')

  const go = () => {
    const data = parseLessonText(text)
    if (!data.words.length && !data.sections.length) {
      toast(t('importLessonNone'))
      return
    }
    setPendingLesson(data)
    nav('/lessons/import')
  }
  return (
    <Page tab="lessons" className="g16">
      <div className="topbar" style={{ gap: 12 }}>
        <BackButton fallback="/lessons" />
        <h1 className="h1-sm">{t('lessonPasteTitle')}</h1>
      </div>
      <p className="sub" style={{ margin: 0 }}>{t('lessonPasteHint')}</p>
      <textarea className="paste-box" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('lessonPastePlaceholder')} rows={14} />
      <button type="button" className="btn-big" disabled={!text.trim()} onClick={go}>{t('lessonPasteRead')}</button>
      <span className="sub mono" style={{ textAlign: 'center', color: 'var(--text-3)' }}>v{PARSER_VERSION}</span>
    </Page>
  )
}
