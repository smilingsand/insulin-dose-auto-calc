// /api/barcode 的结果 → 预填“标签”的内容（T30.2）。只预填，不计算、不加入本餐。
import type { BarcodeResponse, LabelDraft } from '../types/recognition'

function productName(r: BarcodeResponse): string | null {
  if (r.brand && r.name && !r.name.toLowerCase().includes(r.brand.toLowerCase())) return `${r.brand} ${r.name}`
  return r.name ?? r.brand
}

// 每 100 g 和每份（每份碳水 + 每份重量）有哪种就填哪种；两种都有时默认“每 100 g”。
// 标签输入只显示识别到的填法（都没有时两种都显示，供手工填写）。
export function draftFromBarcode(r: BarcodeResponse): LabelDraft {
  const hasServing = r.carb_per_serving !== null && r.serving_weight_g !== null
  return {
    origin: 'barcode',
    name: productName(r),
    barcode: r.code,
    evidence: null,
    warnings: r.warnings,
    mode: r.carb_per_100g === null && hasServing ? 'perServing' : 'per100g',
    carbPer100g: r.carb_per_100g,
    servingWeightG: hasServing ? r.serving_weight_g : null,
    carbPerServing: hasServing ? r.carb_per_serving : null,
  }
}
