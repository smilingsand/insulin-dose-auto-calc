import { useCallback, useRef, useState } from 'react'
import { mulDecimal } from '../lib/decimal'
import { MAX_ITEMS } from '../params'
import type { IcrMode, MealItem } from '../types/food'

// 本餐里的一项食品：MealItem + 页面内唯一的 uid（React key、展开状态、删除都按 uid，不按下标）
export type MealEntry = MealItem & { uid: number }

interface MealState {
  datasetId: string
  items: MealEntry[]
  expandedUid: number | null // 同一时间只展开一张食品卡片（ARCHITECTURE 5.4）
  bg: number | null
  icrMode: IcrMode
}

// 当前餐状态（不持久化，ARCHITECTURE 5.1）。Phase 2（T20）：一餐最多 MAX_ITEMS（params.json）项，可增删；
// 同一种食品可以重复添加，各自一行、各自的重量。重量跟着食品项走（MealItem.weightG）；血糖和强/弱一餐只有一个。
// 食品表（datasetId）变化时清空整餐（PRD 3.5）。强/弱默认"强"（PRD 3.1）。
export function useMeal(datasetId: string) {
  const [state, setState] = useState<MealState>({ datasetId, items: [], expandedUid: null, bg: null, icrMode: 'strong' })
  const nextUid = useRef(1)

  // 渲染期间调整状态：食品表变了就丢掉整餐的食品
  let current = state
  if (state.datasetId !== datasetId) {
    current = { ...state, datasetId, items: [], expandedUid: null }
    setState(current)
  }

  // 加入一项并展开它；已到上限时不加入，返回 null
  const addItem = useCallback(
    (item: MealItem): number | null => {
      if (current.items.length >= MAX_ITEMS) return null
      const uid = nextUid.current++
      setState((s) => (s.items.length >= MAX_ITEMS ? s : { ...s, items: [...s.items, { ...item, uid }], expandedUid: uid }))
      return uid
    },
    [current.items.length],
  )
  // 删除一项；删的是展开的那张时，改为展开最后一项
  const removeItem = useCallback(
    (uid: number) =>
      setState((s) => {
        const items = s.items.filter((it) => it.uid !== uid)
        const expandedUid = s.expandedUid === uid ? (items.at(-1)?.uid ?? null) : s.expandedUid
        return { ...s, items, expandedUid }
      }),
    [],
  )
  const clearItems = useCallback(() => setState((s) => ({ ...s, items: [], expandedUid: null })), [])
  // 重新开始（PRD 3.11）：食品、血糖、强/弱都回到刚打开页面的状态；食品表不变
  const resetMeal = useCallback(
    () => setState((s) => ({ datasetId: s.datasetId, items: [], expandedUid: null, bg: null, icrMode: 'strong' })),
    [],
  )
  const expandItem = useCallback((uid: number) => setState((s) => ({ ...s, expandedUid: uid })), [])
  const setItemWeight = useCallback(
    (uid: number, weightG: number | null) =>
      setState((s) => ({
        ...s,
        items: s.items.map((it) => (it.uid === uid && it.source !== 'carb' ? { ...it, weightG } : it)),
      })),
    [],
  )
  // 直接输入碳水的项：没有重量，改的就是碳水克数
  const setItemCarb = useCallback(
    (uid: number, carbG: number | null) =>
      setState((s) => ({
        ...s,
        items: s.items.map((it) => (it.uid === uid && it.source === 'carb' ? { ...it, carbG } : it)),
      })),
    [],
  )
  // 按"每份"填写的标签食品：输入份数，重量 = 份数 × 每份重量（精确相乘）
  const setItemServings = useCallback(
    (uid: number, servings: number | null) =>
      setState((s) => ({
        ...s,
        items: s.items.map((it) => {
          if (it.uid !== uid || it.source !== 'label' || !it.perServing) return it
          return { ...it, servings, weightG: servings === null ? null : mulDecimal(servings, it.perServing.weightG) }
        }),
      })),
    [],
  )
  const setBg = useCallback((bg: number | null) => setState((s) => ({ ...s, bg })), [])
  const setIcrMode = useCallback((icrMode: IcrMode) => setState((s) => ({ ...s, icrMode })), [])

  return {
    items: current.items,
    expandedUid: current.expandedUid,
    bg: current.bg,
    icrMode: current.icrMode,
    isFull: current.items.length >= MAX_ITEMS,
    addItem,
    removeItem,
    clearItems,
    resetMeal,
    expandItem,
    setItemWeight,
    setItemServings,
    setItemCarb,
    setBg,
    setIcrMode,
  }
}

export type Meal = ReturnType<typeof useMeal>
