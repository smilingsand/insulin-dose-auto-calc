import type { NutrientKey } from '../nutrients'

export type Nutrients = Partial<Record<NutrientKey, number | null>>

export interface FoodNames {
  nameEn: string | null
  nameZh: string | null
}

// /api/foods/search 返回的一项（ARCHITECTURE 4.5）
export interface FoodHit {
  id: string
  name_en: string | null
  name_zh: string | null
  category: string | null
  aliases: string[]
  carb_per_100g: number
  sugar_alcohol_flag: boolean
  nutrients: Nutrients
  score: number
  match: 'substring' | 'fuzzy'
}

export interface SearchResponse {
  items: FoodHit[]
  match_count: number
  warnings: string[]
}

// 三种输入方式最终都产出 MealItem（ARCHITECTURE 5.2）；数据库项额外带展示用字段
export type MealItem =
  | {
      source: 'database'
      dataset: string
      foodId: string
      displayName: FoodNames
      category: string | null
      carbPer100g: number
      sugarAlcohol: boolean
      nutrients: Nutrients
      weightG: number | null
    }
  | {
      source: 'label'
      name?: string
      carbPer100g: number
      // 按"每份"填写时保留原始数值，只用于展示（让用户核对换算）；计算只用 carbPer100g
      perServing?: { weightG: number; carbG: number }
      weightG: number | null
    }

export function mealItemFromHit(dataset: string, hit: FoodHit): MealItem {
  return {
    source: 'database',
    dataset,
    foodId: hit.id,
    displayName: { nameEn: hit.name_en, nameZh: hit.name_zh },
    category: hit.category,
    carbPer100g: hit.carb_per_100g,
    sugarAlcohol: hit.sugar_alcohol_flag,
    nutrients: hit.nutrients,
    weightG: null,
  }
}
