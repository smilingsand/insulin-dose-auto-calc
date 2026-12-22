// 一张照片自动判断（T30 第二版，T30-spec 第 8 节）：
//   ① 找条码 → 查 Open Food Facts，有碳水就预填（来源：条码）；
//   ② 找不到条码、或查不到碳水 → 识别同一张照片里的营养表（nutrition_photo_enabled 打开时）；
//   ③ 都不行 → 拍食物识别（T30.4 预留：recognizeFood 现在不提供）；
//   ④ 还不行 → 条码查到了产品就预填名称（碳水留空），否则返回两步各自的失败原因。
// 结果只用来预填“标签”，不加入本餐、不含重量（D1、D2）。照片只在浏览器里处理，只有条码数字发给后端（D5）。
import { ApiError, lookupBarcode } from '../api/client'
import { RECOGNITION } from '../params'
import type { BarcodeResponse, LabelDraft, RecognitionCandidate, RecognitionResult } from '../types/recognition'
import { decodeBarcode } from './barcodeDecode'
import { draftFromBarcode } from './barcodeDraft'
import { shrinkImage } from './image'
import { parseNutritionText } from './nutritionParse'
import { recognizeText, type OcrStage } from './ocr'

export type PhotoStage = 'barcode' | 'lookup' | 'ocrStarting' | 'ocrDownloading' | 'ocrReading' | 'food'

const OCR_STAGE: Record<OcrStage, PhotoStage> = {
  starting: 'ocrStarting',
  downloading: 'ocrDownloading', // 只有缓存里缺文件（第一次使用）时才会出现
  recognizing: 'ocrReading',
}

export interface PhotoDeps {
  decodeBarcode: (image: Blob) => Promise<string | null>
  lookupBarcode: (code: string) => Promise<BarcodeResponse>
  shrinkImage: (image: Blob) => Promise<Blob>
  recognizeText: (image: Blob, onStage: (stage: OcrStage) => void) => Promise<string>
  nutritionEnabled: boolean
  recognizeFood?: (image: Blob) => Promise<RecognitionCandidate[]> // T30.4
}

export const defaultPhotoDeps = (): PhotoDeps => ({
  decodeBarcode,
  lookupBarcode,
  shrinkImage: (image) => shrinkImage(image),
  recognizeText,
  nutritionEnabled: RECOGNITION.nutritionPhotoEnabled,
  // T30.4：实现后在 RECOGNITION.foodPhotoEnabled 打开时提供 recognizeFood（调用 POST /api/recognize）
})

export interface PhotoFailure {
  barcode: { code: string | null; error: string | null } // code 为 null：照片里没有条码
  nutrition: { error: string; evidence: string | null } | null // null：没有识别营养表（开关关闭）
}

export type PhotoOutcome = { ok: true; result: RecognitionResult } | { ok: false; failure: PhotoFailure }

// 条码读到了、但没查到碳水，数值改用营养表识别（E4）
export const PHOTO_BARCODE_NO_CARB = 'PHOTO_BARCODE_NO_CARB'

const hasCarb = (d: LabelDraft) => d.carbPer100g !== null || (d.carbPerServing !== null && d.servingWeightG !== null)
const labelDraft = (draft: LabelDraft): PhotoOutcome => ({ ok: true, result: { kind: 'labelDraft', draft } })

export async function recognizePhoto(
  image: Blob,
  onStage: (stage: PhotoStage) => void,
  deps: PhotoDeps = defaultPhotoDeps(),
): Promise<PhotoOutcome> {
  // ① 条码
  onStage('barcode')
  let code: string | null
  try {
    code = await deps.decodeBarcode(image)
  } catch {
    code = null // 读条码出错当作没有条码（R05）
  }
  let product: LabelDraft | null = null
  let barcodeError: string | null = null
  if (code) {
    onStage('lookup')
    try {
      product = draftFromBarcode(await deps.lookupBarcode(code))
      if (hasCarb(product)) return labelDraft(product)
    } catch (e) {
      barcodeError = e instanceof ApiError ? e.errorCode : 'UNKNOWN_ERROR'
    }
  }

  // ② 营养表
  let nutrition: PhotoFailure['nutrition'] = null
  if (deps.nutritionEnabled) {
    onStage('ocrStarting')
    try {
      const text = await deps.recognizeText(await deps.shrinkImage(image), (s) => onStage(OCR_STAGE[s]))
      const parsed = parseNutritionText(text)
      if (parsed.ok) {
        const d = parsed.draft
        return labelDraft(
          code
            ? {
                ...d,
                name: d.name ?? product?.name ?? null,
                barcode: product ? code : null, // 查到产品时保留 OFF 来源链接（名称来自 OFF）
                warnings: [PHOTO_BARCODE_NO_CARB, ...d.warnings],
              }
            : d,
        )
      }
      nutrition = { error: parsed.error, evidence: parsed.evidence }
    } catch {
      nutrition = { error: 'OCR_FAILED', evidence: null }
    }
  }

  // ③ 拍食物（T30.4 预留）
  if (deps.recognizeFood) {
    onStage('food')
    try {
      const candidates = await deps.recognizeFood(image)
      if (candidates.length > 0) return { ok: true, result: { kind: 'candidates', candidates } }
    } catch {
      // 拍食物失败不影响下面的提示
    }
  }

  // ④ 条码查到了产品（没有碳水）：预填名称，碳水留空，带 BARCODE_NO_CARB 提示
  if (product) return labelDraft(product)
  return { ok: false, failure: { barcode: { code, error: barcodeError }, nutrition } }
}
