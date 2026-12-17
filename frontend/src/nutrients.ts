// 与 scripts/nutrients.py 的 6 个营养字段一致（PRD 3.8）；名称走 i18n key `nutrient.<key>`
export const NUTRIENT_KEYS = ['energy_kj', 'protein_g', 'fat_g', 'carb_g', 'fiber_g', 'sodium_mg'] as const
export type NutrientKey = (typeof NUTRIENT_KEYS)[number]

export function isNutrientKey(value: unknown): value is NutrientKey {
  return (NUTRIENT_KEYS as readonly unknown[]).includes(value)
}
