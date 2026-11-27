// 幾個多個畫面共用的小元件。
import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useSettings } from '../settings'
import { useToast } from './Toast'
import { IconBack, IconClose, IconEye, IconEyeOff, IconSpeaker } from './Icons'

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

/** 單字旁的小喇叭（階段 0 不出聲，只提示） */
export function Speaker() {
  const { t } = useSettings()
  const toast = useToast()
  return (
    <button type="button" className="speaker" aria-label={t('play')} onClick={() => toast(t('comingSoon'))}>
      <IconSpeaker size={20} />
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
 * 我的例句 + 「檢查」按鈕。
 * 按了才檢查：文法檢查之後會用 LanguageTool（有次數限制、禁止自動送出，所以一定要手動按）。
 * 階段 0 文法結果是假的；「有沒有用到目標字」是真的比對（含變化形）。
 */
export function MySentence({ initial, targets, phrase }: { initial: string; targets: string[]; phrase?: boolean }) {
  const { t } = useSettings()
  const [text, setText] = useState(initial)
  const [checked, setChecked] = useState(false)
  const low = text.toLowerCase()
  const used = targets.find((w) => low.includes(w.toLowerCase()))
  return (
    <div className="stack">
      <label htmlFor="mine" className="lab">{t('mine')}</label>
      <textarea id="mine" className="mine" value={text} onChange={(e) => { setText(e.target.value); setChecked(false) }} />
      {!checked ? (
        <button type="button" className="check-btn" disabled={!text.trim()} onClick={() => setChecked(true)}>
          {t('checkSentence')}
        </button>
      ) : (
        <div className="check">
          <div>{t('chkGrammar')}</div>
          <div className={used ? '' : 'warn'}>
            {used ? t(phrase ? 'chkPhrase' : 'chkWord', { word: used }) : t(phrase ? 'chkPhraseMissing' : 'chkWordMissing', { word: targets[0] })}
          </div>
        </div>
      )}
    </div>
  )
}
