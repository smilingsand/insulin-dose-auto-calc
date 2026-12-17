import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchHealth, type HealthResponse } from './api/client'
import LanguageSwitch from './components/LanguageSwitch'
import type { Language } from './i18n'

// T08 过渡页：验证前后端联通和语言切换。T09/T10 起换成路由 + 计算页/设置页
export default function App() {
  const { t, i18n } = useTranslation()
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchHealth().then(setHealth).catch((e: Error) => setError(e.message))
  }, [])

  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="text-xl font-bold text-blue-700">{t('common.appTitle')}</h1>
      <p data-testid="health" className="mt-2 text-base text-gray-700">
        {error
          ? t('common.apiError', { message: error })
          : health
            ? t('common.apiOk', { status: health.status })
            : t('common.loading')}
      </p>
      <div className="mt-4">
        <LanguageSwitch value={i18n.language as Language} onChange={(l) => void i18n.changeLanguage(l)} />
      </div>
    </main>
  )
}
