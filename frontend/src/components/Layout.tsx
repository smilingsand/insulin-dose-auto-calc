import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  title: string
  onBack?: () => void
  onSettings?: () => void
  onHelp?: () => void
  children: ReactNode
}

function Icon({ d, circle }: { d: string; circle?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {circle && <circle cx="12" cy="12" r="10" />}
      <path d={d} />
    </svg>
  )
}

// 顶栏：三列网格，标题在页面正中；左侧返回箭头（设置页、帮助页），右侧设置齿轮和帮助问号（计算页）。
// 有两个右侧按钮时只放宽右列：左右都放宽的话 375px 下英文标题会折成两行，所以标题略偏左约 20px（T41/T42 实测）
export default function Layout({ title, onBack, onSettings, onHelp, children }: Props) {
  const { t } = useTranslation()
  const btn = 'flex h-11 w-11 items-center justify-center rounded-lg text-blue-700'
  const cols = onHelp ? 'grid-cols-[2.75rem_1fr_5.5rem]' : 'grid-cols-[2.75rem_1fr_2.75rem]'
  return (
    <div className="min-h-screen bg-white text-gray-900">
      <header className={`sticky top-0 z-10 grid ${cols} items-center gap-1 border-b border-gray-200 bg-white px-2 py-1`}>
        {onBack ? (
          <button type="button" aria-label={t('common.back')} onClick={onBack} className={btn}>
            <Icon d="M15 18l-6-6 6-6" />
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
        <h1 className="text-center text-xl font-bold text-blue-700">{title}</h1>
        <div className="flex justify-end">
          {onSettings && (
            <button type="button" aria-label={t('common.settings')} onClick={onSettings} className={btn}>
              <Icon d="M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5h0a1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
            </button>
          )}
          {onHelp && (
            <button type="button" aria-label={t('common.help')} onClick={onHelp} className={btn}>
              <Icon circle d="M9.1 9a3 3 0 015.8 1c0 2-3 3-3 3M12 17h.01" />
            </button>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-md p-4">{children}</main>
    </div>
  )
}
