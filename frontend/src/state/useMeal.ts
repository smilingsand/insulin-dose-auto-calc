import { useCallback, useState } from 'react'
import { mulDecimal } from '../lib/decimal'
import { MAX_ITEMS } from '../params'
import type { IcrMode, MealItem } from '../types/food'

interface MealState {
  datasetId: string
  items: MealItem[]
  selection: number // 每次选择/清除食品加 1，用作重量输入框的 key（换食品后重量输入框清空）
  bg: number | null
  icrMode: IcrMode
}

// 当前餐状态（不持久化，ARCHITECTURE 5.1）。items 是数组，Phase 1 最多 MAX_ITEMS（params.json）项，选择新食品会替换旧的。
// 重量跟着食品走（MealItem.weightG），换食品后要重新填写；血糖和强/弱与食品无关，保留。
// 食品表（datasetId）变化时清空已选食品（PRD 3.5）。强/弱默认"强"（PRD 3.1）。
export function useMeal(datasetId: string) {
  const [state, setState] = useState<MealState>({ datasetId, items: [], selection: 0, bg: null, icrMode: 'strong' })

  // 渲染期间调整状态：食品表变了就丢掉旧的已选食品
  let current = state
  if (state.datasetId !== datasetId) {
    current = { ...state, datasetId, items: [], selection: state.selection + 1 }
    setState(current)
  }

  const selectItem = useCallback(
    (item: MealItem) =>
      setState((s) => ({ ...s, items: [...s.items, item].slice(-MAX_ITEMS), selection: s.selection + 1 })),
    [],
  )
  const clearItems = useCallback(() => setState((s) => ({ ...s, items: [], selection: s.selection + 1 })), [])
  const setItemWeight = useCallback(
    (index: number, weightG: number | null) =>
      setState((s) => ({ ...s, items: s.items.map((it, i) => (i === index ? { ...it, weightG } : it)) })),
    [],
  )
  // 按"每份"填写的标签食品：输入份数，重量 = 份数 × 每份重量（精确相乘）
  const setItemServings = useCallback(
    (index: number, servings: number | null) =>
      setState((s) => ({
        ...s,
        items: s.items.map((it, i) => {
          if (i !== index || it.source !== 'label' || !it.perServing) return it
          return { ...it, servings, weightG: servings === null ? null : mulDecimal(servings, it.perServing.weightG) }
        }),
      })),
    [],
  )
  const setBg = useCallback((bg: number | null) => setState((s) => ({ ...s, bg })), [])
  const setIcrMode = useCallback((icrMode: IcrMode) => setState((s) => ({ ...s, icrMode })), [])

  return {
    items: current.items,
    selection: current.selection,
    bg: current.bg,
    icrMode: current.icrMode,
    selectItem,
    clearItems,
    setItemWeight,
    setItemServings,
    setBg,
    setIcrMode,
  }
}

export type Meal = ReturnType<typeof useMeal>
