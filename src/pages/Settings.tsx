// 11 設定：語言、外觀、字體、備份
import { useRef, useState } from 'react'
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
  // 手動更新：先檢查有沒有新版；「強制更新」只清掉 App 程式的快取（單字、課程等資料存在手機資料庫，不會刪）
  const [checking, setChecking] = useState(false)
  const checkUpdate = async () => {
    setChecking(true)
    try {
      const reg = await navigator.serviceWorker?.getRegistration()
      await reg?.update()
      if (reg?.installing || reg?.waiting) {
        toast(t('updateFound'))
        setTimeout(() => location.reload(), 3000)
      } else toast(t('updateLatest'))
    } catch {
      toast(t('updateFailed'))
    } finally {
      setChecking(false)
    }
  }
  const forceUpdate = async () => {
    if (!confirm(t('forceUpdateConfirm'))) return
    const regs = (await navigator.serviceWorker?.getRegistrations()) ?? []
    await Promise.all(regs.map((r) => r.unregister()))
    const keys = (await caches?.keys()) ?? []
    await Promise.all(keys.map((k) => caches.delete(k)))
    location.reload()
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

      <div className="stack">
        <span className="lab">{t('appVersion')}</span>
        <div className="act" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
          <span className="mono">{__BUILD__}</span>
          <span className="sub">{t('appVersionHint')}</span>
        </div>
        <button type="button" className="act" disabled={checking} onClick={() => void checkUpdate()}><span className="grow">{checking ? t('updateChecking') : t('checkUpdate')}</span></button>
        <button type="button" className="act" onClick={() => void forceUpdate()}><span className="grow">{t('forceUpdate')}</span></button>
        <div className="hint">{t('forceUpdateHint')}</div>
      </div>

      <p className="hint" style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-3)' }}>{t('credits')}</p>
    </Page>
  )
}
