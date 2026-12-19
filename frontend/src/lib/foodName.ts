import type { Language } from '../i18n'
import type { FoodNames, MealItem } from '../types/food'

// 当前语言的名称优先，缺失则用另一语言；另一语言的名称（若有且不同）作为副标题
export function displayFoodName(names: FoodNames, lang: Language): { primary: string; secondary: string | null } {
  const own = lang === 'zh' ? names.nameZh : names.nameEn
  const other = lang === 'zh' ? names.nameEn : names.nameZh
  const primary = own ?? other ?? ''
  const secondary = own && other && other !== own ? other : null
  return { primary, secondary }
}

// 本餐里一项食品的显示名：数据库食品按语言取名；标签食品用用户填的名称，没填时用 labelDefault（已翻译的"包装标签食品"）
export function mealItemName(item: MealItem, lang: Language, labelDefault: string): { primary: string; secondary: string | null } {
  if (item.source === 'database') return displayFoodName(item.displayName, lang)
  return { primary: item.name || labelDefault, secondary: null }
}
