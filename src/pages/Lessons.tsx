// 13 課程首頁：依週分組（最新的週在上面）。右上「匯入筆記」選 NotebookLM 的課堂筆記。
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Page } from '../components/Page'
import { IconDownload, IconNext } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { syncCloudLessons } from '../data/cloudLessons'
import { groupWeeks, readLessonFile, setPendingLesson, today, useLessons, weekOf, weekRange } from '../data/lesson'

/** 選檔 → 讀筆記 → 到預覽畫面（課程首頁、週頁共用） */
export function useLessonPicker() {
  const { t } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const onFile = async (f?: File) => {
    if (!f) return
    setBusy(true)
    try {
      setPendingLesson(await readLessonFile(f))
      nav('/lessons/import')
    } catch {
      toast(t('importLessonFailed'))
    } finally {
      setBusy(false)
      if (ref.current) ref.current.value = ''
    }
  }
  const input = (
    <input ref={ref} type="file" accept=".docx,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown" className="vh" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />
  )
  return { input, busy, open: () => ref.current?.click() }
}

export default function Lessons() {
  const { t } = useSettings()
  const lessons = useLessons()
  const picker = useLessonPicker()
  const weeks = groupWeeks(lessons ?? [])
  const thisWeek = weekOf(today())
  const toast = useToast()
  // 打開課程頁時抓雲端的新課（Claude 整理好的筆記）
  useEffect(() => {
    syncCloudLessons()
      .then((n) => n && toast(t('cloudLessonsAdded', { n })))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <Page tab="lessons" className="top g20">
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <div className="stack" style={{ gap: 6 }}>
          <span className="kicker">CLASSES</span>
          <h1 className="h1">{t('lessonsTitle')}</h1>
        </div>
        <div className="row-h" style={{ gap: 8 }}>
          <button type="button" className="btn-outline sm" disabled={picker.busy} onClick={picker.open}>
            <IconDownload size={18} />
            {picker.busy ? t('importLessonReading') : t('lessonsImport')}
          </button>
          <Link to="/lessons/paste" className="btn-primary sm">{t('lessonsPaste')}</Link>
        </div>
        {picker.input}
      </div>

      {lessons && !lessons.length && (
        <>
          <p className="intro" style={{ margin: 0 }}>{t('lessonsIntro')}</p>
          <p className="hint">{t('lessonsEmpty')}</p>
          <PromptBox />
        </>
      )}

      <div className="stack">
        {weeks.map((w) => {
          const n = new Set(w.lessons.flatMap((l) => l.words.map((x) => x.entryId))).size
          return (
            <Link key={w.monday} to={`/lessons/week/${w.monday}`} className={w.monday === thisWeek ? 'book week-card on' : 'book week-card'}>
              <div className="grow stack" style={{ gap: 4 }}>
                <span className="row-h">
                  <span className="title-17 mono">{weekRange(w.monday)}</span>
                  {w.monday === thisWeek && <span className="tg">{t('thisWeek')}</span>}
                </span>
                <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>{t('weekStats', { l: w.lessons.length, w: n })}</span>
                <span className="week-days">
                  {w.lessons.map((l) => <span key={l.id} className="chip">{dayLabel(l.date, t('weekdayNames'))}</span>)}
                </span>
              </div>
              <span style={{ color: 'var(--text-3)' }}><IconNext size={20} /></span>
            </Link>
          )
        })}
      </div>

      {!!lessons?.length && <PromptBox />}
    </Page>
  )
}

/** 12/7 週一 */
export function dayLabel(date: string, names: string) {
  const d = new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10))
  return `${d.getMonth() + 1}/${d.getDate()} ${names.split(',')[d.getDay()]}`
}

/** 給 NotebookLM 的固定指令（可複製） */
export function PromptBox() {
  const { t } = useSettings()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  return (
    <div className="dashed-box">
      <button type="button" className="row-h" style={{ justifyContent: 'space-between', width: '100%' }} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="lab">{t('promptTitle')}</span>
        <span className="sub">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <>
          <span className="sub">{t('promptHint')}</span>
          <pre className="prompt-text">{t('promptBody')}</pre>
          <button
            type="button"
            className="btn-outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(t('promptBody'))
                toast(t('promptCopied'))
              } catch {
                /* 不能複製就讓他自己選取文字 */
              }
            }}
          >
            {t('promptCopy')}
          </button>
        </>
      )}
    </div>
  )
}
