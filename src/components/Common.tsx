// 幾個多個畫面共用的小元件。
import { checkGrammar, type GrammarError, type GrammarIssue } from '../data/grammar'
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useSettings } from '../settings'
import { IconBack, IconClose, IconEye, IconEyeOff, IconSpeaker, IconSpeakerSm } from './Icons'
import { speak } from '../data/speak'

/** 左上角返回鍵：有上一頁就回上一頁，沒有就回 fallback。 */
export function BackButton({ fallback, close }: { fallback: string; close?: boolean }) {
  const nav = useNavigate()
  const loc = useLocation()
  const { t } = useSettings()
  return (
    <button
      type="button"
      className="back"
      aria-label={close ? t('endReview') : t('back')}
      onClick={() => (loc.key !== 'default' ? nav(-1) : nav(fallback))}
    >
      {close ? <IconClose /> : <IconBack />}
    </button>
  )
}

/** 中／EN 切換：切的是整個 App 的語言。 */
export function LangToggle() {
  const { lang, set, t } = useSettings()
  return (
    <div className="lang-toggle mono" role="group">
      <button type="button" className={lang === 'zh' ? 'on' : ''} aria-pressed={lang === 'zh'} onClick={() => set({ lang: 'zh' })}>
        {t('langZh')}
      </button>
      <button type="button" className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => set({ lang: 'en' })}>
        {t('langEn')}
      </button>
    </div>
  )
}

/** 拆音節：con fi dent 一格一格 */
export function Syllables({ parts }: { parts: string[] }) {
  return (
    <div className="syl">
      {parts.map((s, i) => (
        <span key={i} className="mono">
          {s}
        </span>
      ))}
    </div>
  )
}

/** 單字旁的小喇叭：有存音檔就播音檔，沒有就用手機內建美式語音 */
export function Speaker({ text, audio, className = 'speaker', size = 20 }: { text: string; audio?: Blob; className?: string; size?: number }) {
  const { t } = useSettings()
  return (
    <button
      type="button"
      className={className}
      aria-label={t('play')}
      onClick={(e) => {
        e.stopPropagation()
        speak(text, audio)
      }}
    >
      {className.startsWith('speaker') ? <IconSpeaker size={size} /> : <IconSpeakerSm size={size} />}
    </button>
  )
}

/** 例句裡把目標字標成薄荷綠 */
export function Highlight({ text, hl }: { text: string; hl?: string }) {
  if (!hl) return <>{text}</>
  const i = text.toLowerCase().indexOf(hl.toLowerCase())
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <b className="hl">{text.slice(i, i + hl.length)}</b>
      {text.slice(i + hl.length)}
    </>
  )
}

/** 片語標籤 */
export function PhraseTag({ muted }: { muted?: boolean }) {
  const { t } = useSettings()
  return <span className={muted ? 'tg muted' : 'tg'}>{t('tagPhrase')}</span>
}

/** 眼睛圖示：顯示／隱藏中文（放在語言切換旁邊） */
export function EyeToggle({ show, onToggle }: { show: boolean; onToggle: () => void }) {
  const { t } = useSettings()
  return (
    <button type="button" className="eye" aria-pressed={!show} aria-label={show ? t('hideZh') : t('showZh')} onClick={onToggle}>
      {show ? <IconEye size={20} /> : <IconEyeOff size={20} />}
    </button>
  )
}

/**
 * 我的例句 + 「檢查例句」按鈕。打完字（離開輸入框）就自動存在手機裡。
 * 按了才檢查：文法用 LanguageTool（要連網；有次數限制、禁止自動送出，所以一定要手動按）。
 * 「有沒有用到目標字」是離線比對（含變化形）。
 */
export function MySentence({ initial, targets, phrase, onSave }: { initial: string; targets: string[]; phrase?: boolean; onSave: (text: string) => void }) {
  const { t } = useSettings()
  const [text, setText] = useState(initial)
  const [checked, setChecked] = useState(false)
  const [gram, setGram] = useState<'loading' | GrammarIssue[] | GrammarError>('loading')
  const low = text.toLowerCase()
  const used = targets.find((w) => low.includes(w.toLowerCase()))
  return (
    <div className="stack">
      <label htmlFor="mine" className="lab">{t('mine')}</label>
      <textarea
        id="mine"
        className="mine"
        value={text}
        placeholder={t('minePlaceholder')}
        onChange={(e) => {
          setText(e.target.value)
          setChecked(false)
        }}
        onBlur={() => text !== initial && onSave(text.trim())}
      />
      {!checked ? (
        <button
          type="button"
          className="check-btn"
          disabled={!text.trim()}
          onClick={() => {
            setChecked(true)
            setGram('loading')
            checkGrammar(text.trim()).then(setGram, (e) => setGram(e === 'offline' || e === 'limit' ? e : 'fail'))
          }}
        >
          {t('checkSentence')}
        </button>
      ) : (
        <div className="check">
          {gram === 'loading' && <div>{t('chkLoading')}</div>}
          {typeof gram === 'string' && gram !== 'loading' && <div className="warn">{t(gram === 'offline' ? 'chkOffline' : gram === 'limit' ? 'chkLimit' : 'chkFail')}</div>}
          {Array.isArray(gram) && !gram.length && <div>{t('chkGrammar')}</div>}
          {Array.isArray(gram) && gram.map((g, i) => (
            <div key={i} className="warn">
              ✗ {g.bad ? <b>{g.bad}</b> : null}{g.fixes.length ? ` → ${g.fixes.join(' / ')}` : ''}
              <div className="chk-msg">{g.message}</div>
            </div>
          ))}
          <div className={used ? '' : 'warn'}>
            {used ? t(phrase ? 'chkPhrase' : 'chkWord', { word: used }) : t(phrase ? 'chkPhraseMissing' : 'chkWordMissing', { word: targets[0] })}
          </div>
        </div>
      )}
    </div>
  )
}

/** 「+ 新增例句」：點了變成輸入框，按儲存就加進例句清單 */
export function AddExample({ onAdd }: { onAdd: (text: string) => void }) {
  const { t } = useSettings()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  if (!open)
    return (
      <button type="button" className="add-ex" onClick={() => setOpen(true)}>
        {t('addExample')}
      </button>
    )
  return (
    <form
      className="stack g8"
      onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        onAdd(text)
        setText('')
        setOpen(false)
      }}
    >
      <label htmlFor="newex" className="vh">{t('addExample')}</label>
      <textarea id="newex" className="mine" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={t('examplePlaceholder')} />
      <div className="row-h" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="check-btn" onClick={() => setOpen(false)}>{t('cancel')}</button>
        <button type="submit" className="btn-primary sm" disabled={!text.trim()}>{t('save')}</button>
      </div>
    </form>
  )
}

/** 中文釋義可以自己改（例如 to go 的「外帶」字典裡沒有） */
export function EditableZh({ value, onSave, onCancel, id = 'zhedit', label, placeholder }: { value: string; onSave: (v: string) => void; onCancel: () => void; id?: string; label?: string; placeholder?: string }) {
  const { t } = useSettings()
  const [text, setText] = useState(value)
  return (
    <form
      className="stack g8"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(text.trim())
      }}
    >
      <label htmlFor={id} className="vh">{label ?? t('editZh')}</label>
      <textarea id={id} className="mine" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder ?? t('zhPlaceholder')} />
      <div className="row-h" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="check-btn" onClick={onCancel}>{t('cancel')}</button>
        <button type="submit" className="btn-primary sm">{t('save')}</button>
      </div>
    </form>
  )
}

/** 字典還在載入／載入失敗時的提示 */
export function DictStatus({ status, onRetry }: { status: string; onRetry: () => void }) {
  const { t } = useSettings()
  if (status === 'ready') return null
  return (
    <div className="hint" role="status">
      {status === 'error' ? (
        <>
          {t('dictError')}{' '}
          <button type="button" className="link-btn" onClick={onRetry}>{t('retry')}</button>
        </>
      ) : (
        t('dictLoading')
      )}
    </div>
  )
}
