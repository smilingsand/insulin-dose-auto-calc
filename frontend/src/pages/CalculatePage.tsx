import { useTranslation } from 'react-i18next'
import { useSettings } from '../state/SettingsContext'

interface Props {
  onGoSettings: () => void
}

// T09 占位：参数未设置时的引导。T10 起在这里加食品搜索、重量、血糖等
export default function CalculatePage({ onGoSettings }: Props) {
  const { t } = useTranslation()
  const { isComplete } = useSettings()
  return isComplete ? null : (
    <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-4">
      <p className="mb-3 text-base text-amber-900">{t('calc.settingsIncomplete')}</p>
      <button
        type="button"
        onClick={onGoSettings}
        className="min-h-11 w-full rounded-lg bg-blue-700 px-4 text-base font-medium text-white"
      >
        {t('calc.goSettings')}
      </button>
    </div>
  )
}
