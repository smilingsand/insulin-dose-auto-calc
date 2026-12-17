import { expect, test } from 'vitest'
import en from './en.json'
import zh from './zh.json'

const enKeys = Object.keys(en).sort()
const zhKeys = Object.keys(zh).sort()

test('en.json and zh.json have identical keys', () => {
  expect(zhKeys.filter((k) => !enKeys.includes(k))).toEqual([])
  expect(enKeys.filter((k) => !zhKeys.includes(k))).toEqual([])
})

test('placeholders match between languages', () => {
  const placeholders = (s: string) => (s.match(/{{\s*\w+\s*}}/g) ?? []).sort().join(',')
  for (const key of enKeys) {
    const e = (en as Record<string, string>)[key]
    const z = (zh as Record<string, string>)[key]
    expect(placeholders(z), key).toBe(placeholders(e))
  }
})

test('no empty translations', () => {
  for (const [k, v] of [...Object.entries(en), ...Object.entries(zh)]) {
    expect(v.trim(), k).not.toBe('')
  }
})
