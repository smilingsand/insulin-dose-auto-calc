import { describe, expect, test } from 'vitest'
import { inRange } from '../params'
import {
  SETTINGS_VERSION,
  initialSettings,
  isSettingsComplete,
  parseNumber,
  sanitizeSettings,
  validateSettings,
  type Settings,
} from './settings'

// 没有任何医疗参数的状态（用户清空后）；测试数据，不是应用默认值
const blank = (): Settings => ({
  ...initialSettings(),
  icrStrong: null,
  icrWeak: null,
  isf: null,
  targetBg: null,
  doseMin: null,
  doseMax: null,
})

const valid = (over: Partial<Settings> = {}): Settings => ({
  ...blank(),
  icrStrong: 10,
  icrWeak: 15,
  isf: 2,
  targetBg: 6,
  ...over,
})

describe('initialSettings', () => {
  test('starts from the values provided by the doctor (PRD 2.6), which are complete and valid', () => {
    const s = initialSettings()
    expect([s.icrStrong, s.icrWeak, s.isf, s.targetBg, s.doseMin, s.doseMax]).toEqual([5, 7, 2, 7, 0, 31])
    expect(s.visibleNutrients).toEqual([])
    expect(isSettingsComplete(s)).toBe(true)
  })

  test('cleared (null) settings are incomplete, so calculation is not allowed', () => {
    expect(isSettingsComplete(blank())).toBe(false)
  })
})

describe('validateSettings', () => {
  test('complete valid settings have no errors; dose limits are optional', () => {
    expect(validateSettings(valid())).toEqual({})
  })

  test('missing required parameters are reported as REQUIRED', () => {
    expect(validateSettings(blank())).toEqual({
      icrStrong: 'REQUIRED',
      icrWeak: 'REQUIRED',
      isf: 'REQUIRED',
      targetBg: 'REQUIRED',
    })
  })

  test('ICR / ISF must be > 0 and <= max (params.json)', () => {
    expect(validateSettings(valid({ icrStrong: 0 })).icrStrong).toBe('VALUE_OUT_OF_RANGE')
    expect(validateSettings(valid({ icrStrong: 0.1 })).icrStrong).toBeUndefined()
    expect(validateSettings(valid({ icrWeak: 100 })).icrWeak).toBeUndefined()
    expect(validateSettings(valid({ icrWeak: 100.1 })).icrWeak).toBe('VALUE_OUT_OF_RANGE')
    expect(validateSettings(valid({ isf: 0 })).isf).toBe('VALUE_OUT_OF_RANGE')
    expect(validateSettings(valid({ isf: 20 })).isf).toBeUndefined()
    expect(validateSettings(valid({ isf: 20.1 })).isf).toBe('VALUE_OUT_OF_RANGE')
  })

  test('target glucose range is inclusive at both ends', () => {
    expect(validateSettings(valid({ targetBg: 2.9 })).targetBg).toBe('VALUE_OUT_OF_RANGE')
    expect(validateSettings(valid({ targetBg: 3.0 })).targetBg).toBeUndefined()
    expect(validateSettings(valid({ targetBg: 15 })).targetBg).toBeUndefined()
    expect(validateSettings(valid({ targetBg: 15.1 })).targetBg).toBe('VALUE_OUT_OF_RANGE')
  })

  test('dose limits: 0–100, min <= max', () => {
    expect(validateSettings(valid({ doseMin: 0, doseMax: 100 }))).toEqual({})
    expect(validateSettings(valid({ doseMax: 100.5 })).doseMax).toBe('VALUE_OUT_OF_RANGE')
    expect(validateSettings(valid({ doseMin: -1 })).doseMin).toBe('VALUE_OUT_OF_RANGE')
    expect(validateSettings(valid({ doseMin: 5, doseMax: 5 }))).toEqual({})
    expect(validateSettings(valid({ doseMin: 6, doseMax: 5 })).doseMin).toBe('DOSE_MIN_GT_MAX')
  })

  test('isComplete follows validation', () => {
    expect(isSettingsComplete(valid())).toBe(true)
    expect(isSettingsComplete(valid({ isf: null }))).toBe(false)
    expect(isSettingsComplete(valid({ doseMin: 9, doseMax: 3 }))).toBe(false)
  })
})

describe('inRange', () => {
  test('bg range comes from params.json', () => {
    expect(inRange('bg_mmol', 0.9)).toBe(false)
    expect(inRange('bg_mmol', 1.0)).toBe(true)
    expect(inRange('bg_mmol', 33.3)).toBe(true)
    expect(inRange('bg_mmol', 33.4)).toBe(false)
    expect(inRange('bg_mmol', NaN)).toBe(false)
  })
})

describe('parseNumber', () => {
  test.each([
    ['10', 10],
    [' 5.5 ', 5.5],
    ['5,5', 5.5],
    ['.5', 0.5],
    ['5.', 5],
  ])('parses %j', (text, expected) => expect(parseNumber(text)).toBe(expected))

  test.each(['', ' ', 'abc', '-1', '1e3', '1.2.3', '5 g'])('rejects %j', (text) => expect(parseNumber(text)).toBeNull())
})

describe('sanitizeSettings', () => {
  test('round-trips a saved settings object', () => {
    const s = valid({ doseMax: 20, datasetId: 'cn_food', language: 'zh', visibleNutrients: ['fat_g', 'sodium_mg'] })
    expect(sanitizeSettings({ version: SETTINGS_VERSION, ...s })).toEqual(s)
  })

  test('rejects non-objects and wrong versions', () => {
    expect(sanitizeSettings(null)).toBeNull()
    expect(sanitizeSettings('x')).toBeNull()
    expect(sanitizeSettings({ ...valid(), version: 999 })).toBeNull()
    expect(sanitizeSettings(valid())).toBeNull() // 没有 version
  })

  test('bad fields fall back per field instead of being trusted', () => {
    const s = sanitizeSettings({
      version: SETTINGS_VERSION,
      language: 'fr',
      datasetId: 'nope',
      icrStrong: '10',
      icrWeak: NaN,
      isf: 2,
      targetBg: null,
      visibleNutrients: ['fat_g', 'bogus', 'fat_g'],
    })
    expect(s).not.toBeNull()
    expect(s!.datasetId).toBe('ausnut2023')
    expect(s!.icrStrong).toBeNull() // 字符串数字不被信任，更不会被当成默认值
    expect(s!.icrWeak).toBeNull()
    expect(s!.isf).toBe(2)
    expect(s!.visibleNutrients).toEqual(['fat_g'])
  })
})
