import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import { SETTINGS_STORAGE_KEY } from '../i18n'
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

  await userEvent.click(within(card).getByRole('button', { name: 'Change' }))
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

test('switching tabs after choosing a food goes to the other input and drops the chosen food', async () => {
  saveCompleteSettings()
  mockSearch({ items: [hit({})], match_count: 1, warnings: [] })
  render(<App />)
  await userEvent.type(screen.getByLabelText('Food name'), 'rice')
  await userEvent.click(await screen.findByRole('button', { name: /Rice, white, boiled/ }))
  expect(screen.getByTestId('selected-food')).toBeInTheDocument()

  // Search → Label
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  expect(screen.queryByTestId('selected-food')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toBeInTheDocument()
  expect(screen.getByRole('tab', { name: 'Label' })).toHaveAttribute('aria-selected', 'true')

  // Label → Search（先选一个标签食品）
  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), '50')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  expect(screen.getByTestId('selected-food')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('tab', { name: 'Search' }))
  expect(screen.queryByTestId('selected-food')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Food name')).toBeInTheDocument()
})

test('clicking the tab that is already active keeps the chosen food', async () => {
  saveCompleteSettings()
  mockSearch({ items: [hit({})], match_count: 1, warnings: [] })
  render(<App />)
  await userEvent.type(screen.getByLabelText('Food name'), 'rice')
  await userEvent.click(await screen.findByRole('button', { name: /Rice, white, boiled/ }))
  await userEvent.click(screen.getByRole('tab', { name: 'Search' }))
  expect(screen.getByTestId('selected-food')).toBeInTheDocument()
})
