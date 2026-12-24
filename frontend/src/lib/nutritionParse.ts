// 营养成分表文字（文字识别的结果）→ 预填“标签”的内容（T30.3，规则见 proj-info/T30-spec-CN.md 2.4）。
// 纯函数。识别出的数字直接影响碳水，所以规则偏保守：拿不准就不预填，让用户手工填写。
//   - 只认“碳水化合物 / carbohydrate”行，排除糖、纤维、of which 行；
//   - “碳水化合物”单独一行、数值在紧接的“- Total”行时，两行并成一行（只认 Total / 总量，不认别的名称）；
//   - 只认带 g / 克 单位的数（%、kJ、kcal、mg 一律不用；没有单位的数字不用，防止 2.5g 被识别成 2.59）；
//   - 带“<”的数不是精确值；超出 carb_per_100g 范围不预填；几行碳水互相矛盾不预填；
//   - 列：每 100 g / 每份，按表头出现顺序对应；判断不了就不预填；
//     表头不写“每份”而写“per 25g”时，和标签上的每份重量相同才当作每份那一列；
//   - 液体标签的 mL 按 g 用（每 100 mL 当每 100 g，每份 250 mL 当 250 g），加提示（2026-12-22 用户决定）；
//   - 每 100 g 那个数没读出单位、每份那个数有单位时，退一步按“每份”预填（2026-12-22 用户确认）；
//   - 美式标签（Total Carbohydrate + Dietary Fiber）加“可能含纤维”提示，数值不改（T30 D4）；
//   - 交叉校验（T30 E5，2026-12-22 加严）：知道每份重量时，每 100 g 必须和每份数值对得上；每份是“< x g”时，
//     每 100 g 不能超过 x × 100 ÷ 每份重量。对不上就不预填（NUTRITION_INCONSISTENT）。
import { carbPer100gFromServing } from './labelCarb'
import { inRange } from '../params'
import type { LabelDraft } from '../types/recognition'

export type NutritionParseError =
  | 'NUTRITION_NOT_FOUND' // 没有找到带单位的碳水数值
  | 'NUTRITION_LESS_THAN' // 只有“< x g”这种不精确的值
  | 'NUTRITION_OUT_OF_RANGE' // 数值超出允许范围
  | 'NUTRITION_AMBIGUOUS' // 几行碳水互相矛盾
  | 'NUTRITION_COLUMN_UNKNOWN' // 判断不了哪一列是每 100 g、哪一列是每份
  | 'NUTRITION_NO_SERVING_SIZE' // 只有每份碳水，找不到每份重量
  | 'NUTRITION_INCONSISTENT' // 每份和每 100 g 对不上（多半是读错了，例如丢了小数点）
  | 'NUTRITION_UNIT_UNREADABLE' // 需要的数值没读出单位（例如 g 被读成 9）

export type NutritionParseResult =
  | { ok: true; draft: LabelDraft }
  | { ok: false; error: NutritionParseError; evidence: string | null }

export const NUTRITION_MAY_INCLUDE_FIBER = 'NUTRITION_MAY_INCLUDE_FIBER'
// 每 100 g 那一栏没读出单位，改按“每份”那一栏预填
export const NUTRITION_PER100G_UNREADABLE = 'NUTRITION_PER100G_UNREADABLE'
// 标签用的是 mL（液体），已按 1 mL ≈ 1 g 换算
export const NUTRITION_ML_AS_G = 'NUTRITION_ML_AS_G'

// 标签上每份碳水通常取整到 1 g 以内：按 ±0.5 g 推算每 100 g 的合理区间，再各放宽 10%
const SERVING_ROUNDING_G = 0.5
const CROSS_CHECK_SLACK = 0.1

function consistent(per100: number, perServing: number, servingG: number): boolean {
  const lo = (Math.max(0, perServing - SERVING_ROUNDING_G) * 100) / servingG
  const hi = ((perServing + SERVING_ROUNDING_G) * 100) / servingG
  return per100 >= lo * (1 - CROSS_CHECK_SLACK) && per100 <= hi * (1 + CROSS_CHECK_SLACK)
}

// 每份是“< x g”：每 100 g 不能超过 x × 100 ÷ 每份重量（再放宽 10%）。例：每份 25 g 含 < 1.0 g → 每 100 g < 4 g
function belowServingLimit(per100: number, servingBelow: number, servingG: number): boolean {
  return per100 <= ((servingBelow * 100) / servingG) * (1 + CROSS_CHECK_SLACK)
}

const CARB_LINE = /carbohydrate|碳水化合物/i
const NOT_CARB_LINE = /sugar|糖|of which|其中|fib(?:re|er)|纤维/i
// 碳水行下面的“- Total 6.2g 24.9g”：Total 后面必须直接是数值（排除 Total Fat 等）
const TOTAL_LINE = /^\W*(?:total|总量|总计|合计)\s*:?\s*(?:<|less\s*than|小于|\d)/i
const PER_100G = /(?:per|每|\/)\s*100\s*(?:g(?:rams?)?|克|公克|ml|毫升)(?![a-z])/i // 每 100 mL 按每 100 g 用
const MILLILITRE = /ml|毫升/i
const PER_SERVING = /per\s*serv(?:ing|e)|per\s*portion|每\s*份/i
const PER_WEIGHT = /(?:per|每)\s*(\d+(?:\.\d+)?)\s*(?:g|克|ml|毫升)(?![a-z])/gi
const SERVING_SIZE = [
  /serving\s*size.*?(\d+(?:\.\d+)?)\s*(g|克|ml|毫升)(?![a-z])/i,
  /(?:per\s*serv(?:ing|e)|per\s*portion|每\s*份|份量)\s*[:：]?\s*[(（]?\s*(\d+(?:\.\d+)?)\s*(g|克|ml|毫升)(?![a-z])/i,
]
// 一个数值：可选的“小于”前缀 + 数字 + 可选单位。单位顺序：先长后短（mg 在 g 前）
const TOKEN = /(<|less\s*than|小于)?\s*(\d+(?:\.\d+)?)\s*(mg|毫克|kj|千焦|kcal|千卡|g|克|%)?/gi

interface GramValue {
  value: number
  lessThan: boolean
}

// 一格：带 g 单位的数，或没有单位的数（unit 为 false）。%、kJ、kcal、mg 不算格
interface Cell extends GramValue {
  hasUnit: boolean
}

type Column = 'per100g' | 'perServing'

function normalize(text: string): string {
  return text
    .normalize('NFKC') // 全角数字、字母、括号、冒号 → 半角
    .replace(/(\d),(\d)/g, '$1.$2') // 欧洲小数逗号
    .replace(/＜/g, '<')
}

function cellsOf(afterLabel: string): Cell[] {
  const out: Cell[] = []
  for (const m of afterLabel.matchAll(TOKEN)) {
    const unit = m[3]?.toLowerCase()
    if (unit === undefined || unit === 'g' || unit === '克') {
      out.push({ value: Number(m[2]), lessThan: Boolean(m[1]), hasUnit: unit !== undefined })
    }
  }
  return out
}

// “碳水化合物”那一行没有数值、紧接的下一行是“Total + 数值”时，并成一行
function joinTotalLine(rawLines: string[]): string[] {
  const out: string[] = []
  for (const raw of rawLines) {
    const prev = out.length ? normalize(out[out.length - 1]) : ''
    const carbLabelOnly = CARB_LINE.test(prev) && !NOT_CARB_LINE.test(prev) && !/\d/.test(prev)
    if (carbLabelOnly && TOTAL_LINE.test(normalize(raw))) out[out.length - 1] += ` ${raw}`
    else out.push(raw)
  }
  return out
}

// 表头里“每 100 g”“每份”出现的先后顺序（只看碳水行之前的文字）
// 另返回“每 100”那一栏是不是 mL
function columnOrder(header: string, servingG: number | null): { columns: Column[]; per100Ml: boolean } {
  const cols: { col: Column; at: number }[] = []
  const p100 = PER_100G.exec(header)
  let pServ = header.search(PER_SERVING)
  if (pServ < 0 && servingG !== null && servingG !== 100) {
    pServ = [...header.matchAll(PER_WEIGHT)].find((m) => Number(m[1]) === servingG)?.index ?? -1
  }
  if (p100) cols.push({ col: 'per100g', at: p100.index })
  if (pServ >= 0) cols.push({ col: 'perServing', at: pServ })
  return { columns: cols.sort((a, b) => a.at - b.at).map((c) => c.col), per100Ml: p100 !== null && MILLILITRE.test(p100[0]) }
}

// 每份重量（g）；标签写的是 mL 时按 1 mL ≈ 1 g，ml 为 true
function servingSize(text: string): { grams: number; ml: boolean } | null {
  for (const re of SERVING_SIZE) {
    const m = re.exec(text)
    if (m) {
      const v = Number(m[1])
      if (v > 0) return { grams: v, ml: MILLILITRE.test(m[2]) }
    }
  }
  return null
}

type LineResult =
  | { ok: true; mode: 'per100g'; carbPer100g: number; serving: GramValue | null }
  | { ok: true; mode: 'perServing'; carbPerServing: number; per100Unreadable: boolean }
  | { ok: false; error: NutritionParseError }

// 按列取出每 100 g / 每份。先只看带单位的数（个数和列数一致就按顺序对应）；
// 不一致时再把没有单位的数也算作一格，格数和列数一致就按位置对应，但只采用带单位的格。
function parseCarbLine(line: string, columns: Column[]): LineResult {
  const label = CARB_LINE.exec(line)
  const cells = cellsOf(line.slice((label?.index ?? 0) + (label?.[0].length ?? 0)))
  const grams = cells.filter((c) => c.hasUnit)
  const unitless = cells.length > grams.length
  if (grams.length === 0) return { ok: false, error: unitless ? 'NUTRITION_UNIT_UNREADABLE' : 'NUTRITION_NOT_FOUND' }
  if (columns.length === 0) return { ok: false, error: 'NUTRITION_COLUMN_UNKNOWN' }
  let row: Cell[]
  if (grams.length === columns.length) row = grams
  else if (cells.length === columns.length) row = cells
  else return { ok: false, error: unitless ? 'NUTRITION_UNIT_UNREADABLE' : 'NUTRITION_COLUMN_UNKNOWN' }

  const byColumn = new Map(columns.map((c, i) => [c, row[i]]))
  const per100 = byColumn.get('per100g')
  const serving = byColumn.get('perServing')
  const servingOk = serving?.hasUnit ? serving : null
  if (per100?.hasUnit) {
    if (per100.lessThan) return { ok: false, error: 'NUTRITION_LESS_THAN' }
    return { ok: true, mode: 'per100g', carbPer100g: per100.value, serving: servingOk }
  }
  // 没有每 100 g，或它没读出单位：退一步用每份（只用带单位的数）
  if (!servingOk) return { ok: false, error: per100 || serving ? 'NUTRITION_UNIT_UNREADABLE' : 'NUTRITION_COLUMN_UNKNOWN' }
  if (servingOk.lessThan) return { ok: false, error: per100 ? 'NUTRITION_UNIT_UNREADABLE' : 'NUTRITION_LESS_THAN' }
  return { ok: true, mode: 'perServing', carbPerServing: servingOk.value, per100Unreadable: per100 !== undefined }
}

export function parseNutritionText(text: string): NutritionParseResult {
  const rawLines = joinTotalLine(text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))
  const lines = rawLines.map(normalize)
  const carbIdx = lines.flatMap((l, i) => (CARB_LINE.test(l) && !NOT_CARB_LINE.test(l) ? [i] : []))
  if (carbIdx.length === 0) return { ok: false, error: 'NUTRITION_NOT_FOUND', evidence: null }

  const all = lines.join('\n')
  const serving = servingSize(all)
  const servingG = serving?.grams ?? null
  const { columns, per100Ml } = columnOrder(lines.slice(0, carbIdx[0]).join('\n'), servingG)
  const results = carbIdx.map((i) => ({ i, r: parseCarbLine(lines[i], columns) }))
  const good = results.filter((x) => x.r.ok)
  const evidenceOf = (i: number) => rawLines[i]

  if (good.length === 0) {
    const first = results[0]
    return { ok: false, error: (first.r as { error: NutritionParseError }).error, evidence: evidenceOf(first.i) }
  }
  const key = (r: LineResult) => JSON.stringify(r)
  if (new Set(good.map((x) => key(x.r))).size > 1) {
    return { ok: false, error: 'NUTRITION_AMBIGUOUS', evidence: good.map((x) => evidenceOf(x.i)).join(' / ') }
  }
  const { i, r } = good[0]
  const evidence = evidenceOf(i)
  const warnings =
    /total\s*carbohydrate/i.test(all) && /dietary\s*fib(?:re|er)/i.test(all) ? [NUTRITION_MAY_INCLUDE_FIBER] : []
  const base = { origin: 'nutritionScan' as const, name: null, barcode: null, evidence, warnings }

  const mlWarning = (usesServing: boolean) => (per100Ml || (usesServing && serving?.ml) ? [NUTRITION_ML_AS_G] : [])

  if (r.ok && r.mode === 'per100g') {
    if (!inRange('carb_per_100g', r.carbPer100g)) return { ok: false, error: 'NUTRITION_OUT_OF_RANGE', evidence }
    const s = r.serving
    if (s && servingG !== null) {
      const ok = s.lessThan ? belowServingLimit(r.carbPer100g, s.value, servingG) : consistent(r.carbPer100g, s.value, servingG)
      if (!ok) return { ok: false, error: 'NUTRITION_INCONSISTENT', evidence }
    }
    return {
      ok: true,
      draft: {
        ...base,
        warnings: [...warnings, ...mlWarning(servingG !== null)],
        mode: 'per100g',
        carbPer100g: r.carbPer100g,
        servingWeightG: servingG,
        // 同一行有准确的每份数值、且知道每份重量时，也预填“每份”
        carbPerServing: servingG !== null && s && !s.lessThan ? s.value : null,
      },
    }
  }
  if (r.ok && r.mode === 'perServing') {
    const weight = servingG
    if (weight === null) return { ok: false, error: 'NUTRITION_NO_SERVING_SIZE', evidence }
    const per100 = carbPer100gFromServing(r.carbPerServing, weight)
    if (per100 === null || !inRange('carb_per_100g', per100)) return { ok: false, error: 'NUTRITION_OUT_OF_RANGE', evidence }
    return {
      ok: true,
      draft: {
        ...base,
        warnings: [...warnings, ...(r.per100Unreadable ? [NUTRITION_PER100G_UNREADABLE] : []), ...mlWarning(true)],
        mode: 'perServing',
        carbPer100g: null,
        servingWeightG: weight,
        carbPerServing: r.carbPerServing,
      },
    }
  }
  return { ok: false, error: 'NUTRITION_NOT_FOUND', evidence }
}
