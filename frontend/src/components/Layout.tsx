import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  title: string
  onBack?: () => void
  onSettings?: () => void
  children: ReactNode
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

// 顶栏：左侧标题（设置页为返回箭头 + 标题），右侧设置齿轮（计算页）
export default function Layout({ title, onBack, onSettings, children }: Props) {
  const { t } = useTranslation()
  const btn = 'flex h-11 w-11 items-center justify-center rounded-lg text-blue-700'
  return (
    <div className="min-h-screen bg-white text-gray-900">
      <header className="sticky top-0 z-10 flex items-center gap-1 border-b border-gray-200 bg-white px-2 py-1">
        {onBack && (
          <button type="button" aria-label={t('common.back')} onClick={onBack} className={btn}>
            <Icon d="M15 18l-6-6 6-6" />
          </button>
        )}
        <h1 className={`flex-1 text-xl font-bold text-blue-700 ${onBack ? '' : 'pl-2'}`}>{title}</h1>
        {onSettings && (
          <button type="button" aria-label={t('common.settings')} onClick={onSettings} className={btn}>
            <Icon d="M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5h0a1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
          </button>
        )}
      </header>
      <main className="mx-auto max-w-md p-4">{children}</main>
    </div>
  )
}
