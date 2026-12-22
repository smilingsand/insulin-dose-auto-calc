// 阈值的唯一来源是根目录 params.json（ARCHITECTURE 第 8 节）。前端不得另写一份数值。
import raw from '../../params.json'

export interface Range {
  min: number
  min_inclusive: boolean
  max: number
}

export type RangeKey = 'weight_g' | 'carb_per_100g' | 'bg_mmol' | 'icr' | 'isf' | 'target_bg' | 'dose_limit'

export const RANGES: Record<RangeKey, Range> = raw.input_ranges
export const BG_HYPO_BELOW: number = raw.safety.bg_hypo_below
export const DOSE_ROUNDED_DOWN_HINT: number = raw.dose.rounded_down_hint
export const MAX_ITEMS: number = raw.meal.max_items
export const SEARCH_TOO_MANY_MATCHES: number = raw.search.too_many_matches
export const SEARCH_MAX_RESULTS: number = raw.search.max_results

// 医生提供的初始设置值（PRD 2.6、3.5）：首次打开和"恢复初始设置"时填入设置页，用户可修改
export const INITIAL_SETTINGS = {
  icrStrong: raw.initial_settings.icr_strong,
  icrWeak: raw.initial_settings.icr_weak,
  isf: raw.initial_settings.isf,
  targetBg: raw.initial_settings.target_bg,
  doseMin: raw.initial_settings.dose_min,
  doseMax: raw.initial_settings.dose_max,
} as const

// max 一律含等号；min 是否含等号由 min_inclusive 决定
export function inRange(key: RangeKey, value: number): boolean {
  const { min, min_inclusive, max } = RANGES[key]
  if (!Number.isFinite(value)) return false
  return (min_inclusive ? value >= min : value > min) && value <= max
}
export const SEARCH_DEBOUNCE_MS: number = raw.search.debounce_ms

// 拍照识别（T30）：找不到条码时是否识别营养表、是否再做拍食物识别（T30.4 之前为 false）、照片缩放上限、文字识别语言
export const RECOGNITION = {
  nutritionPhotoEnabled: raw.recognition.nutrition_photo_enabled as boolean,
  foodPhotoEnabled: raw.recognition.food_photo_enabled as boolean,
  imageMaxPx: raw.recognition.image_max_px,
  ocrLanguages: raw.recognition.ocr_languages,
  ocrPageSegMode: raw.recognition.ocr_page_seg_mode as number,
} as const
