// 2 搜尋結果（含片語）。在假資料裡比對英文、中文、英文釋義。
import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Page } from '../components/Page'
import { BackButton, PhraseTag } from '../components/Common'
import { IconCheck, IconClose, IconPlus } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings } from '../settings'
import { search } from '../data/mock'

export default function Results() {
  const { t, lang } = useSettings()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? '自信'
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (params.get('focus')) input.current?.focus()
  }, [params])
  const results = search(q)
  const setQ = (v: string) => setParams({ q: v }, { replace: true })

  return (
    <Page tab="search" className="g16">
      <div className="topbar">
        <BackButton fallback="/" />
        <div className="searchbox sm grow">
          <label htmlFor="q" className="vh">
            {t('searchPlaceholder')}
          </label>
          <input id="q" ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPlaceholder')} autoComplete="off" autoCapitalize="off" enterKeyHint="search" />
          {q && (
            <button type="button" className="clear-btn" aria-label={t('clear')} onClick={() => { setQ(''); input.current?.focus() }}>
              <IconClose size={20} />
            </button>
          )}
        </div>
      </div>

      {q.trim() && <div className="results-head">{t('resultsCount', { n: results.length })}</div>}

      <div className="list">
        {results.map((e) => {
          const saved = e.bookIds.length > 0
          return (
            <div key={e.id} className="list-row">
              <Link to={`/${e.type}/${e.id}`} className="grow stack g4">
                <span className="row-h">
                  <span className="w19 mono">{e.text}</span>
                  {e.pos && <span className="pos">{e.pos}</span>}
                  {e.type === 'phrase' && <PhraseTag />}
                </span>
                <span className="def">{lang === 'en' ? e.en : e.zh}</span>
              </Link>
              <button type="button" className={saved ? 'ico-box done' : 'ico-box'} aria-label={saved ? t('inBook') : t('addToBook')} onClick={() => toast(t('comingSoon'))}>
                {saved ? <IconCheck /> : <IconPlus />}
              </button>
            </div>
          )
        })}
        {q.trim() && results.length === 0 && <p className="hint">{t('noResults')}</p>}
      </div>

      <div className="dashed-box" style={{ marginTop: 6 }}>
        <span className="intro">{t('notFoundHint')}</span>
        <button type="button" className="btn-outline" onClick={() => toast(t('comingSoon'))}>
          {t('onlineLookup')}
        </button>
      </div>
    </Page>
  )
}
