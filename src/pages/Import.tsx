// 8 匯入：Excel／Word、PDF／貼上（階段 0 點了都先到預覽畫面）
import { Link } from 'react-router-dom'
import { Page } from '../components/Page'
import { BackButton } from '../components/Common'
import { IconClipboard, IconDoc, IconNext, IconTable } from '../components/Icons'
import { useSettings } from '../settings'

export default function Import() {
  const { t } = useSettings()
  const ways = [
    { Icon: IconTable, title: t('importExcel'), sub: t('importExcelSub'), note: t('importExcelNote') },
    { Icon: IconDoc, title: t('importDoc'), sub: t('importDocSub'), note: t('importDocNote') },
    { Icon: IconClipboard, title: t('importPaste'), sub: t('importPasteSub'), note: t('importPasteNote') },
  ]
  return (
    <Page tab="books" className="g16">
      <div className="topbar" style={{ gap: 12 }}>
        <BackButton fallback="/books" />
        <h1 className="h1-sm">{t('importTitle')}</h1>
      </div>
      <p className="intro" style={{ margin: 0 }}>{t('importIntro')}</p>
      {ways.map(({ Icon, title, sub, note }) => (
        <Link key={title} to="/import/preview" className="card col">
          <div className="row-h" style={{ gap: 12 }}>
            <div className="ico-box"><Icon /></div>
            <div className="grow stack" style={{ gap: 2 }}>
              <span className="title-17">{title}</span>
              <span className="sub">{sub}</span>
            </div>
            <span className="chev"><IconNext /></span>
          </div>
          <span className="sub">{note}</span>
        </Link>
      ))}
      <div className="push stack g8">
        <span className="lab">{t('saveTo')}</span>
        <div className="card">
          <span className="grow" style={{ fontSize: '1rem' }}>{t('inboxName')}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>{t('inboxLater')}</span>
        </div>
      </div>
    </Page>
  )
}
