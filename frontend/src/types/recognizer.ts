// 拍照识别接口类型（PRD 3.4、ARCHITECTURE 5.2、7）。Phase 1 只有类型，没有实现。
// 未来流程：拍照 → 返回候选 → 用户确认 → 转为 source: 'database' 的 MealItem，复用搜索流程。

export interface RecognitionCandidate {
  dataset: string
  foodId: string
  nameEn: string | null
  nameZh: string | null
  score: number // 0–1，仅用于排序显示，不参与计算
}

export interface FoodRecognizer {
  recognize(image: Blob, dataset: string): Promise<RecognitionCandidate[]>
}
