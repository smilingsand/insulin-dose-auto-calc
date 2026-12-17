import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import i18n, { SETTINGS_STORAGE_KEY } from '../i18n'
import {
  SETTINGS_VERSION,
  initialSettings,
  sanitizeSettings,
  validateSettings,
  type Settings,
  type SettingsErrors,
} from './settings'

interface SettingsContextValue {
  settings: Settings
  updateSettings: (partial: Partial<Settings>) => void
  clearSettings: () => void
  errors: SettingsErrors
  isComplete: boolean
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

const serialize = (s: Settings) => ({ version: SETTINGS_VERSION, ...s })

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useLocalStorage<Settings>(
    SETTINGS_STORAGE_KEY,
    initialSettings,
    sanitizeSettings,
    serialize,
  )

  // 语言切换即时生效
  useEffect(() => {
    void i18n.changeLanguage(settings.language)
  }, [settings.language])

  const updateSettings = useCallback(
    (partial: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...partial })),
    [setSettings],
  )
  const clearSettings = useCallback(() => setSettings(initialSettings()), [setSettings])

  const value = useMemo<SettingsContextValue>(() => {
    const errors = validateSettings(settings)
    return { settings, updateSettings, clearSettings, errors, isComplete: Object.keys(errors).length === 0 }
  }, [settings, updateSettings, clearSettings])

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider')
  return ctx
}
