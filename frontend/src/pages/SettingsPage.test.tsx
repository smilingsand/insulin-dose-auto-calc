import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import App from '../App'
import { SETTINGS_STORAGE_KEY } from '../i18n'

function stored() {
  return JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? 'null')
}

// 用户清空所有医疗参数后的存储状态
function saveBlankSettings() {
  localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ version: 1, language: 'en', datasetId: 'ausnut2023', icrStrong: null, icrWeak: null, isf: null, targetBg: null, doseMin: null, doseMax: null, visibleNutrients: [] }),
  )
}

function openSettings() {
  window.history.pushState(null, '', '/settings')
  return render(<App />)
}

test('first open starts from the doctor values: complete, calculation allowed, note shown', async () => {
  openSettings()
  expect(screen.getByLabelText(/ICR \(strong\)/)).toHaveValue('5')
  expect(screen.getByLabelText(/ICR \(weak\)/)).toHaveValue('7')
  expect(screen.getByLabelText(/^ISF/)).toHaveValue('2')
  expect(screen.getByLabelText(/Target blood glucose/)).toHaveValue('7')
  expect(screen.getByLabelText(/Dose lower limit/)).toHaveValue('0')
  expect(screen.getByLabelText(/Dose upper limit/)).toHaveValue('31')
  expect(screen.getByRole('heading', { name: /Calculation parameters.*Consult your doctor/ })).toBeInTheDocument()
  expect(screen.getByText(/set up each device once/)).toBeInTheDocument()
  expect(screen.queryByText(/no default/i)).not.toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('a user can change a value and it is kept (not overwritten by the initial value)', async () => {
  const { unmount } = openSettings()
  await userEvent.clear(screen.getByLabelText(/ICR \(strong\)/))
  await userEvent.type(screen.getByLabelText(/ICR \(strong\)/), '6')
  expect(stored().icrStrong).toBe(6)
  unmount()
  render(<App />)
  expect(screen.getByLabelText(/ICR \(strong\)/)).toHaveValue('6')
})

test('clearing a required value makes settings incomplete and the value stays empty', async () => {
  const { unmount } = openSettings()
  await userEvent.clear(screen.getByLabelText(/^ISF/))
  expect(screen.getByRole('status')).toHaveTextContent('Fill in all required parameters')
  expect(stored().isf).toBeNull()
  unmount()
  render(<App />)
  expect(screen.getByLabelText(/^ISF/)).toHaveValue('')
})

test('breakdown display is off by default and the choice is saved', async () => {
  const { unmount } = openSettings()
  const box = screen.getByLabelText(/Show how the dose was calculated/)
  expect(box).not.toBeChecked()
  expect(stored().showBreakdown).toBe(false)
  await userEvent.click(box)
  expect(stored().showBreakdown).toBe(true)
  unmount()
  render(<App />)
  expect(screen.getByLabelText(/Show how the dose was calculated/)).toBeChecked()
})

test('calculate page guides to settings when parameters are not set', async () => {
  saveBlankSettings()
  window.history.pushState(null, '', '/')
  render(<App />)
  expect(screen.getByText(/Set your parameters/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Go to settings' }))
  expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
})

test('settings are saved and survive a remount (page refresh)', async () => {
  saveBlankSettings()
  const { unmount } = openSettings()
  await userEvent.type(screen.getByLabelText(/ICR \(strong\)/), '10')
  await userEvent.type(screen.getByLabelText(/ICR \(weak\)/), '15')
  await userEvent.type(screen.getByLabelText(/^ISF/), '2')
  await userEvent.type(screen.getByLabelText(/Target blood glucose/), '6')
  await userEvent.click(screen.getByLabelText('China food composition table (Chinese Nutrition Society)'))
  await userEvent.click(screen.getByLabelText('Sodium'))
  expect(stored()).toMatchObject({ version: 1, icrStrong: 10, icrWeak: 15, isf: 2, targetBg: 6, datasetId: 'cn_food', visibleNutrients: ['sodium_mg'] })
  expect(screen.queryByRole('status')).not.toBeInTheDocument() // 已完整，不再提示

  unmount()
  render(<App />) // 相当于刷新页面：状态从 localStorage 恢复
  expect(screen.getByLabelText(/ICR \(strong\)/)).toHaveValue('10')
  expect(screen.getByLabelText('China food composition table (Chinese Nutrition Society)')).toBeChecked()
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
  saveBlankSettings()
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

test('restoring initial settings needs a second confirmation and brings back the doctor values', async () => {
  openSettings()
  await userEvent.clear(screen.getByLabelText(/ICR \(strong\)/))
  await userEvent.type(screen.getByLabelText(/ICR \(strong\)/), '10')
  await userEvent.click(screen.getByRole('button', { name: 'Restore initial settings' }))
  const dialog = screen.getByRole('alertdialog')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(stored().icrStrong).toBe(10)

  await userEvent.click(screen.getByRole('button', { name: 'Restore initial settings' }))
  await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Yes, restore' }))
  expect(stored().icrStrong).toBe(5)
  expect(screen.getByLabelText(/ICR \(strong\)/)).toHaveValue('5')
})
