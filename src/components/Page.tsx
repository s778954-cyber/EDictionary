import type { ReactNode } from 'react'
import { BottomNav, type Tab } from './BottomNav'

/** 一個畫面：上面可捲動的內容 + 下面的導覽列（tab 不給就不顯示導覽） */
export function Page({ tab, className = '', children }: { tab?: Tab; className?: string; children: ReactNode }) {
  return (
    <>
      <main className={`screen ${className}`}>{children}</main>
      {tab && <BottomNav active={tab} />}
    </>
  )
}
