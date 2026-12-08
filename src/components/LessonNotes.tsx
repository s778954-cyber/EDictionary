// 單字／片語詳情頁上的「課堂筆記」：這個字在哪幾堂課出現、課堂語境與解析，點日期回到那堂課
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSettings } from '../settings'
import { db } from '../data/db'
import { norm, phraseKeys } from '../data/dict'
import { dayLabel } from '../pages/Lessons'

export function LessonNotes({ entryId }: { entryId: string }) {
  const { t } = useSettings()
  const hits = useLiveQuery(async () => {
    const keys = new Set([norm(entryId), ...phraseKeys(entryId)])
    const lessons = await db.lessons.orderBy('date').reverse().toArray()
    return lessons.flatMap((l) => {
      const w = l.words.find((x) => keys.has(x.entryId))
      return w ? [{ lesson: l, w }] : []
    })
  }, [entryId])
  if (!hits?.length) return null
  return (
    <div className="stack">
      <span className="lab">{t('lessonNotesTitle')}</span>
      {hits.map(({ lesson, w }) => (
        <div key={lesson.id} className="panel tight stack g8 lesson-more" style={{ padding: '12px 14px' }}>
          <Link to={`/lessons/${lesson.id}`} className="link-btn" style={{ alignSelf: 'flex-start', padding: 0 }}>
            {dayLabel(lesson.date, t('weekdayNames'))} →
          </Link>
          {w.context && <p><span className="lab">{t('lessonContext')}</span>{w.context}</p>}
          {w.note && <p><span className="lab">{t('lessonNote')}</span>{w.note}</p>}
          {!w.context && !w.note && <span className="sub">{t('lessonNotesNone')}</span>}
        </div>
      ))}
    </div>
  )
}
