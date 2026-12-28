import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import i18n, { SETTINGS_STORAGE_KEY } from '../i18n'
import type { CalculateResponse } from '../types/food'

// 测试数据（ARCHITECTURE 4.4 公共设置 + 上限 20），不是应用默认值
function saveSettings(extra: object = {}) {
  localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ version: 1, language: 'en', datasetId: 'ausnut2023', icrStrong: 10, icrWeak: 15, isf: 2, targetBg: 6, doseMin: null, doseMax: 20, visibleNutrients: [], ...extra }),
  )
}

function mockCalculate(resp: CalculateResponse | { status: number; body: object }) {
  const fetchMock = vi.fn().mockImplementation(async () =>
    'status' in resp
      ? { ok: false, status: resp.status, json: async () => resp.body }
      : { ok: true, json: async () => resp },
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const resp = (over: Partial<CalculateResponse>): CalculateResponse => ({
  items: [{ carb_per_100g: 100, weight_g: 60, carb_g: 60 }],
  total_carb_g: 60, meal_part: 6, correction_part: 1, raw_dose: 7, dose: 7, warnings: [], ...over,
})

// 用 Label 标签填每100g碳水，再填重量和血糖
async function fillMeal(per100: string, weight: string, bg: string) {
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), per100)
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), weight)
  await userEvent.type(screen.getByLabelText('Current blood glucose'), bg)
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  window.history.pushState(null, '', '/')
})
afterEach(() => vi.unstubAllGlobals())

test('case #1: full flow sends the right request and shows dose, breakdown and disclaimer', async () => {
  saveSettings({ showBreakdown: true })
  const fetchMock = mockCalculate(resp({}))
  render(<App />)
  await fillMeal('100', '60', '8.0')
  expect(screen.getByRole('combobox', { name: 'ICR' })).toHaveDisplayValue('Strong 10') // 默认"强"
  expect(screen.getByTestId('carb-computed')).toHaveTextContent('60') // 60 g × 100 g ÷ 100
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))

  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('/api/calculate')
  expect(JSON.parse(init.body)).toEqual({
    items: [{ source: 'label', carb_per_100g: 100, weight_g: 60 }],
    bg_mmol: 8, icr: 10, isf: 2, target_bg: 6, dose_min: null, dose_max: 20,
  })
  const result = await screen.findByTestId('result')
  expect(within(result).getByTestId('dose')).toHaveTextContent('7U')
  expect(result).toHaveTextContent('60 g × 100 g ÷ 100 = 60 g')
  expect(result).toHaveTextContent('60 g ÷ 10 g/U = 6 U')
  expect(result).toHaveTextContent('(8 − 6) mmol/L ÷ 2 mmol/L/U = 1 U')
  expect(result).toHaveTextContent('ICR (Strong)')
  expect(result).toHaveTextContent('does not replace your doctor')
  expect(within(result).queryByRole('list')).not.toBeInTheDocument() // 无警告
})

test('weak mode sends ICR(weak)', async () => {
  saveSettings({ showBreakdown: true })
  const fetchMock = mockCalculate(resp({ meal_part: 4, raw_dose: 5, dose: 5 }))
  render(<App />)
  await fillMeal('100', '60', '8')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'ICR' }), 'Weak 15')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).icr).toBe(15)
  expect(await screen.findByTestId('result')).toHaveTextContent('ICR (Weak)')
})

test('case #7: above the upper limit only warns, dose is shown unchanged', async () => {
  saveSettings()
  mockCalculate(resp({
    items: [{ carb_per_100g: 100, weight_g: 200, carb_g: 200 }],
    total_carb_g: 200, meal_part: 20, correction_part: 3, raw_dose: 23, dose: 23, warnings: ['DOSE_ABOVE_MAX'],
  }))
  render(<App />)
  await fillMeal('100', '200', '12')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  const result = await screen.findByTestId('result')
  expect(within(result).getByTestId('dose')).toHaveTextContent('23U')
  expect(result).toHaveTextContent('The dose (23 U) is above your upper limit of 20 U. Please consult your doctor.')
})

test('case #9: rounded-down hint shows the truncated raw value', async () => {
  saveSettings()
  mockCalculate(resp({
    items: [{ carb_per_100g: 59, weight_g: 100, carb_g: 59 }],
    total_carb_g: 59, meal_part: 5.9, correction_part: 0, raw_dose: 5.9, dose: 5, warnings: ['DOSE_ROUNDED_DOWN'],
  }))
  render(<App />)
  await fillMeal('59', '100', '6')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  const result = await screen.findByTestId('result')
  expect(within(result).getByTestId('dose')).toHaveTextContent('5U')
  expect(within(result).getByTestId('dose-note')).toHaveTextContent('Before rounding the dose was 5.9 U. It has been rounded down to 5 U')
  expect(result).not.toHaveTextContent('How it was calculated') // 设置里默认不显示算式拆解
  expect(result).toHaveTextContent('does not replace your doctor')
})

test('blood glucose below 4.0 blocks calculation with a red alert; 4.0 is allowed', async () => {
  saveSettings()
  const fetchMock = mockCalculate(resp({}))
  render(<App />)
  await fillMeal('100', '60', '3.9')
  expect(screen.getByRole('alert')).toHaveTextContent('below 4.0 mmol/L. Treat low blood glucose first')
  expect(screen.getByRole('button', { name: 'Calculate' })).toBeDisabled()
  expect(screen.getByLabelText('Current blood glucose')).toHaveAttribute('aria-invalid', 'true')

  const bg = screen.getByLabelText('Current blood glucose')
  await userEvent.clear(bg)
  await userEvent.type(bg, '4.0')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Calculate' })).toBeEnabled()
  expect(fetchMock).not.toHaveBeenCalled()
})

test('out-of-range weight and blood glucose disable the button', async () => {
  saveSettings()
  render(<App />)
  await fillMeal('100', '3001', '40')
  expect(screen.getAllByText(/Value out of range/)).toHaveLength(2)
  expect(screen.getByRole('button', { name: 'Calculate' })).toBeDisabled()
})

test('without complete settings the button is disabled and the user is sent to settings', async () => {
  saveSettings({ isf: null })
  render(<App />)
  await fillMeal('100', '60', '8')
  expect(screen.getByRole('button', { name: 'Calculate' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Go to settings' }))
  expect(window.location.pathname).toBe('/settings')
})

test('shows what is still missing', async () => {
  saveSettings()
  render(<App />)
  expect(screen.getByText('Choose a food or enter carbohydrate first.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), '50')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  expect(screen.getByText('Enter the weight of the food.')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '100')
  expect(screen.getByText('Enter your current blood glucose.')).toBeInTheDocument()
})

test('changing any input hides the old result', async () => {
  saveSettings()
  mockCalculate(resp({}))
  render(<App />)
  await fillMeal('100', '60', '8')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  await screen.findByTestId('result')
  await userEvent.type(screen.getByLabelText('Current blood glucose'), '5')
  expect(screen.queryByTestId('result')).not.toBeInTheDocument()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'ICR' }), 'Weak 15')
  expect(screen.queryByTestId('result')).not.toBeInTheDocument()
})

test('backend error codes are translated with the field name', async () => {
  saveSettings()
  mockCalculate({ status: 422, body: { error_code: 'VALUE_OUT_OF_RANGE', field: 'items.0.weight_g' } })
  render(<App />)
  await fillMeal('100', '60', '8')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Weight: Value out of range.')
  expect(screen.queryByTestId('result')).not.toBeInTheDocument()
})

test('backend BG_HYPO shows the hypoglycaemia alert', async () => {
  saveSettings()
  mockCalculate({ status: 422, body: { error_code: 'BG_HYPO', field: 'bg_mmol' } })
  render(<App />)
  await fillMeal('100', '60', '8')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Treat low blood glucose first')
})

test('a new food has an empty weight; blood glucose is kept', async () => {
  saveSettings()
  render(<App />)
  await fillMeal('100', '60', '8')
  await userEvent.click(screen.getByRole('button', { name: /^Remove/ }))
  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), '20')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  expect(screen.getByLabelText('Weight (edible part only)')).toHaveValue('')
  expect(screen.getByLabelText('Current blood glucose')).toHaveValue('8')
})

// 再加一种标签食品（名称可选）并填重量
async function addLabelFood(per100: string, weight: string, name?: string) {
  await userEvent.click(screen.getByRole('button', { name: '+ Add food' }))
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), per100)
  if (name) await userEvent.type(screen.getByLabelText('Food name (optional)'), name)
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), weight)
}

test('T20: two foods are sent in one request; breakdown shows each food and the total', async () => {
  saveSettings({ showBreakdown: true })
  const fetchMock = mockCalculate(
    resp({
      items: [
        { carb_per_100g: 100, weight_g: 60, carb_g: 60 },
        { carb_per_100g: 50, weight_g: 20, carb_g: 10 },
      ],
      total_carb_g: 70, meal_part: 7, correction_part: 1, raw_dose: 8, dose: 8,
    }),
  )
  render(<App />)
  await fillMeal('100', '60', '8')
  await addLabelFood('50', '20', 'Toast')
  expect(screen.getByTestId('total-carb')).toHaveTextContent('70 g')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))

  expect(JSON.parse(fetchMock.mock.calls[0][1].body).items).toEqual([
    { source: 'label', carb_per_100g: 100, weight_g: 60 },
    { source: 'label', carb_per_100g: 50, weight_g: 20, name: 'Toast' },
  ])
  const result = await screen.findByTestId('result')
  expect(within(result).getByTestId('dose')).toHaveTextContent('8U')
  expect(result).toHaveTextContent('Carbohydrate of food 1 (Food from package label)')
  expect(result).toHaveTextContent('Carbohydrate of food 2 (Toast)20 g × 50 g ÷ 100 = 10 g')
  expect(result).toHaveTextContent('Total carbohydrate70 g')
  expect(result).toHaveTextContent('70 g ÷ 10 g/U = 7 U')

  // 改任何一项的输入，旧结果立即隐藏
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '0')
  expect(screen.queryByTestId('result')).not.toBeInTheDocument()
})

test('T20: backend item errors name which food they belong to', async () => {
  saveSettings()
  mockCalculate({ status: 422, body: { error_code: 'VALUE_OUT_OF_RANGE', field: 'items.1.weight_g' } })
  render(<App />)
  await fillMeal('100', '60', '8')
  await addLabelFood('50', '20', 'Toast')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Food 2 (Toast) · Weight: Value out of range.')
})

test('T20: a food without a valid weight is marked "not counted" and left out of the total and the request', async () => {
  saveSettings()
  const fetchMock = mockCalculate(resp({}))
  render(<App />)
  await fillMeal('100', '60', '8')
  await addLabelFood('50', '20')
  // 展开第一种、清空它的重量，再展开第二种：第一种收起成一行，标红写"未计入"
  const row = screen.getByTestId('meal-item-row')
  await userEvent.click(within(row).getByRole('button', { name: /Food from package label/, expanded: false }))
  await userEvent.clear(screen.getByLabelText('Weight (edible part only)'))
  await userEvent.click(
    within(screen.getByTestId('meal-item-row')).getByRole('button', { name: /Food from package label/, expanded: false }),
  )
  expect(screen.getByTestId('meal-item-row')).toHaveTextContent('Weight not entered · not counted')
  expect(screen.getByTestId('total-carb')).toHaveTextContent('10 g') // 只算第二种 20 g × 50%
  expect(screen.getByText(/1 food\(s\) without a valid weight or carbohydrate amount are not counted/)).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).items).toEqual([{ source: 'label', carb_per_100g: 50, weight_g: 20 }])
  await screen.findByTestId('result')

  // 重量超出范围的同样不计入
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '0000')
  expect(screen.queryByTestId('total-carb')).not.toBeInTheDocument() // 两种都没填好：没有合计
  expect(screen.getByRole('button', { name: 'Calculate' })).toBeDisabled()
  expect(screen.getByText('Some foods still need a weight, number of servings or carbohydrate amount.')).toBeInTheDocument()
})

test('carbohydrate next to the weight is computed exactly from the weight and shown in grams', async () => {
  saveSettings()
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), '28.1')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  const carb = screen.getByTestId('carb-computed')
  expect(carb).toHaveTextContent('—') // 还没填重量
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '150')
  expect(carb).toHaveTextContent('≈42.2') // 150 × 28.1 ÷ 100 = 42.15，显示 1 位小数
  expect(carb.parentElement).toHaveTextContent('g')
  await userEvent.clear(screen.getByLabelText('Weight (edible part only)'))
  expect(carb).toHaveTextContent('—')
})

test('ICR dropdown lists strong and weak with their values', async () => {
  saveSettings()
  render(<App />)
  const select = screen.getByRole('combobox', { name: 'ICR' })
  expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Strong 10', 'Weak 15'])
})

test('per-serving label: the input is the number of servings (not the weight) and the request carries the derived weight', async () => {
  saveSettings()
  const fetchMock = mockCalculate(resp({}))
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  expect(screen.getByText('As shown on the food label')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Per serving' }))
  await userEvent.type(screen.getByLabelText('Serving size'), '30')
  await userEvent.type(screen.getByLabelText('Carbohydrate per serving'), '10')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))

  expect(screen.queryByLabelText('Weight')).not.toBeInTheDocument()
  const servings = screen.getByLabelText('Servings')
  expect(screen.getByText('servings')).toBeInTheDocument() // 单位
  expect(screen.getByText('Enter the number of servings.')).toBeInTheDocument()
  await userEvent.type(servings, '3')
  expect(screen.getByText(/Total weight 90 g/)).toBeInTheDocument()
  expect(screen.getByTestId('carb-computed')).toHaveTextContent('30') // 3 份 × 每份 10 g，不是 ≈29.99…

  await userEvent.type(screen.getByLabelText('Current blood glucose'), '8')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  const item = JSON.parse(fetchMock.mock.calls[0][1].body).items[0]
  expect(item).toMatchObject({ source: 'label', weight_g: 90 })
  expect(item.carb_per_100g).toBeCloseTo(100 / 3, 10)
})

test('per-serving label: total weight outside the allowed range is rejected', async () => {
  saveSettings()
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  await userEvent.click(screen.getByRole('button', { name: 'Per serving' }))
  await userEvent.type(screen.getByLabelText('Serving size'), '500')
  await userEvent.type(screen.getByLabelText('Carbohydrate per serving'), '50')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  await userEvent.type(screen.getByLabelText('Servings'), '7') // 3500 g > 3000 g
  expect(screen.getByText(/Value out of range/)).toBeInTheDocument()
  expect(screen.getByText(/Total weight 3500 g \(allowed 1 – 3000 g\)/)).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Current blood glucose'), '8')
  expect(screen.getByRole('button', { name: 'Calculate' })).toBeDisabled()
})

test('T51: "Start over" clears foods, blood glucose, ICR choice and result, but keeps the settings', async () => {
  saveSettings()
  mockCalculate(resp({}))
  const scrollTo = vi.fn()
  vi.stubGlobal('scrollTo', scrollTo)
  render(<App />)
  expect(screen.queryByRole('button', { name: 'Start over' })).not.toBeInTheDocument()
  await fillMeal('100', '60', '8')
  await addLabelFood('50', '20')
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'ICR' }), 'Weak 15')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  await screen.findByTestId('result')
  const before = localStorage.getItem(SETTINGS_STORAGE_KEY)
  await userEvent.click(screen.getByRole('button', { name: 'Start over' }))

  expect(screen.queryByTestId('result')).not.toBeInTheDocument()
  expect(screen.queryByTestId('selected-food')).not.toBeInTheDocument()
  expect(screen.queryByTestId('meal-item-row')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Current blood glucose')).toHaveValue('') // 输入框里的文字也要清掉
  expect(screen.getByRole('combobox', { name: 'ICR' })).toHaveDisplayValue('Strong 10')
  expect(screen.getByRole('tab', { name: 'Search' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('button', { name: 'Calculate' })).toBeDisabled()
  expect(scrollTo).toHaveBeenCalledWith({ top: 0 })
  expect(localStorage.getItem(SETTINGS_STORAGE_KEY)).toBe(before)
})

test('T51: "Start over" disappears together with an outdated result', async () => {
  saveSettings()
  mockCalculate(resp({}))
  render(<App />)
  await fillMeal('100', '60', '8')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  expect(await screen.findByRole('button', { name: 'Start over' })).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Current blood glucose'), '5')
  expect(screen.queryByRole('button', { name: 'Start over' })).not.toBeInTheDocument()
})
