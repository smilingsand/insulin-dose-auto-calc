import { expect, test } from 'vitest'
import { formatNutrient, nutrientRows, scaleToWeight } from './nutrition'

test('scaleToWeight is exact in decimal, not float', () => {
  expect(scaleToWeight(2.7, 150)).toBe(4.05) // 浮点乘法 2.7*150/100 得 4.050000000000001
  expect(scaleToWeight(0.57, 100)).toBe(0.57)
  expect(scaleToWeight(512, 150)).toBe(768)
  expect(scaleToWeight(0, 80)).toBe(0)
  expect(scaleToWeight(28.1, 0.5)).toBe(0.1405)
  expect(scaleToWeight(-1, 100)).toBeNull()
  expect(scaleToWeight(1, Number.NaN)).toBeNull()
})

test('formatNutrient: digits, ≈ on rounding, kcal for energy, missing is null (not 0)', () => {
  expect(formatNutrient('protein_g', 2.7)).toEqual({ value: '2.7', kcal: null })
  expect(formatNutrient('protein_g', 4.05)).toEqual({ value: '≈4.1', kcal: null })
  expect(formatNutrient('sodium_mg', 0)).toEqual({ value: '0', kcal: null })
  expect(formatNutrient('energy_kj', 0)).toEqual({ value: '0', kcal: '0' })
  expect(formatNutrient('energy_kj', 418.4)).toEqual({ value: '≈418', kcal: '≈100' })
  expect(formatNutrient('energy_kj', 512)).toEqual({ value: '512', kcal: '≈122' })
  expect(formatNutrient('fiber_g', null)).toBeNull()
  expect(formatNutrient('fiber_g', undefined)).toBeNull()
})

test('nutrientRows: per 100 g and scaled by weight; missing stays missing', () => {
  const rows = nutrientRows({ protein_g: 2.7, fiber_g: null, fat_g: 0.3 }, ['protein_g', 'fiber_g', 'sodium_mg'], 150)
  expect(rows[0]).toEqual({ key: 'protein_g', per100g: { value: '2.7', kcal: null }, scaled: { value: '≈4.1', kcal: null } })
  expect(rows[1]).toEqual({ key: 'fiber_g', per100g: null, scaled: null })
  expect(rows[2]).toEqual({ key: 'sodium_mg', per100g: null, scaled: null }) // 数据里没有这个 key
})

test('nutrientRows without weight has no scaled values', () => {
  const rows = nutrientRows({ protein_g: 2.7 }, ['protein_g'], null)
  expect(rows[0].per100g).toEqual({ value: '2.7', kcal: null })
  expect(rows[0].scaled).toBeNull()
})
