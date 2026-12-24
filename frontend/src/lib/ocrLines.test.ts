// 文字块拼行（lib/ocrLines.ts）。样本 __fixtures__/ocr/*.json 是 6 张真实照片（proj-info/source/t30-samples/）
// 经 PaddleOCR（PP-OCRv4 手机版）识别出的文字块，测试不加载模型。
import { describe, expect, test } from 'vitest'
import { boxesToLines, type TextBox } from './ocrLines'
import { NUTRITION_ML_AS_G, parseNutritionText } from './nutritionParse'

// 一个水平的文字块：左上角 (x, y)，宽 w，高 h；slope：每向右 1 像素向下多少像素（模拟斜拍）
function box(text: string, x: number, y: number, w: number, h = 20, slope = 0): TextBox {
  const dy = w * slope
  return { text, points: [[x, y + x * slope], [x + w, y + x * slope + dy], [x + w, y + x * slope + dy + h], [x, y + x * slope + h]] }
}

const fixtures = import.meta.glob<TextBox[]>('./__fixtures__/ocr/*.json', { eager: true, import: 'default' })
const fixture = (name: string): TextBox[] => fixtures[`./__fixtures__/ocr/${name}.json`]

describe('boxesToLines', () => {
  test('O01 boxes on one row join left to right; rows go top to bottom', () => {
    const boxes = [box('4.4g', 400, 52, 60), box('Sugars', 10, 100, 120), box('Carbohydrate', 10, 50, 160), box('11.0g', 200, 48, 60)]
    expect(boxesToLines(boxes)).toEqual(['Carbohydrate 11.0g 4.4g', 'Sugars'])
  })

  test('O02 a tilted photo: rows are not mixed up', () => {
    // 每向右 1 像素下降 0.08 像素：右边一列和下一行左边的高度差不多
    const s = 0.08
    const boxes = [
      box('Carbohydrate', 10, 100, 200, 20, s), box('5.0g', 300, 100, 60, 20, s), box('66.2g', 600, 100, 80, 20, s),
      box('Sugars', 10, 130, 120, 20, s), box('2.1g', 300, 130, 60, 20, s), box('27.0g', 600, 130, 80, 20, s),
    ]
    expect(boxesToLines(boxes)).toEqual(['Carbohydrate 5.0g 66.2g', 'Sugars 2.1g 27.0g'])
  })

  test('O03 empty boxes and boxes without four corners are ignored', () => {
    expect(boxesToLines([{ text: ' ', points: box('', 0, 0, 10).points }, { text: 'x', points: [] }, box('a', 0, 0, 10)])).toEqual(['a'])
  })
})

describe('real photos (PaddleOCR boxes → lines → nutrition parse)', () => {
  const draftOf = (name: string) => {
    const r = parseNutritionText(boxesToLines(fixture(name)).join('\n'))
    if (!r.ok) throw new Error(`${name}: ${r.error} (${r.evidence})`)
    return r.draft
  }

  test('O10 crackers, both photos (tesseract misread these: 121g / 60.69)', () => {
    for (const name of ['au-crackers-1', 'au-crackers-2']) {
      expect(draftOf(name)).toMatchObject({ mode: 'per100g', carbPer100g: 60.6, servingWeightG: 20, carbPerServing: 12.1 })
    }
  })

  test('O11 milk, per 100 mL, on a curved bottle', () => {
    const d = draftOf('au-milk-per100ml')
    expect(d).toMatchObject({ mode: 'per100g', carbPer100g: 4.4, servingWeightG: 250, carbPerServing: 11 })
    expect(d.warnings).toContain(NUTRITION_ML_AS_G)
  })

  test('O12 butter cookie tin, photographed at an angle', () => {
    expect(draftOf('dk-butter-cookies-tin')).toMatchObject({ mode: 'per100g', carbPer100g: 66.2, servingWeightG: 7.6, carbPerServing: 5 })
  })

  test('O13 cream cheese: per serving is "<1.0 g", so only per 100 g is filled in', () => {
    expect(draftOf('au-philly-cream-cheese')).toMatchObject({ mode: 'per100g', carbPer100g: 2.5, servingWeightG: 25, carbPerServing: null })
  })

  test('O14 "CARBOHYDRATE" on its own line, values on the "- Total" line below; serving column headed "per 25g"', () => {
    const d = draftOf('au-total-on-next-line')
    expect(d).toMatchObject({ mode: 'per100g', carbPer100g: 24.9, servingWeightG: 25, carbPerServing: 6.2, warnings: [] })
    expect(d.evidence).toBe('CARBOHYDRATE - Total 6.2g 24.9g')
  })
})
