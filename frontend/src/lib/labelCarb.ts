// 包装配比表"每份"换算为"每 100g 碳水"（PRD 3.3）。
// 换算会直接影响剂量，所以不用浮点乘除：先把两个输入还原成精确的十进制整数（BigInt + 小数位数），
// 按有理数 carb × 100 ÷ weight 做整数除法取 20 位小数，最后只在转成 number 时舍入一次。
// 例如 0.07 × 100 在浮点下是 7.000000000000001，这里得到 7。

interface Decimal {
  digits: bigint // 去掉小数点后的整数
  scale: number // 小数位数：value = digits / 10^scale
}

const FRACTION_DIGITS = 20n

// 把一个有限的非负 number 还原成它的最短十进制表示（用户输入的 "0.07" → 0.07 → "0.07"），支持 1e-7 这类指数写法
export function toDecimal(n: number): Decimal | null {
  if (!Number.isFinite(n) || n < 0) return null
  const m = /^(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(String(n))
  if (!m) return null
  const [, intPart, frac = '', exp = '0'] = m
  let digits = BigInt(intPart + frac)
  let scale = frac.length - Number(exp)
  if (scale < 0) {
    digits *= 10n ** BigInt(-scale)
    scale = 0
  }
  return { digits, scale }
}

// 每份碳水(g) × 100 ÷ 每份重量(g)。每份重量必须 > 0，每份碳水必须 ≥ 0，否则返回 null。
export function carbPer100gFromServing(servingCarbG: number, servingWeightG: number): number | null {
  const carb = toDecimal(servingCarbG)
  const weight = toDecimal(servingWeightG)
  if (!carb || !weight || weight.digits === 0n) return null
  // (c / 10^p) × 100 ÷ (w / 10^q) = c × 100 × 10^q ÷ (w × 10^p)
  const num = carb.digits * 100n * 10n ** BigInt(weight.scale)
  const den = weight.digits * 10n ** BigInt(carb.scale)
  const scaled = (num * 10n ** FRACTION_DIGITS) / den // 截取 20 位小数，误差 < 1e-20
  const s = scaled.toString().padStart(Number(FRACTION_DIGITS) + 1, '0')
  const cut = s.length - Number(FRACTION_DIGITS)
  return Number(`${s.slice(0, cut)}.${s.slice(cut)}`)
}
