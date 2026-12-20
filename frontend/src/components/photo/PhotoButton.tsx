import type { ChangeEvent } from 'react'

interface Props {
  label: string
  disabled?: boolean
  onFile: (file: File) => void
}

// 拍照/选照片按钮：不加 capture，手机上可以选“拍照”或“从相册选”。照片只在浏览器里处理（T30 D5）。
export default function PhotoButton({ label, disabled = false, onFile }: Props) {
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // 同一张照片可以再选一次
    if (file) onFile(file)
  }
  return (
    <label
      className={`flex min-h-12 w-full items-center justify-center rounded-lg px-4 text-center text-base font-medium ${
        disabled ? 'bg-gray-300 text-gray-600' : 'cursor-pointer bg-blue-700 text-white'
      }`}
    >
      {label}
      <input type="file" accept="image/*" className="sr-only" disabled={disabled} onChange={onChange} />
    </label>
  )
}
