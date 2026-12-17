import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '../lib/format'
import { scaleToWeight } from '../lib/nutrition'

interface Props {
  carbPer100g: number
  weightG: number | null
}

// 按重量算出的碳水（只读，仅用于核对）：重量 × 每100g碳水 ÷ 100，十进制精确相乘，显示 1 位小数（PRD 2.1）。
// 剂量计算仍由后端用同样的公式完成。重量未填或不合法时显示 "—"。
export default function CarbOutput({ carbPer100g, weightG }: Props) {
  const { t } = useTranslation()
  const labelId = useId()
  const carb = weightG === null ? null : scaleToWeight(carbPer100g, weightG)
  return (
    <div>
      <p id={labelId} className="mb-1 text-base font-medium text-gray-800">
        {t('calc.carb')}
      </p>
      <div className="flex items-center gap-2">
        <output
          aria-labelledby={labelId}
          data-testid="carb-computed"
          className="flex min-h-11 w-full items-center rounded-lg border border-gray-200 bg-gray-50 px-3 text-base text-gray-900"
        >
          {carb === null ? '—' : formatNumber(carb, 1)}
        </output>
        <span className="shrink-0 text-base text-gray-600">{t('unit.g')}</span>
      </div>
    </div>
  )
}
