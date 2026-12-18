import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import { SETTINGS_STORAGE_KEY } from '../i18n'
import type { FoodHit } from '../types/food'

const hit: FoodHit = {
  id: 'F1', name_en: 'Rice, white, boiled', name_zh: '白米饭（煮）', category: null, aliases: [],
  carb_per_100g: 28.1, sugar_alcohol_flag: false, fiber_unknown_flag: false, score: 95, match: 'substring',
  nutrients: { energy_kj: 512, protein_g: 2.7, fat_g: 0.3, carb_g: 28.1, fiber_g: null, sodium_mg: 1 },
}

function setup(visibleNutrients: string[]) {
  localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ version: 1, language: 'en', datasetId: 'ausnut2023', icrStrong: 10, icrWeak: 15, isf: 2, targetBg: 6, doseMin: null, doseMax: null, visibleNutrients }),
  )
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [hit], match_count: 1, warnings: [] }) }))
  render(<App />)
}

async function pickFood() {
  await userEvent.type(screen.getByLabelText('Food name'), 'rice')
  await userEvent.click(await screen.findByRole('button', { name: /Rice, white, boiled/ }))
  return screen.getByTestId('selected-food')
}

beforeEach(() => window.history.pushState(null, '', '/'))
afterEach(() => vi.unstubAllGlobals())

test('no nutrition shown when no field is selected in settings', async () => {
  setup([])
  const card = await pickFood()
  expect(within(card).queryByTestId('nutrition')).not.toBeInTheDocument()
})

test('shows per-100g values, kcal next to kJ, and "No data" for missing values', async () => {
  setup(['energy_kj', 'protein_g', 'fiber_g'])
  const card = await pickFood()
  const table = within(card).getByTestId('nutrition')
  expect(within(table).getByText('Per 100 g')).toBeInTheDocument()
  expect(within(table).queryByText(/^For /)).not.toBeInTheDocument() // 还没输入重量
  expect(within(table).getByRole('row', { name: /Energy/ })).toHaveTextContent('512 kJ≈122 kcal')
  expect(within(table).getByRole('row', { name: /Protein/ })).toHaveTextContent('2.7 g')
  expect(within(table).getByRole('row', { name: /Dietary fibre/ })).toHaveTextContent('No data') // 缺失不是 0
  expect(within(table).queryByRole('row', { name: /Fat/ })).not.toBeInTheDocument() // 没勾选的不显示
})

test('after entering the weight, shows values scaled to that weight', async () => {
  setup(['energy_kj', 'protein_g', 'fiber_g'])
  const card = await pickFood()
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '150')
  const table = within(card).getByTestId('nutrition')
  expect(within(table).getByText('For 150 g')).toBeInTheDocument()
  expect(within(table).getByRole('row', { name: /Energy/ })).toHaveTextContent('768 kJ≈184 kcal')
  expect(within(table).getByRole('row', { name: /Protein/ })).toHaveTextContent('2.7 g≈4.1 g') // 2.7 × 150 ÷ 100 = 4.05
  expect(within(table).getByRole('row', { name: /Dietary fibre/ })).toHaveTextContent('No data' + 'No data')
})
