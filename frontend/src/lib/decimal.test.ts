import { expect, test } from 'vitest'
import { roundDecimal, sumDecimal, toDecimal } from './decimal'
import { mealCarbG } from './mealCarb'
import { formatFloor, formatFloorApprox, formatNumber } from './format'

test('toDecimal restores the typed decimal exactly', () => {
  expect(toDecimal(0.07)).toEqual({ digits: 7n, scale: 2 })
  expect(toDecimal(30)).toEqual({ digits: 30n, scale: 0 })
  expect(toDecimal(12.5)).toEqual({ digits: 125n, scale: 1 })
  expect(toDecimal(1e-7)).toEqual({ digits: 1n, scale: 7 })
  expect(toDecimal(1e21)).toEqual({ digits: 10n ** 21n, scale: 0 })
  expect(toDecimal(-1)).toBeNull()
  expect(toDecimal(Number.NaN)).toBeNull()
  expect(toDecimal(Infinity)).toBeNull()
})

test('half-up rounding uses the decimal value, not the binary one', () => {
  expect((42.15).toFixed(1)).toBe('42.1') // 浮点陷阱：二进制值略小于 42.15
  expect(roundDecimal(42.15, 1, 'halfUp')).toEqual({ text: '42.2', exact: false })
  expect(roundDecimal(4.215, 2, 'halfUp')).toEqual({ text: '4.22', exact: false })
  expect(roundDecimal(42.14, 1, 'halfUp').text).toBe('42.1')
  expect(roundDecimal(-0.335, 2, 'halfUp').text).toBe('-0.34')
  expect(roundDecimal(60, 1, 'halfUp')).toEqual({ text: '60', exact: true })
  expect(roundDecimal(7.5, 2, 'halfUp')).toEqual({ text: '7.5', exact: true })
  expect(roundDecimal(0.004, 2, 'halfUp')).toEqual({ text: '0', exact: false })
  expect(roundDecimal(-0.004, 2, 'halfUp').text).toBe('0') // 不显示 "-0"
})

test('floor truncation never rounds up', () => {
  expect(formatFloor(5.96, 1)).toBe('5.9') // ARCHITECTURE 4.3 的例子
  expect(formatFloor(5.9, 1)).toBe('5.9')
  expect(formatFloor(4.5, 1)).toBe('4.5')
  expect(formatFloor(5.49, 1)).toBe('5.4')
  expect(formatFloor(0.999999, 1)).toBe('0.9')
  expect(formatFloor(23, 1)).toBe('23')
  expect(formatFloor(-0.5, 1)).toBe('-0.5')
  expect(formatFloor(-0.333333, 2)).toBe('-0.34') // 朝 −∞
  expect(formatFloorApprox(5.996, 2)).toBe('≈5.99')
  expect(formatFloorApprox(5.215, 2)).toBe('≈5.21')
  expect(formatFloorApprox(7, 2)).toBe('7')
})

test('formatNumber marks approximate values', () => {
  expect(formatNumber(100 / 3)).toBe('≈33.33')
  expect(formatNumber(28.1)).toBe('28.1')
  expect(formatNumber(42.15, 1)).toBe('≈42.2')
})

test('sumDecimal adds exactly (T20 carbohydrate total)', () => {
  expect(0.7 + 0.1).not.toBe(0.8) // float 陷阱
  expect(sumDecimal([0.7, 0.1])).toBe(0.8)
  expect(sumDecimal([42.15, 0.785])).toBe(42.935)
  expect(sumDecimal([30])).toBe(30)
  expect(sumDecimal([])).toBe(0)
  expect(sumDecimal([1, Number.NaN])).toBeNull()
})

test('mealCarbG sums each item exactly and is null while any weight is missing', () => {
  const rice = { source: 'label' as const, carbPer100g: 28.1, weightG: 150 }
  const extra = { source: 'label' as const, carbPer100g: 10, weightG: 7.85 }
  expect(mealCarbG([rice, extra])).toBe(42.935)
  expect(mealCarbG([rice, { ...extra, weightG: null }])).toBeNull()
  expect(mealCarbG([])).toBeNull()
  // 按每份：3 份 × 0.1 g + 0.2 g
  const perServing = { source: 'label' as const, carbPer100g: 50, perServing: { weightG: 0.2, carbG: 0.1 }, servings: 3, weightG: 0.6 }
  expect(mealCarbG([perServing, { source: 'label' as const, carbPer100g: 20, weightG: 1 }])).toBe(0.5)
})
