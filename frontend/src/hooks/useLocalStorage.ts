import { useCallback, useEffect, useState } from 'react'

// 读写 localStorage 的小工具。读取失败、JSON 损坏或数据不合法时回退到 initial，不抛错。
// sanitize 负责把读到的未知数据清洗成 T（返回 null 表示整体不可用）。
export function useLocalStorage<T>(
  key: string,
  initial: () => T,
  sanitize: (raw: unknown) => T | null,
  serialize: (value: T) => unknown = (v) => v,
): [T, (next: T | ((prev: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) {
        const parsed = sanitize(JSON.parse(raw))
        if (parsed !== null) return parsed
      }
    } catch {
      // 存储不可用或 JSON 损坏
    }
    return initial()
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(serialize(value)))
    } catch {
      // 存储不可用（隐私模式等）：只在内存里保留
    }
  }, [key, value, serialize])

  const set = useCallback((next: T | ((prev: T) => T)) => setValue(next), [])
  return [value, set]
}
