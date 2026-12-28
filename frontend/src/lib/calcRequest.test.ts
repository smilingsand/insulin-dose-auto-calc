import { expect, test } from 'vitest'
import { initialSettings, type Settings } from '../state/settings'
import type { MealItem } from '../types/food'
import { buildCalculateRequest, isCounted, validateBg, validateCarb, validateWeight } from './calcRequest'

// 测试数据（ARCHITECTURE 4.4 公共设置），不是应用默认值
const settings: Settings = { ...initialSettings(), icrStrong: 10, icrWeak: 15, isf: 2, targetBg: 6, doseMin: null, doseMax: 20 }

const dbItem: MealItem = {
  source: 'database', dataset: 'ausnut2023', foodId: '02A10101', displayName: { nameEn: 'Rice', nameZh: null },
  category: null, carbPer100g: 28.1, sugarAlcohol: false, fiberUnknown: false, nutrients: {}, weightG: 150,
}
const labelItem: MealItem = { source: 'label', name: 'Bar', carbPer100g: 100 / 3, perServing: { weightG: 30, carbG: 10 }, weightG: 60 }

test('blood glucose: range first, then hypoglycaemia (same order as backend)', () => {
  expect(validateBg(null)).toBeNull()
  expect(validateBg(0.9)).toBe('VALUE_OUT_OF_RANGE')
  expect(validateBg(1.0)).toBe('BG_HYPO')
  expect(validateBg(3.9)).toBe('BG_HYPO')
  expect(validateBg(4.0)).toBeNull() // 4.0 本身正常计算
  expect(validateBg(33.3)).toBeNull()
  expect(validateBg(33.4)).toBe('VALUE_OUT_OF_RANGE')
})

test('weight range 1–3000 g', () => {
  expect(validateWeight(null)).toBeNull()
  expect(validateWeight(0.9)).toBe('VALUE_OUT_OF_RANGE')
  expect(validateWeight(1)).toBeNull()
  expect(validateWeight(3000)).toBeNull()
  expect(validateWeight(3000.1)).toBe('VALUE_OUT_OF_RANGE')
})

test('builds a database request with the ICR of the chosen mode; carb value is not sent', () => {
  expect(buildCalculateRequest([dbItem], 8, 'strong', settings, true)).toEqual({
    items: [{ source: 'database', dataset: 'ausnut2023', food_id: '02A10101', weight_g: 150 }],
    bg_mmol: 8, icr: 10, isf: 2, target_bg: 6, dose_min: null, dose_max: 20,
  })
  expect(buildCalculateRequest([dbItem], 8, 'weak', settings, true)?.icr).toBe(15)
})

test('builds a label request with the unrounded carb per 100 g', () => {
  expect(buildCalculateRequest([labelItem], 4, 'strong', settings, true)?.items).toEqual([
    { source: 'label', carb_per_100g: 100 / 3, weight_g: 60, name: 'Bar' },
  ])
})

test('returns null when anything is missing or invalid (no default medical parameters)', () => {
  expect(buildCalculateRequest([dbItem], 8, 'strong', initialSettings(), false)).toBeNull()
  expect(buildCalculateRequest([dbItem], 8, 'strong', settings, false)).toBeNull()
  expect(buildCalculateRequest([], 8, 'strong', settings, true)).toBeNull()
  expect(buildCalculateRequest([{ ...dbItem, weightG: null }], 8, 'strong', settings, true)).toBeNull()
  expect(buildCalculateRequest([{ ...dbItem, weightG: 3001 }], 8, 'strong', settings, true)).toBeNull()
  expect(buildCalculateRequest([dbItem], null, 'strong', settings, true)).toBeNull()
  expect(buildCalculateRequest([dbItem], 3.9, 'strong', settings, true)).toBeNull()
  expect(buildCalculateRequest([dbItem], 34, 'strong', settings, true)).toBeNull()
})

test('direct carbohydrate (T50): 0–110 g per entry, sent as grams without a weight', () => {
  expect(validateCarb(null)).toBeNull()
  expect(validateCarb(-0.1)).toBe('VALUE_OUT_OF_RANGE')
  expect(validateCarb(0)).toBeNull()
  expect(validateCarb(110)).toBeNull()
  expect(validateCarb(110.1)).toBe('VALUE_OUT_OF_RANGE')
  expect([null, 0, 45, 111].map((carbG) => isCounted({ source: 'carb', carbG }))).toEqual([false, true, true, false])
  expect(buildCalculateRequest([dbItem, { source: 'carb', carbG: 45.5 }], 8, 'strong', settings, true)?.items[1]).toEqual({
    source: 'carb', carb_g: 45.5,
  })
  expect(buildCalculateRequest([{ source: 'carb', carbG: 111 }], 8, 'strong', settings, true)).toBeNull()
})
