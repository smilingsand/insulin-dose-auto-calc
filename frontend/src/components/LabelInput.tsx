import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { carbPer100gFromServing } from '../lib/labelCarb'
import { formatNumber } from '../lib/format'
import { inRange } from '../params'
import type { MealItem } from '../types/food'
import NumberField, { RangeHint } from './NumberField'

interface Props {
  onSubmit: (item: MealItem) => void
}

const MODES = ['per100g', 'perServing'] as const
type Mode = (typeof MODES)[number]

// 包装配比表输入（PRD 3.3）：直接填"每100g碳水"，或填"每份重量 + 每份碳水"自动换算；名称可选，仅用于显示。
// 产出 source: 'label' 的 MealItem（ARCHITECTURE 5.2）。
export default function LabelInput({ onSubmit }: Props) {
  const { t } = useTranslation()
  const nameId = useId()
  const [mode, setMode] = useState<Mode>('per100g')
  const [name, setName] = useState('')
  const [per100g, setPer100g] = useState<number | null>(null)
  const [servingWeight, setServingWeight] = useState<number | null>(null)
  const [servingCarb, setServingCarb] = useState<number | null>(null)

  // 当前填法得到的每100g碳水（未舍入）；null 表示还不能换算
  const converted =
    mode === 'per100g'
      ? per100g
      : servingWeight !== null && servingCarb !== null
        ? carbPer100gFromServing(servingCarb, servingWeight)
        : null
  const outOfRange = converted !== null && !inRange('carb_per_100g', converted)
  const valid = converted !== null && !outOfRange

  const submit = () => {
    if (!valid) return
    const trimmed = name.trim()
    onSubmit({
      source: 'label',
      ...(trimmed ? { name: trimmed } : {}),
      carbPer100g: converted,
      ...(mode === 'perServing' && servingWeight !== null && servingCarb !== null
        ? { perServing: { weightG: servingWeight, carbG: servingCarb } }
        : {}),
      weightG: null,
    })
  }

  const modeBtn = (m: Mode) => (
    <button
      key={m}
      type="button"
      aria-pressed={mode === m}
      onClick={() => setMode(m)}
      className={`min-h-11 flex-1 rounded-md px-2 text-base ${
        mode === m ? 'bg-blue-700 font-medium text-white' : 'border border-gray-300 bg-white text-gray-700'
      }`}
    >
      {t(`food.label.mode.${m}`)}
    </button>
  )

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1 text-base font-medium text-gray-800">{t('food.label.modeTitle')}</p>
        <div className="flex gap-2">{MODES.map(modeBtn)}</div>
      </div>

      {mode === 'per100g' ? (
        <NumberField
          key="per100g"
          label={t('food.label.carbPer100g')}
          unit={t('unit.g')}
          value={per100g}
          onChange={setPer100g}
          rangeKey="carb_per_100g"
          error={outOfRange ? 'VALUE_OUT_OF_RANGE' : undefined}
        />
      ) : (
        <>
          <NumberField
            key="servingWeight"
            label={t('food.label.servingWeight')}
            unit={t('unit.g')}
            value={servingWeight}
            onChange={setServingWeight}
            error={servingWeight === 0 ? 'MUST_BE_POSITIVE' : undefined}
          />
          <NumberField
            key="servingCarb"
            label={t('food.label.servingCarb')}
            unit={t('unit.g')}
            value={servingCarb}
            onChange={setServingCarb}
          />
          {converted !== null && (
            <div
              role="status"
              className={`rounded-lg border p-3 text-base ${
                outOfRange ? 'border-red-300 bg-red-50 text-red-700' : 'border-gray-200 bg-gray-50 text-gray-800'
              }`}
            >
              <p>{t('food.label.converted', { value: formatNumber(converted) })}</p>
              {outOfRange && (
                <p className="mt-1 text-sm">
                  {`${t('food.label.convertedOutOfRange')} `}
                  <RangeHint rangeKey="carb_per_100g" />
                </p>
              )}
            </div>
          )}
        </>
      )}

      <div>
        <label htmlFor={nameId} className="mb-1 block text-base font-medium text-gray-800">
          {t('food.label.name')}
        </label>
        <input
          id={nameId}
          type="text"
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('food.label.namePlaceholder')}
          className="min-h-11 w-full rounded-lg border border-gray-300 px-3 text-base"
        />
      </div>

      <button
        type="button"
        disabled={!valid}
        onClick={submit}
        className="min-h-11 w-full rounded-lg border border-blue-700 bg-white px-4 text-base font-medium text-blue-700 disabled:border-gray-300 disabled:text-gray-400"
      >
        {t('food.label.use')}
      </button>
    </div>
  )
}
