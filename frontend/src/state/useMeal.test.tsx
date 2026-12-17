import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { mealItemFromHit, type FoodHit } from '../types/food'
import { useMeal } from './useMeal'

const hit = (id: string): FoodHit => ({
  id, name_en: `Food ${id}`, name_zh: null, category: null, aliases: [], carb_per_100g: 10,
  sugar_alcohol_flag: false, nutrients: {}, score: 95, match: 'substring',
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
