import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { MAX_ITEMS } from '../params'
import { mealItemFromHit, type FoodHit } from '../types/food'
import { useMeal } from './useMeal'

const hit = (id: string): FoodHit => ({
  id, name_en: `Food ${id}`, name_zh: null, category: null, aliases: [], carb_per_100g: 10,
  sugar_alcohol_flag: false, fiber_unknown_flag: false, nutrients: {}, score: 95, match: 'substring',
})
const food = (id: string) => mealItemFromHit('ausnut2023', hit(id))

test('adding foods appends them (T20: multi-food) and expands the newest one', () => {
  const { result } = renderHook(() => useMeal('ausnut2023'))
  let a: number | null = null
  let b: number | null = null
  act(() => { a = result.current.addItem(food('a')) })
  act(() => { b = result.current.addItem(food('b')) })
  expect(result.current.items.map((it) => it.source === 'database' && it.foodId)).toEqual(['a', 'b'])
  expect(a).not.toBe(b)
  expect(result.current.expandedUid).toBe(b)
  act(() => result.current.expandItem(a!))
  expect(result.current.expandedUid).toBe(a)
  act(() => result.current.clearItems())
  expect(result.current.items).toEqual([])
  expect(result.current.expandedUid).toBeNull()
})

test('the same food can be added twice, each with its own weight', () => {
  const { result } = renderHook(() => useMeal('ausnut2023'))
  act(() => { result.current.addItem(food('a')) })
  act(() => { result.current.addItem(food('a')) })
  const [first, second] = result.current.items
  act(() => result.current.setItemWeight(first.uid, 100))
  act(() => result.current.setItemWeight(second.uid, 50))
  expect(result.current.items.map((it) => it.source !== 'carb' && it.weightG)).toEqual([100, 50])
})

test('removing the expanded food expands the last remaining one', () => {
  const { result } = renderHook(() => useMeal('ausnut2023'))
  act(() => { result.current.addItem(food('a')) })
  act(() => { result.current.addItem(food('b')) })
  act(() => { result.current.addItem(food('c')) })
  const [a, b, c] = result.current.items
  act(() => result.current.expandItem(b.uid))
  act(() => result.current.removeItem(a.uid)) // 删的不是展开的那张：展开不变
  expect(result.current.expandedUid).toBe(b.uid)
  act(() => result.current.removeItem(b.uid))
  expect(result.current.items.map((it) => it.uid)).toEqual([c.uid])
  expect(result.current.expandedUid).toBe(c.uid)
  act(() => result.current.removeItem(c.uid))
  expect(result.current.expandedUid).toBeNull()
})

test(`at most MAX_ITEMS (${MAX_ITEMS}) foods per meal`, () => {
  const { result } = renderHook(() => useMeal('ausnut2023'))
  for (let i = 0; i < MAX_ITEMS; i++) act(() => { result.current.addItem(food(String(i))) })
  expect(result.current.isFull).toBe(true)
  let extra: number | null = 0
  act(() => { extra = result.current.addItem(food('x')) })
  expect(extra).toBeNull()
  expect(result.current.items).toHaveLength(MAX_ITEMS)
})

test('switching the food table clears the whole meal; blood glucose and ICR mode survive', () => {
  const { result, rerender } = renderHook(({ ds }) => useMeal(ds), { initialProps: { ds: 'ausnut2023' } })
  expect(result.current.icrMode).toBe('strong') // PRD 3.1 默认"强"
  expect(result.current.bg).toBeNull()
  act(() => { result.current.addItem(food('a')) })
  act(() => { result.current.addItem(food('b')) })
  act(() => result.current.setBg(8))
  act(() => result.current.setIcrMode('weak'))
  rerender({ ds: 'cn_food' })
  expect(result.current.items).toEqual([])
  expect(result.current.bg).toBe(8)
  expect(result.current.icrMode).toBe('weak')
})

test('servings: weight = servings × serving size (exact), carbohydrate = servings × carbohydrate per serving', () => {
  const { result } = renderHook(() => useMeal('ausnut2023'))
  act(() => {
    result.current.addItem({ source: 'label', carbPer100g: 57, perServing: { weightG: 0.07, carbG: 0.04 }, weightG: null })
  })
  const uid = result.current.items[0].uid
  act(() => result.current.setItemServings(uid, 3))
  expect(result.current.items[0]).toMatchObject({ servings: 3, weightG: 0.21 }) // 浮点下 3 × 0.07 = 0.21000000000000002
  act(() => result.current.setItemServings(uid, null))
  expect(result.current.items[0]).toMatchObject({ servings: null, weightG: null })
})

test('servings are ignored for items that are not filled in per serving', () => {
  const { result } = renderHook(() => useMeal('ausnut2023'))
  act(() => { result.current.addItem({ source: 'label', carbPer100g: 50, weightG: null }) })
  const uid = result.current.items[0].uid
  act(() => result.current.setItemServings(uid, 2))
  expect(result.current.items[0]).toEqual({ source: 'label', carbPer100g: 50, weightG: null, uid })
})
