import { Link } from 'react-router-dom'
import { useSettings } from '../settings'
import { IconBook, IconCards, IconSearch, IconSliders } from './Icons'

export type Tab = 'search' | 'books' | 'review' | 'settings'

export function BottomNav({ active }: { active: Tab }) {
  const { t } = useSettings()
  const items = [
    { id: 'search', to: '/', label: t('navSearch'), Icon: IconSearch },
    { id: 'books', to: '/books', label: t('navBooks'), Icon: IconBook },
    { id: 'review', to: '/review', label: t('navReview'), Icon: IconCards },
    { id: 'settings', to: '/settings', label: t('navSettings'), Icon: IconSliders },
  ] as const
  return (
    <nav className="nav" aria-label={t('navMain')}>
      {items.map(({ id, to, label, Icon }) => (
        <Link key={id} to={to} className={id === active ? 'on' : undefined} aria-current={id === active ? 'page' : undefined}>
          <Icon size={24} className="nav-ic" />
          {label}
        </Link>
      ))}
    </nav>
  )
}
