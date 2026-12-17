import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import FoodSearch from '../components/FoodSearch'
import LabelInput from '../components/LabelInput'
import SelectedFoodCard from '../components/SelectedFoodCard'
import { useSettings } from '../state/SettingsContext'
import type { Meal } from '../state/useMeal'
import { mealItemFromHit } from '../types/food'

interface Props {
  meal: Meal
  onGoSettings: () => void
}

type Tab = 'search' | 'label' | 'photo'

// 计算页：设置引导 + 食品标签页（Search、Label 可用；Photo 在 T13 做占位）+ 已选食品卡片。
// 重量、血糖、强/弱、计算按钮和结果卡片在 T12。
export default function CalculatePage({ meal, onGoSettings }: Props) {
  const { t } = useTranslation()
  const { settings, isComplete } = useSettings()
  const [tab, setTab] = useState<Tab>('search')
  const item = meal.items[0]

  const tabs: { id: Tab; enabled: boolean }[] = [
    { id: 'search', enabled: true },
    { id: 'label', enabled: true },
    { id: 'photo', enabled: false },
  ]

  return (
    <div className="space-y-4">
      {!isComplete && (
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
      )}

      <div role="tablist" className="flex gap-1 rounded-lg bg-gray-100 p-1">
        {tabs.map(({ id, enabled }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            disabled={!enabled}
            onClick={() => setTab(id)}
            className={`min-h-11 flex-1 rounded-md px-2 text-base ${
              tab === id ? 'bg-white font-medium text-blue-700 shadow-sm' : 'text-gray-600'
            } disabled:text-gray-400`}
          >
            {t(`food.tab.${id}`)}
          </button>
        ))}
      </div>

      {item ? (
        <SelectedFoodCard item={item} onClear={meal.clearItems} />
      ) : tab === 'search' ? (
        <FoodSearch
          datasetId={settings.datasetId}
          onSelect={(hit) => meal.selectItem(mealItemFromHit(settings.datasetId, hit))}
        />
      ) : (
        tab === 'label' && <LabelInput onSubmit={meal.selectItem} />
      )}
    </div>
  )
}
