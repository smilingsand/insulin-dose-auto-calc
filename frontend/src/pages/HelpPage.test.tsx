import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import App from '../App'

const SECTION_TITLES_EN = [/Who this tool is for/, /Disclaimer/, /How the dose is calculated/, /Food data sources/]

test('the ? button next to settings opens help, and back returns to the calculator', async () => {
  window.history.pushState(null, '', '/')
  render(<App />)
  const buttons = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))
  expect(buttons.indexOf('Help')).toBe(buttons.indexOf('Settings') + 1) // 紧跟在齿轮右边

  await userEvent.click(screen.getByRole('button', { name: 'Help' }))
  expect(window.location.pathname).toBe('/help')
  expect(screen.getByRole('heading', { level: 1, name: 'Help' })).toBeInTheDocument()
  for (const title of SECTION_TITLES_EN) expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
  // 帮助页顶栏没有齿轮和问号
  expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Help' })).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(window.location.pathname).toBe('/')
  expect(screen.getByRole('heading', { level: 1, name: 'Mealtime Insulin Dose' })).toBeInTheDocument()
})

test('help states it is not medical advice, not affiliated, and how rounding differs from the source', () => {
  window.history.pushState(null, '', '/help')
  render(<App />)
  expect(screen.getByText(/not medical advice/)).toBeInTheDocument()
  expect(screen.getByText(/not affiliated with, reviewed or endorsed/)).toBeInTheDocument()
  expect(screen.getByText(/rounds down to a whole unit/)).toBeInTheDocument()
})

test('source links open in a new tab', () => {
  window.history.pushState(null, '', '/help')
  render(<App />)
  const links = screen.getAllByRole('link')
  expect(links.map((a) => new URL(a.getAttribute('href') ?? '').hostname)).toEqual([
    'www.rch.org.au',
    'www.rch.org.au',
    'diabetesteachingcenter.ucsf.edu',
    'www.foodstandards.gov.au',
    'nlc.chinanutri.cn',
    'world.openfoodfacts.org',
  ])
  for (const a of links) {
    expect(a).toHaveAttribute('target', '_blank')
    expect(a).toHaveAttribute('rel', 'noopener noreferrer')
  }
})

test('help is fully translated in Chinese', async () => {
  window.history.pushState(null, '', '/settings')
  render(<App />)
  await userEvent.click(screen.getByRole('button', { name: '中文' }))
  await userEvent.click(screen.getByRole('button', { name: '返回' }))
  await userEvent.click(screen.getByRole('button', { name: '帮助' }))
  expect(screen.getByRole('heading', { level: 1, name: '帮助' })).toBeInTheDocument()
  for (const title of [/这个工具适合谁/, /免责声明/, /计算公式/, /食品数据来源/]) {
    expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
  }
  expect(screen.getByText(/不是医疗建议/)).toBeInTheDocument()
})
