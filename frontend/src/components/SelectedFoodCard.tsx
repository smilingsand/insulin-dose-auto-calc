import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Language } from '../i18n'
import { mealItemName } from '../lib/foodName'
import { formatNumber } from '../lib/format'
import type { NutrientKey } from '../nutrients'
import type { MealItem } from '../types/food'
import NutritionTable from './NutritionTable'

interface Props {
  item: MealItem
  onRemove: () => void
  visibleNutrients?: NutrientKey[]
  invalid?: boolean // 重量（或直接输入的碳水）未填或不合法时红框
  children?: ReactNode // 重量 | 碳水 输入行；直接输入的碳水只有碳水一栏
}

// 展开的食品卡片（浅蓝底）：名称、每 100g 碳水、删除 → 重量 | 碳水 → 营养信息（设置中勾选的字段）→ 糖醇/纤维提示
export default function SelectedFoodCard({ item, onRemove, visibleNutrients = [], invalid = false, children }: Props) {
  const { t, i18n } = useTranslation()
  const name = mealItemName(item, i18n.language as Language, t)

  return (
    <div
      className={`rounded-lg border bg-blue-50 p-3 ${invalid ? 'border-red-400' : 'border-blue-100'}`}
      data-testid="selected-food"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-semibold text-gray-900">{name.primary}</p>
          {name.secondary && <p className="text-sm text-gray-600">{name.secondary}</p>}
          {item.source !== 'carb' && (
            <p className="mt-1 text-base text-gray-800">{t('food.carbPer100g', { value: formatNumber(item.carbPer100g) })}</p>
          )}
          {item.source === 'label' && item.origin && (
            <p className="text-sm text-gray-600">{t(`food.origin.${item.origin}`)}</p>
          )}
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
          onClick={onRemove}
          aria-label={t('food.removeNamed', { name: name.primary })}
          className="min-h-11 shrink-0 rounded-lg border border-blue-200 bg-white px-3 text-base text-blue-700"
        >
          {t('food.remove')}
        </button>
      </div>
      {children && <div className="mt-3">{children}</div>}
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
