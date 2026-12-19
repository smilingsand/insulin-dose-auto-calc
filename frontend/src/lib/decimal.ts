// 十进制工具：把 number 还原成最短十进制表示（BigInt 整数 + 小数位数）再处理，
// 避免 toFixed / Intl 按二进制值舍入带来的意外（例如 42.15 实际存为 42.1499999…，toFixed(1) 得 42.1）。

export interface Decimal {
  digits: bigint // 去掉小数点后的整数
  scale: number // 小数位数：value = digits / 10^scale
}

// 有限的非负 number → 十进制（用户输入的 "0.07" → 0.07 → { 7n, 2 }），支持 1e-7 这类指数写法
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

// 精确相乘：a × b ÷ 10^divisorPow10，按十进制计算后只转一次 number（避免 2.7×150 这类浮点误差）；输入非法返回 null
export function mulDecimal(a: number, b: number, divisorPow10 = 0): number | null {
  const x = toDecimal(a)
  const y = toDecimal(b)
  if (!x || !y) return null
  return Number(`${x.digits * y.digits}e-${x.scale + y.scale + divisorPow10}`)
}

export type RoundMode = 'halfUp' | 'floor'

// 按十进制值保留最多 maxFractionDigits 位小数（末尾 0 省略）。
// halfUp：四舍五入（远离 0）；floor：向下（朝 −∞）截取。exact 表示没有发生舍入。
export function roundDecimal(n: number, maxFractionDigits: number, mode: RoundMode): { text: string; exact: boolean } {
  const neg = n < 0
  const d = toDecimal(Math.abs(n))
  if (!d) return { text: String(n), exact: true }
  let q = d.digits
  let exact = true
  if (d.scale > maxFractionDigits) {
    const factor = 10n ** BigInt(d.scale - maxFractionDigits)
    const r = q % factor
    q = q / factor
    exact = r === 0n
    if (!exact && ((mode === 'halfUp' && r * 2n >= factor) || (mode === 'floor' && neg))) q += 1n
  }
  const scale = Math.min(d.scale, maxFractionDigits)
  let s = q.toString().padStart(scale + 1, '0')
  if (scale > 0) s = `${s.slice(0, s.length - scale)}.${s.slice(s.length - scale)}`.replace(/\.?0+$/, '')
  return { text: neg && q !== 0n ? `-${s}` : s, exact }
}

// 精确相加（十进制），只在最后转一次 number；任一项非法返回 null。用于多食品的碳水合计显示（float 下 0.7 + 0.1 = 0.7999…）
export function sumDecimal(values: number[]): number | null {
  const ds = values.map(toDecimal)
  if (ds.some((d) => d === null)) return null
  const scale = Math.max(0, ...ds.map((d) => d!.scale))
  const total = ds.reduce((acc, d) => acc + d!.digits * 10n ** BigInt(scale - d!.scale), 0n)
  return Number(`${total}e-${scale}`)
}
