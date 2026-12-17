import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import App from '../App'
import { SETTINGS_STORAGE_KEY } from '../i18n'

function stored() {
  return JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? 'null')
}

function openSettings() {
  window.history.pushState(null, '', '/settings')
  return render(<App />)
}

test('calculate page guides to settings when parameters are not set', async () => {
  window.history.pushState(null, '', '/')
  render(<App />)
  expect(screen.getByText(/Set your parameters/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Go to settings' }))
  expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
})

test('settings are saved and survive a remount (page refresh)', async () => {
  const { unmount } = openSettings()
  await userEvent.type(screen.getByLabelText(/ICR \(strong\)/), '10')
  await userEvent.type(screen.getByLabelText(/ICR \(weak\)/), '15')
  await userEvent.type(screen.getByLabelText(/^ISF/), '2')
  await userEvent.type(screen.getByLabelText(/Target blood glucose/), '6')
  await userEvent.click(screen.getByLabelText('China food composition table'))
  await userEvent.click(screen.getByLabelText('Sodium'))
  expect(stored()).toMatchObject({ version: 1, icrStrong: 10, icrWeak: 15, isf: 2, targetBg: 6, datasetId: 'cn_food', visibleNutrients: ['sodium_mg'] })
  expect(screen.queryByRole('status')).not.toBeInTheDocument() // 已完整，不再提示

  unmount()
  render(<App />) // 相当于刷新页面：状态从 localStorage 恢复
  expect(screen.getByLabelText(/ICR \(strong\)/)).toHaveValue('10')
  expect(screen.getByLabelText('China food composition table')).toBeChecked()
  expect(screen.getByLabelText('Sodium')).toBeChecked()
})

test('out-of-range and non-numeric values show errors and keep settings incomplete', async () => {
  openSettings()
  await userEvent.type(screen.getByLabelText(/ICR \(strong\)/), '101')
  expect(screen.getByText(/Value out of range\./)).toBeInTheDocument()
  await userEvent.clear(screen.getByLabelText(/ICR \(strong\)/))
  await userEvent.type(screen.getByLabelText(/ICR \(strong\)/), 'abc')
  expect(screen.getByText(/Enter a number\./)).toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Fill in all required parameters')
})

test('dose lower limit above upper limit is rejected', async () => {
  openSettings()
  await userEvent.type(screen.getByLabelText(/Dose upper limit/), '5')
  await userEvent.type(screen.getByLabelText(/Dose lower limit/), '8')
  expect(screen.getByText(/The minimum cannot be above the maximum/)).toBeInTheDocument()
})

test('language switch applies immediately and is persisted', async () => {
  openSettings()
  await userEvent.click(screen.getByRole('button', { name: '中文' }))
  expect(await screen.findByRole('heading', { name: '设置' })).toBeInTheDocument()
  expect(stored().language).toBe('zh')
})

test('clearing all settings needs a second confirmation', async () => {
  openSettings()
  await userEvent.type(screen.getByLabelText(/ICR \(strong\)/), '10')
  await userEvent.click(screen.getByRole('button', { name: 'Clear all settings' }))
  const dialog = screen.getByRole('alertdialog')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(stored().icrStrong).toBe(10)

  await userEvent.click(screen.getByRole('button', { name: 'Clear all settings' }))
  await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Yes, clear' }))
  expect(stored().icrStrong).toBeNull()
  expect(screen.getByLabelText(/ICR \(strong\)/)).toHaveValue('')
})
