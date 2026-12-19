import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import i18n, { SETTINGS_STORAGE_KEY } from '../i18n'
import LabelInput from './LabelInput'

beforeEach(async () => {
  await i18n.changeLanguage('en')
  window.history.pushState(null, '', '/')
})

test('per 100 g: submits the typed value with optional name', async () => {
  const onSubmit = vi.fn()
  render(<LabelInput onSubmit={onSubmit} />)
  const use = screen.getByRole('button', { name: 'Use this food' })
  expect(use).toBeDisabled()

  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), '62.5')
  await userEvent.type(screen.getByLabelText('Food name (optional)'), '  Muesli bar ')
  await userEvent.click(use)
  expect(onSubmit).toHaveBeenCalledWith({ source: 'label', name: 'Muesli bar', carbPer100g: 62.5, weightG: null })
})

test('per 100 g: out-of-range value blocks submit (range from params.json)', async () => {
  render(<LabelInput onSubmit={vi.fn()} />)
  await userEvent.type(screen.getByLabelText('Carbohydrate per 100 g'), '100.1')
  expect(screen.getByText(/Value out of range/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Use this food' })).toBeDisabled()
})

test('per serving: converts exactly and keeps the serving values for display', async () => {
  const onSubmit = vi.fn()
  render(<LabelInput onSubmit={onSubmit} />)
  await userEvent.click(screen.getByRole('button', { name: 'Per serving' }))
  await userEvent.type(screen.getByLabelText('Serving size'), '1')
  await userEvent.type(screen.getByLabelText('Carbohydrate per serving'), '0.57')
  expect(screen.getByRole('status')).toHaveTextContent('= 57 g carbohydrate per 100 g')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  // 浮点下 0.57 * 100 = 56.99999999999999，这里必须是 57
  expect(onSubmit).toHaveBeenCalledWith({ source: 'label', carbPer100g: 57, perServing: { weightG: 1, carbG: 0.57 }, weightG: null })
})

test('per serving: repeating decimal is shown as approximate, value stays unrounded', async () => {
  const onSubmit = vi.fn()
  render(<LabelInput onSubmit={onSubmit} />)
  await userEvent.click(screen.getByRole('button', { name: 'Per serving' }))
  await userEvent.type(screen.getByLabelText('Serving size'), '30')
  await userEvent.type(screen.getByLabelText('Carbohydrate per serving'), '10')
  expect(screen.getByRole('status')).toHaveTextContent('≈33.33')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  expect(onSubmit.mock.calls[0][0].carbPer100g).toBe(100 / 3)
})

test('per serving: zero serving size and carb above serving size are rejected', async () => {
  render(<LabelInput onSubmit={vi.fn()} />)
  await userEvent.click(screen.getByRole('button', { name: 'Per serving' }))
  const weight = screen.getByLabelText('Serving size')
  await userEvent.type(weight, '0')
  await userEvent.type(screen.getByLabelText('Carbohydrate per serving'), '5')
  expect(screen.getByText(/Must be greater than 0/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Use this food' })).toBeDisabled()

  await userEvent.clear(weight)
  await userEvent.type(weight, '4')
  expect(screen.getByRole('status')).toHaveTextContent('cannot be more than the serving size')
  expect(screen.getByRole('button', { name: 'Use this food' })).toBeDisabled()

  await userEvent.clear(weight)
  await userEvent.type(weight, '5') // 每份碳水 = 每份重量 → 100，边界值可用
  expect(screen.getByRole('button', { name: 'Use this food' })).toBeEnabled()
})

test('label tab in the calculate page produces the selected food card', async () => {
  localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ version: 1, language: 'en', datasetId: 'ausnut2023', icrStrong: 10, icrWeak: 15, isf: 2, targetBg: 6, doseMin: null, doseMax: null, visibleNutrients: [] }),
  )
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  await userEvent.click(screen.getByRole('button', { name: 'Per serving' }))
  await userEvent.type(screen.getByLabelText('Serving size'), '45')
  await userEvent.type(screen.getByLabelText('Carbohydrate per serving'), '22.5')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))

  const card = screen.getByTestId('selected-food')
  expect(within(card).getByText('Food from package label')).toBeInTheDocument()
  expect(card).toHaveTextContent('Carbohydrate: 50 g per 100 g')
  expect(card).toHaveTextContent('22.5 g carbohydrate per 45 g serving')

  await userEvent.click(within(card).getByRole('button', { name: /^Remove/ }))
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toBeInTheDocument() // 本餐空了，回到 Label 标签
})
