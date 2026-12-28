// 计算页输入校验 + 构建 POST /api/calculate 请求（纯函数）。范围和低血糖阈值来自 params.json，与后端一致：
// 血糖先查合法范围（< 1.0 为 VALUE_OUT_OF_RANGE），再查低血糖（< 4.0 为 BG_HYPO，4.0 本身正常计算）。
import { BG_HYPO_BELOW, inRange } from '../params'
import type { Settings } from '../state/settings'
import type { CalculateItemRequest, CalculateRequest, IcrMode, MealItem } from '../types/food'

export type BgError = 'VALUE_OUT_OF_RANGE' | 'BG_HYPO'
export type WeightError = 'VALUE_OUT_OF_RANGE'

export function validateBg(bg: number | null): BgError | null {
  if (bg === null) return null
  if (!inRange('bg_mmol', bg)) return 'VALUE_OUT_OF_RANGE'
  if (bg < BG_HYPO_BELOW) return 'BG_HYPO'
  return null
}

export function validateWeight(weightG: number | null): WeightError | null {
  if (weightG === null) return null
  return inRange('weight_g', weightG) ? null : 'VALUE_OUT_OF_RANGE'
}

// 直接输入的碳水：范围按每一项校验，不限制整餐合计（PRD 2.4）
export function validateCarb(carbG: number | null): 'VALUE_OUT_OF_RANGE' | null {
  if (carbG === null) return null
  return inRange('carb_g', carbG) ? null : 'VALUE_OUT_OF_RANGE'
}

// 重量（或直接输入的碳水）已填且在允许范围内的食品才计入碳水合计和计算；没填好的不计入（2026-12-20 用户决定）
export function isCounted(item: MealItem): boolean {
  if (item.source === 'carb') return item.carbG !== null && validateCarb(item.carbG) === null
  return item.weightG !== null && validateWeight(item.weightG) === null
}

export function icrFor(settings: Settings, mode: IcrMode): number | null {
  return mode === 'strong' ? settings.icrStrong : settings.icrWeak
}

// 没填好（未计入）的项返回 null
function itemRequest(item: MealItem): CalculateItemRequest | null {
  if (!isCounted(item)) return null
  if (item.source === 'carb') return item.carbG === null ? null : { source: 'carb', carb_g: item.carbG }
  const { weightG } = item
  if (weightG === null) return null
  if (item.source === 'database') {
    // 后端按 food_id 查碳水，不信任前端的碳水值，所以这里不传
    return { source: 'database', dataset: item.dataset, food_id: item.foodId, weight_g: weightG }
  }
  return {
    source: 'label',
    carb_per_100g: item.carbPer100g,
    weight_g: weightG,
    ...(item.name ? { name: item.name } : {}),
  }
}

// 输入不完整或不合法时返回 null（计算按钮不可用）。settingsComplete 来自 useSettings().isComplete。
export function buildCalculateRequest(
  items: MealItem[],
  bg: number | null,
  icrMode: IcrMode,
  settings: Settings,
  settingsComplete: boolean,
): CalculateRequest | null {
  if (!settingsComplete || items.length === 0) return null
  const icr = icrFor(settings, icrMode)
  const { isf, targetBg } = settings
  if (icr === null || isf === null || targetBg === null) return null
  if (bg === null || validateBg(bg) !== null) return null
  const itemReqs: CalculateItemRequest[] = []
  for (const item of items) {
    const itemReq = itemRequest(item)
    if (itemReq === null) return null
    itemReqs.push(itemReq)
  }
  return {
    items: itemReqs,
    bg_mmol: bg,
    icr,
    isf,
    target_bg: targetBg,
    dose_min: settings.doseMin,
    dose_max: settings.doseMax,
  }
}
