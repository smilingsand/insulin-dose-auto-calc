import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { validateCarb } from '../lib/calcRequest'
import type { MealItem } from '../types/food'
import NumberField from './NumberField'

interface Props {
  onSubmit: (item: MealItem) => void
}

// 直接输入碳水（PRD 3.10）：用户已经知道要吃多少克碳水，不选食品、不填重量。产出 source: 'carb' 的 MealItem。
export default function CarbInput({ onSubmit }: Props) {
  const { t } = useTranslation()
  const [carbG, setCarbG] = useState<number | null>(null)
  const error = validateCarb(carbG)
  const canUse = carbG !== null && error === null

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (canUse) onSubmit({ source: 'carb', carbG })
      }}
    >
      <NumberField
        label={t('food.carb.amount')}
        unit={t('unit.g')}
        value={carbG}
        onChange={setCarbG}
        rangeKey="carb_g"
        error={error ?? undefined}
      />
      <p className="text-base text-gray-700">{t('food.carb.note')}</p>
      <button
        type="submit"
        disabled={!canUse}
        className="min-h-11 w-full rounded-lg border border-blue-700 bg-white px-4 text-base font-medium text-blue-700 disabled:border-gray-300 disabled:text-gray-400"
      >
        {t('food.carb.use')}
      </button>
    </form>
  )
}
