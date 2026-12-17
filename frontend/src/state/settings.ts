import { DEFAULT_DATASET_ID, isDatasetId, type DatasetId } from '../datasets'
import { browserLanguage, isLanguage, type Language } from '../i18n'
import { isNutrientKey, type NutrientKey } from '../nutrients'
import { INITIAL_SETTINGS, inRange } from '../params'

export const SETTINGS_VERSION = 1

// 医疗参数的初始值来自 params.json 的 initial_settings（医生提供），用户可修改或清空；
// 清空（null）或不合法时视为未设置，不允许计算（代码里不另写任何默认数值）
export interface Settings {
  language: Language
  datasetId: DatasetId
  icrStrong: number | null
  icrWeak: number | null
  isf: number | null
  targetBg: number | null
  doseMin: number | null
  doseMax: number | null
  visibleNutrients: NutrientKey[]
  showBreakdown: boolean // 结果页是否显示算式拆解，默认否
}

export type NumericSettingKey = 'icrStrong' | 'icrWeak' | 'isf' | 'targetBg' | 'doseMin' | 'doseMax'

export type SettingsErrorCode = 'REQUIRED' | 'VALUE_OUT_OF_RANGE' | 'DOSE_MIN_GT_MAX'
export type SettingsErrors = Partial<Record<NumericSettingKey, SettingsErrorCode>>

export function initialSettings(): Settings {
  return {
    language: browserLanguage(),
    datasetId: DEFAULT_DATASET_ID,
    ...INITIAL_SETTINGS, // 医生提供的初始值，来自 params.json
    visibleNutrients: [],
    showBreakdown: false,
  }
}

function numberOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

// 清洗从 localStorage 读到的数据：版本不符整体丢弃，字段不合法则逐项回退
export function sanitizeSettings(raw: unknown): Settings | null {
  if (typeof raw !== 'object' || raw === null) return null
  const r = raw as Record<string, unknown>
  if (r.version !== SETTINGS_VERSION) return null
  const base = initialSettings()
  return {
    language: isLanguage(r.language) ? r.language : base.language,
    datasetId: isDatasetId(r.datasetId) ? r.datasetId : base.datasetId,
    icrStrong: numberOrNull(r.icrStrong),
    icrWeak: numberOrNull(r.icrWeak),
    isf: numberOrNull(r.isf),
    targetBg: numberOrNull(r.targetBg),
    doseMin: numberOrNull(r.doseMin),
    doseMax: numberOrNull(r.doseMax),
    visibleNutrients: Array.isArray(r.visibleNutrients)
      ? [...new Set(r.visibleNutrients.filter(isNutrientKey))]
      : [],
    showBreakdown: r.showBreakdown === true,
  }
}

// 解析用户输入的数字文本：允许逗号作小数点；空或不合法返回 null
export function parseNumber(text: string): number | null {
  const s = text.trim().replace(',', '.')
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

// 校验设置（范围来自 params.json）。ICR(强/弱)、ISF、目标血糖必填；剂量上下限可选，下限 ≤ 上限
export function validateSettings(s: Settings): SettingsErrors {
  const errors: SettingsErrors = {}
  const required: [NumericSettingKey, 'icr' | 'isf' | 'target_bg'][] = [
    ['icrStrong', 'icr'],
    ['icrWeak', 'icr'],
    ['isf', 'isf'],
    ['targetBg', 'target_bg'],
  ]
  for (const [key, range] of required) {
    const v = s[key]
    if (v === null) errors[key] = 'REQUIRED'
    else if (!inRange(range, v)) errors[key] = 'VALUE_OUT_OF_RANGE'
  }
  for (const key of ['doseMin', 'doseMax'] as const) {
    const v = s[key]
    if (v !== null && !inRange('dose_limit', v)) errors[key] = 'VALUE_OUT_OF_RANGE'
  }
  if (s.doseMin !== null && s.doseMax !== null && !errors.doseMin && !errors.doseMax && s.doseMin > s.doseMax) {
    errors.doseMin = 'DOSE_MIN_GT_MAX'
  }
  return errors
}

export function isSettingsComplete(s: Settings): boolean {
  return Object.keys(validateSettings(s)).length === 0
}
