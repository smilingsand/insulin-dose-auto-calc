import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { carbPer100gFromServing } from '../lib/labelCarb'
import { formatNumber } from '../lib/format'
import { inRange } from '../params'
import type { MealItem } from '../types/food'
import type { LabelDraft } from '../types/recognition'
import NumberField, { RangeHint } from './NumberField'

interface Props {
  onSubmit: (item: MealItem) => void
  // 扫条码 / 拍营养表的预填内容（T30）。只预填，用户核对后点“使用此食品”才加入；父组件换预填时要换 key
  draft?: LabelDraft
}

const MODES = ['per100g', 'perServing'] as const
type Mode = (typeof MODES)[number]

// 有预填时只提供识别到数值的填法（2026-12-21 用户要求）；没有预填或两种都没识别到时两种都提供
function modesFor(draft?: LabelDraft): readonly Mode[] {
  if (!draft) return MODES
  const found = MODES.filter((m) =>
    m === 'per100g' ? draft.carbPer100g !== null : draft.carbPerServing !== null && draft.servingWeightG !== null,
  )
  return found.length > 0 ? found : MODES
}

// 包装配比表输入（PRD 3.3）：直接填"每100g碳水"，或填"每份重量 + 每份碳水"自动换算；名称可选，仅用于显示。
// 产出 source: 'label' 的 MealItem（ARCHITECTURE 5.2）。
export default function LabelInput({ onSubmit, draft }: Props) {
  const { t } = useTranslation()
  const nameId = useId()
  const modes = modesFor(draft)
  const [mode, setMode] = useState<Mode>(draft && modes.includes(draft.mode) ? draft.mode : modes[0])
  const [name, setName] = useState(draft?.name ?? '')
  const [per100g, setPer100g] = useState<number | null>(draft?.carbPer100g ?? null)
  const [servingWeight, setServingWeight] = useState<number | null>(draft?.servingWeightG ?? null)
  const [servingCarb, setServingCarb] = useState<number | null>(draft?.carbPerServing ?? null)
  // 营养表识别可能读错（如丢小数点），预填自营养表时必须勾选“已核对”才能使用（T30 E2）
  const needsCheck = draft?.origin === 'nutritionScan'
  const [checked, setChecked] = useState(false)

  // 当前填法得到的每100g碳水（未舍入）；null 表示还不能换算
  const converted =
    mode === 'per100g'
      ? per100g
      : servingWeight !== null && servingCarb !== null
        ? carbPer100gFromServing(servingCarb, servingWeight)
        : null
  const outOfRange = converted !== null && !inRange('carb_per_100g', converted)
  const valid = converted !== null && !outOfRange
  const canUse = valid && (!needsCheck || checked)

  const submit = () => {
    if (!canUse) return
    const trimmed = name.trim()
    onSubmit({
      source: 'label',
      ...(trimmed ? { name: trimmed } : {}),
      carbPer100g: converted,
      ...(mode === 'perServing' && servingWeight !== null && servingCarb !== null
        ? { perServing: { weightG: servingWeight, carbG: servingCarb } }
        : {}),
      ...(draft ? { origin: draft.origin } : {}),
      weightG: null, // 重量永远由用户称重填写（T30 D2）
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
      {draft && (
        <div role="status" className="space-y-1 rounded-lg border border-blue-200 bg-blue-50 p-3 text-base text-gray-800">
          <p className="font-medium">{t(`recognition.source.${draft.origin}`)}</p>
          <p>{t('recognition.checkPackage')}</p>
          {draft.evidence && (
            <p className="text-sm break-words text-gray-600">{t('recognition.evidence', { text: draft.evidence })}</p>
          )}
          {draft.barcode && (
            <>
              <p className="text-sm text-gray-600">{t('recognition.offCredit')}</p>
              <a
                href={`https://world.openfoodfacts.org/product/${draft.barcode}`}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-blue-700 underline"
              >
                {t('recognition.offLink')}
              </a>
            </>
          )}
        </div>
      )}
      {draft?.warnings.map((w) => (
        <p key={w} role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-base text-amber-900">
          {t(`warning.${w}`)}
        </p>
      ))}
      {modes.length > 1 && (
        <div>
          <p className="mb-1 text-base font-medium text-gray-800">{t('food.label.modeTitle')}</p>
          <div className="flex gap-2">{modes.map(modeBtn)}</div>
        </div>
      )}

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

      {needsCheck && (
        <label className="flex min-h-11 items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-base text-gray-900">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span>{t('recognition.confirmCheck')}</span>
        </label>
      )}

      <button
        type="button"
        disabled={!canUse}
        onClick={submit}
        className="min-h-11 w-full rounded-lg border border-blue-700 bg-white px-4 text-base font-medium text-blue-700 disabled:border-gray-300 disabled:text-gray-400"
      >
        {t('food.label.use')}
      </button>
    </div>
  )
}
