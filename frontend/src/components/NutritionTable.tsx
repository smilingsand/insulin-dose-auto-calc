import { useTranslation } from 'react-i18next'
import { formatNumber } from '../lib/format'
import { NUTRIENT_UNIT_KEY, nutrientRows, type NutrientCell } from '../lib/nutrition'
import type { NutrientKey } from '../nutrients'
import type { Nutrients } from '../types/food'

interface Props {
  nutrients: Nutrients
  keys: NutrientKey[]
  weightG: number | null
}

// 已选食品卡片里的营养信息（PRD 3.8）：每 100 g 和按输入重量折算的值；缺失显示"无数据"。
export default function NutritionTable({ nutrients, keys, weightG }: Props) {
  const { t } = useTranslation()
  if (keys.length === 0) return null
  const rows = nutrientRows(nutrients, keys, weightG)

  const cell = (c: NutrientCell | null, key: NutrientKey) =>
    c ? (
      <>
        {c.value} {t(NUTRIENT_UNIT_KEY[key])}
        {c.kcal && (
          <span className="block text-sm text-gray-600">
            {c.kcal} {t('unit.kcal')}
          </span>
        )}
      </>
    ) : (
      <span className="text-gray-500">{t('nutrient.noData')}</span>
    )

  return (
    <table className="mt-3 w-full border-t border-blue-100 text-left" data-testid="nutrition">
      <caption className="sr-only">{t('nutrient.title')}</caption>
      <thead>
        <tr className="text-sm text-gray-600">
          <th scope="col" className="py-1 pr-2 font-normal">
            {t('nutrient.title')}
          </th>
          <th scope="col" className="py-1 pr-2 text-right font-normal">
            {t('nutrient.per100g')}
          </th>
          {weightG !== null && (
            <th scope="col" className="py-1 text-right font-normal">
              {t('nutrient.forWeight', { weight: formatNumber(weightG) })}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-t border-blue-100 align-top text-base text-gray-900">
            <th scope="row" className="py-1 pr-2 font-normal">
              {t(`nutrient.${r.key}`)}
            </th>
            <td className="py-1 pr-2 text-right">{cell(r.per100g, r.key)}</td>
            {weightG !== null && <td className="py-1 text-right font-medium">{cell(r.scaled, r.key)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
