import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App'

afterEach(() => vi.restoreAllMocks())

function mockHealth() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: 'ok', datasets: {} }) }),
  )
}

test('shows API status from /api/health', async () => {
  mockHealth()
  render(<App />)
  expect(await screen.findByText('API: ok')).toBeInTheDocument()
})

test('switching language changes visible text', async () => {
  mockHealth()
  render(<App />)
  expect(screen.getByRole('heading')).toHaveTextContent('Mealtime Insulin Dose')
  await userEvent.click(screen.getByRole('button', { name: '中文' }))
  expect(screen.getByRole('heading')).toHaveTextContent('餐时胰岛素剂量')
  expect(await screen.findByText('接口：ok')).toBeInTheDocument()
})
