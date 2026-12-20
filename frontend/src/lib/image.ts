// 照片在浏览器里先缩小（长边不超过 params.json 的 recognition.image_max_px），识别更快、更省内存。不上传。
import { RECOGNITION } from '../params'

export async function shrinkImage(file: Blob, maxPx: number = RECOGNITION.imageMaxPx): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxPx / Math.max(bitmap.width, bitmap.height))
  if (scale === 1) {
    bitmap.close()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.92))
}
