// 16 匯入課堂筆記：確認日期、勾選要收的字，按「建立課程」
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackButton, DictStatus } from '../components/Common'
import { IconCheck } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { db } from '../data/db'
import { startDict, useDict } from '../data/entry'
import { getPendingLesson, lessonId, saveLesson, setPendingLesson, weekOf } from '../data/lesson'
import { PromptBox } from './Lessons'
import { lookup, zhText } from '../data/dict'

/** 筆記沒寫中文時，預覽先顯示字典的中文（存的時候也會用這個） */
const dictZh = (id: string) => {
  const d = lookup(id)
  return d ? zhText(d.zh) : ''
}

export default function LessonImport() {
  const { t } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const { status } = useDict()
  const [data] = useState(getPendingLesson)
  const [date, setDate] = useState(data?.date ?? '')
  const [off, setOff] = useState<Set<string>>(new Set())
  const [saving, setSaving] = useState(false)
  const exists = useLiveQuery(() => (date ? db.lessons.get(lessonId(date)).then((l) => !!l) : false), [date])
  if (!data) return <Navigate to="/lessons" replace />
  const words = data.words.filter((w) => !off.has(w.entryId))
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date)

  const save = async () => {
    setSaving(true)
    const id = await saveLesson({ ...data, date, words })
    setPendingLesson(null)
    toast(t('importLessonSaved', { date }))
    nav(`/lessons/week/${weekOf(date)}`, { replace: true })
    nav(`/lessons/${id}`)
  }

  return (
    <>
      <main className="screen g14">
        <div className="topbar" style={{ gap: 12 }}>
          <BackButton fallback="/lessons" />
          <h1 className="h1-sm">{t('importLessonTitle')}</h1>
        </div>
        <div className="card col" style={{ padding: '12px 14px' }}>
          <span className="sub" style={{ wordBreak: 'break-word' }}>{data.title}</span>
          <label className="row-h" style={{ gap: 12 }}>
            <span className="lab" style={{ flex: 'none' }}>{t('importLessonDate')}</span>
            <input type="date" className="field grow" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <span className="sub">{t('importLessonFound', { w: data.words.length, s: data.sections.length, q: data.questions.length })}</span>
          {exists && <span className="sub" style={{ color: 'var(--accent)' }}>{t('importLessonExists')}</span>}
        </div>
        <DictStatus status={status} onRetry={startDict} />

        {!data.words.length && (data.sections.length > 0 || data.questions.length > 0) && (
          <p className="hint">{t('importLessonPattern', { s: data.sections.length, q: data.questions.length })}</p>
        )}
        {!data.words.length && !data.sections.length && !data.questions.length && (
          <>
            <p className="hint">{t('importLessonNone')}</p>
            <PromptBox />
          </>
        )}

        <div className="list">
          {data.words.map((w) => {
            const on = !off.has(w.entryId)
            return (
              <button
                key={w.entryId}
                type="button"
                className="list-row"
                style={{ gap: 14, padding: '12px 0', alignItems: 'flex-start' }}
                aria-pressed={on}
                onClick={() => setOff((s) => { const n = new Set(s); if (on) n.add(w.entryId); else n.delete(w.entryId); return n })}
              >
                <span className={on ? 'checkbox on' : 'checkbox'}>{on && <IconCheck size={18} />}</span>
                <span className="grow stack" style={{ gap: 3, textAlign: 'left' }}>
                  <span className="row-h" style={{ flexWrap: 'wrap' }}>
                    <span className="mono" style={{ fontSize: '1.0625rem', fontWeight: 700 }}>{w.text}</span>
                    {w.pos && <span className="pos">{w.pos}</span>}
                  </span>
                  <span className="sub">{w.zh || dictZh(w.entryId)}</span>
                  {w.examples[0] && <span className="sub" style={{ color: 'var(--text-3)' }}>{w.examples[0].en}{w.examples.length > 1 ? ` (+${w.examples.length - 1})` : ''}</span>}
                </span>
              </button>
            )
          })}
        </div>
      </main>
      <div className="bottom-bar">
        <div className="bar-meta">
          <span>{t('selectedOf', { n: words.length, total: data.words.length })}</span>
          <span>{t('tapToToggle')}</span>
        </div>
        <button type="button" className="btn-big" disabled={!valid || saving || status !== 'ready' || (!words.length && !data.sections.length && !data.questions.length)} onClick={save}>
          {t('importLessonSave')}
        </button>
      </div>
    </>
  )
}
