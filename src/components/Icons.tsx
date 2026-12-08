// 線條圖示（照草圖的 SVG 路徑）。顏色跟著文字色（currentColor）。
import type { BookIcon } from '../data/db'

type P = { size?: number; className?: string }
const svg = (d: React.ReactNode) =>
  function Icon({ size = 22, className = 'ic' }: P) {
    return (
      <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        {d}
      </svg>
    )
  }

export const IconSearch = svg(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>)
export const IconBook = svg(<><path d="M5 4h13v16H7a2 2 0 0 1-2-2z" /><path d="M9 8h5" /></>)
export const IconCards = svg(<><rect x="4" y="7" width="13" height="13" rx="2" /><path d="M8 4h11a1 1 0 0 1 1 1v11" /></>)
export const IconSliders = svg(<><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>)
export const IconBack = svg(<path d="M15 5l-7 7 7 7" />)
export const IconNext = svg(<path d="M9 5l7 7-7 7" />)
export const IconDown = svg(<path d="M6 9l6 6 6-6" />)
export const IconClose = svg(<path d="M6 6l12 12M18 6L6 18" />)
export const IconPlus = svg(<path d="M12 5v14M5 12h14" />)
export const IconCheck = svg(<path d="M5 12.5l4.5 4.5L19 7.5" />)
export const IconSpeaker = svg(<><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 9a4 4 0 0 1 0 6" /><path d="M19 6.5a8 8 0 0 1 0 11" /></>)
export const IconSpeakerSm = svg(<><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16.5 9a4 4 0 0 1 0 6" /></>)
export const IconDownload = svg(<path d="M12 4v11M7 10l5 5 5-5M5 20h14" />)
export const IconUpload = svg(<path d="M12 20V9M7 14l5-5 5 5M5 4h14" />)
export const IconTable = svg(<><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 10h16M10 4v16" /></>)
export const IconDoc = svg(<><path d="M7 3h8l4 4v14H7z" /><path d="M14 3v5h5M10 13h6M10 17h6" /></>)
export const IconClipboard = svg(<><rect x="6" y="5" width="12" height="16" rx="2" /><path d="M9 5V3h6v2M9 11h6M9 15h6" /></>)

const bookPaths: Record<BookIcon, React.ReactNode> = {
  work: <><rect x="4" y="8" width="16" height="11" rx="2" /><path d="M9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></>,
  home: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />,
  cart: <><path d="M3 5h3l2 11h10l2-8H7" /><circle cx="10" cy="20" r="1.2" /><circle cx="17" cy="20" r="1.2" /></>,
  food: <path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-2 2-3 5-3 8h3v10" />,
}
export function BookGlyph({ icon }: { icon: BookIcon }) {
  return (
    <svg className="ic" width={20} height={20} viewBox="0 0 24 24" aria-hidden="true">
      {bookPaths[icon]}
    </svg>
  )
}
export const IconEye = svg(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>)
export const IconEyeOff = svg(<><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.4 3.3M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" /></>)
export const IconLesson = svg(<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" /></>)
export const IconTrash = svg(<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />)
