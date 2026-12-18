import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, calculateDose } from '../api/client'
import FoodSearch from '../components/FoodSearch'
import CarbOutput from '../components/CarbOutput'
import IcrSelect from '../components/IcrSelect'
import LabelInput from '../components/LabelInput'
import NumberField from '../components/NumberField'
import PhotoPlaceholder from '../components/PhotoPlaceholder'
import ResultCard from '../components/ResultCard'
import SelectedFoodCard from '../components/SelectedFoodCard'
import { buildCalculateRequest, validateBg, validateWeight } from '../lib/calcRequest'
import { formatNumber } from '../lib/format'
import { itemCarbG } from '../lib/mealCarb'
import { BG_HYPO_BELOW, RANGES } from '../params'
import { useSettings } from '../state/SettingsContext'
import type { Meal } from '../state/useMeal'
import { mealItemFromHit, type CalculateRequest, type CalculateResponse, type IcrMode } from '../types/food'

interface Props {
  meal: Meal
  onGoSettings: () => void
}

type Tab = 'search' | 'label' | 'photo'

interface Outcome {
  key: string // 发出请求时的输入快照；输入一变，旧结果就不再显示（避免看到与当前输入不符的剂量）
  request: CalculateRequest
  icrMode: IcrMode
  response?: CalculateResponse
  errorCode?: string
  field?: string | null
}

// 后端错误的 field → 界面上的字段名（i18n key）
// 手机宽度下，“重量（只算可食部分）”可能占两行；两栏的标签都预留两行高度，让输入框对齐
const WEIGHT_ROW_LABEL = 'max-[420px]:min-h-12'

const FIELD_LABELS: Record<string, string> = {
  bg_mmol: 'calc.bg',
  'items.0.weight_g': 'calc.weight',
  'items.0.carb_per_100g': 'food.label.carbPer100g',
  isf: 'settings.isf',
  target_bg: 'settings.targetBg',
  dose_min: 'settings.doseMin',
  dose_max: 'settings.doseMax',
}

// 计算页（PRD 3.1）：设置引导 → 食品标签页 → 已选食品 → 重量 → 血糖 → 强/弱 → 计算 → 结果卡片。
// 参数未完整设置时计算按钮不可用；血糖 < 4.0 只显示低血糖提示，不计算（PRD 2.5）。
export default function CalculatePage({ meal, onGoSettings }: Props) {
  const { t, i18n } = useTranslation()
  const { settings, isComplete } = useSettings()
  const [tab, setTab] = useState<Tab>('search')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const resultRef = useRef<HTMLElement>(null)
  const item = meal.items[0]

  const tabs: { id: Tab; enabled: boolean }[] = [
    { id: 'search', enabled: true },
    { id: 'label', enabled: true },
    { id: 'photo', enabled: false },
  ]

  const weightError = item ? validateWeight(item.weightG) : null
  // 标签食品按"每份"填写：输入份数（重量 = 份数 × 每份重量）
  const byServings = item?.source === 'label' && item.perServing !== undefined
  const bgError = validateBg(meal.bg)
  const request = buildCalculateRequest(meal.items, meal.bg, meal.icrMode, settings, isComplete)
  const requestKey = request ? JSON.stringify({ request, icrMode: meal.icrMode }) : null
  const shown = outcome && outcome.key === requestKey ? outcome : null
  const loading = pendingKey !== null && pendingKey === requestKey

  const missingHint = !isComplete
    ? null
    : !item
      ? 'calc.needFood'
      : item.weightG === null
        ? byServings
          ? 'calc.needServings'
          : 'calc.needWeight'
        : meal.bg === null
          ? 'calc.needBg'
          : null

  // 新结果出来后滚动到结果卡片（ARCHITECTURE 5.4）
  useEffect(() => {
    if (outcome?.response) resultRef.current?.scrollIntoView?.({ block: 'start' })
  }, [outcome])

  const onCalculate = () => {
    if (!request || !requestKey) return
    const key = requestKey
    const snapshot = { key, request, icrMode: meal.icrMode }
    setPendingKey(key)
    calculateDose(request)
      .then((response) => setOutcome({ ...snapshot, response }))
      .catch((e: unknown) =>
        setOutcome({
          ...snapshot,
          errorCode: e instanceof ApiError ? e.errorCode : 'UNKNOWN_ERROR',
          field: e instanceof ApiError ? e.field : null,
        }),
      )
      .finally(() => setPendingKey((k) => (k === key ? null : k)))
  }

  const hypo = bgError === 'BG_HYPO' || shown?.errorCode === 'BG_HYPO'
  const errorMessage = (() => {
    if (!shown?.errorCode || shown.errorCode === 'BG_HYPO') return null
    const key = i18n.exists(`error.${shown.errorCode}`) ? `error.${shown.errorCode}` : 'error.UNKNOWN_ERROR'
    const message = t(key)
    const fieldKey =
      shown.field === 'icr'
        ? shown.icrMode === 'strong'
          ? 'settings.icrStrong'
          : 'settings.icrWeak'
        : shown.field
          ? FIELD_LABELS[shown.field]
          : undefined
    return fieldKey ? t('calc.errorField', { field: t(fieldKey), message }) : message
  })()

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
            onClick={() => {
              if (id === tab) return
              // 换一种输入方式：丢掉当前已选食品（否则已选食品卡片会一直挡在前面，页面看起来没有跳转）
              setTab(id)
              meal.clearItems()
            }}
            className={`min-h-11 flex-1 rounded-md px-2 text-base ${
              tab === id ? 'bg-white font-medium text-blue-700 shadow-sm' : 'text-gray-600'
            } disabled:text-gray-400`}
          >
            {id === 'photo' ? <PhotoPlaceholder /> : t(`food.tab.${id}`)}
          </button>
        ))}
      </div>

      {item ? (
        <>
          <SelectedFoodCard item={item} onClear={meal.clearItems} visibleNutrients={settings.visibleNutrients} />
          <div className="grid grid-cols-2 items-start gap-3">
            {byServings ? (
              <NumberField
                key={meal.selection}
                label={t('calc.servings')}
                unit={t('unit.serving')}
                value={item.servings ?? null}
                onChange={(v) => meal.setItemServings(0, v)}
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
              />
            ) : (
              <NumberField
                key={meal.selection}
                label={t('calc.weightLabel')}
                unit={t('unit.g')}
                value={item.weightG}
                onChange={(v) => meal.setItemWeight(0, v)}
                rangeKey="weight_g"
                error={weightError ?? undefined}
                compact
                labelClassName={WEIGHT_ROW_LABEL}
              />
            )}
            <CarbOutput carbG={itemCarbG(item)} labelClassName={byServings ? '' : WEIGHT_ROW_LABEL} />
          </div>
        </>
      ) : tab === 'search' ? (
        <FoodSearch
          datasetId={settings.datasetId}
          onSelect={(hit) => meal.selectItem(mealItemFromHit(settings.datasetId, hit))}
        />
      ) : (
        tab === 'label' && <LabelInput onSubmit={meal.selectItem} />
      )}

      <div className="grid grid-cols-2 items-start gap-3">
        <NumberField
          label={t('calc.bg')}
          unit={t('unit.mmolL')}
          value={meal.bg}
          onChange={meal.setBg}
          rangeKey="bg_mmol"
          error={bgError === 'VALUE_OUT_OF_RANGE' ? bgError : undefined}
          invalid={bgError === 'BG_HYPO'}
          compact
        />
        <IcrSelect
          mode={meal.icrMode}
          values={{ strong: settings.icrStrong, weak: settings.icrWeak }}
          onChange={meal.setIcrMode}
        />
      </div>
      {hypo && (
        <div role="alert" className="rounded-lg border-2 border-red-600 bg-red-50 p-4 text-base font-semibold text-red-700">
          {t('error.BG_HYPO', { threshold: BG_HYPO_BELOW.toFixed(1) })}
        </div>
      )}

      <div>
        <button
          type="button"
          disabled={!request || loading}
          onClick={onCalculate}
          className="min-h-12 w-full rounded-lg bg-blue-700 px-4 text-lg font-semibold text-white disabled:bg-gray-300 disabled:text-gray-600"
        >
          {loading ? t('calc.calculating') : t('calc.calculate')}
        </button>
        {missingHint && <p className="mt-1 text-sm text-gray-600">{t(missingHint)}</p>}
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-base text-red-700">
          {errorMessage}
        </p>
      )}

      {shown?.response && (
        <ResultCard
          ref={resultRef}
          request={shown.request}
          response={shown.response}
          icrMode={shown.icrMode}
          showBreakdown={settings.showBreakdown}
        />
      )}
    </div>
  )
}
