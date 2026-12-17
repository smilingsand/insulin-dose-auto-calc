import { expect, test } from 'vitest'
import { displayFoodName } from './foodName'

const both = { nameEn: 'Rice, boiled', nameZh: '米饭' }

test('current language first, other language as subtitle', () => {
  expect(displayFoodName(both, 'zh')).toEqual({ primary: '米饭', secondary: 'Rice, boiled' })
  expect(displayFoodName(both, 'en')).toEqual({ primary: 'Rice, boiled', secondary: '米饭' })
})

test('falls back to the other language when the current one is missing', () => {
  expect(displayFoodName({ nameEn: 'Rice', nameZh: null }, 'zh')).toEqual({ primary: 'Rice', secondary: null })
  expect(displayFoodName({ nameEn: null, nameZh: '米饭' }, 'en')).toEqual({ primary: '米饭', secondary: null })
})
