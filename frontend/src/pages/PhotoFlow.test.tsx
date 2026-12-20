// T30.2 “拍照”页的界面流程（测试编号见 proj-info/T30-spec-CN.md 3.3；拍营养表见 NutritionScanFlow.test.tsx）。
// 条码识别和 fetch 都用假实现：不加载真实的识别库，不联网。
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import i18n, { SETTINGS_STORAGE_KEY } from '../i18n'

const decodeBarcode = vi.fn<(image: Blob) => Promise<string | null>>()
vi.mock('../lib/barcodeDecode', () => ({ decodeBarcode: (image: Blob) => decodeBarcode(image) }))

const CODE = '9300650430419'
const CHEESE = {
  code: CODE,
  name: 'CREAM CHEESE',
  brand: 'PHILADELPHIA',
  carb_per_100g: 2.5,
  serving_weight_g: 25,
  carb_per_serving: 0.625,
  warnings: [],
}

type Reply = { status: number; body: object }

// /api/barcode 按 replies 依次回答；/api/calculate 回答固定结果
function mockFetch(...replies: Reply[]) {
  const fetchMock = vi.fn().mockImplementation(async (url: string) => {
    if (url.startsWith('/api/calculate')) {
      return {
        ok: true,
        json: async () => ({
          items: [{ carb_per_100g: 2.5, weight_g: 100, carb_g: 2.5 }],
          total_carb_g: 2.5, meal_part: 0.25, correction_part: 1, raw_dose: 1.25, dose: 1, warnings: [],
        }),
      }
    }
    const r = replies.shift() ?? { status: 200, body: CHEESE }
    return { ok: r.status < 400, status: r.status, json: async () => r.body }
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
  decodeBarcode.mockReset()
})
afterEach(() => vi.unstubAllGlobals())

async function openPhoto(mode?: 'Scan barcode') {
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: 'Photo' }))
  if (mode) await userEvent.click(screen.getByRole('button', { name: new RegExp(mode) }))
}

async function lookUp(code = CODE) {
  await userEvent.type(screen.getByRole('textbox', { name: 'Barcode number' }), code)
  await userEvent.click(screen.getByRole('button', { name: 'Look up' }))
}

const photo = () => new File(['x'], 'p.jpg', { type: 'image/jpeg' })

test('C01 the Photo tab is enabled and offers barcode only (nutrition table and food photo are switched off)', async () => {
  mockFetch()
  await openPhoto()
  expect(screen.getByRole('tab', { name: 'Photo' })).toBeEnabled()
  expect(screen.getByRole('button', { name: /Scan barcode/ })).toBeInTheDocument()
  // params.json：拍营养表暂缓（文字识别会丢小数点，2026-12-21）、拍食物留给 T30.4
  expect(screen.queryByText('Photograph the nutrition table')).not.toBeInTheDocument()
  expect(screen.queryByText('Photograph food')).not.toBeInTheDocument()
})

test('C02–C05 barcode fills in the Label form; nothing is added until the user confirms; the weight stays empty', async () => {
  const fetchMock = mockFetch()
  await openPhoto('Scan barcode')
  expect(screen.getByRole('button', { name: 'Look up' })).toBeDisabled() // 还没输入合法格式
  await lookUp()
  expect(fetchMock.mock.calls[0][0]).toBe(`/api/barcode/${CODE}`)

  // C02：切到“标签”，已预填，并说明来源、请核对
  expect(screen.getByRole('tab', { name: 'Label' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('2.5')
  expect(screen.getByLabelText('Food name (optional)')).toHaveValue('PHILADELPHIA CREAM CHEESE')
  expect(screen.getByText('Filled in from the barcode (Open Food Facts)')).toBeInTheDocument()
  expect(screen.getByText(/Check these numbers against the package/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'View this product on Open Food Facts' })).toHaveAttribute(
    'href',
    `https://world.openfoodfacts.org/product/${CODE}`,
  )
  // C04：只是预填，没有加入本餐
  expect(screen.queryByTestId('selected-food')).not.toBeInTheDocument()

  // C05：用户改成 3 再使用
  const carb = screen.getByLabelText('Carbohydrate per 100 g')
  await userEvent.clear(carb)
  await userEvent.type(carb, '3')
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))

  // C03：加入后重量为空、光标在重量框，标明来源
  const card = screen.getByTestId('selected-food')
  expect(card).toHaveTextContent('Carbohydrate: 3 g per 100 g')
  expect(within(card).getByText('From barcode (Open Food Facts)')).toBeInTheDocument()
  const weight = screen.getByLabelText('Weight (edible part only)')
  expect(weight).toHaveValue('')
  expect(weight).toHaveFocus()
  expect(screen.queryByTestId('result')).not.toBeInTheDocument()
})

test('C06 a barcode read from the photo is looked up automatically', async () => {
  const fetchMock = mockFetch()
  decodeBarcode.mockResolvedValue(CODE)
  await openPhoto('Scan barcode')
  await userEvent.upload(screen.getByLabelText('Take or choose a photo of the barcode'), photo())
  expect(decodeBarcode).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls[0][0]).toBe(`/api/barcode/${CODE}`)
  expect(await screen.findByLabelText('Carbohydrate per 100 g')).toHaveValue('2.5')
})

test('C07 no barcode in the photo: explain and keep manual entry', async () => {
  const fetchMock = mockFetch()
  decodeBarcode.mockResolvedValue(null)
  await openPhoto('Scan barcode')
  await userEvent.upload(screen.getByLabelText('Take or choose a photo of the barcode'), photo())
  expect(await screen.findByRole('alert')).toHaveTextContent('No barcode found in the photo')
  expect(screen.getByRole('textbox', { name: 'Barcode number' })).toBeInTheDocument()
  expect(fetchMock).not.toHaveBeenCalled()
})

test('C08 barcode errors and warnings, with ways out', async () => {
  mockFetch(
    { status: 404, body: { error_code: 'BARCODE_NOT_FOUND', field: 'code' } },
    { status: 502, body: { error_code: 'BARCODE_LOOKUP_FAILED', field: null } },
    { status: 200, body: { ...CHEESE, carb_per_100g: null, carb_per_serving: null, warnings: ['BARCODE_NO_CARB'] } },
  )
  await openPhoto('Scan barcode')
  await lookUp()
  expect(await screen.findByRole('alert')).toHaveTextContent('This product is not in Open Food Facts.')
  // 拍营养表关闭时不提供“改为拍营养表”
  expect(screen.queryByRole('button', { name: 'Photograph the nutrition table instead' })).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Look up' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not look up the barcode right now')

  await userEvent.click(screen.getByRole('button', { name: 'Look up' }))
  expect(await screen.findByText(/has no carbohydrate value for this product/)).toBeInTheDocument()
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Use this food' })).toBeDisabled()
})

test('C08 "fill in by hand" opens an empty Label form', async () => {
  mockFetch({ status: 404, body: { error_code: 'BARCODE_NOT_FOUND', field: 'code' } })
  await openPhoto('Scan barcode')
  await lookUp()
  await userEvent.click(await screen.findByRole('button', { name: 'Fill in the label by hand' }))
  expect(screen.getByRole('tab', { name: 'Label' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('')
  expect(screen.queryByText(/Filled in from/)).not.toBeInTheDocument()
})

test('C12 a recognised food is calculated like any label food; the request format is unchanged', async () => {
  const fetchMock = mockFetch()
  await openPhoto('Scan barcode')
  await lookUp()
  await userEvent.click(screen.getByRole('button', { name: 'Use this food' }))
  await userEvent.type(screen.getByLabelText('Weight (edible part only)'), '100')
  expect(screen.getByTestId('total-carb')).toHaveTextContent('2.5 g')
  await userEvent.type(screen.getByLabelText('Current blood glucose'), '8')
  await userEvent.click(screen.getByRole('button', { name: 'Calculate' }))
  const call = fetchMock.mock.calls.find(([url]) => url === '/api/calculate')!
  expect(JSON.parse(call[1].body).items).toEqual([
    { source: 'label', carb_per_100g: 2.5, weight_g: 100, name: 'PHILADELPHIA CREAM CHEESE' },
  ])
})

test('switching tabs drops an unused pre-fill', async () => {
  mockFetch()
  await openPhoto('Scan barcode')
  await lookUp()
  await userEvent.click(screen.getByRole('tab', { name: 'Search' }))
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('')
})
