// 11 設定：語言、外觀、字體、備份
import { useRef } from 'react'
import { Page } from '../components/Page'
import { IconDownload, IconUpload } from '../components/Icons'
import { useToast } from '../components/Toast'
import { useSettings, type FontSize, type Lang, type ThemePref } from '../settings'
import { downloadBackup, restoreBackup } from '../data/backup'
import type { Messages } from '../i18n/zh'

function Seg<T extends string>({ value, options, onPick }: { value: T; options: { v: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="seg" role="group">
      {options.map((o) => (
        <button key={o.v} type="button" className={o.v === value ? 'on' : ''} aria-pressed={o.v === value} onClick={() => onPick(o.v)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export default function Settings() {
  const { t, lang, theme, font, set } = useSettings()
  const toast = useToast()
  const file = useRef<HTMLInputElement>(null)
  const doExport = async () => {
    try {
      const d = await downloadBackup()
      toast(t('backupDone', { n: d.entries.length }))
    } catch {
      toast(t('backupFailed'))
    }
  }
  const doImport = async (f?: File) => {
    if (!f) return
    try {
      const r = await restoreBackup(await f.text())
      toast(t('restoreDone', r))
    } catch {
      toast(t('restoreBad'))
    } finally {
      if (file.current) file.current.value = ''
    }
  }
  const opt = <T extends string>(v: T, k: keyof Messages) => ({ v, label: t(k) })

  return (
    <Page tab="settings" className="top g20">
      <div className="stack" style={{ gap: 6 }}>
        <span className="kicker">SETTINGS</span>
        <h1 className="h1">{t('settingsTitle')}</h1>
      </div>

      <div className="stack">
        <span className="lab">{t('language')}</span>
        <Seg<Lang> value={lang} onPick={(v) => set({ lang: v })} options={[{ v: 'zh', label: '中文' }, { v: 'en', label: 'English' }]} />
        <div className="hint">{t('langHint')}</div>
      </div>

      <div className="stack">
        <span className="lab">{t('theme')}</span>
        <Seg<ThemePref> value={theme} onPick={(v) => set({ theme: v })} options={[opt('system', 'themeSystem'), opt('dark', 'themeDark'), opt('light', 'themeLight')]} />
      </div>

      <div className="stack">
        <span className="lab">{t('fontSize')}</span>
        <Seg<FontSize> value={font} onPick={(v) => set({ font: v })} options={[opt('s', 'fontS'), opt('m', 'fontM'), opt('l', 'fontL'), opt('xl', 'fontXL')]} />
      </div>

      <div className="stack">
        <span className="lab">{t('data')}</span>
        <button type="button" className="act" onClick={doExport}><IconDownload size={20} /><span className="grow">{t('exportBackup')}</span></button>
        <button type="button" className="act" onClick={() => file.current?.click()}><IconUpload size={20} /><span className="grow">{t('importBackup')}</span></button>
        <input ref={file} type="file" accept=".json,application/json" className="vh" tabIndex={-1} aria-hidden="true" onChange={(e) => doImport(e.target.files?.[0])} />
        <div className="hint">{t('dataHint')}</div>
      </div>

      <div className="stack">
        <span className="lab">{t('voice')}</span>
        <div className="act" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
          <span>{t('voiceUs')}</span>
          <span className="sub">{t('voiceHint')}</span>
        </div>
      </div>

      <p className="hint" style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-3)' }}>{t('credits')}</p>
    </Page>
  )
}
