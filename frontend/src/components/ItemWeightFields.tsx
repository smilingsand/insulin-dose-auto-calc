import { useTranslation } from 'react-i18next'
import { validateCarb, validateWeight } from '../lib/calcRequest'
import { formatNumber } from '../lib/format'
import { itemCarbG } from '../lib/mealCarb'
import { RANGES } from '../params'
import type { MealItem } from '../types/food'
import CarbOutput from './CarbOutput'
import NumberField from './NumberField'

interface Props {
  item: MealItem
  onWeight: (weightG: number | null) => void
  onServings: (servings: number | null) => void
  onCarb: (carbG: number | null) => void
  autoFocus?: boolean
}

// 手机宽度下，“重量（只算可食部分）”可能占两行；两栏的标签都预留两行高度，让输入框对齐
const WEIGHT_ROW_LABEL = 'max-[420px]:min-h-12'

// 一项食品的“重量 | 碳水”两栏（PRD 3.1）。标签食品按“每份”填写时左栏是份数（重量 = 份数 × 每份重量）。
// 直接输入的碳水没有重量，只有一个可修改的碳水框（PRD 3.10）。
export default function ItemWeightFields({ item, onWeight, onServings, onCarb, autoFocus }: Props) {
  const { t } = useTranslation()
  if (item.source === 'carb') {
    return (
      <NumberField
        label={t('food.carb.amount')}
        unit={t('unit.g')}
        value={item.carbG}
        onChange={onCarb}
        rangeKey="carb_g"
        error={validateCarb(item.carbG) ?? undefined}
        compact
        autoFocus={autoFocus}
      />
    )
  }
  const weightError = validateWeight(item.weightG)
  const byServings = item.source === 'label' && item.perServing !== undefined

  return (
    <div className="grid grid-cols-2 items-start gap-3">
      {byServings ? (
        <NumberField
          label={t('calc.servings')}
          unit={t('unit.serving')}
          value={item.servings ?? null}
          onChange={onServings}
          hint={
            item.weightG === null
              ? undefined
              : t('calc.servingsWeight', {
                  weight: formatNumber(item.weightG),
                  min: RANGES.weight_g.min,
                  max: RANGES.weight_g.max,
                })
          }
          error={weightError ?? undefined}
          compact
          autoFocus={autoFocus}
        />
      ) : (
        <NumberField
          label={t('calc.weightLabel')}
          unit={t('unit.g')}
          value={item.weightG}
          onChange={onWeight}
          rangeKey="weight_g"
          error={weightError ?? undefined}
          compact
          labelClassName={WEIGHT_ROW_LABEL}
          autoFocus={autoFocus}
        />
      )}
      <CarbOutput carbG={itemCarbG(item)} labelClassName={byServings ? '' : WEIGHT_ROW_LABEL} />
    </div>
  )
}
