import { expect, test } from 'vitest'
import { carbPer100gFromServing, toDecimal } from './labelCarb'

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

test('converts per-serving values to per-100 g', () => {
  expect(carbPer100gFromServing(15, 30)).toBe(50)
  expect(carbPer100gFromServing(22.5, 45)).toBe(50)
  expect(carbPer100gFromServing(28.1, 100)).toBe(28.1) // 每份 100 g 时不变
  expect(carbPer100gFromServing(12, 250)).toBe(4.8)
  expect(carbPer100gFromServing(0, 30)).toBe(0)
})

test('avoids float errors that plain multiplication would introduce', () => {
  // 浮点：0.07 * 100 = 7.000000000000001；0.57 * 100 = 56.99999999999999（向下取整前的碳水会偏小）
  expect(0.07 * 100).not.toBe(7)
  expect(0.57 * 100).not.toBe(57)
  expect(carbPer100gFromServing(0.07, 1)).toBe(7)
  expect(carbPer100gFromServing(0.57, 1)).toBe(57)
  expect(carbPer100gFromServing(0.035, 0.5)).toBe(7)
  expect(carbPer100gFromServing(0.29, 0.29)).toBe(100)
  expect(carbPer100gFromServing(1.1, 1.1)).toBe(100)
  expect(carbPer100gFromServing(5.7, 10)).toBe(57)
  expect(carbPer100gFromServing(0.3, 0.1)).toBe(300)
})

test('repeating decimals round once to the nearest double', () => {
  expect(carbPer100gFromServing(10, 30)).toBe(100 / 3)
  expect(carbPer100gFromServing(20, 30)).toBe(200 / 3)
  expect(carbPer100gFromServing(1, 7)).toBe(100 / 7)
})

test('rejects zero / negative / non-finite inputs', () => {
  expect(carbPer100gFromServing(10, 0)).toBeNull()
  expect(carbPer100gFromServing(-1, 30)).toBeNull()
  expect(carbPer100gFromServing(10, -30)).toBeNull()
  expect(carbPer100gFromServing(Number.NaN, 30)).toBeNull()
})
