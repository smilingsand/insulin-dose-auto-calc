// 拍照识别（PRD 3.4，T30；设计见 ARCHITECTURE 7）。
// 第一期（T30.2 扫条码、T30.3 拍营养表）的结果只用来预填“标签”输入（LabelDraft），用户核对后才加入本餐。
// 第二期（T30.4 大模型识别饭菜，以后做）返回食品表候选（RecognitionCandidate），用户确认后转为 source: 'database'。
// 两种结果都不含重量：重量永远由用户称重填写（T30 D2）。

export type LabelDraftOrigin = 'barcode' | 'nutritionScan'

// 预填“标签”输入的内容。数值缺失为 null，用户在标签输入里补填或修改。
export interface LabelDraft {
  origin: LabelDraftOrigin
  mode: 'per100g' | 'perServing'
  carbPer100g: number | null
  servingWeightG: number | null
  carbPerServing: number | null
  name: string | null
  barcode: string | null // 扫条码时的条码（用于 Open Food Facts 来源链接）
  evidence: string | null // 识别到的原文行，让用户和包装对照
  warnings: string[] // 提示码，显示为 warning.<CODE>
}

// T30.4 预留：食品表里的候选食品
export interface RecognitionCandidate {
  dataset: string
  foodId: string
  nameEn: string | null
  nameZh: string | null
  score: number // 0–1，仅用于排序显示，不参与计算
}

export type RecognitionResult =
  | { kind: 'labelDraft'; draft: LabelDraft }
  | { kind: 'candidates'; candidates: RecognitionCandidate[] } // T30.4

// T30.4 预留：调用 POST /api/recognize 的识别器
export interface FoodRecognizer {
  recognize(image: Blob, dataset: string): Promise<RecognitionCandidate[]>
}

// GET /api/barcode/{code}（ARCHITECTURE 4.5）
export interface BarcodeResponse {
  code: string
  name: string | null
  brand: string | null
  carb_per_100g: number | null
  serving_weight_g: number | null
  carb_per_serving: number | null
  warnings: string[]
}
