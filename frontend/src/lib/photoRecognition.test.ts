// 一张照片自动判断的顺序（T30-spec 8.3 R01–R06）。依赖全部注入假实现，不加载识别库、不联网。
import { describe, expect, test, vi } from 'vitest'
import { ApiError } from '../api/client'
import type { BarcodeResponse } from '../types/recognition'
import { PHOTO_BARCODE_NO_CARB, recognizePhoto, type PhotoDeps } from './photoRecognition'
import type { OcrStage } from './ocrProtocol'

const CODE = '9300650430419'
const CHEESE: BarcodeResponse = {
  code: CODE, name: 'CREAM CHEESE', brand: 'PHILADELPHIA',
  carb_per_100g: 2.5, serving_weight_g: 25, carb_per_serving: 0.625, warnings: [],
}
const NO_CARB: BarcodeResponse = { ...CHEESE, carb_per_100g: null, carb_per_serving: null, warnings: ['BARCODE_NO_CARB'] }
const TABLE = `NUTRITION INFORMATION
SERVINGS PER PACKAGE: 10 SERVING SIZE: 25g
AVG QTY PER SERVING % DAILY INTAKE* PER SERVING AVG QTY PER 100g
CARBOHYDRATE 0.6 g <1% 2.5 g`
const photo = new Blob(['x'])

function deps(over: Partial<PhotoDeps> = {}): PhotoDeps {
  return {
    decodeBarcode: vi.fn(async () => CODE),
    lookupBarcode: vi.fn(async () => CHEESE),
    shrinkImage: vi.fn(async (b: Blob) => b),
    recognizeText: vi.fn(async () => TABLE),
    nutritionEnabled: true,
    ...over,
  }
}
const run = (d: PhotoDeps) => recognizePhoto(photo, () => {}, d)
const draftOf = async (d: PhotoDeps) => {
  const r = await run(d)
  if (!r.ok || r.result.kind !== 'labelDraft') throw new Error(JSON.stringify(r))
  return r.result.draft
}

describe('recognizePhoto', () => {
  test('R01 barcode with carbohydrate: pre-fill from the barcode and skip text recognition', async () => {
    const d = deps()
    expect(await draftOf(d)).toMatchObject({ origin: 'barcode', carbPer100g: 2.5, barcode: CODE })
    expect(d.recognizeText).not.toHaveBeenCalled()
  })

  test('R02 no barcode: read the nutrition table', async () => {
    const d = deps({ decodeBarcode: vi.fn(async () => null) })
    expect(await draftOf(d)).toMatchObject({ origin: 'nutritionScan', carbPer100g: 2.5, barcode: null, warnings: [] })
    expect(d.lookupBarcode).not.toHaveBeenCalled()
  })

  test('R03 barcode found but no carbohydrate: nutrition table values, OFF name kept, with a note', async () => {
    expect(await draftOf(deps({ lookupBarcode: vi.fn(async () => NO_CARB) }))).toMatchObject({
      origin: 'nutritionScan', carbPer100g: 2.5, name: 'PHILADELPHIA CREAM CHEESE', barcode: CODE,
      warnings: [PHOTO_BARCODE_NO_CARB],
    })
    // 未收录 / 查询失败：同样改用营养表，但没有 OFF 产品（不带名称和来源链接）
    for (const code of ['BARCODE_NOT_FOUND', 'BARCODE_LOOKUP_FAILED']) {
      const lookupBarcode = vi.fn(async () => Promise.reject(new ApiError(code, null, 404)))
      expect(await draftOf(deps({ lookupBarcode }))).toMatchObject({
        origin: 'nutritionScan', name: null, barcode: null, warnings: [PHOTO_BARCODE_NO_CARB],
      })
    }
  })

  test('R03 a cross-check failure means no pre-fill, with the reason', async () => {
    const misread = TABLE.replace('2.5 g', '25 g')
    const r = await run(deps({ decodeBarcode: vi.fn(async () => null), recognizeText: vi.fn(async () => misread) }))
    expect(r).toMatchObject({ ok: false, failure: { nutrition: { error: 'NUTRITION_INCONSISTENT' } } })
  })

  test('R04 neither works: report both reasons; no food step while it is switched off', async () => {
    const r = await run(deps({
      decodeBarcode: vi.fn(async () => null),
      recognizeText: vi.fn(async () => 'PROTEIN 1.6 g'),
    }))
    expect(r).toEqual({
      ok: false,
      failure: { barcode: { code: null, error: null }, nutrition: { error: 'NUTRITION_NOT_FOUND', evidence: null } },
    })
    const notFound = vi.fn(async () => Promise.reject(new ApiError('BARCODE_NOT_FOUND', 'code', 404)))
    const r2 = await run(deps({ lookupBarcode: notFound, recognizeText: vi.fn(async () => '') }))
    expect(r2).toMatchObject({ ok: false, failure: { barcode: { code: CODE, error: 'BARCODE_NOT_FOUND' } } })
  })

  test('R04 barcode product without carbohydrate and an unreadable table: pre-fill the name only', async () => {
    const d = await draftOf(deps({ lookupBarcode: vi.fn(async () => NO_CARB), recognizeText: vi.fn(async () => '') }))
    expect(d).toMatchObject({ origin: 'barcode', carbPer100g: null, name: 'PHILADELPHIA CREAM CHEESE', warnings: ['BARCODE_NO_CARB'] })
  })

  test('R04 nutrition step switched off: only the barcode reason', async () => {
    const d = deps({ decodeBarcode: vi.fn(async () => null), nutritionEnabled: false })
    expect(await run(d)).toEqual({ ok: false, failure: { barcode: { code: null, error: null }, nutrition: null } })
    expect(d.recognizeText).not.toHaveBeenCalled()
  })

  test('R05 barcode reader error counts as "no barcode"', async () => {
    const d = deps({ decodeBarcode: vi.fn(async () => Promise.reject(new Error('wasm failed'))) })
    expect(await draftOf(d)).toMatchObject({ origin: 'nutritionScan' })
  })

  test('R06 text recognition error is reported as OCR_FAILED', async () => {
    const r = await run(deps({ decodeBarcode: vi.fn(async () => null), recognizeText: vi.fn(async () => Promise.reject(new Error('x'))) }))
    expect(r).toMatchObject({ ok: false, failure: { nutrition: { error: 'OCR_FAILED' } } })
  })

  test('T30.4 hook: food candidates are returned when the barcode and table both fail', async () => {
    const candidates = [{ dataset: 'ausnut2023', foodId: '1', nameEn: 'Rice', nameZh: null, score: 0.9 }]
    const r = await run(deps({ decodeBarcode: vi.fn(async () => null), recognizeText: vi.fn(async () => ''), recognizeFood: vi.fn(async () => candidates) }))
    expect(r).toEqual({ ok: true, result: { kind: 'candidates', candidates } })
  })

  test('stages are reported in order', async () => {
    const stages: string[] = []
    await recognizePhoto(photo, (s) => stages.push(s), deps({
      lookupBarcode: vi.fn(async () => NO_CARB),
      recognizeText: vi.fn(async (_b: Blob, onStage: (s: OcrStage) => void) => {
        onStage('starting')
        onStage('downloading')
        onStage('starting')
        onStage('recognizing')
        return TABLE
      }),
    }))
    expect(stages).toEqual(['barcode', 'lookup', 'ocrStarting', 'ocrStarting', 'ocrDownloading', 'ocrStarting', 'ocrReading'])
  })
})
