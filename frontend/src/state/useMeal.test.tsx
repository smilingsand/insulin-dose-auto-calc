import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { mealItemFromHit, type FoodHit } from '../types/food'
import { useMeal } from './useMeal'

const hit = (id: string): FoodHit => ({
  id, name_en: `Food ${id}`, name_zh: null, category: null, aliases: [], carb_per_100g: 10,
  sugar_alcohol_flag: false, fiber_unknown_flag: false, nutrients: {}, score: 95, match: 'substring',
})

test('selecting a food replaces the previous one (Phase 1: single item)', () => {
  const { result } = renderHook(() => useMeal('ausnut2023'))
  act(() => result.current.selectItem(mealItemFromHit('ausnut2023', hit('a'))))
  act(() => result.current.selectItem(mealItemFromHit('ausnut2023', hit('b'))))
  expect(result.current.items).toHaveLength(1)
  expect(result.current.items[0]).toMatchObject({ foodId: 'b' })
  act(() => result.current.clearItems())
  expect(result.current.items).toEqual([])
})

test('switching the food table clears the selected food', () => {
  const { result, rerender } = renderHook(({ ds }) => useMeal(ds), { initialProps: { ds: 'ausnut2023' } })
  act(() => result.current.selectItem(mealItemFromHit('ausnut2023', hit('a'))))
  expect(result.current.items).toHaveLength(1)
  rerender({ ds: 'cn_food' })
  expect(result.current.items).toEqual([])
})

test('weight belongs to the item; blood glucose and ICR mode survive a food-table switch', () => {
  const { result, rerender } = renderHook(({ ds }) => useMeal(ds), { initialProps: { ds: 'ausnut2023' } })
  expect(result.current.icrMode).toBe('strong') // PRD 3.1 默认"强"
  expect(result.current.bg).toBeNull()
  act(() => result.current.selectItem(mealItemFromHit('ausnut2023', hit('a'))))
  act(() => result.current.setItemWeight(0, 150))
  act(() => result.current.setBg(8))
  act(() => result.current.setIcrMode('weak'))
  expect(result.current.items[0].weightG).toBe(150)
  const sel = result.current.selection
  act(() => result.current.selectItem(mealItemFromHit('ausnut2023', hit('b'))))
  expect(result.current.items[0].weightG).toBeNull()
  expect(result.current.selection).toBe(sel + 1)
  rerender({ ds: 'cn_food' })
  expect(result.current.items).toEqual([])
  expect(result.current.bg).toBe(8)
  expect(result.current.icrMode).toBe('weak')
})

test('servings: weight = servings × serving size (exact), carbohydrate = servings × carbohydrate per serving', () => {
  const { result } = renderHook(() => useMeal('ausnut2023'))
  act(() =>
    result.current.selectItem({ source: 'label', carbPer100g: 57, perServing: { weightG: 0.07, carbG: 0.04 }, weightG: null }),
  )
  act(() => result.current.setItemServings(0, 3))
  expect(result.current.items[0]).toMatchObject({ servings: 3, weightG: 0.21 }) // 浮点下 3 × 0.07 = 0.21000000000000002
  act(() => result.current.setItemServings(0, null))
  expect(result.current.items[0]).toMatchObject({ servings: null, weightG: null })
})

test('servings are ignored for items that are not filled in per serving', () => {
  const { result } = renderHook(() => useMeal('ausnut2023'))
  act(() => result.current.selectItem({ source: 'label', carbPer100g: 50, weightG: null }))
  act(() => result.current.setItemServings(0, 2))
  expect(result.current.items[0]).toEqual({ source: 'label', carbPer100g: 50, weightG: null })
})
