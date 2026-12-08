// 從下方滑出的「選單字本」面板：可多選，也可以直接新增一本。
// 草圖裡沒有這個畫面，沿用匯入預覽的勾選樣式。
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useSettings } from '../settings'
import { useBooks } from '../data/books'
import { createBook } from '../data/db'
import { bookName } from '../helpers'
import { IconCheck, IconPlus } from './Icons'

/** 面板放到頁面最外層：iPhone Safari 上，放在可捲動區塊裡的固定面板會被底部導覽列蓋住 */
function Overlay({ children }: { children: ReactNode }) {
  return createPortal(children, document.body)
}

export function BookPicker({
  initial,
  title,
  hideInbox,
  onClose,
  onSave,
}: {
  initial: string[]
  title?: string
  hideInbox?: boolean
  onClose: () => void
  onSave: (bookIds: string[]) => void
}) {
  const { t, lang } = useSettings()
  const all = useBooks()
  const books = all.filter((b) => b.kind !== 'lesson' && !(hideInbox && b.kind === 'inbox'))
  // 課程：最近 8 堂＋已經勾的，新的在上面
  const lessons = all
    .filter((b) => b.kind === 'lesson')
    .sort((a, b) => b.id.localeCompare(a.id))
    .filter((b, i) => i < 8 || initial.includes(b.id))
  const [sel, setSel] = useState<string[]>(initial)
  const [name, setName] = useState('')
  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id])

  const add = async () => {
    const n = name.trim()
    if (!n) return
    const id = await createBook(n)
    setSel([...sel, id])
    setName('')
  }

  return (
    <Overlay>
    <div className="sheet-bg" role="presentation" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title ?? t('pickBooks')} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" aria-hidden="true" />
        <h2 className="h1-sm" style={{ fontSize: '1.125rem' }}>{title ?? t('pickBooks')}</h2>
        <div className="list sheet-list">
          {[...books, ...lessons].map((b, i) => {
            const on = sel.includes(b.id)
            const row = (
              <button key={b.id} type="button" className="list-row" style={{ gap: 14, padding: '10px 0', minHeight: 52 }} aria-pressed={on} onClick={() => toggle(b.id)}>
                <span className={on ? 'checkbox on' : 'checkbox'}>{on && <IconCheck size={18} />}</span>
                <span className="grow" style={{ fontSize: '1rem' }}>{bookName(b, lang)}</span>
                {b.kind === 'inbox' && <span className="tg muted">{t('inboxLabel')}</span>}
              </button>
            )
            return i === books.length ? [<span key="lessons-h" className="lab" style={{ paddingTop: 14 }}>{t('pickLessons')}</span>, row] : row
          })}
        </div>
        <form
          className="row-h"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <label htmlFor="newbook" className="vh">{t('newBookName')}</label>
          <input id="newbook" className="field grow" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('newBookName')} autoComplete="off" />
          <button type="submit" className="btn-ghost" disabled={!name.trim()}>
            <IconPlus size={18} />
            {t('newBook')}
          </button>
        </form>
        <button type="button" className="btn-big" onClick={() => onSave(sel)}>{t('done')}</button>
      </div>
    </div>
    </Overlay>
  )
}

/** 輸入單字本名稱（新增、改名用） */
export function NameSheet({ title, initial = '', onClose, onSave }: { title: string; initial?: string; onClose: () => void; onSave: (name: string) => void }) {
  const { t } = useSettings()
  const [name, setName] = useState(initial)
  return (
    <Overlay>
    <div className="sheet-bg" role="presentation" onClick={onClose}>
      <form
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) onSave(name.trim())
        }}
      >
        <div className="sheet-grip" aria-hidden="true" />
        <h2 className="h1-sm" style={{ fontSize: '1.125rem' }}>{title}</h2>
        <label htmlFor="bookname" className="vh">{t('newBookName')}</label>
        <input id="bookname" className="field" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t('newBookName')} autoComplete="off" />
        <button type="submit" className="btn-big" disabled={!name.trim()}>{t('save')}</button>
      </form>
    </div>
    </Overlay>
  )
}
