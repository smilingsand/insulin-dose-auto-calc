import type { Language } from '../i18n'
import type { FoodNames } from '../types/food'

// 当前语言的名称优先，缺失则用另一语言；另一语言的名称（若有且不同）作为副标题
export function displayFoodName(names: FoodNames, lang: Language): { primary: string; secondary: string | null } {
  const own = lang === 'zh' ? names.nameZh : names.nameEn
  const other = lang === 'zh' ? names.nameEn : names.nameZh
  const primary = own ?? other ?? ''
  const secondary = own && other && other !== own ? other : null
  return { primary, secondary }
}
