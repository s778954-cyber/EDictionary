// 14 一週：這週每一天的課 ＋「本週複習」
import { Link, useParams } from 'react-router-dom'
import { Page } from '../components/Page'
import { BackButton } from '../components/Common'
import { IconCheck, IconNext } from '../components/Icons'
import { useSettings } from '../settings'
import { groupWeeks, useLessons, weekRange } from '../data/lesson'
import { dayLabel } from './Lessons'

export default function LessonWeek() {
  const { t } = useSettings()
  const { monday = '' } = useParams()
  const lessons = useLessons()
  if (!lessons) return <Page tab="lessons">{null}</Page>
  const week = groupWeeks(lessons).find((w) => w.monday === monday)
  const words = new Set(week?.lessons.flatMap((l) => l.words.map((w) => w.entryId)) ?? []).size
  const notes = week?.lessons.reduce((n, l) => n + l.questions.length, 0) ?? 0

  return (
    <Page tab="lessons" className="g16">
      <div className="topbar" style={{ gap: 6 }}>
        <BackButton fallback="/lessons" />
        <div className="grow stack" style={{ gap: 2 }}>
          <span className="kicker" style={{ fontSize: '0.6875rem' }}>WEEK</span>
          <h1 className="h1-sm mono">{weekRange(monday)}</h1>
        </div>
      </div>

      {!week ? (
        <p className="hint">{t('lqNone')}</p>
      ) : (
        <>
          <Link to={`/lessons/quiz?week=${monday}`} className="card accent">
            <div className="ico-box"><IconCheck /></div>
            <div className="grow stack" style={{ gap: 3 }}>
              <span className="title-17">{t('weekReview')}</span>
              <span className="sub">{t('weekReviewSub')}</span>
              <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>{t('weekStats', { l: week.lessons.length, w: words })}{notes ? ` · ${t('lessonQCount', { n: notes })}` : ''}</span>
            </div>
            <span className="chev"><IconNext /></span>
          </Link>

          <div className="stack">
            {week.lessons.map((l) => (
              <Link key={l.id} to={`/lessons/${l.id}`} className="book">
                <div className="day-badge mono">{dayLabel(l.date, t('weekdayNames')).replace(' ', '\n')}</div>
                <div className="grow stack" style={{ gap: 4, minWidth: 0 }}>
                  <span className="lesson-words">{l.words.map((w) => w.text).join(' · ') || l.title}</span>
                  <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>
                    {t('lessonWords', { n: l.words.length })}{l.questions.length ? ` · ${t('lessonQCount', { n: l.questions.length })}` : ''}
                  </span>
                </div>
                <span style={{ color: 'var(--text-3)' }}><IconNext size={20} /></span>
              </Link>
            ))}
          </div>
        </>
      )}
    </Page>
  )
}
