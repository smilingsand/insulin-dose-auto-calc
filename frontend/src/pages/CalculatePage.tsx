import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, calculateDose } from '../api/client'
import CarbInput from '../components/CarbInput'
import FoodSearch from '../components/FoodSearch'
import IcrSelect from '../components/IcrSelect'
import ItemWeightFields from '../components/ItemWeightFields'
import LabelInput from '../components/LabelInput'
import MealItemRow from '../components/MealItemRow'
import NumberField from '../components/NumberField'
import ResultCard from '../components/ResultCard'
import SelectedFoodCard from '../components/SelectedFoodCard'
import PhotoTab from '../components/photo/PhotoTab'
import type { Language } from '../i18n'
import { buildCalculateRequest, isCounted, validateBg } from '../lib/calcRequest'
import { mealItemName } from '../lib/foodName'
import { formatNumber } from '../lib/format'
import { mealCarbG } from '../lib/mealCarb'
import { BG_HYPO_BELOW, MAX_ITEMS } from '../params'
import { useSettings } from '../state/SettingsContext'
import type { Meal } from '../state/useMeal'
import { mealItemFromHit, type CalculateRequest, type CalculateResponse, type IcrMode, type MealItem } from '../types/food'
import type { LabelDraft, RecognitionResult } from '../types/recognition'

interface Props {
  meal: Meal
  onGoSettings: () => void
}

type Tab = 'search' | 'label' | 'photo' | 'carb'
const LABEL_TAB: Tab = 'label'

interface Outcome {
  key: string // 发出请求时的输入快照；输入一变，旧结果就不再显示（避免看到与当前输入不符的剂量）
  request: CalculateRequest
  icrMode: IcrMode
  items: MealItem[] // 请求时的食品快照：结果卡片和错误提示用它显示食品名
  response?: CalculateResponse
  errorCode?: string
  field?: string | null
}

// 后端错误的 field → 界面上的字段名（i18n key）；食品项的字段是 items.<下标>.<字段>
const ITEM_FIELD_LABELS: Record<string, string> = {
  weight_g: 'calc.weight',
  carb_per_100g: 'food.label.carbPer100g',
  carb_g: 'food.carb.amount',
}

const FIELD_LABELS: Record<string, string> = {
  bg_mmol: 'calc.bg',
  isf: 'settings.isf',
  target_bg: 'settings.targetBg',
  dose_min: 'settings.doseMin',
  dose_max: 'settings.doseMax',
}

// 计算页（PRD 3.1；Phase 2 多食品见 ARCHITECTURE 5.4）：设置引导 → 本餐食品列表（一张展开，其余收起）→
// 添加区（标签页，点"＋ 添加食品"后出现）→ 碳水合计 | ＋ 添加食品（至少一种填好重量后出现）→ 血糖 | 强/弱 → 计算 → 结果卡片。
// 参数未完整设置时计算按钮不可用；血糖 < 4.0 只显示低血糖提示，不计算（PRD 2.5）。
export default function CalculatePage({ meal, onGoSettings }: Props) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Language
  const { settings, isComplete } = useSettings()
  const [tab, setTab] = useState<Tab>('search')
  // 扫条码 / 拍营养表的预填（T30）：显示在“标签”页，用户核对后才加入；key 用来让标签输入按新预填重新开始
  const [draft, setDraft] = useState<{ value: LabelDraft; key: number } | null>(null)
  const [adding, setAdding] = useState(false) // 已有食品时，添加区收成一个按钮，点开才显示标签页
  const [confirmClear, setConfirmClear] = useState(false)
  const [focusOnExpand, setFocusOnExpand] = useState(false) // 用户加入/展开食品后，光标放进重量框（返回本页时不抢焦点）
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [bgKey, setBgKey] = useState(0) // 血糖框自己存着输入的文字，重新开始时换 key 让它重建，否则会留着上一餐的数字
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const resultRef = useRef<HTMLElement>(null)
  const bgRef = useRef<HTMLInputElement>(null)
  const items = meal.items

  const tabs: { id: Tab; enabled: boolean }[] = [
    { id: 'search', enabled: true },
    { id: 'label', enabled: true },
    { id: 'photo', enabled: true },
    { id: 'carb', enabled: true },
  ]

  const bgError = validateBg(meal.bg)
  // 没填好重量的食品不计入碳水合计，也不发给后端（2026-12-20 用户决定）
  const counted = items.filter(isCounted)
  const notCountedCount = items.length - counted.length
  const request = buildCalculateRequest(counted, meal.bg, meal.icrMode, settings, isComplete)
  const requestKey = request ? JSON.stringify({ request, icrMode: meal.icrMode }) : null
  const shown = outcome && outcome.key === requestKey ? outcome : null
  const loading = pendingKey !== null && pendingKey === requestKey
  // 至少有一种食品填好重量后，食品列表（和添加区）下方才显示"碳水合计 | ＋ 添加食品"这一行
  const totalCarb = counted.length > 0 ? mealCarbG(counted) : null
  const showAddArea = items.length === 0 || adding

  const only = items.length === 1 ? items[0] : null
  const missingHint = !isComplete
    ? null
    : items.length === 0
      ? 'calc.needFood'
      : counted.length === 0
        ? only
          ? only.source === 'carb'
            ? 'calc.needCarb'
            : only.source === 'label' && only.perServing
              ? 'calc.needServings'
              : 'calc.needWeight'
          : 'calc.needItemWeights'
        : meal.bg === null
          ? 'calc.needBg'
          : null

  // 新结果出来后滚动到结果卡片（ARCHITECTURE 5.4）
  useEffect(() => {
    if (outcome?.response) resultRef.current?.scrollIntoView?.({ block: 'start' })
  }, [outcome])

  const selectTab = (id: Tab) => {
    setTab(id)
    setDraft(null)
  }

  const manualLabel = () => selectTab(LABEL_TAB)

  const onRecognition = (result: RecognitionResult) => {
    if (result.kind === 'labelDraft') {
      setDraft((d) => ({ value: result.draft, key: (d?.key ?? 0) + 1 }))
      setTab(LABEL_TAB)
    }
    // result.kind === 'candidates'：T30.4（拍食物）实现时在这里显示候选，用户确认后转为 source: 'database'
  }

  const addItem = (item: MealItem) => {
    if (meal.addItem(item) === null) return
    setDraft(null)
    setAdding(false)
    setConfirmClear(false)
    // 直接输入的碳水加入时已经填好，光标不留在卡片里，接着填血糖
    const filled = item.source === 'carb'
    setFocusOnExpand(!filled)
    if (filled && meal.bg === null) bgRef.current?.focus()
  }

  const onCalculate = () => {
    if (!request || !requestKey) return
    const key = requestKey
    const snapshot = { key, request, icrMode: meal.icrMode, items: [...counted] } // 只含计入的食品，与请求的 items 一一对应；MealEntry 多出的 uid 不影响显示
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

  // 重新开始（PRD 3.11）：回到刚打开页面的状态，设置不变
  const onStartOver = () => {
    meal.resetMeal()
    setBgKey((k) => k + 1)
    selectTab('search')
    setAdding(false)
    setConfirmClear(false)
    setFocusOnExpand(false)
    setOutcome(null)
    window.scrollTo({ top: 0 })
  }

  const hypo = bgError === 'BG_HYPO' || shown?.errorCode === 'BG_HYPO'
  const errorMessage = (() => {
    if (!shown?.errorCode || shown.errorCode === 'BG_HYPO') return null
    const key = i18n.exists(`error.${shown.errorCode}`) ? `error.${shown.errorCode}` : 'error.UNKNOWN_ERROR'
    const message = t(key, { max: MAX_ITEMS })
    const itemMatch = shown.field ? /^items\.(\d+)\.(\w+)$/.exec(shown.field) : null
    if (itemMatch) {
      const index = Number(itemMatch[1])
      const fieldKey = ITEM_FIELD_LABELS[itemMatch[2]]
      const snapshotItem = shown.items[index]
      // 只有一项时沿用"字段名：文案"；多项时说明是第几项、哪种食品
      if (shown.items.length <= 1 || !snapshotItem) {
        return fieldKey ? t('calc.errorField', { field: t(fieldKey), message }) : message
      }
      const name = mealItemName(snapshotItem, lang, t).primary
      const which = t('calc.itemRef', { n: index + 1, name })
      return t('calc.errorField', { field: fieldKey ? `${which} · ${t(fieldKey)}` : which, message })
    }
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

      {items.length > 0 && (
        <section aria-label={t('calc.mealItems', { count: items.length })} className="space-y-2">
          <div className="flex min-h-11 items-center justify-between gap-2">
            <h2 className="text-base font-medium text-gray-700">{t('calc.mealItems', { count: items.length })}</h2>
            {items.length >= 2 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-11 rounded-lg px-2 text-base text-blue-700"
              >
                {t('calc.clearMeal')}
              </button>
            )}
          </div>
          {confirmClear && (
            <div role="alertdialog" aria-label={t('calc.clearMeal')} className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="mb-2 text-base text-amber-900">{t('calc.clearMealConfirm')}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    meal.clearItems()
                    setConfirmClear(false)
                    setAdding(false)
                  }}
                  className="min-h-11 flex-1 rounded-lg bg-blue-700 px-3 text-base font-medium text-white"
                >
                  {t('calc.clearMealYes')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-11 flex-1 rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-800"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          )}
          {items.map((item) =>
            item.uid === meal.expandedUid ? (
              <SelectedFoodCard
                key={item.uid}
                item={item}
                onRemove={() => meal.removeItem(item.uid)}
                visibleNutrients={settings.visibleNutrients}
                invalid={items.length > 1 && !isCounted(item)}
              >
                <ItemWeightFields
                  item={item}
                  onWeight={(v) => meal.setItemWeight(item.uid, v)}
                  onServings={(v) => meal.setItemServings(item.uid, v)}
                  onCarb={(v) => meal.setItemCarb(item.uid, v)}
                  autoFocus={focusOnExpand}
                />
              </SelectedFoodCard>
            ) : (
              <MealItemRow
                key={item.uid}
                item={item}
                onExpand={() => {
                  meal.expandItem(item.uid)
                  setAdding(false)
                  setFocusOnExpand(true)
                }}
                onRemove={() => meal.removeItem(item.uid)}
              />
            ),
          )}
        </section>
      )}

      {showAddArea && (
        <section aria-label={t('calc.addFood')} className="space-y-3">
          <div role="tablist" className="flex gap-1 rounded-lg bg-gray-100 p-1">
            {tabs.map(({ id, enabled }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                disabled={!enabled}
                onClick={() => selectTab(id)}
                className={`min-h-11 flex-1 rounded-md px-2 text-base ${
                  tab === id ? 'bg-white font-medium text-blue-700 shadow-sm' : 'text-gray-600'
                } disabled:text-gray-400`}
              >
                {t(`food.tab.${id}`)}
              </button>
            ))}
          </div>
          {tab === 'search' ? (
            <FoodSearch
              datasetId={settings.datasetId}
              onSelect={(hit) => addItem(mealItemFromHit(settings.datasetId, hit))}
            />
          ) : tab === 'label' ? (
            <LabelInput key={draft?.key ?? 0} draft={draft?.value} onSubmit={addItem} />
          ) : tab === 'photo' ? (
            <PhotoTab onResult={onRecognition} onManual={manualLabel} />
          ) : (
            <CarbInput onSubmit={addItem} />
          )}
        </section>
      )}

      {totalCarb !== null && (
        <div className="border-t border-gray-200 pt-3">
          <div className="flex min-h-11 items-center gap-3">
            <div className="flex flex-1 items-baseline gap-2 text-gray-900">
              <span className="text-base font-semibold">{t('calc.totalCarb')}</span>
              <output data-testid="total-carb" className="text-xl font-bold">{`${formatNumber(totalCarb, 1)} ${t('unit.g')}`}</output>
            </div>
            {!adding && (
              <button
                type="button"
                disabled={meal.isFull}
                onClick={() => {
                  setAdding(true)
                  setConfirmClear(false)
                }}
                className="min-h-11 w-[30%] shrink-0 rounded-lg border border-dashed border-blue-400 bg-white px-2 text-base font-medium whitespace-nowrap text-blue-700 disabled:border-gray-300 disabled:text-gray-400"
              >
                {t('calc.addFood')}
              </button>
            )}
          </div>
          {meal.isFull && !adding && (
            <p className="mt-1 text-right text-sm text-gray-600">{t('calc.maxItems', { max: MAX_ITEMS })}</p>
          )}
          {notCountedCount > 0 && (
            <p className="mt-1 text-sm text-red-700">{t('calc.someNotCounted', { count: notCountedCount })}</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 items-start gap-3">
        <NumberField
          key={bgKey}
          label={t('calc.bg')}
          unit={t('unit.mmolL')}
          value={meal.bg}
          onChange={meal.setBg}
          rangeKey="bg_mmol"
          inputRef={bgRef}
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
        <>
          <ResultCard
            ref={resultRef}
            request={shown.request}
            response={shown.response}
            icrMode={shown.icrMode}
            items={shown.items}
            showBreakdown={settings.showBreakdown}
          />
          <button
            type="button"
            disabled={loading}
            onClick={onStartOver}
            className="min-h-12 w-full rounded-lg border border-blue-700 bg-white px-4 text-base font-medium text-blue-700 disabled:border-gray-300 disabled:text-gray-400"
          >
            {t('calc.startOver')}
          </button>
        </>
      )}
    </div>
  )
}
