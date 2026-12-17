// 数字显示（只用于展示，计算一律用未舍入的值）。不用千分位，小数点固定为 "."。

function fmt(n: number, maxFractionDigits: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: maxFractionDigits, useGrouping: false }).format(n)
}

// 四舍五入到最多 maxFractionDigits 位小数（末尾 0 省略）；显示值与真实值不同时加 "≈"，提醒用户这是近似显示
export function formatNumber(n: number, maxFractionDigits = 2): string {
  const s = fmt(n, maxFractionDigits)
  return Number(s) === n ? s : `≈${s}`
}
