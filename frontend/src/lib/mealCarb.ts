import type { MealItem } from '../types/food'
import { mulDecimal } from './decimal'
import { scaleToWeight } from './nutrition'

// 一项食品的碳水（g），仅用于显示核对；剂量计算由后端完成。输入未填时返回 null。
// 按"每份"填写的标签食品：份数 × 每份碳水；其余：重量 × 每100g碳水 ÷ 100。均为十进制精确相乘。
export function itemCarbG(item: MealItem): number | null {
  if (item.source === 'label' && item.perServing) {
    return item.servings === null || item.servings === undefined ? null : mulDecimal(item.servings, item.perServing.carbG)
  }
  return item.weightG === null ? null : scaleToWeight(item.carbPer100g, item.weightG)
}
