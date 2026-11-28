// 12 測驗：看英文單字，四選一選意思。答對答錯會記進複習紀錄（和閃卡共用）。
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackButton, Speaker, Syllables } from '../components/Common'
import { useSettings } from '../settings'
import { db, recordReview, type EntryRec } from '../data/db'
import { useDeck } from '../data/deck'
import { useDict } from '../data/entry'
import { syllables } from '../data/dict'
import { buildQuestions, meaningOf, type Question } from '../data/quiz'

export default function Quiz() {
  const deck = useDeck()
  const { status } = useDict()
  const stored = useLiveQuery(() => db.entries.limit(80).toArray(), [])
  if (!deck || !stored || status !== 'ready') return null
  return <Run deck={deck} extra={stored} />
}

function Run({ deck, extra }: { deck: EntryRec[]; extra: EntryRec[] }) {
  const { lang } = useSettings()
  const nav = useNavigate()
  const [round, setRound] = useState(0)
  // 每一輪出一次題；「再測一次」換下一輪重新出題
  const [qs, setQs] = useState<{ round: number; list: Question[] } | null>(null)
  const list = qs && qs.round === round ? qs.list : null
  if (!list) {
    setQs({ round, list: buildQuestions(deck, extra, lang) })
    return null
  }
  return <Round key={round} list={list} onAgain={() => setRound(round + 1)} onExit={() => nav('/review')} />
}

function Round({ list, onAgain, onExit }: { list: Question[]; onAgain: () => void; onExit: () => void }) {
  const { t, lang } = useSettings()
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number | null>(null)
  const [wrong, setWrong] = useState<Question[]>([])
  const q = list[i]

  if (!q) {
    const right = list.length - wrong.length
    return (
      <main className="flash">
        <div className="topbar"><BackButton fallback="/review" close /></div>
        <div className="fcard">
          <span className="kicker">RESULT</span>
          <span className="big">{right} / {list.length}</span>
          <span className="sub">{wrong.length ? t('quizWrongList') : t('quizAllRight')}</span>
          {wrong.map((w) => (
            <span key={w.entry.id} className="ex">
              <b className="mono">{w.entry.text}</b> — {meaningOf(w.entry, lang)}
            </span>
          ))}
        </div>
        <div className="choices">
          <button type="button" className="no" onClick={onExit}>{t('quizBackReview')}</button>
          <button type="button" className="yes" onClick={onAgain}>{t('quizAgain')}</button>
        </div>
      </main>
    )
  }

  const choose = (k: number) => {
    if (pick !== null) return
    setPick(k)
    const ok = k === q.answer
    recordReview(q.entry.id, ok)
    if (!ok) setWrong([...wrong, q])
  }
  const next = () => {
    setI(i + 1)
    setPick(null)
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  const parts = q.entry.type === 'word' ? syllables(q.entry.text) : []

  return (
    <main className="flash">
      <div className="topbar" style={{ gap: 12 }}>
        <BackButton fallback="/review" close />
        <div className="segs" aria-hidden="true">
          {list.map((_, k) => <i key={k} className={k <= i ? 'f' : ''} />)}
        </div>
        <span className="counter">{pad(i + 1)}/{pad(list.length)}</span>
      </div>

      <div className="fcard-wrap">
        <div className="fcard" style={{ minHeight: 240 }}>
          <span className="kicker">{t('quizPick')}</span>
          <span className="big">{q.entry.text}</span>
          {parts.length > 1 && <Syllables parts={parts} />}
        </div>
        <Speaker text={q.entry.text} audio={q.entry.audio} className="speaker fcard-speaker" />
      </div>

      <div className="quiz-opts">
        {q.options.map((o, k) => {
          const state = pick === null ? '' : k === q.answer ? ' right' : k === pick ? ' wrong' : ' dim'
          return (
            <button key={k} type="button" className={`quiz-opt${state}`} disabled={pick !== null} onClick={() => choose(k)}>
              {o}
            </button>
          )
        })}
      </div>

      {pick !== null ? (
        <button type="button" className="btn-big" onClick={next}>{i + 1 >= list.length ? t('quizFinish') : t('quizNext')}</button>
      ) : (
        <div className="choices-hint">{t('quizHint')}</div>
      )}
    </main>
  )
}

