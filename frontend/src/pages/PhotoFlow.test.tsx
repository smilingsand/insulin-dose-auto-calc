// “拍照”页的界面流程（T30 第二版：一张照片自动判断；测试编号见 proj-info/T30-spec-CN.md 3.3、8.3）。
// 条码识别、文字识别、照片缩放和 fetch 都用假实现：不加载真实的识别库，不联网。
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import i18n, { SETTINGS_STORAGE_KEY } from '../i18n'

const decodeBarcode = vi.fn<(image: Blob) => Promise<string | null>>()
vi.mock('../lib/barcodeDecode', () => ({ decodeBarcode: (image: Blob) => decodeBarcode(image) }))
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
  recognizeText.mockReset()
})
afterEach(() => vi.unstubAllGlobals())

async function openPhoto() {
  render(<App />)
  await userEvent.click(screen.getByRole('tab', { name: 'Photo' }))
}

async function lookUp(code = CODE) {
  await userEvent.type(screen.getByRole('textbox', { name: 'Barcode number' }), code)
  await userEvent.click(screen.getByRole('button', { name: 'Look up' }))
}

const photo = () => new File(['x'], 'p.jpg', { type: 'image/jpeg' })
const upload = () => userEvent.upload(screen.getByLabelText('Take or choose a photo'), photo())

test('C01/C15 the Photo tab has one photo button and manual barcode entry, no choice of what to photograph', async () => {
  mockFetch()
  await openPhoto()
  expect(screen.getByRole('tab', { name: 'Photo' })).toBeEnabled()
  expect(screen.getByLabelText('Take or choose a photo')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Barcode number' })).toBeInTheDocument()
  expect(screen.queryByText(/Scan barcode|Photograph the nutrition table|Photograph food/)).not.toBeInTheDocument()
})

test('C02–C05 barcode fills in the Label form; nothing is added until the user confirms; the weight stays empty', async () => {
  const fetchMock = mockFetch()
  await openPhoto()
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
  // 条码来源不需要勾选“已核对”
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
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

test('C16 only the kinds of value that were recognised are offered', async () => {
  mockFetch(
    { status: 200, body: CHEESE }, // 每 100 g 和每份都有
    { status: 200, body: { ...CHEESE, serving_weight_g: null, carb_per_serving: null } }, // 只有每 100 g
    { status: 200, body: { ...CHEESE, carb_per_100g: null } }, // 只有每份
  )
  await openPhoto()
  await lookUp()
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('2.5')
  await userEvent.click(screen.getByRole('button', { name: 'Per serving' }))
  expect(screen.getByLabelText('Serving size')).toHaveValue('25')
  expect(screen.getByLabelText('Carbohydrate per serving')).toHaveValue('0.625')

  await userEvent.click(screen.getByRole('tab', { name: 'Photo' }))
  await lookUp()
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('2.5')
  expect(screen.queryByRole('button', { name: 'Per serving' })).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('tab', { name: 'Photo' }))
  await lookUp()
  expect(screen.getByLabelText('Carbohydrate per serving')).toHaveValue('0.625')
  expect(screen.queryByRole('button', { name: 'Per 100 g' })).not.toBeInTheDocument()

  // 手工填写：两种都提供
  await userEvent.click(screen.getByRole('tab', { name: 'Search' }))
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  expect(screen.getByRole('button', { name: 'Per serving' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Per 100 g' })).toBeInTheDocument()
})

test('C06/R01 a barcode read from the photo is looked up; the nutrition table is not read', async () => {
  const fetchMock = mockFetch()
  decodeBarcode.mockResolvedValue(CODE)
  await openPhoto()
  await upload()
  expect(await screen.findByLabelText('Carbohydrate per 100 g')).toHaveValue('2.5')
  expect(fetchMock.mock.calls[0][0]).toBe(`/api/barcode/${CODE}`)
  expect(recognizeText).not.toHaveBeenCalled()
})

test('C09/C14/R02 no barcode: the nutrition table fills the form, and "Use this food" needs the check box', async () => {
  const fetchMock = mockFetch()
  decodeBarcode.mockResolvedValue(null)
  recognizeText.mockResolvedValue(AU_TEXT)
  await openPhoto()
  await upload()
  expect(await screen.findByLabelText('Carbohydrate per 100 g')).toHaveValue('2.5')
  expect(fetchMock).not.toHaveBeenCalled()
  expect(screen.getByText('Filled in from the nutrition table photo')).toBeInTheDocument()
  expect(screen.getByText('Recognised: CARBOHYDRATE <1.0 g <1% 2.5 g')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'View this product on Open Food Facts' })).not.toBeInTheDocument()

  const use = screen.getByRole('button', { name: 'Use this food' })
  expect(use).toBeDisabled()
  await userEvent.click(screen.getByRole('checkbox', { name: /I have checked the carbohydrate value/ }))
  expect(use).toBeEnabled()
  await userEvent.click(use)
  expect(within(screen.getByTestId('selected-food')).getByText('From nutrition table photo')).toBeInTheDocument()
})

test('C09/R03 barcode without carbohydrate: values from the table, product name from Open Food Facts, with a note', async () => {
  mockFetch({ status: 200, body: { ...CHEESE, carb_per_100g: null, carb_per_serving: null, warnings: ['BARCODE_NO_CARB'] } })
  decodeBarcode.mockResolvedValue(CODE)
  recognizeText.mockResolvedValue(AU_TEXT)
  await openPhoto()
  await upload()
  expect(await screen.findByLabelText('Carbohydrate per 100 g')).toHaveValue('2.5')
  expect(screen.getByLabelText('Food name (optional)')).toHaveValue('PHILADELPHIA CREAM CHEESE')
  expect(screen.getByText(/The barcode gave no carbohydrate value/)).toBeInTheDocument()
  expect(screen.getByRole('checkbox')).not.toBeChecked()
})

test('C10/R04 neither barcode nor table: both reasons shown, with ways out', async () => {
  mockFetch()
  decodeBarcode.mockResolvedValue(null)
  recognizeText.mockResolvedValue('NUTRITION INFORMATION\nPROTEIN 1.6 g 3% 6.6 g')
  await openPhoto()
  await upload()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent("Couldn't read a carbohydrate value from this photo.")
  expect(alert).toHaveTextContent('Barcode: none found in the photo.')
  expect(alert).toHaveTextContent('Nutrition table: No carbohydrate value with a unit')
  expect(screen.getByRole('textbox', { name: 'Barcode number' })).toBeInTheDocument()
  await userEvent.click(within(alert).getByRole('button', { name: 'Fill in the label by hand' }))
  expect(screen.getByRole('tab', { name: 'Label' })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('')
  expect(screen.queryByText(/Filled in from/)).not.toBeInTheDocument()
})

test('C10/R06 text recognition failure is reported with the barcode reason', async () => {
  mockFetch({ status: 404, body: { error_code: 'BARCODE_NOT_FOUND', field: 'code' } })
  decodeBarcode.mockResolvedValue(CODE)
  recognizeText.mockRejectedValue(new Error('worker failed'))
  await openPhoto()
  await upload()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(`Barcode ${CODE}: This product is not in Open Food Facts.`)
  expect(alert).toHaveTextContent('Nutrition table: Text recognition failed')
})

const CRACKERS_PHONE = `NUTRITION INFORMATION
SERVING SIZE: 20 g (approx. 6 crackers)
AVG QTY % DAILY AVG QTY
PER SERVING INTAKE* PER 100g
CARBOHYDRATE 12.1 g 4 % 60.69`

test('C17 per-100 g value read without its unit (real phone photo): per-serving values are used, with a note', async () => {
  mockFetch()
  decodeBarcode.mockResolvedValue(null)
  recognizeText.mockResolvedValue(CRACKERS_PHONE)
  await openPhoto()
  await upload()
  expect(await screen.findByLabelText('Serving size')).toHaveValue('20')
  expect(screen.getByLabelText('Carbohydrate per serving')).toHaveValue('12.1')
  expect(screen.queryByRole('button', { name: 'Per 100 g' })).not.toBeInTheDocument() // 没识别到每 100 g
  expect(screen.getByText(/The per-100 g value could not be read clearly/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Use this food' })).toBeDisabled() // 仍须勾选“已核对”
})

test('C18 per serving and per 100 g disagree: nothing is filled in and the reason is shown', async () => {
  mockFetch()
  decodeBarcode.mockResolvedValue(null)
  recognizeText.mockResolvedValue(AU_TEXT.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE <1.0g <1% 25g'))
  await openPhoto()
  await upload()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent("Nutrition table: The per-serving and per-100 g carbohydrate values don't agree")
  expect(alert).toHaveTextContent('Recognised: CARBOHYDRATE <1.0g <1% 25g')
  expect(screen.getByRole('tab', { name: 'Photo' })).toHaveAttribute('aria-selected', 'true')
})

test('C11 US label: per serving with the "may include fibre" warning', async () => {
  mockFetch()
  decodeBarcode.mockResolvedValue(null)
  recognizeText.mockResolvedValue(US_TEXT)
  await openPhoto()
  await upload()
  expect(await screen.findByLabelText('Serving size')).toHaveValue('55')
  expect(screen.getByLabelText('Carbohydrate per serving')).toHaveValue('37')
  expect(screen.getByText(/includes dietary fibre, so the dose may be too high/)).toBeInTheDocument()
})

test('C08 manual barcode errors and a product without carbohydrate', async () => {
  mockFetch(
    { status: 404, body: { error_code: 'BARCODE_NOT_FOUND', field: 'code' } },
    { status: 502, body: { error_code: 'BARCODE_LOOKUP_FAILED', field: null } },
    { status: 200, body: { ...CHEESE, carb_per_100g: null, carb_per_serving: null, warnings: ['BARCODE_NO_CARB'] } },
  )
  await openPhoto()
  await lookUp()
  expect(await screen.findByRole('alert')).toHaveTextContent('This product is not in Open Food Facts.')

  await userEvent.click(screen.getByRole('button', { name: 'Look up' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not look up the barcode right now')

  await userEvent.click(screen.getByRole('button', { name: 'Look up' }))
  expect(await screen.findByText(/has no carbohydrate value for this product/)).toBeInTheDocument()
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Use this food' })).toBeDisabled()
})

test('C12 a recognised food is calculated like any label food; the request format is unchanged', async () => {
  const fetchMock = mockFetch()
  await openPhoto()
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
  await openPhoto()
  await lookUp()
  await userEvent.click(screen.getByRole('tab', { name: 'Search' }))
  await userEvent.click(screen.getByRole('tab', { name: 'Label' }))
  expect(screen.getByLabelText('Carbohydrate per 100 g')).toHaveValue('')
})
