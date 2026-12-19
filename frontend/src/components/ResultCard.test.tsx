import { render, screen, within } from '@testing-library/react'
import { beforeEach, expect, test } from 'vitest'
import i18n from '../i18n'
import type { CalculateRequest, CalculateResponse } from '../types/food'
import ResultCard from './ResultCard'

const request: CalculateRequest = {
  items: [{ source: 'database', dataset: 'ausnut2023', food_id: '02A10101', weight_g: 150 }],
  bg_mmol: 8, icr: 10, isf: 2, target_bg: 6, dose_min: 3, dose_max: 20,
}
// ARCHITECTURE 4.5 的响应示例
const response: CalculateResponse = {
  items: [{ carb_per_100g: 28.1, weight_g: 150, carb_g: 42.15 }],
  total_carb_g: 42.15, meal_part: 4.215, correction_part: 1, raw_dose: 5.215, dose: 5, warnings: [],
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

test('breakdown is hidden by default; the dose and disclaimer are always shown', () => {
  render(<ResultCard request={request} response={response} icrMode="strong" />)
  const card = screen.getByTestId('result')
  expect(within(card).getByTestId('dose')).toHaveTextContent('5U')
  expect(card).not.toHaveTextContent('How it was calculated')
  expect(card).not.toHaveTextContent('÷')
  expect(card).toHaveTextContent('does not replace your doctor')
})

test('rounded-down hint sits next to the dose number, not in the warning list', () => {
  render(<ResultCard request={request} response={{ ...response, raw_dose: 5.9, warnings: ['DOSE_ROUNDED_DOWN', 'DOSE_BELOW_MIN'] }} icrMode="strong" />)
  const card = screen.getByTestId('result')
  const note = within(card).getByTestId('dose-note')
  expect(note).toHaveTextContent('Before rounding the dose was 5.9 U. It has been rounded down to 5 U')
  expect(note.parentElement).toContainElement(within(card).getByTestId('dose')) // 同一行
  const items = within(within(card).getByRole('list', { name: 'Warnings' })).getAllByRole('listitem')
  expect(items).toHaveLength(1) // 只剩下限警告
  expect(items[0]).toHaveTextContent('below your lower limit')
})

test('breakdown: carb 1 decimal, parts 2 decimals, total truncated', () => {
  render(<ResultCard request={request} response={response} icrMode="strong" showBreakdown />)
  const card = screen.getByTestId('result')
  expect(card).toHaveTextContent('150 g × 28.1 g ÷ 100 = ≈42.2 g')
  expect(card).toHaveTextContent('≈42.2 g ÷ 10 g/U = ≈4.22 U')
  expect(card).toHaveTextContent('(8 − 6) mmol/L ÷ 2 mmol/L/U = 1 U')
  expect(card).toHaveTextContent('≈5.21 U')
  expect(within(card).getByTestId('dose')).toHaveTextContent('5U')
})

test('raw dose is truncated, never rounded up to the next integer', () => {
  render(
    <ResultCard
      request={request}
      response={{ ...response, meal_part: 4.996, raw_dose: 5.996, warnings: ['DOSE_ROUNDED_DOWN'] }}
      icrMode="strong"
      showBreakdown
    />,
  )
  const card = screen.getByTestId('result')
  expect(card).toHaveTextContent('Before rounding the dose was 5.9 U. It has been rounded down to 5 U')
  expect(card).toHaveTextContent('≈5.99 U')
  expect(card).not.toHaveTextContent('6.0')
})

test('clamped to zero, below minimum, sugar alcohol and unknown codes', () => {
  render(
    <ResultCard
      request={request}
      response={{ ...response, correction_part: -1.5, raw_dose: -0.5, dose: 0, warnings: ['DOSE_CLAMPED_TO_ZERO', 'DOSE_BELOW_MIN', 'CARB_SUGAR_ALCOHOL', 'NEW_CODE'] }}
      icrMode="weak"
    />,
  )
  const items = within(screen.getByRole('list', { name: 'Warnings' })).getAllByRole('listitem')
  expect(items.map((li) => li.textContent)).toEqual([
    'The total before rounding is negative (-0.5 U), so the dose is set to 0 U.',
    'The dose (0 U) is below your lower limit of 3 U. Please consult your doctor. The dose has not been changed.',
    'This food contains sugar alcohols, so its carbohydrate may be underestimated.',
    'Warning: NEW_CODE',
  ])
})

test('Chinese text: disclaimer and rounded-down hint', async () => {
  await i18n.changeLanguage('zh')
  render(<ResultCard request={request} response={{ ...response, raw_dose: 5.9, warnings: ['DOSE_ROUNDED_DOWN'] }} icrMode="strong" showBreakdown />)
  const card = screen.getByTestId('result')
  expect(card).toHaveTextContent('仅为辅助计算，不替代医嘱。')
  expect(card).toHaveTextContent('取整前为 5.9 U，已按规则向下取整为 5 U。')
  expect(card).toHaveTextContent('ICR（强）')
})

test('T20: multi-food breakdown lists each food and the total; data warnings name the foods once', () => {
  const items = [
    { source: 'database' as const, dataset: 'ausnut2023', foodId: 'a', displayName: { nameEn: 'Celery, raw', nameZh: null }, category: null,
      carbPer100g: 1.8, sugarAlcohol: true, fiberUnknown: false, nutrients: {}, weightG: 100 },
    { source: 'database' as const, dataset: 'ausnut2023', foodId: 'a', displayName: { nameEn: 'Celery, raw', nameZh: null }, category: null,
      carbPer100g: 1.8, sugarAlcohol: true, fiberUnknown: false, nutrients: {}, weightG: 50 },
    { source: 'label' as const, carbPer100g: 50, weightG: 20 },
  ]
  const multi: CalculateResponse = {
    items: [
      { carb_per_100g: 1.8, weight_g: 100, carb_g: 1.8 },
      { carb_per_100g: 1.8, weight_g: 50, carb_g: 0.9 },
      { carb_per_100g: 50, weight_g: 20, carb_g: 10 },
    ],
    total_carb_g: 12.7, meal_part: 1.27, correction_part: 1, raw_dose: 2.27, dose: 2, warnings: ['CARB_SUGAR_ALCOHOL'],
  }
  render(<ResultCard request={request} response={multi} icrMode="strong" items={items} showBreakdown />)
  const card = screen.getByTestId('result')
  expect(card).toHaveTextContent('Carbohydrate of food 1 (Celery, raw)100 g × 1.8 g ÷ 100 = 1.8 g')
  expect(card).toHaveTextContent('Carbohydrate of food 3 (Food from package label)20 g × 50 g ÷ 100 = 10 g')
  expect(card).toHaveTextContent('Total carbohydrate12.7 g')
  const warning = within(within(card).getByRole('list', { name: 'Warnings' })).getByRole('listitem')
  expect(warning).toHaveTextContent('may be underestimated. (Foods: Celery, raw)') // 同名只列一次
})

test('single food: data warning has no food list', () => {
  render(<ResultCard request={request} response={{ ...response, warnings: ['CARB_SUGAR_ALCOHOL'] }} icrMode="strong" showBreakdown />)
  const card = screen.getByTestId('result')
  expect(card).not.toHaveTextContent('Foods:')
  expect(card).not.toHaveTextContent('Total carbohydrate')
})
