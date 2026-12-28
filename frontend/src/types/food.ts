import type { NutrientKey } from '../nutrients'
import type { LabelDraftOrigin } from './recognition'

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
  fiber_unknown_flag: boolean
  nutrients: Nutrients
  score: number
  match: 'substring' | 'fuzzy'
}

export interface SearchResponse {
  items: FoodHit[]
  match_count: number
  warnings: string[]
}

// 四种输入方式最终都产出 MealItem（ARCHITECTURE 5.2）；数据库项额外带展示用字段
export type MealItem =
  | {
      source: 'database'
      dataset: string
      foodId: string
      displayName: FoodNames
      category: string | null
      carbPer100g: number
      sugarAlcohol: boolean
      fiberUnknown: boolean
      nutrients: Nutrients
      weightG: number | null
    }
  | {
      source: 'label'
      name?: string
      carbPer100g: number
      // 按"每份"填写时保留原始数值，只用于展示（让用户核对换算）；计算只用 carbPer100g
      perServing?: { weightG: number; carbG: number }
      // 按"每份"填写时，用户输入的是份数；重量 weightG = 份数 × 每份重量（由 useMeal 精确算出）
      servings?: number | null
      // 由扫条码 / 拍营养表预填后加入的（T30），只用于显示来源，不发给后端
      origin?: LabelDraftOrigin
      weightG: number | null
    }
  // 直接输入碳水（PRD 3.10）：没有食品和重量，只有克数
  | { source: 'carb'; carbG: number | null }

export function mealItemFromHit(dataset: string, hit: FoodHit): MealItem {
  return {
    source: 'database',
    dataset,
    foodId: hit.id,
    displayName: { nameEn: hit.name_en, nameZh: hit.name_zh },
    category: hit.category,
    carbPer100g: hit.carb_per_100g,
    sugarAlcohol: hit.sugar_alcohol_flag,
    fiberUnknown: hit.fiber_unknown_flag,
    nutrients: hit.nutrients,
    weightG: null,
  }
}

// 强/弱：决定用设置里的 ICR(强) 还是 ICR(弱)（PRD 2.2）；后端不关心强/弱，只收 icr 数值
export type IcrMode = 'strong' | 'weak'

// POST /api/calculate（ARCHITECTURE 4.5）
export type CalculateItemRequest =
  | { source: 'database'; dataset: string; food_id: string; weight_g: number }
  | { source: 'label'; carb_per_100g: number; weight_g: number; name?: string }
  | { source: 'carb'; carb_g: number }

export interface CalculateRequest {
  items: CalculateItemRequest[]
  bg_mmol: number
  icr: number
  isf: number
  target_bg: number
  dose_min: number | null
  dose_max: number | null
}

export interface CalculateResponse {
  items: { carb_per_100g: number | null; weight_g: number | null; carb_g: number }[] // 直接输入碳水的项前两个为 null
  total_carb_g: number
  meal_part: number
  correction_part: number
  raw_dose: number
  dose: number
  warnings: string[]
}
