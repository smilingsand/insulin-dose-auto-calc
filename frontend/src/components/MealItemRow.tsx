import { useTranslation } from 'react-i18next'
import type { Language } from '../i18n'
import { validateCarb, validateWeight } from '../lib/calcRequest'
import { mealItemName } from '../lib/foodName'
import { formatNumber } from '../lib/format'
import { itemCarbG } from '../lib/mealCarb'
import type { MealItem } from '../types/food'

interface Props {
  item: MealItem
  onExpand: () => void
  onRemove: () => void
}

// 收起的食品行（T20，ARCHITECTURE 5.4）：名称 + "重量 · 碳水"（直接输入的碳水只有碳水；未填或越界时红字红框，并注明"未计入"）+ 小琥珀标签；点名称展开
export default function MealItemRow({ item, onExpand, onRemove }: Props) {
  const { t, i18n } = useTranslation()
  const name = mealItemName(item, i18n.language as Language, t)
  const carb = itemCarbG(item)
  const problem =
    item.source === 'carb'
      ? item.carbG === null
        ? 'calc.itemMissingCarb'
        : validateCarb(item.carbG)
          ? 'calc.itemCarbInvalid'
          : null
      : item.weightG === null ? 'calc.itemMissingWeight' : validateWeight(item.weightG) ? 'calc.itemWeightInvalid' : null

  return (
    <div
      className={`flex items-stretch gap-2 rounded-lg border bg-white p-2 ${problem ? 'border-red-400' : 'border-blue-100'}`}
      data-testid="meal-item-row"
    >
      <button type="button" aria-expanded={false} onClick={onExpand} className="min-h-11 min-w-0 flex-1 text-left">
        <span className="block truncate text-base font-medium text-gray-900">{name.primary}</span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {problem ? (
            <span className="text-red-600">{t('calc.notCounted', { problem: t(problem) })}</span>
          ) : (
            <span className="text-gray-600">
              {item.source === 'carb'
                ? t('calc.itemSummaryCarb', { carb: carb === null ? '—' : formatNumber(carb, 1) })
                : t('calc.itemSummary', { weight: formatNumber(item.weightG ?? 0), carb: carb === null ? '—' : formatNumber(carb, 1) })}
            </span>
          )}
          {item.source === 'database' && item.sugarAlcohol && (
            <span className="rounded bg-amber-100 px-1 text-amber-900">{t('food.tag.sugarAlcohol')}</span>
          )}
          {item.source === 'database' && item.fiberUnknown && (
            <span className="rounded bg-amber-100 px-1 text-amber-900">{t('food.tag.fiberUnknown')}</span>
          )}
        </span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t('food.removeNamed', { name: name.primary })}
        className="min-h-11 shrink-0 self-center rounded-lg border border-blue-200 bg-white px-3 text-base text-blue-700"
      >
        {t('food.remove')}
      </button>
    </div>
  )
}
