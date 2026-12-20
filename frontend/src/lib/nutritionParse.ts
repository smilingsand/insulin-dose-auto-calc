// 营养成分表文字（文字识别的结果）→ 预填“标签”的内容（T30.3，规则见 proj-info/T30-spec-CN.md 2.4）。
// 纯函数。识别出的数字直接影响碳水，所以规则偏保守：拿不准就不预填，让用户手工填写。
//   - 只认“碳水化合物 / carbohydrate”行，排除糖、纤维、of which 行；
//   - 只认带 g / 克 单位的数（%、kJ、kcal、mg 一律不用；没有单位的数字不用，防止 2.5g 被识别成 2.59）；
//   - 带“<”的数不是精确值；超出 carb_per_100g 范围不预填；几行碳水互相矛盾不预填；
//   - 列：每 100 g（不含每 100 mL）/ 每份，按表头出现顺序对应；判断不了就不预填；
//   - 美式标签（Total Carbohydrate + Dietary Fiber）加“可能含纤维”提示，数值不改（T30 D4）；
//   - 交叉校验（T30 E5）：同一行有准确的每份和每 100 g、且知道每份重量时，两者对不上就加“可能识别错了”提示（不阻止）。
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

export type NutritionParseResult =
  | { ok: true; draft: LabelDraft }
  | { ok: false; error: NutritionParseError; evidence: string | null }

export const NUTRITION_MAY_INCLUDE_FIBER = 'NUTRITION_MAY_INCLUDE_FIBER'
export const NUTRITION_INCONSISTENT = 'NUTRITION_INCONSISTENT'

// 标签上每份碳水通常取整到 1 g 以内：按 ±0.5 g 推算每 100 g 的合理区间，再各放宽 10%
const SERVING_ROUNDING_G = 0.5
const CROSS_CHECK_SLACK = 0.1

function consistent(per100: number, perServing: number, servingG: number): boolean {
  const lo = (Math.max(0, perServing - SERVING_ROUNDING_G) * 100) / servingG
  const hi = ((perServing + SERVING_ROUNDING_G) * 100) / servingG
  return per100 >= lo * (1 - CROSS_CHECK_SLACK) && per100 <= hi * (1 + CROSS_CHECK_SLACK)
}

const CARB_LINE = /carbohydrate|碳水化合物/i
const NOT_CARB_LINE = /sugar|糖|of which|其中|fib(?:re|er)|纤维/i
const PER_100G = /(?:per|每|\/)\s*100\s*(?:g(?:rams?)?|克|公克)(?![a-z])/i // 不含每 100 mL
const PER_SERVING = /per\s*serv(?:ing|e)|per\s*portion|每\s*份/i
const SERVING_SIZE = [
  /serving\s*size.*?(\d+(?:\.\d+)?)\s*(?:g|克)(?![a-z])/i,
  /(?:per\s*serv(?:ing|e)|per\s*portion|每\s*份|份量)\s*[:：]?\s*[(（]?\s*(\d+(?:\.\d+)?)\s*(?:g|克)(?![a-z])/i,
]
// 一个数值：可选的“小于”前缀 + 数字 + 可选单位。单位顺序：先长后短（mg 在 g 前）
const TOKEN = /(<|less\s*than|小于)?\s*(\d+(?:\.\d+)?)\s*(mg|毫克|kj|千焦|kcal|千卡|g|克|%)?/gi

interface GramValue {
  value: number
  lessThan: boolean
}

type Column = 'per100g' | 'perServing'

function normalize(text: string): string {
  return text
    .normalize('NFKC') // 全角数字、字母、括号、冒号 → 半角
    .replace(/(\d),(\d)/g, '$1.$2') // 欧洲小数逗号
    .replace(/＜/g, '<')
}

function gramValues(afterLabel: string): GramValue[] {
  const out: GramValue[] = []
  for (const m of afterLabel.matchAll(TOKEN)) {
    const unit = m[3]?.toLowerCase()
    if (unit === 'g' || unit === '克') out.push({ value: Number(m[2]), lessThan: Boolean(m[1]) })
  }
  return out
}

// 表头里“每 100 g”“每份”出现的先后顺序（只看碳水行之前的文字）
function columnOrder(header: string): Column[] {
  const cols: { col: Column; at: number }[] = []
  const p100 = header.search(PER_100G)
  const pServ = header.search(PER_SERVING)
  if (p100 >= 0) cols.push({ col: 'per100g', at: p100 })
  if (pServ >= 0) cols.push({ col: 'perServing', at: pServ })
  return cols.sort((a, b) => a.at - b.at).map((c) => c.col)
}

function servingSize(text: string): number | null {
  for (const re of SERVING_SIZE) {
    const m = re.exec(text)
    if (m) {
      const v = Number(m[1])
      if (v > 0) return v
    }
  }
  return null
}

type LineResult =
  | { ok: true; mode: 'per100g'; carbPer100g: number; servingExact: number | null }
  | { ok: true; mode: 'perServing'; carbPerServing: number }
  | { ok: false; error: NutritionParseError }

function parseCarbLine(line: string, columns: Column[]): LineResult {
  const label = CARB_LINE.exec(line)
  const values = gramValues(line.slice((label?.index ?? 0) + (label?.[0].length ?? 0)))
  if (values.length === 0) return { ok: false, error: 'NUTRITION_NOT_FOUND' }
  if (columns.length === 0 || values.length !== columns.length) return { ok: false, error: 'NUTRITION_COLUMN_UNKNOWN' }
  const byColumn = new Map(columns.map((c, i) => [c, values[i]]))
  const per100 = byColumn.get('per100g')
  const serving = byColumn.get('perServing')
  if (per100) {
    if (per100.lessThan) return { ok: false, error: 'NUTRITION_LESS_THAN' }
    const servingExact = serving && !serving.lessThan ? serving.value : null
    return { ok: true, mode: 'per100g', carbPer100g: per100.value, servingExact }
  }
  if (!serving) return { ok: false, error: 'NUTRITION_COLUMN_UNKNOWN' }
  if (serving.lessThan) return { ok: false, error: 'NUTRITION_LESS_THAN' }
  return { ok: true, mode: 'perServing', carbPerServing: serving.value }
}

export function parseNutritionText(text: string): NutritionParseResult {
  const rawLines = text.split(/\r?\n/).map((l) => l.trim())
  const lines = rawLines.map(normalize)
  const carbIdx = lines.flatMap((l, i) => (CARB_LINE.test(l) && !NOT_CARB_LINE.test(l) ? [i] : []))
  if (carbIdx.length === 0) return { ok: false, error: 'NUTRITION_NOT_FOUND', evidence: null }

  const all = lines.join('\n')
  const columns = columnOrder(lines.slice(0, carbIdx[0]).join('\n'))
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

  if (r.ok && r.mode === 'per100g') {
    if (!inRange('carb_per_100g', r.carbPer100g)) return { ok: false, error: 'NUTRITION_OUT_OF_RANGE', evidence }
    const servingG = servingSize(all)
    const checked =
      r.servingExact !== null && servingG !== null && !consistent(r.carbPer100g, r.servingExact, servingG)
        ? [...warnings, NUTRITION_INCONSISTENT]
        : warnings
    return {
      ok: true,
      draft: {
        ...base,
        warnings: checked,
        mode: 'per100g',
        carbPer100g: r.carbPer100g,
        servingWeightG: servingG,
        // 同一行有准确的每份数值、且知道每份重量时，也预填“每份”
        carbPerServing: servingG !== null ? r.servingExact : null,
      },
    }
  }
  if (r.ok && r.mode === 'perServing') {
    const weight = servingSize(all)
    if (weight === null) return { ok: false, error: 'NUTRITION_NO_SERVING_SIZE', evidence }
    const per100 = carbPer100gFromServing(r.carbPerServing, weight)
    if (per100 === null || !inRange('carb_per_100g', per100)) return { ok: false, error: 'NUTRITION_OUT_OF_RANGE', evidence }
    return {
      ok: true,
      draft: { ...base, mode: 'perServing', carbPer100g: null, servingWeightG: weight, carbPerServing: r.carbPerServing },
    }
  }
  return { ok: false, error: 'NUTRITION_NOT_FOUND', evidence }
}
