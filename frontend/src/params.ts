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

// max 一律含等号；min 是否含等号由 min_inclusive 决定
export function inRange(key: RangeKey, value: number): boolean {
  const { min, min_inclusive, max } = RANGES[key]
  if (!Number.isFinite(value)) return false
  return (min_inclusive ? value >= min : value > min) && value <= max
}
export const SEARCH_DEBOUNCE_MS: number = raw.search.debounce_ms
