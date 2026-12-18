import { useTranslation } from 'react-i18next'
import type { Language } from '../i18n'
import { displayFoodName } from '../lib/foodName'
import { formatNumber } from '../lib/format'
import type { NutrientKey } from '../nutrients'
import type { MealItem } from '../types/food'
import NutritionTable from './NutritionTable'

interface Props {
  item: MealItem
  onClear: () => void
  visibleNutrients?: NutrientKey[]
}

// 已选食品卡片（浅蓝底）：名称、每 100g 碳水、营养信息（设置中勾选的字段）、糖醇提示、清除重选
export default function SelectedFoodCard({ item, onClear, visibleNutrients = [] }: Props) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Language
  const name =
    item.source === 'database'
      ? displayFoodName(item.displayName, lang)
      : { primary: item.name || t('food.labelFoodDefault'), secondary: null }

  return (
    <div className="rounded-lg border border-blue-100 bg-blue-50 p-3" data-testid="selected-food">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold text-gray-900">{name.primary}</p>
          {name.secondary && <p className="text-sm text-gray-600">{name.secondary}</p>}
          <p className="mt-1 text-base text-gray-800">{t('food.carbPer100g', { value: formatNumber(item.carbPer100g) })}</p>
          {item.source === 'label' && item.perServing && (
            <p className="text-sm text-gray-600">
              {t('food.label.fromServing', {
                carb: formatNumber(item.perServing.carbG),
                weight: formatNumber(item.perServing.weightG),
              })}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClear}
          className="min-h-11 shrink-0 rounded-lg border border-blue-200 bg-white px-3 text-base text-blue-700"
        >
          {t('food.change')}
        </button>
      </div>
      {item.source === 'database' && (
        <NutritionTable nutrients={item.nutrients} keys={visibleNutrients} weightG={item.weightG} />
      )}
      {item.source === 'database' && item.sugarAlcohol && (
        <p role="status" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
          {t('warning.CARB_SUGAR_ALCOHOL')}
        </p>
      )}
      {item.source === 'database' && item.fiberUnknown && (
        <p role="status" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
          {t('warning.CARB_FIBER_UNKNOWN')}
        </p>
      )}
    </div>
  )
}
