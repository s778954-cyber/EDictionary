// 15 一堂課：複習按鈕、單字與片語（語境、解析、例句）、自己加字、課堂內容摘要
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Page } from '../components/Page'
import { BackButton, EyeToggle, PhraseTag, Speaker } from '../components/Common'
import { IconCards, IconCheck, IconNext, IconTrash } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { useShowZh } from '../helpers'
import { db, type EntryRec } from '../data/db'
import { entryPath } from '../data/entry'
import { addWordToLesson, deleteLesson, removeWordFromLesson, weekOf, type LessonWord } from '../data/lesson'
import { dayLabel } from './Lessons'

export default function LessonDetail() {
  const { id = '' } = useParams()
  const { t, lang } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const lesson = useLiveQuery(() => db.lessons.get(id).then((l) => l ?? null), [id])
  const entries = useLiveQuery(async () => {
    const l = await db.lessons.get(id)
    const list = await db.entries.bulkGet(l?.words.map((w) => w.entryId) ?? [])
    return new Map(list.filter((e): e is EntryRec => !!e).map((e) => [e.id, e]))
  }, [id])
  const [showZh, toggleZh] = useShowZh(lang)
  const [peek, setPeek] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [adding, setAdding] = useState(false)
  const [newText, setNewText] = useState('')
  const [newZh, setNewZh] = useState('')

  if (lesson === null) return <Navigate to="/lessons" replace />
  if (!lesson || !entries) return <Page tab="lessons">{null}</Page>
  const back = `/lessons/week/${weekOf(lesson.date)}`
  const zhOf = (w: LessonWord) => entries.get(w.entryId)?.zh || w.zh

  const add = async () => {
    const rec = await addWordToLesson(lesson.id, newText, newZh.trim())
    if (!rec) return
    toast(t(rec.zh ? 'lessonAdded' : 'lessonAddedNoZh', { word: rec.text }))
    setNewText('')
    setNewZh('')
    setAdding(false)
  }

  return (
    <Page tab="lessons" className="g16">
      <div className="topbar" style={{ gap: 6 }}>
        <BackButton fallback={back} />
        <div className="grow stack" style={{ gap: 2 }}>
          <span className="kicker" style={{ fontSize: '0.6875rem' }}>CLASS · {lesson.date}</span>
          <h1 className="h1-sm">{dayLabel(lesson.date, t('weekdayNames'))}</h1>
        </div>
        {lesson.words.length > 0 && <EyeToggle show={showZh} onToggle={() => { toggleZh(); setPeek(new Set()) }} />}
      </div>

      <div className="stack g12">
        <Link to={`/lessons/quiz?lesson=${lesson.id}`} className="card accent">
          <div className="ico-box"><IconCheck /></div>
          <div className="grow stack" style={{ gap: 3 }}>
            <span className="title-17">{t('lessonReview')}</span>
            <span className="sub">{t('lessonReviewSub')}</span>
          </div>
          <span className="chev"><IconNext /></span>
        </Link>
        {lesson.words.length > 0 && (
          <Link to={`/flashcard?book=${lesson.id}&scope=all`} className="card">
            <div className="ico-box dim"><IconCards /></div>
            <span className="grow title-17">{t('lessonFlash')}</span>
            <span className="chev"><IconNext /></span>
          </Link>
        )}
      </div>

      <div className="stack g8">
        <h2 className="lab">{t('lessonWords', { n: lesson.words.length })}</h2>
        <div className="list">
          {lesson.words.map((w) => {
            const e = entries.get(w.entryId)
            const isOpen = open.has(w.entryId)
            const zh = zhOf(w)
            return (
              <div key={w.entryId} className="lesson-word">
                <div className="list-row" style={{ padding: '12px 0' }}>
                  <button type="button" className="grow stack" style={{ gap: 3, textAlign: 'left' }} onClick={() => nav(e ? entryPath(e) : `/search?q=${encodeURIComponent(w.text)}`)}>
                    <span className="row-h" style={{ flexWrap: 'wrap' }}>
                      <span className="w18">{w.text}</span>
                      {w.pos ? <span className="pos">{w.pos}</span> : w.entryId.includes(' ') && <PhraseTag />}
                    </span>
                    {showZh || peek.has(w.entryId) ? (
                      <span className="def">{zh}</span>
                    ) : (
                      <span className="def peek" role="button" tabIndex={0} aria-label={t('tapToShowZh')} onClick={(ev) => { ev.stopPropagation(); setPeek(new Set(peek).add(w.entryId)) }}>{t('stars')}</span>
                    )}
                  </button>
                  <Speaker text={w.text} audio={e?.audio} className="row-speaker" />
                  <button type="button" className="lesson-toggle" aria-expanded={isOpen} aria-label={t('lessonExpand')} onClick={() => setOpen((s) => { const n = new Set(s); if (n.has(w.entryId)) n.delete(w.entryId); else n.add(w.entryId); return n })}>
                    <span style={{ display: 'inline-block', transform: isOpen ? 'rotate(180deg)' : 'none', color: 'var(--text-3)' }}>▾</span>
                  </button>
                </div>
                {isOpen && (
                  <div className="lesson-more">
                    {w.context && <p><span className="lab">{t('lessonContext')}</span>{w.context}</p>}
                    {w.note && <p><span className="lab">{t('lessonNote')}</span>{w.note}</p>}
                    {w.examples.map((x) => (
                      <div key={x.en} className="example-row">
                        <div className="grow stack" style={{ gap: 2 }}>
                          <span className="example">{x.en}</span>
                          {x.zh && (showZh ? <span className="ex-zh">{x.zh}</span> : null)}
                        </div>
                        <Speaker text={x.en} className="ex-speak" size={16} />
                      </div>
                    ))}
                    <div className="row-h" style={{ gap: 16 }}>
                      <button type="button" className="link-btn danger" onClick={() => removeWordFromLesson(lesson.id, w.entryId)}>{t('lessonRemoveWord')}</button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {adding ? (
          <form className="dashed-box" onSubmit={(ev) => { ev.preventDefault(); void add() }}>
            <input className="field" value={newText} onChange={(ev) => setNewText(ev.target.value)} placeholder={t('lessonAddPlaceholder')} aria-label={t('lessonAddPlaceholder')} autoCapitalize="off" autoCorrect="off" spellCheck={false} autoFocus />
            <input className="field" value={newZh} onChange={(ev) => setNewZh(ev.target.value)} placeholder={t('lessonAddZh')} aria-label={t('lessonAddZh')} />
            <div className="row-h">
              <button type="submit" className="btn-primary sm" disabled={!newText.trim()}>{t('lessonAddBtn')}</button>
              <button type="button" className="link-btn" onClick={() => setAdding(false)}>{t('cancel')}</button>
            </div>
          </form>
        ) : (
          <button type="button" className="btn-outline" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding(true)}>{t('lessonAddWord')}</button>
        )}
      </div>

      {lesson.sections.length > 0 && (
        <div className="stack g8">
          <h2 className="lab">{t('lessonSummary')}</h2>
          {lesson.sections.map((s, i) => (
            <details key={i} className="lesson-sec" open={i === lesson.sections.length - 1}>
              <summary>{s.title}</summary>
              {s.intro && <p className="intro">{s.intro}</p>}
              {s.groups.map((g, k) => (
                <div key={k} className="stack" style={{ gap: 4 }}>
                  {g.head && <b>{g.head}</b>}
                  <ul>{g.lines.map((x, j) => <li key={j}>{x}</li>)}</ul>
                </div>
              ))}
            </details>
          ))}
        </div>
      )}

      <div className="row-h push" style={{ justifyContent: 'center', paddingTop: 12 }}>
        <button
          type="button"
          className="link-btn danger row-h"
          onClick={async () => {
            if (!window.confirm(t('lessonDeleteConfirm', { date: lesson.date }))) return
            await deleteLesson(lesson.id)
            toast(t('lessonDeleted'))
            nav(back, { replace: true })
          }}
        >
          <IconTrash size={16} />
          {t('lessonDelete')}
        </button>
      </div>
    </Page>
  )
}
