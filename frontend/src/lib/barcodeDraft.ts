// /api/barcode 的结果 → 预填“标签”的内容（T30.2）。只预填，不计算、不加入本餐。
import type { BarcodeResponse, LabelDraft } from '../types/recognition'

function productName(r: BarcodeResponse): string | null {
  if (r.brand && r.name && !r.name.toLowerCase().includes(r.brand.toLowerCase())) return `${r.brand} ${r.name}`
  return r.name ?? r.brand
}

export function draftFromBarcode(r: BarcodeResponse): LabelDraft {
  const base = {
    origin: 'barcode' as const,
    name: productName(r),
    barcode: r.code,
    evidence: null,
    warnings: r.warnings,
    servingWeightG: null,
    carbPerServing: null,
  }
  if (r.carb_per_100g !== null) return { ...base, mode: 'per100g', carbPer100g: r.carb_per_100g }
  if (r.carb_per_serving !== null && r.serving_weight_g !== null) {
    return {
      ...base,
      mode: 'perServing',
      carbPer100g: null,
      servingWeightG: r.serving_weight_g,
      carbPerServing: r.carb_per_serving,
    }
  }
  return { ...base, mode: 'per100g', carbPer100g: null }
}
