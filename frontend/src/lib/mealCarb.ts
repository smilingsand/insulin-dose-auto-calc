import type { MealItem } from '../types/food'
import { mulDecimal, sumDecimal } from './decimal'
import { scaleToWeight } from './nutrition'

// 一项食品的碳水（g），仅用于显示核对；剂量计算由后端完成。输入未填时返回 null。
// 直接输入的碳水：就是输入值。按"每份"填写的标签食品：份数 × 每份碳水；其余：重量 × 每100g碳水 ÷ 100。均为十进制精确相乘。
export function itemCarbG(item: MealItem): number | null {
  if (item.source === 'carb') return item.carbG
  if (item.source === 'label' && item.perServing) {
    return item.servings === null || item.servings === undefined ? null : mulDecimal(item.servings, item.perServing.carbG)
  }
  return item.weightG === null ? null : scaleToWeight(item.carbPer100g, item.weightG)
}

// 本餐碳水合计（g），仅用于显示；任一项未填时返回 null。每项先精确算出再精确相加，只在显示时舍入一次（PRD 2.1）。
// 剂量计算由后端按 Decimal 合计后完成，不用这里的值。
export function mealCarbG(items: MealItem[]): number | null {
  const carbs = items.map(itemCarbG)
  if (carbs.length === 0 || carbs.some((c) => c === null)) return null
  return sumDecimal(carbs as number[])
}
