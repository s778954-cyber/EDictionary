// 句子庫：面試、餐廳、日常的基本句子＋課堂上的錯句和要大聲念的句子。
// 兩種看法：「看句子」（英文在上，中文點一下才顯示）、「中→英練習」（先看中文自己說，再點出英文對答案）。
import { useEffect, useState } from 'react'
import { useSettings } from '../settings'
import { syncCloudLessons } from '../data/cloudLessons'
import { SENTENCE_CATS, useSentences, type Sentence, type SentenceCat } from '../data/sentences'
import { EyeToggle, Speaker } from './Common'

export function SentenceBank() {
  const { t } = useSettings()
  const all = useSentences()
  const [cat, setCat] = useState<SentenceCat>('interview')
  const [practice, setPractice] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [flipped, setFlipped] = useState<Set<string>>(new Set())

  // 打開時順便抓雲端新的課，課堂句子就會自動出現
  useEffect(() => {
    syncCloudLessons().catch(() => {})
  }, [])

  const list = (all ?? []).filter((s) => s.cat === cat && (!practice || s.zh || s.wrong))
  const count = (c: SentenceCat) => (all ?? []).filter((s) => s.cat === c).length
  const isOpen = (k: string) => showAll !== flipped.has(k)
  const flip = (k: string) => {
    const next = new Set(flipped)
    if (next.has(k)) next.delete(k)
    else next.add(k)
    setFlipped(next)
  }
  const reset = () => {
    setFlipped(new Set())
    setShowAll(false)
  }

  return (
    <div className="stack g16">
      <div className="row-h" style={{ justifyContent: 'space-between', gap: 8 }}>
        <div className="seg" role="group" style={{ flex: 1 }}>
          <button type="button" className={!practice ? 'on' : ''} aria-pressed={!practice} onClick={() => { setPractice(false); reset() }}>{t('sentRead')}</button>
          <button type="button" className={practice ? 'on' : ''} aria-pressed={practice} onClick={() => { setPractice(true); reset() }}>{t('sentPractice')}</button>
        </div>
        <EyeToggle show={showAll} onToggle={() => { setShowAll(!showAll); setFlipped(new Set()) }} />
      </div>
      <p className="hint" style={{ margin: 0 }}>{practice ? t('sentPracticeHint') : t('sentReadHint')}</p>

      <div className="filters" role="group">
        {SENTENCE_CATS.map((c) => (
          <button key={c} type="button" className={c === cat ? 'filter on' : 'filter'} aria-pressed={c === cat} onClick={() => { setCat(c); setFlipped(new Set()) }}>
            {t(`sentCat_${c}`)}
            <span className="n">{count(c)}</span>
          </button>
        ))}
      </div>

      {all && list.length === 0 && <p className="hint" style={{ margin: 0 }}>{cat === 'mistake' || cat === 'lesson' ? t('sentEmptyLesson') : t('sentEmpty')}</p>}

      <div className="stack g8">
        {list.map((s) => (practice ? <PracticeCard key={s.key} s={s} open={isOpen(s.key)} onFlip={() => flip(s.key)} /> : <ReadCard key={s.key} s={s} open={isOpen(s.key)} onFlip={() => flip(s.key)} />))}
      </div>
    </div>
  )
}

/** 看句子：英文＋喇叭；原本講錯的、重點；中文點一下才顯示 */
function ReadCard({ s, open, onFlip }: { s: Sentence; open: boolean; onFlip: () => void }) {
  const { t } = useSettings()
  return (
    <div className="panel tight stack g8">
      <div className="row-h" style={{ gap: 8, alignItems: 'flex-start' }}>
        <span className="grow example" style={{ fontSize: '1.0625rem', lineHeight: 1.5 }}>{s.en}</span>
        <Speaker text={s.en} className="row-speaker" />
      </div>
      {s.wrong && (
        <span className="sub">
          {t('sentWrong')}<s style={{ opacity: 0.8 }}>{s.wrong}</s>
        </span>
      )}
      {s.tip && <span className="sub">{t('sentTip')}{s.tip}</span>}
      {s.zh && (
        <button type="button" className={open ? 'zh-reveal on' : 'zh-reveal'} aria-pressed={open} aria-label={open ? undefined : t('tapToShowZh')} onClick={onFlip}>
          {open ? s.zh : t('tapToShowZh')}
        </button>
      )}
      {s.date && <span><span className="tg muted">{t('sentFrom', { date: s.date.slice(5).replace('-', '/') })}</span></span>}
    </div>
  )
}

/** 中→英練習：先看中文（錯句是看原本的講法）自己說出英文，再點一下對答案 */
function PracticeCard({ s, open, onFlip }: { s: Sentence; open: boolean; onFlip: () => void }) {
  const { t } = useSettings()
  return (
    <div className="panel tight stack g8">
      {s.wrong ? (
        <span style={{ fontSize: '1rem', lineHeight: 1.5 }}>
          <span className="sub">{t('sentFixThis')}</span>
          <br />
          {s.wrong}
        </span>
      ) : (
        <span style={{ fontSize: '1.0625rem', lineHeight: 1.5 }}>{s.zh}</span>
      )}
      {open ? (
        <div className="stack g8">
          <div className="row-h" style={{ gap: 8, alignItems: 'flex-start' }}>
            <span className="grow example" style={{ fontSize: '1.0625rem', lineHeight: 1.5, color: 'var(--accent-light)' }}>{s.en}</span>
            <Speaker text={s.en} className="row-speaker" />
          </div>
          {s.tip && <span className="sub">{t('sentTip')}{s.tip}</span>}
        </div>
      ) : (
        <button type="button" className="zh-reveal" onClick={onFlip}>{t('sentShowEn')}</button>
      )}
    </div>
  )
}
