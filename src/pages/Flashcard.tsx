// 5 閃卡：點卡片翻面，再選「還不熟」或「記得了」。
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BackButton, Highlight, Syllables } from '../components/Common'
import { IconSpeaker } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { dueOf, entriesOf } from '../data/mock'

export default function Flashcard() {
  const { t, lang } = useSettings()
  const toast = useToast()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const bookId = params.get('book') ?? 'food'
  const all = entriesOf(bookId)
  const deck = params.get('scope') === 'all' ? all : all.slice(0, dueOf(bookId))
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const e = deck[i]
  if (!e) return null

  const next = () => {
    if (i + 1 >= deck.length) {
      toast(t('reviewDone'))
      nav('/review')
      return
    }
    setI(i + 1)
    setFlipped(false)
  }
  const pad = (n: number) => String(n).padStart(2, '0')

  return (
    <main className="flash">
      <div className="topbar" style={{ gap: 12 }}>
        <BackButton fallback="/review" close />
        <div className="segs" aria-hidden="true">
          {deck.map((_, k) => <i key={k} className={k <= i ? 'f' : ''} />)}
        </div>
        <span className="counter">{pad(i + 1)}/{pad(deck.length)}</span>
      </div>

      <button type="button" className="fcard" aria-label={flipped ? undefined : t('flipAria')} onClick={() => setFlipped(!flipped)}>
        {!flipped ? (
          <>
            <span className="kicker">{e.type === 'word' ? 'WORD' : 'PHRASE'}</span>
            <span className="big">{e.text}</span>
            {e.syllables && <Syllables parts={e.syllables} />}
            <span className="speaker-fake"><IconSpeaker size={20} /></span>
            <span className="flip-hint">{t('flipHint')}</span>
          </>
        ) : (
          <>
            <span className="kicker">{t('answer')}</span>
            <span className="mono muted" style={{ fontSize: '0.9375rem' }}>
              {e.text}
              {e.pos ? ` · ${e.pos}` : ''}
            </span>
            <span className="ans">{lang === 'en' ? e.en : e.zh}</span>
            {e.examples?.[0] && (
              <span className="ex">
                <Highlight text={e.examples[0].text} hl={e.examples[0].hl} />
              </span>
            )}
          </>
        )}
      </button>

      {flipped ? (
        <div className="choices">
          <button type="button" className="no" onClick={next}>{t('notYet')}</button>
          <button type="button" className="yes" onClick={next}>{t('gotIt')}</button>
        </div>
      ) : (
        <div className="choices-hint">{t('flipFirst')}</div>
      )}
    </main>
  )
}
