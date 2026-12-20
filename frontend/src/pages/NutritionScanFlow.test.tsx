// T30.3 拍营养表的界面流程（测试编号见 proj-info/T30-spec-CN.md 3.3）。
// 拍营养表目前在 params.json 里关闭（文字识别会丢小数点，2026-12-21 暂缓）；这里把开关打开，保证代码保留可用。
// 文字识别、照片缩放和 fetch 都用假实现：不加载真实的识别库，不联网。
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import i18n, { SETTINGS_STORAGE_KEY } from '../i18n'

vi.mock('../params', async (importOriginal) => {
  const m = await importOriginal<typeof import('../params')>()
  return { ...m, RECOGNITION: { ...m.RECOGNITION, nutritionPhotoEnabled: true } }
})
const recognizeText = vi.fn<(image: Blob) => Promise<string>>()
vi.mock('../lib/ocr', () => ({ recognizeText: (image: Blob) => recognizeText(image) }))
vi.mock('../lib/image', () => ({ shrinkImage: async (f: Blob) => f }))

const AU_TEXT = `NUTRITION INFORMATION
SERVINGS PER PACKAGE: 10 SERVING SIZE: 25g
AVG QTY PER SERVING % DAILY INTAKE* PER SERVING AVG QTY PER 100g
CARBOHYDRATE <1.0 g <1% 2.5 g
- SUGARS <1.0 g 1% 2.5 g`
const US_TEXT = `Serving size 2/3 cup (55g)
Amount per serving
Total Carbohydrate 37g 13%
Dietary Fiber 4g 14%`

function mockFetch() {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: false,
    status: 404,
    json: async () => ({ error_code: 'BARCODE_NOT_FOUND', field: 'code' }),
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  window.history.pushState(null, '', '/')
  localStorage.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({ version: 1, language: 'en', datasetId: 'ausnut2023', icrStrong: 10, icrWeak: 15, isf: 2, targetBg: 6, doseMin: null, doseMax: null, visibleNutrients: [] }),
  )
  recognizeText.mockReset()
})
afterEach(() => vi.unstubAllGlobals())

async function openPhoto(mode?: 'Scan barcode' | 'Photograph the nutrition table') {
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: 'Photo' }))
  if (mode) await userEvent.click(screen.getByRole('button', { name: new RegExp(mode) }))
}

const photo = () => new File(['x'], 'p.jpg', { type: 'image/jpeg' })

test('with the switch on, both entries show and a barcode miss offers the nutrition table', async () => {
  mockFetch()
  await openPhoto('Scan barcode')
  await userEvent.type(screen.getByRole('textbox', { name: 'Barcode number' }), '9300650430419')
  await userEvent.click(screen.getByRole('button', { name: 'Look up' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Photograph the nutrition table instead' }))
  expect(screen.getByLabelText('Take or choose a photo of the nutrition table')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '‹ Choose another way' }))
  expect(screen.getByRole('button', { name: /Photograph the nutrition table/ })).toBeInTheDocument()
})

test('C09 nutrition table photo fills in per 100 g and shows the recognised line', async () => {
  mockFetch()
  recognizeText.mockResolvedValue(AU_TEXT)
  await openPhoto('Photograph the nutrition table')
  await userEvent.upload(screen.getByLabelText('Take or choose a photo of the nutrition table'), photo())
  expect(await screen.findByLabelText('Carbohydrate per 100 g')).toHaveValue('2.5')
  expect(screen.getByText('Filled in from the nutrition table photo')).toBeInTheDocument()
  expect(screen.getByText('Recognised: CARBOHYDRATE <1.0 g <1% 2.5 g')).toBeInTheDocument()
  expect(screen.queryByTestId('selected-food')).not.toBeInTheDocument()
})

test('C10 unreadable nutrition table: explain and offer manual entry', async () => {
  mockFetch()
  recognizeText.mockResolvedValue('NUTRITION INFORMATION\nPROTEIN 1.6 g 3% 6.6 g')
  await openPhoto('Photograph the nutrition table')
  await userEvent.upload(screen.getByLabelText('Take or choose a photo of the nutrition table'), photo())
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('No carbohydrate value with a unit')
  await userEvent.click(within(alert).getByRole('button', { name: 'Fill in the label by hand' }))
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('')
})

test('C10 text recognition failure is reported', async () => {
  mockFetch()
  recognizeText.mockRejectedValue(new Error('worker failed'))
  await openPhoto('Photograph the nutrition table')
  await userEvent.upload(screen.getByLabelText('Take or choose a photo of the nutrition table'), photo())
  expect(await screen.findByRole('alert')).toHaveTextContent('Text recognition failed')
})

test('C11 US label: per serving with the "may include fibre" warning', async () => {
  mockFetch()
  recognizeText.mockResolvedValue(US_TEXT)
  await openPhoto('Photograph the nutrition table')
  await userEvent.upload(screen.getByLabelText('Take or choose a photo of the nutrition table'), photo())
  expect(await screen.findByLabelText('Serving size')).toHaveValue('55')
  expect(screen.getByLabelText('Carbohydrate per serving')).toHaveValue('37')
  expect(screen.getByText(/includes dietary fibre, so the dose may be too high/)).toBeInTheDocument()
})
