import { useCallback, useState } from 'react'
import { MAX_ITEMS } from '../params'
import type { MealItem } from '../types/food'

// 当前餐状态（不持久化）。items 是数组，Phase 1 最多 MAX_ITEMS（params.json）项，选择新食品会替换旧的。
// 食品表（datasetId）变化时清空已选食品（PRD 3.5）。
export function useMeal(datasetId: string) {
  const [state, setState] = useState<{ datasetId: string; items: MealItem[] }>({ datasetId, items: [] })

  // 渲染期间调整状态：食品表变了就丢掉旧的已选食品
  let items = state.items
  if (state.datasetId !== datasetId) {
    items = []
    setState({ datasetId, items })
  }

  const selectItem = useCallback(
    (item: MealItem) => setState((s) => ({ ...s, items: [...s.items, item].slice(-MAX_ITEMS) })),
    [],
  )
  const clearItems = useCallback(() => setState((s) => ({ ...s, items: [] })), [])

  return { items, selectItem, clearItems }
}

export type Meal = ReturnType<typeof useMeal>
