// 数字显示（只用于展示，计算一律用未舍入的值）。按十进制值舍入，不用千分位，小数点固定为 "."。
import { roundDecimal } from './decimal'

// 四舍五入到最多 maxFractionDigits 位小数；显示值与真实值不同时加 "≈"，提醒用户这是近似显示
export function formatNumber(n: number, maxFractionDigits = 2): string {
  const { text, exact } = roundDecimal(n, maxFractionDigits, 'halfUp')
  return exact ? text : `≈${text}`
}

// 向下截取到最多 maxFractionDigits 位小数（不加 "≈"）。用于取整前的剂量：
// 5.96 必须显示为 5.9，不能四舍五入成 6.0，否则会和"向下取整为 5"矛盾（ARCHITECTURE 4.3）。
export function formatFloor(n: number, maxFractionDigits: number): string {
  return roundDecimal(n, maxFractionDigits, 'floor').text
}

// 同上，但截取过时加 "≈"（结果卡片的"合计（取整前）"）
export function formatFloorApprox(n: number, maxFractionDigits: number): string {
  const { text, exact } = roundDecimal(n, maxFractionDigits, 'floor')
  return exact ? text : `≈${text}`
}
