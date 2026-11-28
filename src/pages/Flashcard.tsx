// 5 閃卡：點卡片翻面，再選「還不熟」或「記得了」。結果記在手機裡（記得了 → 過幾天再出現）。
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackButton, Highlight, Speaker, Syllables } from '../components/Common'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { db, isDue, recordReview, type EntryRec } from '../data/db'
import { useBookEntries } from '../data/books'
import { dictExamples, syllables } from '../data/dict'
import { useDict } from '../data/entry'

export default function Flashcard() {
  const [params] = useSearchParams()
  const bookId = params.get('book') ?? ''
  const all = useBookEntries(bookId)
  // 等複習紀錄讀好再決定牌組，不然還沒讀到的字會被當成「待複習」
  const reviewList = useLiveQuery(() => db.reviews.toArray(), [])
  // 開始時決定這一輪的牌，之後複習結果改變也不會讓牌跳掉
  const [deck, setDeck] = useState<EntryRec[] | null>(null)
  if (all && reviewList && !deck) {
    const reviews = new Map(reviewList.map((r) => [r.entryId, r]))
    const list = params.get('scope') === 'all' ? all : all.filter((e) => isDue(reviews.get(e.id)))
    setDeck(list.length ? list : all)
  }
  if (!deck) return null
  return <Cards deck={deck} />
}

function Cards({ deck }: { deck: EntryRec[] }) {
  const { t, lang } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const e = deck[i]
  const stored = useLiveQuery(() => (e ? db.examples.where('entryId').equals(e.id).first() : undefined), [e?.id])
  useDict() // 離線例句載好時重畫
  const exText = stored?.text ?? (e ? dictExamples(e.text)[0] : undefined)
  if (!e) {
    return (
      <main className="flash">
        <div className="topbar"><BackButton fallback="/review" close /></div>
        <p className="hint">{t('bookEmpty')}</p>
      </main>
    )
  }

  const answer = async (ok: boolean) => {
    await recordReview(e.id, ok)
    if (i + 1 >= deck.length) {
      toast(t('reviewDone'))
      nav('/review')
      return
    }
    setI(i + 1)
    setFlipped(false)
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  const parts = e.type === 'word' ? syllables(e.text) : []
  const hl = exText && exText.toLowerCase().includes(e.text.toLowerCase()) ? e.text : undefined

  return (
    <main className="flash">
      <div className="topbar" style={{ gap: 12 }}>
        <BackButton fallback="/review" close />
        <div className="segs" aria-hidden="true">
          {deck.map((_, k) => <i key={k} className={k <= i ? 'f' : ''} />)}
        </div>
        <span className="counter">{pad(i + 1)}/{pad(deck.length)}</span>
      </div>

      <div className="fcard-wrap">
        <button type="button" className="fcard" aria-label={flipped ? undefined : t('flipAria')} onClick={() => setFlipped(!flipped)}>
          {!flipped ? (
            <>
              <span className="kicker">{e.type === 'word' ? 'WORD' : 'PHRASE'}</span>
              <span className="big">{e.text}</span>
              {parts.length > 1 && <Syllables parts={parts} />}
              <span className="flip-hint">{t('flipHint')}</span>
            </>
          ) : (
            <>
              <span className="kicker">{t('answer')}</span>
              <span className="mono muted" style={{ fontSize: '0.9375rem' }}>
                {e.text}
                {e.pos ? ` · ${e.pos}` : ''}
              </span>
              <span className="ans">{lang === 'en' ? e.en || e.zh : e.zh || e.en}</span>
              {exText && (
                <span className="ex">
                  <Highlight text={exText} hl={hl} />
                </span>
              )}
            </>
          )}
        </button>
        {/* 正面：念單字；翻面後：念例句（沒有例句就念單字） */}
        {!flipped ? (
          <Speaker text={e.text} audio={e.audio} className="speaker fcard-speaker" />
        ) : (
          <Speaker text={exText ?? e.text} audio={exText ? undefined : e.audio} className="speaker fcard-speaker" />
        )}
      </div>

      {flipped ? (
        <div className="choices">
          <button type="button" className="no" onClick={() => answer(false)}>{t('notYet')}</button>
          <button type="button" className="yes" onClick={() => answer(true)}>{t('gotIt')}</button>
        </div>
      ) : (
        <div className="choices-hint">{t('flipFirst')}</div>
      )}
    </main>
  )
}
