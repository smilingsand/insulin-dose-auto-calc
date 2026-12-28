import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import i18n, { SETTINGS_STORAGE_KEY } from '../i18n'
import type { CalculateResponse } from '../types/food'

// 直接输入碳水（T50，PRD 3.10）。参数是测试数据，不是应用默认值
const response: CalculateResponse = {
  items: [{ carb_per_100g: null, weight_g: null, carb_g: 60 }],
  total_carb_g: 60, meal_part: 6, correction_part: 1, raw_dose: 7, dose: 7, warnings: [],
}

function mockFetch(resp: { ok: boolean; status?: number; body: object }) {
  const fetchMock = vi.fn().mockImplementation(async () => ({ ok: resp.ok, status: resp.status, json: async () => resp.body }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function enterCarb(value: string) {
  await userEvent.click(screen.getByRole('tab', { name: 'Carbs' }))
  await userEvent.type(screen.getByLabelText('Carbohydrate amount'), value)
}
const amountButton = () => screen.getByRole('button', { name: 'Use this amount' })

beforeEach(async () => {
  localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ version: 1, language: 'en', datasetId: 'ausnut2023', icrStrong: 10, icrWeak: 15, isf: 2, targetBg: 6, doseMin: null, doseMax: 20, visibleNutrients: [], showBreakdown: true }),
  )
  await i18n.changeLanguage('en')
  window.history.pushState(null, '', '/')
})
afterEach(() => vi.unstubAllGlobals())

test('carbohydrate → blood glucose → dose, without choosing a food or a weight', async () => {
  const fetchMock = mockFetch({ ok: true, body: response })
  render(<App />)
  expect(screen.getAllByRole('tab').map((el) => el.textContent)).toEqual(['Search', 'Label', 'Photo', 'Carbs'])
  await enterCarb('60')
  await userEvent.click(amountButton())

  expect(screen.queryByLabelText('Weight (edible part only)')).not.toBeInTheDocument()
  expect(screen.getByTestId('total-carb')).toHaveTextContent('60 g')
  expect(screen.getByLabelText('Current blood glucose')).toHaveFocus() // 加入后接着填血糖
  await userEvent.keyboard('8')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))

  expect(JSON.parse(fetchMock.mock.calls[0][1].body).items).toEqual([{ source: 'carb', carb_g: 60 }])
  const result = await screen.findByTestId('result')
  expect(within(result).getByTestId('dose')).toHaveTextContent('7U')
  expect(result).toHaveTextContent('Carbohydrate (entered directly)60 g')
  expect(result).not.toHaveTextContent('÷ 100')
})

test('an amount above 300 g is reported and cannot be used; 0 and 300 can', async () => {
  render(<App />)
  await enterCarb('301')
  expect(screen.getByText(/Value out of range.*300/)).toBeInTheDocument()
  expect(amountButton()).toBeDisabled()
  const input = screen.getByLabelText('Carbohydrate amount')
  for (const ok of ['300', '0']) {
    await userEvent.clear(input)
    expect(amountButton()).toBeDisabled()
    await userEvent.type(input, ok)
    expect(amountButton()).toBeEnabled()
  }
})

test('can be combined with other foods through "+ Add food"', async () => {
  render(<App />)
  await enterCarb('45')
  await userEvent.click(amountButton())
  await userEvent.click(screen.getByRole('button', { name: '+ Add food' }))
  expect(screen.getAllByRole('tab')).toHaveLength(4)
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), '50')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '20')
  expect(screen.getByTestId('meal-item-row')).toHaveTextContent('Carbohydrate entered directly')
  expect(screen.getByTestId('meal-item-row')).toHaveTextContent('Carbohydrate 45 g')
  expect(screen.getByTestId('total-carb')).toHaveTextContent('55 g')
})

test('clearing or exceeding the amount in the card stops it from being counted', async () => {
  render(<App />)
  await enterCarb('45')
  await userEvent.click(amountButton())
  await userEvent.type(screen.getByLabelText('Current blood glucose'), '8')
  expect(screen.getByRole('button', { name: 'Calculate' })).toBeEnabled()

  const amount = screen.getByLabelText('Carbohydrate amount')
  await userEvent.type(amount, '0') // 450
  expect(screen.queryByTestId('total-carb')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Calculate' })).toBeDisabled()
  await userEvent.clear(amount)
  expect(screen.getByText('Enter the amount of carbohydrate.')).toBeInTheDocument()
  await userEvent.type(amount, '50')
  expect(screen.getByTestId('total-carb')).toHaveTextContent('50 g')
})

test('backend range errors name the carbohydrate field', async () => {
  mockFetch({ ok: false, status: 422, body: { error_code: 'VALUE_OUT_OF_RANGE', field: 'items.0.carb_g' } })
  render(<App />)
  await enterCarb('60')
  await userEvent.click(amountButton())
  await userEvent.type(screen.getByLabelText('Current blood glucose'), '8')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Carbohydrate amount: Value out of range.')
})
