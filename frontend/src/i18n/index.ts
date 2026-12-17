import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import zh from './zh.json'

export type Language = 'en' | 'zh'
export const LANGUAGES: readonly Language[] = ['en', 'zh']

// 设置保存在这个 key 下（见 state/SettingsContext.tsx）；这里只读取其中的 language，用于首屏语言
export const SETTINGS_STORAGE_KEY = 'mid-settings-v1'

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'zh'
}

// 浏览器语言：中文系 → zh，其余 → en
export function browserLanguage(): Language {
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

// 优先用已保存的设置；没有则按浏览器语言
export function detectLanguage(): Language {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (raw) {
      const saved: unknown = JSON.parse(raw)
      const lang = (saved as { language?: unknown } | null)?.language
      if (isLanguage(lang)) return lang
    }
  } catch {
    // 存储不可用或数据损坏：回退到浏览器语言
  }
  return browserLanguage()
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, zh: { translation: zh } },
  lng: detectLanguage(),
  fallbackLng: 'en',
  keySeparator: false, // key 是扁平字符串（如 "common.appTitle"）
  interpolation: { escapeValue: false },
})

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
})
document.documentElement.lang = i18n.language

export default i18n
