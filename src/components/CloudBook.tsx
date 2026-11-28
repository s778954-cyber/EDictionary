// 雲端單字本：上方用大分類（category）篩選，裡面依小分類（subcategory）分組。
// 每個字顯示英文、詞性、例句；中文先藏起來，點一下才顯示，方便練習回想。
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSettings } from '../settings'
import { mergeCloudIntoBooks, useCloudWords, usePendingMerge, type SyncState } from '../data/cloud'
import { useToast } from './Toast'
import { entryPath, entryId, guessType } from '../data/entry'
import { EyeToggle, Highlight, Speaker } from './Common'

// 分類的順序（資料裡有其他分類會接在後面）
const ORDER = ['理財購物', '電話', '居家', '工作', '個性成長', '日常']

export function CloudBook() {
  const { t, lang } = useSettings()
  const { words, syncedAt, state, sync } = useCloudWords()
  const [picked, setPicked] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [flipped, setFlipped] = useState<Set<string>>(new Set())
  const [merging, setMerging] = useState(false)
  const toast = useToast()
  const pending = usePendingMerge(words)
  const merge = async () => {
    if (!words?.length) return
    setMerging(true)
    try {
      const r = await mergeCloudIntoBooks(words)
      toast(t('mergeDone', { n: r.added, b: r.newBooks }))
    } finally {
      setMerging(false)
    }
  }

  const list = words ?? []
  const cats = [...new Set(list.map((w) => w.category || t('cloudOther')))].sort((a, b) => {
    const ia = ORDER.indexOf(a)
    const ib = ORDER.indexOf(b)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })
  const cat = picked && cats.includes(picked) ? picked : cats[0]
  const inCat = list.filter((w) => (w.category || t('cloudOther')) === cat)
  const groups = new Map<string, typeof inCat>()
  for (const w of inCat) {
    const g = w.subcategory || cat
    groups.set(g, [...(groups.get(g) ?? []), w])
  }
  const isShown = (en: string) => showAll !== flipped.has(en)
  const flip = (en: string) => {
    const next = new Set(flipped)
    if (next.has(en)) next.delete(en)
    else next.add(en)
    setFlipped(next)
  }
  const when = syncedAt ? new Date(syncedAt).toLocaleString(lang === 'zh' ? 'zh-TW' : 'en-US', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

  return (
    <div className="stack g16">
      <div className="row-h" style={{ justifyContent: 'space-between', gap: 8 }}>
        <span className="mono" style={{ fontSize: '0.75rem', color: state === 'error' ? 'var(--text-2)' : 'var(--text-3)' }} role="status">
          {statusText(state, t, list.length, when)}
        </span>
        <div className="row-h" style={{ gap: 4 }}>
          {state !== 'off' && (
            <button type="button" className="link-btn" disabled={state === 'syncing'} onClick={() => void sync()}>
              {t('syncNow')}
            </button>
          )}
          {list.length > 0 && <EyeToggle show={showAll} onToggle={() => { setShowAll(!showAll); setFlipped(new Set()) }} />}
        </div>
      </div>

      {state === 'off' && <p className="hint" style={{ margin: 0 }}>{t('cloudNotSetup')}</p>}

      {pending !== undefined && list.length > 0 && (
        <div className={pending ? 'inbox-card' : 'card'} style={{ padding: '12px 14px' }}>
          <span className="grow sub" style={{ color: pending ? 'var(--text-list)' : undefined }}>
            {pending ? t('mergeHint', { n: pending }) : t('mergeAllDone')}
          </span>
          {pending > 0 && (
            <button type="button" className="pill-cta" disabled={merging} onClick={() => void merge()}>
              {merging ? t('merging') : t('mergeBtn')}
            </button>
          )}
        </div>
      )}

      {cats.length > 0 && (
        <div className="filters" role="group" aria-label={t('cloudCategories')}>
          {cats.map((c) => (
            <button key={c} type="button" className={c === cat ? 'filter on' : 'filter'} aria-pressed={c === cat} onClick={() => setPicked(c)}>
              {c}
              <span className="n">{list.filter((w) => (w.category || t('cloudOther')) === c).length}</span>
            </button>
          ))}
        </div>
      )}

      {words && list.length === 0 && state !== 'off' && state !== 'syncing' && <p className="hint" style={{ margin: 0 }}>{t('cloudEmpty')}</p>}

      {[...groups].map(([g, ws]) => (
        <div key={g} className="stack g8">
          <span className="lab">{g} · {ws.length}</span>
          {ws.map((w) => {
            const shown = isShown(w.english)
            const type = w.type === '片語' ? 'phrase' : w.type === '單字' ? 'word' : guessType(w.english)
            return (
              <div key={w.english} className="panel tight stack g8">
                <div className="row-h" style={{ gap: 8 }}>
                  <Link to={entryPath({ type, id: entryId(w.english) })} className="grow row-h" style={{ flexWrap: 'wrap', gap: 8 }}>
                    <span className="mono" style={{ fontSize: '1.125rem', fontWeight: 700 }}>{w.english}</span>
                    {w.pos && <span className="pos">{w.pos}</span>}
                    {type === 'phrase' && <span className="tg">{t('tagPhrase')}</span>}
                  </Link>
                  <Speaker text={w.english} className="row-speaker" />
                </div>
                {w.example && (
                  <span className="example" style={{ fontSize: '0.9375rem', color: 'var(--text-list)' }}>
                    <Highlight text={w.example} hl={w.example.toLowerCase().includes(w.english.toLowerCase()) ? w.english : undefined} />
                  </span>
                )}
                {w.chinese && (
                  <button type="button" className={shown ? 'zh-reveal on' : 'zh-reveal'} aria-pressed={shown} aria-label={shown ? undefined : t('tapToShowZh')} onClick={() => flip(w.english)}>
                    {shown ? w.chinese : t('tapToShowZh')}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function statusText(state: SyncState, t: ReturnType<typeof useSettings>['t'], n: number, when: string) {
  if (state === 'off') return t('cloudOff')
  if (state === 'syncing') return t('cloudSyncing')
  if (state === 'ok') return t('cloudSynced', { n, time: when })
  if (state === 'offline') return n ? t('cloudOffline', { n, time: when }) : t('needOnline')
  return n ? t('cloudErrorCached', { n, time: when }) : t('cloudError')
}
