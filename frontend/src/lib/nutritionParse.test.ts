// T30.3 营养表解析（测试编号见 proj-info/T30-spec-CN.md 3.2）。样本是文字识别理想输出的文字，不跑真实 OCR。
import { describe, expect, test } from 'vitest'
import { draftFromBarcode } from './barcodeDraft'
import { isGtinFormat } from './gtin'
import { NUTRITION_MAY_INCLUDE_FIBER, NUTRITION_ML_AS_G, NUTRITION_PER100G_UNREADABLE, parseNutritionText } from './nutritionParse'

// 样本 1：澳洲奶酪（proj-info/source/t30-samples/au-philly-cream-cheese.jpg）
const AU_CHEESE = `NUTRITION INFORMATION
SERVINGS PER PACKAGE: 10   SERVING SIZE: 25g
AVG QTY PER SERVING  % DAILY INTAKE* PER SERVING  AVG QTY PER 100g
ENERGY 317 kJ 4% 1270 kJ
PROTEIN 1.6 g 3% 6.6 g
FAT - TOTAL 7.5 g 11% 30.1 g
- SATURATED 5.2 g 22% 21.0 g
CARBOHYDRATE <1.0 g <1% 2.5 g
- SUGARS <1.0 g 1% 2.5 g
SODIUM 90 mg 4% 362 mg`

// 样本 2：中国标签，每 100 克（按 GB 28050 格式编写）
const CN_PER_100G = `营养成分表
项目 每100克 营养素参考值%
能量 1680千焦 20%
蛋白质 6.5克 11%
脂肪 18.0克 30%
碳水化合物 62.3克 21%
钠 400毫克 20%`

const CN_PER_SERVING = `营养成分表
项目 每份(30克) 营养素参考值%
能量 504千焦 6%
蛋白质 2.0克 3%
脂肪 5.4克 9%
碳水化合物 18.7克 6%
钠 120毫克 6%`

const EU = `Nutrition declaration per 100 g
Energy 1046 kJ / 250 kcal
Fat 3,2 g
of which saturates 1,1 g
Carbohydrate 12,5 g
of which sugars 3,1 g
Protein 8,0 g
Salt 0,9 g`

const US = `Nutrition Facts
8 servings per container
Serving size 2/3 cup (55g)
Amount per serving
Calories 230
% Daily Value*
Total Fat 8g 10%
Sodium 160mg 7%
Total Carbohydrate 37g 13%
Dietary Fiber 4g 14%
Total Sugars 12g
Protein 3g`

function draftOf(text: string) {
  const r = parseNutritionText(text)
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`)
  return r.draft
}

function errorOf(text: string) {
  const r = parseNutritionText(text)
  if (r.ok) throw new Error('expected an error')
  return r.error
}

describe('parseNutritionText', () => {
  test('P01 Australian cheese: per-100 g column, not the per-serving "<1.0 g", not the sugars row', () => {
    const d = draftOf(AU_CHEESE)
    expect(d).toMatchObject({ origin: 'nutritionScan', mode: 'per100g', carbPer100g: 2.5, servingWeightG: 25, warnings: [] })
    expect(d.evidence).toBe('CARBOHYDRATE <1.0 g <1% 2.5 g')
    // 糖那一行数值不同时也不会被取到
    expect(draftOf(AU_CHEESE.replace('- SUGARS <1.0 g 1% 2.5 g', '- SUGARS <1.0 g 1% 1.8 g')).carbPer100g).toBe(2.5)
  })

  test('P01 header split over several lines still gives the right column order', () => {
    const split = AU_CHEESE.replace(
      'AVG QTY PER SERVING  % DAILY INTAKE* PER SERVING  AVG QTY PER 100g',
      'AVG QTY  % DAILY  AVG QTY\nPER SERVING  INTAKE*  PER 100g\nPER SERVING',
    )
    expect(draftOf(split).carbPer100g).toBe(2.5)
  })

  test('P02 Chinese label per 100 g: percent, kJ and mg values are not used', () => {
    expect(draftOf(CN_PER_100G)).toMatchObject({ mode: 'per100g', carbPer100g: 62.3 })
  })

  test('P03 Chinese label per serving (30 g)', () => {
    expect(draftOf(CN_PER_SERVING)).toMatchObject({ mode: 'perServing', servingWeightG: 30, carbPerServing: 18.7, carbPer100g: null })
  })

  test('P04 European label with decimal commas', () => {
    expect(draftOf(EU)).toMatchObject({ mode: 'per100g', carbPer100g: 12.5 })
  })

  test('P05 US label: per serving 55 g, 37 g, with the "may include fibre" warning', () => {
    expect(draftOf(US)).toMatchObject({
      mode: 'perServing',
      servingWeightG: 55,
      carbPerServing: 37,
      warnings: [NUTRITION_MAY_INCLUDE_FIBER],
    })
  })

  test('P06 numbers without a unit are never used (2.5g misread as 2.59)', () => {
    // 不采用，并说明真实原因“没读出单位”（2026-12-22）
    expect(errorOf(AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE <1.0 g <1% 2.59'))).toBe(
      'NUTRITION_UNIT_UNREADABLE',
    )
    expect(errorOf(CN_PER_100G.replace('碳水化合物 62.3克 21%', '碳水化合物 62.3 21%'))).toBe('NUTRITION_UNIT_UNREADABLE')
    // 一个数都没有
    expect(errorOf(CN_PER_100G.replace('碳水化合物 62.3克 21%', '碳水化合物 21%'))).toBe('NUTRITION_NOT_FOUND')
  })

  test('P07 a "less than" value is not exact and is not filled in', () => {
    expect(errorOf(AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE <1.0 g <1% <1.0 g'))).toBe(
      'NUTRITION_LESS_THAN',
    )
    const r = parseNutritionText(CN_PER_100G.replace('62.3克', '<0.5克'))
    expect(r).toEqual({ ok: false, error: 'NUTRITION_LESS_THAN', evidence: '碳水化合物 <0.5克 21%' })
  })

  test('P08 no carbohydrate row', () => {
    expect(errorOf('NUTRITION INFORMATION\nPROTEIN 1.6 g')).toBe('NUTRITION_NOT_FOUND')
    expect(errorOf('')).toBe('NUTRITION_NOT_FOUND')
  })

  test('P09 a value outside the allowed range is not filled in', () => {
    expect(errorOf(CN_PER_100G.replace('62.3克', '150克'))).toBe('NUTRITION_OUT_OF_RANGE')
    // 每份碳水大于每份重量：换算后超过 100 g/100 g
    expect(errorOf(CN_PER_SERVING.replace('18.7克', '31克'))).toBe('NUTRITION_OUT_OF_RANGE')
  })

  test('P10 two carbohydrate rows that disagree are not filled in', () => {
    const text = CN_PER_100G.replace('碳水化合物 62.3克 21%', '碳水化合物 62.3克 21%\n碳水化合物 26.3克 9%')
    expect(errorOf(text)).toBe('NUTRITION_AMBIGUOUS')
    // 两行相同则没有矛盾
    expect(draftOf(CN_PER_100G.replace('碳水化合物 62.3克 21%', '碳水化合物 62.3克 21%\n碳水化合物 62.3克 21%')).carbPer100g).toBe(62.3)
  })

  test('P11 columns that cannot be identified are not filled in', () => {
    // 没有表头
    expect(errorOf('Carbohydrate 12.5 g')).toBe('NUTRITION_COLUMN_UNKNOWN')
    // 两列表头但只识别出一个数
    expect(errorOf(AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE 2.5 g'))).toBe('NUTRITION_COLUMN_UNKNOWN')
    // 只有每份、找不到每份重量
    expect(errorOf('Amount per serving\nTotal Carbohydrate 37g 13%')).toBe('NUTRITION_NO_SERVING_SIZE')
  })

  test('P18 liquid labels: mL is used as g (1 mL ≈ 1 g), with a note', () => {
    const milk = [
      'SERVINGS PER PACKAGE: 12 SERVING SIZE: 250 mL',
      'Ave.Qty. %DI Per Ave.Qty.',
      'Per Serving Serving Per 100 mL',
      'Carbohydrate 11.0 g 4% 4.4 g',
      '- Sugars 11.0 g 12% 4.4 g',
    ].join('\n')
    const d = draftOf(milk)
    expect(d).toMatchObject({ mode: 'per100g', carbPer100g: 4.4, servingWeightG: 250, carbPerServing: 11 })
    expect(d.warnings).toContain(NUTRITION_ML_AS_G)
    // 只有每 100 mL 一列
    const only = draftOf('Average quantity per 100 mL\nCarbohydrate 10.6 g')
    expect(only).toMatchObject({ mode: 'per100g', carbPer100g: 10.6, servingWeightG: null })
    expect(only.warnings).toContain(NUTRITION_ML_AS_G)
    // 每份按 mL：交叉校验照样做（250 mL 含 11.0 g → 每 100 约 4.4 g；读成 44 g 就对不上）
    expect(errorOf(milk.replace('4% 4.4 g', '4% 44 g'))).toBe('NUTRITION_INCONSISTENT')
    // 只按每份预填、每份重量是 mL
    const perServing = draftOf('SERVING SIZE: 250 mL\nPer Serving\nCarbohydrate 11.0 g')
    expect(perServing).toMatchObject({ mode: 'perServing', carbPerServing: 11, servingWeightG: 250 })
    expect(perServing.warnings).toContain(NUTRITION_ML_AS_G)
    // g 标签不加这条提示
    expect(draftOf(AU_CHEESE).warnings).not.toContain(NUTRITION_ML_AS_G)
  })

  test('P13 cross-check: per serving and per 100 g disagree (decimal point lost) → not filled in', () => {
    const misread = AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE 0.6 g 1% 25 g')
    expect(errorOf(misread)).toBe('NUTRITION_INCONSISTENT')
    // 读对时一致
    expect(draftOf(AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE 0.6 g 1% 2.5 g')).warnings).toEqual([])
  })

  test('P16 "<" per serving sets an upper limit for per 100 g (cheese: < 1.0 g per 25 g → below 4 g)', () => {
    // 2026-12-22 实测：奶酪照片被读成 <1.0g <1% 25g
    expect(errorOf(AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE <1.0g <1% 25g'))).toBe('NUTRITION_INCONSISTENT')
    // 读对的 2.5 g 在上限以内；每份是“<”，不预填每份
    expect(draftOf(AU_CHEESE)).toMatchObject({ mode: 'per100g', carbPer100g: 2.5, carbPerServing: null })
  })

  test('P14 cross-check: consistent per-serving and per-100 g values give no warning', () => {
    const eu2 = 'Nutrition per 100 g | per portion (30 g)\nCarbohydrate 62.3 g 18.7 g\nof which sugars 3.1 g 0.9 g'
    expect(draftOf(eu2)).toMatchObject({ carbPer100g: 62.3, servingWeightG: 30, carbPerServing: 18.7, warnings: [] })
  })

  // 2026-12-22 用户手机实测的饼干营养表（每份 20 g；碳水每份 12.1 g、每 100 g 60.6 g）
  const CRACKERS = (carbLine: string) => `NUTRITION INFORMATION
SERVINGS PER PACKAGE: approx. 11
SERVING SIZE: 20 g (approx. 6 crackers)
AVG QTY % DAILY AVG QTY
PER SERVING INTAKE* PER 100g
PER SERVING
${carbLine}
- SUGARS 1.5 g 2 % 7.6 g`

  test('P15 per-100 g value without its unit ("g" read as "9"): fall back to the per-serving column', () => {
    expect(draftOf(CRACKERS('CARBOHYDRATE 12.1 g 4 % 60.69'))).toMatchObject({
      mode: 'perServing', carbPer100g: null, servingWeightG: 20, carbPerServing: 12.1,
      warnings: [NUTRITION_PER100G_UNREADABLE], evidence: 'CARBOHYDRATE 12.1 g 4 % 60.69',
    })
    // 读对时两种都预填
    expect(draftOf(CRACKERS('CARBOHYDRATE 12.1 g 4 % 60.6 g'))).toMatchObject({
      mode: 'per100g', carbPer100g: 60.6, servingWeightG: 20, carbPerServing: 12.1, warnings: [],
    })
    // 每 100 g 有单位、每份没读出单位：只用每 100 g
    expect(draftOf(CRACKERS('CARBOHYDRATE 12.19 4 % 60.6 g'))).toMatchObject({ mode: 'per100g', carbPer100g: 60.6, carbPerServing: null })
    // 两个小数点都丢了：606 g 超出范围；每份退路也换算超范围
    expect(errorOf(CRACKERS('CARBOHYDRATE 121g 4% 606g'))).toBe('NUTRITION_OUT_OF_RANGE')
  })

  test('P17 a value without its unit is reported as such, not as an unknown column', () => {
    // 奶酪实测：2.5 g 读成 259，每份又是“<”，没有可用的数
    expect(errorOf(AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE <1.0g <1% 259'))).toBe('NUTRITION_UNIT_UNREADABLE')
    expect(errorOf(AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE 1.09 <1% 259'))).toBe('NUTRITION_UNIT_UNREADABLE')
    // 多出一个无单位的数，格数对不上
    expect(errorOf(AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', 'CARBOHYDRATE 0.6 g 1% 259 1'))).toBe('NUTRITION_UNIT_UNREADABLE')
  })

  test('P19 carbohydrate values on the "Total" line right below the label', () => {
    const split = (below: string) => AU_CHEESE.replace('CARBOHYDRATE <1.0 g <1% 2.5 g', `CARBOHYDRATE\n${below}`)
    expect(draftOf(split('- Total 0.6 g 1% 2.5 g')).carbPer100g).toBe(2.5)
    // 单位、小于号等规则照旧
    expect(errorOf(split('- Total <1.0 g 1% 2.59'))).toBe('NUTRITION_UNIT_UNREADABLE')
    expect(errorOf(split('- Total <1.0 g 1% <1.0 g'))).toBe('NUTRITION_LESS_THAN')
    // 下一行不是“Total + 数值”时不取：糖、其他成分、没有名称的数字、隔了一行的 Total
    for (const below of ['- Sugars 0.6 g 1% 2.5 g', 'Total Fat 0.6 g 1% 2.5 g', '0.6 g 1% 2.5 g', '- Sugars 0.1 g 1% 0.4 g\n- Total 0.6 g 1% 2.5 g']) {
      expect(errorOf(split(below))).toBe('NUTRITION_NOT_FOUND')
    }
  })

  test('P20 "per 25g" heads the serving column only when it equals the stated serving size', () => {
    const table = (size: string) => `Serving size: ${size}\nper 25g per 100g\nCarbohydrate 6.2g 24.9g`
    expect(draftOf(table('25g'))).toMatchObject({ mode: 'per100g', carbPer100g: 24.9, servingWeightG: 25, carbPerServing: 6.2 })
    expect(errorOf(table('30g'))).toBe('NUTRITION_COLUMN_UNKNOWN')
  })

  test('full-width digits and units are normalised', () => {
    expect(draftOf(CN_PER_100G.replace('62.3克', '６２．３克')).carbPer100g).toBe(62.3)
  })
})

describe('barcode helpers', () => {
  test('P12 GTIN format check before looking up', () => {
    for (const ok of ['96385074', '012345678905', '9300650430419', '19300650430416', ' 9300650430419 ']) expect(isGtinFormat(ok)).toBe(true)
    for (const bad of ['', '1234567', '93006504304', '93006504304190000', '93006504304a9']) expect(isGtinFormat(bad)).toBe(false)
  })

  const resp = {
    code: '9300650430419',
    name: 'CREAM CHEESE',
    brand: 'PHILADELPHIA',
    carb_per_100g: 2.5,
    serving_weight_g: 25,
    carb_per_serving: 0.625,
    warnings: [],
  }

  test('barcode result with both kinds fills both, per 100 g first, with brand and name', () => {
    expect(draftFromBarcode(resp)).toEqual({
      origin: 'barcode',
      mode: 'per100g',
      carbPer100g: 2.5,
      servingWeightG: 25,
      carbPerServing: 0.625,
      name: 'PHILADELPHIA CREAM CHEESE',
      barcode: '9300650430419',
      evidence: null,
      warnings: [],
    })
  })

  test('barcode result with only per-serving values becomes a per-serving draft', () => {
    expect(draftFromBarcode({ ...resp, carb_per_100g: null, name: 'Philadelphia cream cheese' })).toMatchObject({
      mode: 'perServing',
      servingWeightG: 25,
      carbPerServing: 0.625,
      name: 'Philadelphia cream cheese',
    })
  })

  test('barcode result with only per 100 g leaves per serving empty', () => {
    expect(draftFromBarcode({ ...resp, serving_weight_g: null })).toMatchObject({
      mode: 'per100g', carbPer100g: 2.5, servingWeightG: null, carbPerServing: null,
    })
  })

  test('barcode result without carbohydrate leaves the value empty and keeps the warning', () => {
    const d = draftFromBarcode({ ...resp, carb_per_100g: null, carb_per_serving: null, warnings: ['BARCODE_NO_CARB'] })
    expect(d).toMatchObject({ mode: 'per100g', carbPer100g: null, warnings: ['BARCODE_NO_CARB'] })
  })
})
