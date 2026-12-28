import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import { SETTINGS_STORAGE_KEY } from '../i18n'
import { MAX_ITEMS } from '../params'
import type { FoodHit, SearchResponse } from '../types/food'

const hit = (over: Partial<FoodHit>): FoodHit => ({
  id: 'F1', name_en: 'Rice, white, boiled', name_zh: '白米饭（煮）', category: null, aliases: [],
  carb_per_100g: 28.1, sugar_alcohol_flag: false, fiber_unknown_flag: false, nutrients: {}, score: 95, match: 'substring', ...over,
})

function mockSearch(resp: SearchResponse) {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => resp })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function saveCompleteSettings(extra: object = {}) {
  localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ version: 1, language: 'en', datasetId: 'ausnut2023', icrStrong: 10, icrWeak: 15, isf: 2, targetBg: 6, doseMin: null, doseMax: null, visibleNutrients: [], ...extra }),
  )
}

beforeEach(() => window.history.pushState(null, '', '/'))
afterEach(() => vi.unstubAllGlobals())

test('search → pick → selected food card → clear', async () => {
  saveCompleteSettings()
  const fetchMock = mockSearch({ items: [hit({}), hit({ id: 'F2', name_en: 'Rice, brown', name_zh: null, match: 'fuzzy' })], match_count: 1, warnings: [] })
  render(<App />)
  expect(screen.queryByText(/Set your parameters/)).not.toBeInTheDocument()

  await userEvent.type(screen.getByLabelText('Food name'), 'rice')
  const first = await screen.findByRole('button', { name: /Rice, white, boiled/ })
  expect(fetchMock).toHaveBeenCalledTimes(1) // 防抖：连续输入只请求一次
  expect(String(fetchMock.mock.calls[0][0])).toContain('dataset=ausnut2023')
  expect(String(fetchMock.mock.calls[0][0])).toContain('q=rice')
  expect(screen.getByText('similar')).toBeInTheDocument() // 模糊命中标"相似"
  expect(within(first).getByText('白米饭（煮）')).toBeInTheDocument() // 副标题是另一语言

  await userEvent.click(first)
  const card = screen.getByTestId('selected-food')
  expect(within(card).getByText('Rice, white, boiled')).toBeInTheDocument()
  expect(card).toHaveTextContent('28.1')
  expect(screen.queryByLabelText('Food name')).not.toBeInTheDocument()

  // 重量没填之前，不出现碳水合计和"添加食品"；填好后出现（2026-12-20 用户决定）
  expect(screen.queryByRole('button', { name: '+ Add food' })).not.toBeInTheDocument()
  expect(screen.queryByTestId('total-carb')).not.toBeInTheDocument()
  const weight = screen.getByLabelText('Weight (edible part only)')
  await userEvent.type(weight, '100')
  expect(screen.getByTestId('total-carb')).toHaveTextContent('28.1 g')
  expect(screen.getByRole('button', { name: '+ Add food' })).toBeInTheDocument()
  await userEvent.type(weight, '00000') // 超出允许范围也不出现
  expect(screen.queryByRole('button', { name: '+ Add food' })).not.toBeInTheDocument()
  await userEvent.click(within(card).getByRole('button', { name: 'Remove Rice, white, boiled' }))
  expect(screen.queryByTestId('selected-food')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Food name')).toBeInTheDocument()
})

test('too-many-results hint and sugar-alcohol notice', async () => {
  saveCompleteSettings()
  mockSearch({ items: [hit({ id: 'F9', name_en: 'Celery, raw', name_zh: null, sugar_alcohol_flag: true })], match_count: 120, warnings: ['SEARCH_TOO_MANY_RESULTS'] })
  render(<App />)
  await userEvent.type(screen.getByLabelText('Food name'), 'c')
  expect(await screen.findByText(/Type more to narrow/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Celery/ }))
  expect(within(screen.getByTestId('selected-food')).getByText(/sugar alcohols/)).toBeInTheDocument()
})

test('fibre-unknown notice shown on selected food card', async () => {
  saveCompleteSettings()
  mockSearch({ items: [hit({ id: '259', name_en: 'Wheat flour', name_zh: null, fiber_unknown_flag: true })], match_count: 1, warnings: [] })
  render(<App />)
  await userEvent.type(screen.getByLabelText('Food name'), 'w')
  await userEvent.click(await screen.findByRole('button', { name: /Wheat flour/ }))
  expect(within(screen.getByTestId('selected-food')).getByText(/no dietary fibre data/)).toBeInTheDocument()
})

test('shows no-results and server error messages', async () => {
  saveCompleteSettings()
  mockSearch({ items: [], match_count: 0, warnings: [] })
  const { unmount } = render(<App />)
  await userEvent.type(screen.getByLabelText('Food name'), 'zzz')
  expect(await screen.findByText('No matching foods.')).toBeInTheDocument()
  unmount()

  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
  render(<App />)
  await userEvent.type(screen.getByLabelText('Food name'), 'rice')
  expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server')
})

test('search uses the dataset chosen in settings, and switching dataset clears the selected food', async () => {
  saveCompleteSettings({ datasetId: 'cn_food' })
  const fetchMock = mockSearch({ items: [hit({})], match_count: 1, warnings: [] })
  render(<App />)
  await userEvent.type(screen.getByLabelText('Food name'), 'rice')
  await userEvent.click(await screen.findByRole('button', { name: /Rice, white, boiled/ }))
  expect(String(fetchMock.mock.calls[0][0])).toContain('dataset=cn_food')
  expect(screen.getByTestId('selected-food')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
  await userEvent.click(screen.getByLabelText('AUSNUT 2023 (Australia)'))
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  await waitFor(() => expect(screen.queryByTestId('selected-food')).not.toBeInTheDocument())
  expect(screen.getByLabelText('Food name')).toBeInTheDocument()
})

test('selected food survives a visit to the settings page', async () => {
  saveCompleteSettings()
  mockSearch({ items: [hit({})], match_count: 1, warnings: [] })
  render(<App />)
  await userEvent.type(screen.getByLabelText('Food name'), 'rice')
  await userEvent.click(await screen.findByRole('button', { name: /Rice, white, boiled/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(screen.getByTestId('selected-food')).toBeInTheDocument()
})

test('T20: add a second food, switch tabs in the add area without losing foods, expand and remove', async () => {
  saveCompleteSettings()
  mockSearch({ items: [hit({})], match_count: 1, warnings: [] })
  render(<App />)
  await userEvent.type(screen.getByLabelText('Food name'), 'rice')
  await userEvent.click(await screen.findByRole('button', { name: /Rice, white, boiled/ }))
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '150')

  // 第二种：在添加区切到 Label，切换标签不清空已选食品
  await userEvent.click(screen.getByRole('button', { name: '+ Add food' }))
  // 添加区（标签页）出现在碳水合计上方，添加按钮收起，没有"取消"
  expect(screen.getByRole('tablist').compareDocumentPosition(screen.getByTestId('total-carb')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(screen.queryByRole('button', { name: '+ Add food' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  expect(screen.getByTestId('selected-food')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('tab', { name: 'Search' }))
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), '50')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))

  expect(screen.getByRole('heading', { name: 'Foods in this meal (2)' })).toBeInTheDocument()
  // 新加的展开且光标在重量框，第一种收起成一行
  const weight = screen.getByLabelText('Weight (edible part only)')
  expect(weight).toHaveFocus()
  const row = screen.getByTestId('meal-item-row')
  expect(row).toHaveTextContent('Rice, white, boiled')
  expect(row).toHaveTextContent('150 g · carbohydrate ≈42.2 g')
  // 第二种还没填重量：不计入，合计不变；添加区没有标题和"取消"
  expect(screen.getByTestId('total-carb')).toHaveTextContent('≈42.2 g')
  expect(screen.getByText('1 food(s) without a valid weight or carbohydrate amount are not counted in the total carbohydrate or the dose.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()

  await userEvent.type(weight, '20')
  expect(screen.getByTestId('total-carb')).toHaveTextContent('≈52.2 g') // 42.15 + 10 = 52.15
  expect(screen.getByRole('button', { name: '+ Add food' })).toBeInTheDocument()
  // 点收起的那行：它展开，标签食品收起
  await userEvent.click(within(row).getByRole('button', { name: /Rice, white, boiled/, expanded: false }))
  expect(within(screen.getByTestId('selected-food')).getByText('Rice, white, boiled')).toBeInTheDocument()
  expect(screen.getByLabelText('Weight (edible part only)')).toHaveValue('150')
  expect(screen.getByTestId('meal-item-row')).toHaveTextContent('Food from package label')

  await userEvent.click(screen.getByRole('button', { name: 'Remove Food from package label' }))
  expect(screen.queryByTestId('meal-item-row')).not.toBeInTheDocument()
  expect(screen.getByTestId('total-carb')).toHaveTextContent('≈42.2 g') // 只剩一种时合计就是它自己
})

test('T20: clear meal asks for confirmation', async () => {
  saveCompleteSettings()
  render(<App />)
  for (const v of ['10', '20']) {
    if (v === '20') await userEvent.click(screen.getByRole('button', { name: '+ Add food' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
    await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), v)
    await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
    await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '10')
  }
  await userEvent.click(screen.getByRole('button', { name: 'Clear meal' }))
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.getByRole('heading', { name: 'Foods in this meal (2)' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Clear meal' }))
  expect(screen.getByText('Remove all foods from this meal?')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Yes, clear' }))
  expect(screen.queryByTestId('selected-food')).not.toBeInTheDocument()
  expect(screen.getByRole('tablist')).toBeInTheDocument()
})

test('T20: the add button is disabled once the meal has the maximum number of foods', async () => {
  saveCompleteSettings()
  render(<App />)
  for (let i = 0; i < MAX_ITEMS; i++) {
    if (i > 0) await userEvent.click(screen.getByRole('button', { name: '+ Add food' }))
    await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
    await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
    await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '10')
  }
  expect(screen.getByRole('button', { name: '+ Add food' })).toBeDisabled()
  expect(screen.getByText(`Up to ${MAX_ITEMS} foods per meal.`)).toBeInTheDocument()
}, 20000) // 要逐个加 10 种食品，全量并行跑时会超过默认 5 秒
