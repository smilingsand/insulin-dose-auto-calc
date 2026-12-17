// 营养信息的折算与显示格式（PRD 3.8）。只用于展示，不参与剂量计算。
import type { NutrientKey } from '../nutrients'
import type { Nutrients } from '../types/food'
import { toDecimal } from './decimal'
import { formatNumber } from './format'

// 热量换算常数：1 kcal = 4.184 kJ（物理常数，不是可调阈值）
export const KJ_PER_KCAL = 4.184

// 各营养字段的单位（i18n key）和显示的小数位数
export const NUTRIENT_UNIT_KEY: Record<NutrientKey, string> = {
  energy_kj: 'unit.kj',
  protein_g: 'unit.g',
  fat_g: 'unit.g',
  carb_g: 'unit.g',
  fiber_g: 'unit.g',
  sodium_mg: 'unit.mg',
}

const FRACTION_DIGITS: Record<NutrientKey, number> = {
  energy_kj: 0,
  protein_g: 1,
  fat_g: 1,
  carb_g: 1,
  fiber_g: 1,
  sodium_mg: 1,
}

// 每 100 g 的值 → 按重量折算。按十进制精确相乘（2.7 × 150 ÷ 100 = 4.05），不经过浮点乘法。
export function scaleToWeight(per100g: number, weightG: number): number | null {
  const a = toDecimal(per100g)
  const b = toDecimal(weightG)
  if (!a || !b) return null
  return Number(`${a.digits * b.digits}e-${a.scale + b.scale + 2}`)
}

export interface NutrientCell {
  value: string // 已格式化，舍入过的加 "≈"
  kcal: string | null // 只有能量有：kJ 折算出的 kcal（总是近似值）
}

export function formatNutrient(key: NutrientKey, value: number | null | undefined): NutrientCell | null {
  if (value === null || value === undefined) return null // 缺失显示"无数据"，不当 0
  return {
    value: formatNumber(value, FRACTION_DIGITS[key]),
    kcal: key === 'energy_kj' ? formatNumber(value / KJ_PER_KCAL, 0) : null,
  }
}

export interface NutrientRow {
  key: NutrientKey
  per100g: NutrientCell | null
  scaled: NutrientCell | null // 没有输入重量时不显示该列，见 NutritionTable
}

export function nutrientRows(nutrients: Nutrients, keys: NutrientKey[], weightG: number | null): NutrientRow[] {
  return keys.map((key) => {
    const v = nutrients[key]
    const scaledValue = v === null || v === undefined || weightG === null ? null : scaleToWeight(v, weightG)
    return { key, per100g: formatNutrient(key, v), scaled: formatNutrient(key, scaledValue) }
  })
}
