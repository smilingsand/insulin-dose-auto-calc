import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { Language } from '../i18n'
import { mealItemName } from '../lib/foodName'
import { formatFloor, formatFloorApprox, formatNumber } from '../lib/format'
import type { CalculateRequest, CalculateResponse, IcrMode, MealItem } from '../types/food'

interface Props {
  request: CalculateRequest
  response: CalculateResponse
  icrMode: IcrMode
  items?: MealItem[] // 请求时的食品快照（与 request.items 一一对应），用于多食品时显示食品名
  showBreakdown?: boolean // 设置页的“显示算式拆解”，默认不显示
  ref?: Ref<HTMLElement>
}

// 剂量上下限警告：只提示，剂量原样显示（PRD 2.3）
const LIMIT_WARNINGS = new Set(['DOSE_ABOVE_MAX', 'DOSE_BELOW_MIN'])

// 取整提示显示在剂量数字右侧，不进下面的警告列表
const BESIDE_DOSE_WARNING = 'DOSE_ROUNDED_DOWN'

// 食品数据提示：多食品时在文案后列出涉及哪些食品（后端每餐只返回一次警告码，食品名由前端从快照取）
const FOOD_FLAG_WARNINGS: Record<string, (item: MealItem) => boolean> = {
  CARB_SUGAR_ALCOHOL: (item) => item.source === 'database' && item.sugarAlcohol,
  CARB_FIBER_UNKNOWN: (item) => item.source === 'database' && item.fiberUnknown,
}

// 结果卡片（PRD 3.1、ARCHITECTURE 5.4）：大号剂量（右侧是取整提示）→ 算式拆解（可选）→ 其他警告 → 免责声明。
// 数字只做显示格式化；碳水 1 位小数（PRD 2.1）；"合计（取整前）"和取整提示一律向下截取，不能显示成比剂量更大的整数。
export default function ResultCard({ request, response, icrMode, items = [], showBreakdown = false, ref }: Props) {
  const { t, i18n } = useTranslation()
  const r = response
  const multi = r.items.length > 1
  const nameOf = (item: MealItem | undefined) =>
    item ? mealItemName(item, i18n.language as Language, t).primary : ''

  const warningText = (code: string): string => {
    const key = `warning.${code}`
    if (!i18n.exists(key)) return t('warning.UNKNOWN', { code })
    switch (code) {
      case 'DOSE_ROUNDED_DOWN':
        return t(key, { raw: formatFloor(r.raw_dose, 1), dose: r.dose })
      case 'DOSE_CLAMPED_TO_ZERO':
        return t(key, { raw: formatFloorApprox(r.raw_dose, 2) })
      case 'DOSE_ABOVE_MAX':
        return t(key, { limit: request.dose_max === null ? '' : formatNumber(request.dose_max), dose: r.dose })
      case 'DOSE_BELOW_MIN':
        return t(key, { limit: request.dose_min === null ? '' : formatNumber(request.dose_min), dose: r.dose })
      default: {
        const text = t(key)
        const flag = FOOD_FLAG_WARNINGS[code]
        if (!multi || !flag) return text
        const names = [...new Set(items.filter(flag).map(nameOf))]
        return names.length ? t('result.warningWithFoods', { text, names: names.join(t('common.listSeparator')) }) : text
      }
    }
  }

  const otherWarnings = r.warnings.filter((code) => code !== BESIDE_DOSE_WARNING)

  const rows: { label: string; value: string }[] = [
    ...r.items.map((it, i) => {
      const itemLabel = multi ? t('result.carbItem', { n: i + 1, name: nameOf(items[i]) }) : null
      // 直接输入的碳水没有重量换算，只列出克数
      if (it.weight_g === null || it.carb_per_100g === null) {
        return {
          label: itemLabel ?? t('result.carbDirect'),
          value: t('result.gramValue', { value: formatNumber(it.carb_g, 1) }),
        }
      }
      return {
        label: itemLabel ?? t('result.carb'),
        value: t('result.carbFormula', {
          weight: formatNumber(it.weight_g),
          per100: formatNumber(it.carb_per_100g),
          carb: formatNumber(it.carb_g, 1),
        }),
      }
    }),
    ...(multi
      ? [{ label: t('result.totalCarb'), value: t('result.gramValue', { value: formatNumber(r.total_carb_g, 1) }) }]
      : []),
    {
      label: t('result.meal', { mode: t(`calc.icr.mode.${icrMode}`) }),
      value: t('result.mealFormula', {
        carb: formatNumber(r.total_carb_g, 1),
        icr: formatNumber(request.icr),
        value: formatNumber(r.meal_part),
      }),
    },
    {
      label: t('result.correction'),
      value: t('result.correctionFormula', {
        bg: formatNumber(request.bg_mmol),
        target: formatNumber(request.target_bg),
        isf: formatNumber(request.isf),
        value: formatNumber(r.correction_part),
      }),
    },
    { label: t('result.total'), value: t('result.unitValue', { value: formatFloorApprox(r.raw_dose, 2) }) },
    { label: t('result.final'), value: t('result.unitValue', { value: r.dose }) },
  ]

  return (
    <section
      ref={ref}
      aria-label={t('result.title')}
      data-testid="result"
      className="scroll-mt-16 rounded-lg border border-gray-200 p-4"
    >
      <h2 className="text-base font-medium text-gray-600">{t('result.title')}</h2>
      <div className="mt-1 flex items-center gap-3">
        {/* 剂量区留出左侧空间，提示框的左边缘约在屏幕宽度 1/3 处（位数多时自动变宽，提示框随之右移） */}
        <p className="w-1/4 min-w-fit shrink-0 text-gray-900" data-testid="dose">
          <span className="text-6xl font-bold text-blue-700">{r.dose}</span>
          <span className="ml-2 text-2xl font-bold text-blue-700">{t('unit.u')}</span>
        </p>
        {r.warnings.includes(BESIDE_DOSE_WARNING) && (
          <p
            data-testid="dose-note"
            className="min-w-0 rounded-lg border border-amber-300 bg-amber-50 p-2 text-base text-amber-900"
          >
            {warningText(BESIDE_DOSE_WARNING)}
          </p>
        )}
      </div>

      {showBreakdown && (
        <>
          <h3 className="mt-4 text-base font-medium text-gray-800">{t('result.breakdown')}</h3>
          <dl className="mt-2 divide-y divide-gray-100 border-y border-gray-100">
            {rows.map((row, i) => (
              <div key={i} className="py-2">
                <dt className="text-sm text-gray-600">{row.label}</dt>
                <dd className="text-base text-gray-900">{row.value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {otherWarnings.length > 0 && (
        <ul className="mt-4 space-y-2" aria-label={t('result.warnings')}>
          {otherWarnings.map((code) => (
            <li
              key={code}
              className={`rounded-lg border border-amber-300 bg-amber-50 p-3 text-base text-amber-900 ${
                LIMIT_WARNINGS.has(code) ? 'font-semibold' : ''
              }`}
            >
              {warningText(code)}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-sm text-gray-600">{t('result.disclaimer')}</p>
    </section>
  )
}
