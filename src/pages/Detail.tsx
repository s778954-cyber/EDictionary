// 3 單字詳情：右上角中／EN 切換（切整個 App）、可隱藏中文。
import { Navigate, useParams } from 'react-router-dom'
import { Page } from '../components/Page'
import { BackButton, Highlight, LangToggle, Speaker, Syllables } from '../components/Common'
import { IconCheck, IconPlus } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { getEntry } from '../data/mock'
import { useShowZh } from '../helpers'

export default function Detail() {
  const { id = '' } = useParams()
  const { t, lang } = useSettings()
  const toast = useToast()
  const [showZh, toggleZh] = useShowZh(lang)
  const e = getEntry(id)
  if (!e) return <Navigate to="/" replace />
  if (e.type === 'phrase') return <Navigate to={`/phrase/${e.id}`} replace />

  const en = lang === 'en'
  const zhText = showZh ? e.zh : t('stars')
  const ex = e.examples?.[0]
  const inBooks = e.bookIds.length

  return (
    <Page tab="search">
      <div className="topbar">
        <BackButton fallback="/" />
        <LangToggle />
        {inBooks > 0 ? (
          <button type="button" className="btn-outline" onClick={() => toast(t('comingSoon'))}>
            <IconCheck size={18} />
            {t('inBooks', { n: inBooks })}
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={() => toast(t('comingSoon'))}>
            <IconPlus size={18} />
            {t('add')}
          </button>
        )}
      </div>

      <div className="stack g12">
        <div className="row-h" style={{ gap: 10 }}>
          <span className="lab" style={{ color: 'var(--accent)' }}>WORD</span>
          {e.pos && <span className="pos lg">{e.pos}</span>}
          <span className="pos lg">US</span>
        </div>
        <div className="row-h" style={{ gap: 12 }}>
          <h1 className="word-h1">{e.text}</h1>
          <Speaker />
        </div>
        {e.syllables && <Syllables parts={e.syllables} />}
      </div>

      <div className="stack">
        <div className="row-h" style={{ justifyContent: 'space-between' }}>
          <span className="lab">{t('meaningWord')}</span>
          <button type="button" className="toggle-zh" onClick={toggleZh}>
            {showZh ? t('hideZh') : t('showZh')}
          </button>
        </div>
        <div className="panel stack">
          <div className="meaning-1">{en ? e.en : zhText}</div>
          <div className="meaning-2">{en ? t('zhPrefix') + zhText : e.en}</div>
        </div>
      </div>

      {e.forms && (
        <div className="stack g4">
          <span className="lab">{t('forms')}</span>
          <div>
            {e.forms.map((f) => (
              <div key={f.k} className="kv">
                <span>{t(f.k)}</span>
                <span className="mono">{f.v}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {ex && (
        <div className="stack">
          <span className="lab">{t('example')}</span>
          <div className="panel example">
            <Highlight text={ex.text} hl={ex.hl} />
          </div>
        </div>
      )}

      {(e.syn || e.ant) && (
        <div className="two-col">
          {e.syn && (
            <div className="stack">
              <span className="lab">{t('syn')}</span>
              <div className="wrap">{e.syn.map((s) => <span key={s} className="chip mono">{s}</span>)}</div>
            </div>
          )}
          {e.ant && (
            <div className="stack">
              <span className="lab">{t('ant')}</span>
              <div className="wrap">{e.ant.map((s) => <span key={s} className="chip mono">{s}</span>)}</div>
            </div>
          )}
        </div>
      )}

      <div className="stack">
        <label htmlFor="mine" className="lab">{t('mine')}</label>
        <textarea id="mine" className="mine" defaultValue={e.mine ?? ''} key={e.id} />
        {e.mine && (
          <div className="check">
            <div>{t('chkGrammar')}</div>
            <div>{t('chkWord', { word: e.text })}</div>
          </div>
        )}
      </div>
    </Page>
  )
}
