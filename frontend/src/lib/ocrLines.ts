// 文字识别结果（一个个文字块和它的四个角）→ 一行一行的文字，交给 nutritionParse 解析。纯函数。
// PaddleOCR 只给文字块，不分行；营养表一行里“名称 每份 % 每100g”是几个分开的块，要按位置拼回同一行。
// 照片常是斜拍或拍在弧形的瓶身上，所以：
//   1. 先用较长文字块的倾斜角（中位数）把整张图“转正”；
//   2. 从左到右，把一个块接到和它高度最接近的行末尾（接龙，能跟住轻微弯曲的行）。

export type Point = readonly [number, number]

export interface TextBox {
  text: string
  points: readonly Point[] // 左上、右上、右下、左下
}

interface Placed {
  text: string
  x0: number // 转正后的左边、右边、中心高度、字高
  x1: number
  cy: number
  h: number
}

// 同一行：高度差不超过字高的这个比例
const SAME_LINE_RATIO = 0.5
// 用来估计倾斜角的块：宽至少是高的这么多倍
const ANGLE_MIN_ASPECT = 2

const dist = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1])

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

function skewAngle(boxes: TextBox[]): number {
  const angles = boxes.flatMap(({ points: [tl, tr, br, bl] }) => {
    const w = (dist(tl, tr) + dist(bl, br)) / 2
    const h = (dist(tl, bl) + dist(tr, br)) / 2
    return w >= ANGLE_MIN_ASPECT * h ? [Math.atan2(tr[1] - tl[1] + br[1] - bl[1], tr[0] - tl[0] + br[0] - bl[0])] : []
  })
  return angles.length ? median(angles) : 0
}

export function boxesToLines(boxes: readonly TextBox[]): string[] {
  const valid = boxes.filter((b) => b.points.length === 4 && b.text.trim() !== '')
  const a = skewAngle(valid)
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const placed: Placed[] = valid.map(({ text, points }) => {
    const rx = points.map(([x, y]) => x * cos + y * sin)
    const ry = points.map(([x, y]) => -x * sin + y * cos)
    const top = (ry[0] + ry[1]) / 2
    const bottom = (ry[2] + ry[3]) / 2
    return { text: text.trim(), x0: Math.min(...rx), x1: Math.max(...rx), cy: (top + bottom) / 2, h: Math.max(1, bottom - top) }
  })

  const lines: Placed[][] = []
  for (const b of [...placed].sort((p, q) => p.x0 - q.x0)) {
    let best: Placed[] | null = null
    let bestGap = Infinity
    for (const line of lines) {
      const last = line[line.length - 1]
      if (b.x0 < last.x1 - 0.5 * Math.min(b.h, last.h)) continue // 和行末尾的块重叠太多：不是同一行
      const gap = Math.abs(b.cy - last.cy)
      if (gap <= SAME_LINE_RATIO * Math.max(b.h, last.h) && gap < bestGap) {
        best = line
        bestGap = gap
      }
    }
    if (best) best.push(b)
    else lines.push([b])
  }
  const meanY = (line: Placed[]) => line.reduce((s, p) => s + p.cy, 0) / line.length
  return lines.sort((p, q) => meanY(p) - meanY(q)).map((line) => line.map((p) => p.text).join(' '))
}
