// 17 課程測驗（單堂 ?lesson=… 或一週 ?week=…）
// 點選作答、可以改答案；全部做完才一次顯示對錯和解說；錯題再練會換沒出過的新句子。
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackButton } from '../components/Common'
import { useSettings } from '../settings'
import { db, recordReview, type EntryRec } from '../data/db'
import { useDict } from '../data/entry'
import { loadExamples } from '../data/dict'
import { weekOf, type LessonRec } from '../data/lesson'
import { buildLessonQuiz, buildRetry, type LQuestion } from '../data/lessonQuiz'

type Loaded = { lessons: LessonRec[]; entries: EntryRec[]; extra: string[] }

export default function LessonQuiz() {
  const [params] = useSearchParams()
  const lesson = params.get('lesson')
  const week = params.get('week')
  const { status } = useDict()
  const [exReady, setExReady] = useState(false)
  useEffect(() => {
    loadExamples().then(() => setExReady(true), () => setExReady(true))
  }, [])
  const data = useLiveQuery(async (): Promise<Loaded> => {
    const all = await db.lessons.toArray()
    const lessons = lesson ? all.filter((l) => l.id === lesson) : all.filter((l) => weekOf(l.date) === week)
    const ids = lessons.flatMap((l) => l.words.map((w) => w.entryId))
    const entries = (await db.entries.bulkGet(ids)).filter((e): e is EntryRec => !!e)
    // 錯誤選項不夠時用：其他課的字、存過的片語
    const others = all.filter((l) => !lessons.includes(l)).flatMap((l) => l.words.map((w) => w.text))
    const phrases = (await db.entries.where('type').equals('phrase').limit(80).toArray()).map((e) => e.text)
    return { lessons, entries, extra: [...new Set([...others, ...phrases])].filter((x) => !ids.includes(x.toLowerCase())) }
  }, [lesson, week])
  // 只在第一次讀好時出題（之後資料庫變動不要讓題目跳掉）
  const [frozen, setFrozen] = useState<Loaded | null>(null)
  if (data && !frozen && status === 'ready' && exReady) setFrozen(data)
  if (!frozen) return null
  return <Run data={frozen} single={!!lesson} back={lesson ? `/lessons/${lesson}` : `/lessons/week/${week}`} />
}

function Run({ data, single, back }: { data: Loaded; single: boolean; back: string }) {
  const { t } = useSettings()
  const nav = useNavigate()
  const [round, setRound] = useState(() => {
    const b = buildLessonQuiz(data.lessons, data.entries, data.extra, single)
    return { n: 0, list: b.list, used: b.used }
  })
  if (!round.list.length) {
    return (
      <main className="flash">
        <div className="topbar"><BackButton fallback={back} close /></div>
        <p className="hint">{t('lqNone')}</p>
      </main>
    )
  }
  return (
    <Round
      key={round.n}
      list={round.list}
      back={back}
      onExit={() => nav(back)}
      onRetry={(wrong) => setRound({ n: round.n + 1, list: buildRetry(wrong, data.lessons, data.entries, data.extra, round.used), used: round.used })}
    />
  )
}

const KIND_TEXT = { cloze: 'lqKindCloze', meaning: 'lqKindMeaning', context: 'lqKindContext', note: 'lqKindNote' } as const

function Round({ list, back, onExit, onRetry }: { list: LQuestion[]; back: string; onExit: () => void; onRetry: (wrong: LQuestion[]) => void }) {
  const { t } = useSettings()
  const [i, setI] = useState(0)
  const [picks, setPicks] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const pad = (n: number) => String(n).padStart(2, '0')

  if (done) {
    const wrong = list.filter((q, k) => picks[k] !== q.answer)
    return (
      <main className="flash">
        <div className="topbar"><BackButton fallback={back} close /></div>
        <div className="fcard" style={{ flex: 'none', minHeight: 0, padding: '24px' }}>
          <span className="kicker">RESULT</span>
          <span className="big">{list.length - wrong.length} / {list.length}</span>
          <span className="sub">{wrong.length ? t('lqWrongN', { n: wrong.length }) : t('lqAllRight')}</span>
        </div>
        <div className="stack g12">
          {list.map((q, k) => {
            const ok = picks[k] === q.answer
            return (
              <div key={k} className={ok ? 'lq-review' : 'lq-review bad'}>
                <span className="lab">{pad(k + 1)} · {t(KIND_TEXT[q.kind])}</span>
                <span className="lq-prompt">{q.prompt}</span>
                {q.hint && <span className="sub">{q.hint}</span>}
                {!ok && <span className="lq-line wrong">✕ {t('lqYour')}：{q.options[picks[k]]}</span>}
                <span className="lq-line right">✓ {t('lqRight')}：{q.options[q.answer]}</span>
                {q.why && <span className="sub">{q.why}</span>}
              </div>
            )
          })}
        </div>
        <div className="choices" style={{ flex: 'none' }}>
          <button type="button" className="no" onClick={onExit}>{t('lqBack')}</button>
          {wrong.length > 0 && <button type="button" className="yes" onClick={() => onRetry(wrong)}>{t('lqRetry')}</button>}
        </div>
      </main>
    )
  }

  const q = list[i]
  const pick = picks[i]
  const next = () => {
    if (i + 1 < list.length) return setI(i + 1)
    // 全部做完：記進複習紀錄（和閃卡、單字本測驗共用）
    list.forEach((x, k) => x.word && void recordReview(x.word.entryId, picks[k] === x.answer))
    setDone(true)
  }

  return (
    <main className="flash">
      <div className="topbar" style={{ gap: 12 }}>
        <BackButton fallback={back} close />
        <div className="segs" aria-hidden="true">
          {list.map((_, k) => <i key={k} className={k <= i ? 'f' : ''} />)}
        </div>
        <span className="counter">{pad(i + 1)}/{pad(list.length)}</span>
      </div>

      <div className="fcard" style={{ flex: 'none', minHeight: 200, gap: 14 }}>
        <span className="kicker">{t(KIND_TEXT[q.kind])}</span>
        <span className={q.kind === 'cloze' || q.kind === 'note' ? 'lq-sentence' : 'lq-zh'}>{q.prompt}</span>
      </div>

      <div className="quiz-opts">
        {q.options.map((o, k) => (
          <button key={k} type="button" className={pick === k ? 'quiz-opt picked' : 'quiz-opt'} aria-pressed={pick === k} onClick={() => { const p = [...picks]; p[i] = k; setPicks(p) }}>
            {o}
          </button>
        ))}
      </div>

      <div className="row-h push" style={{ gap: 12 }}>
        {i > 0 && <button type="button" className="btn-outline" onClick={() => setI(i - 1)}>←</button>}
        {pick === undefined ? (
          <div className="choices-hint grow">{t('lqHint')}</div>
        ) : (
          <button type="button" className="btn-big grow" style={{ width: 'auto' }} onClick={next}>{i + 1 >= list.length ? t('lqFinish') : t('lqNext')}</button>
        )}
      </div>
    </main>
  )
}

