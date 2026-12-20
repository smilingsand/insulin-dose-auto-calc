// 营养表文字识别（T30.3）：tesseract.js 在浏览器里识别，照片不上传（T30 D5）。
// 库、识别引擎和语言数据都从本站 /ocr/ 加载（T30 D8，由 scripts/copy-recognition-assets.mjs 复制），
// 只在第一次使用时下载；语言数据下载后由浏览器缓存（IndexedDB），之后断网也能识别。
import { RECOGNITION } from '../params'

type Worker = Awaited<ReturnType<typeof import('tesseract.js').createWorker>>
let workerPromise: Promise<Worker> | null = null

export type OcrStage = 'loading' | 'recognizing'

export async function recognizeText(image: Blob, onStage?: (stage: OcrStage) => void): Promise<string> {
  onStage?.('loading')
  if (!workerPromise) {
    const { createWorker, OEM } = await import('tesseract.js')
    workerPromise = createWorker([...RECOGNITION.ocrLanguages], OEM.LSTM_ONLY, {
      workerPath: '/ocr/worker.min.js',
      corePath: '/ocr/core',
      langPath: '/ocr/lang',
      gzip: true,
    }).catch((e: unknown) => {
      workerPromise = null // 下次重试
      throw e
    })
  }
  const worker = await workerPromise
  onStage?.('recognizing')
  const { data } = await worker.recognize(image)
  return data.text
}
