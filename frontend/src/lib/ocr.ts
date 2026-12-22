// 营养表文字识别（T30.3）：PaddleOCR（PP-OCRv4 手机版模型，中英文）在浏览器里识别，照片不上传（T30 D5）。
// 2026-12-22 由 tesseract 换成 PaddleOCR：用户真实照片 5 张里 tesseract 只读对 1 张，PaddleOCR 5 张都读对（T30 spec 8.8）。
// 运行引擎和模型都从本站 /ocr/ 加载（T30 D8，由 scripts/copy-recognition-assets.mjs 复制），只在第一次使用时下载；
// 下载后存进浏览器的 Cache Storage，之后断网也能识别。
// 识别结果是一个个文字块，由 ocrLines 按位置拼成行，再交给 nutritionParse。
import type { OrtModule, PaddleOcrService } from 'paddleocr'
import { RECOGNITION } from '../params'
import { boxesToLines, type TextBox } from './ocrLines'

const BASE = '/ocr'
const MODELS = `${BASE}/models`
// 运行引擎原样从本站加载、不经 Vite 打包（多线程时它用自己的文件开子线程），见 scripts/copy-recognition-assets.mjs
const ORT_URL = `${BASE}/ort/ort.wasm.bundle.min.mjs`
const CACHE_NAME = 'ocr-ppocrv4-mobile-v1' // 换模型时改名，旧缓存不再使用

let servicePromise: Promise<PaddleOcrService> | null = null

export type OcrStage = 'loading' | 'recognizing'

async function fetchCached(url: string): Promise<Response> {
  const cache = typeof caches === 'undefined' ? null : await caches.open(CACHE_NAME).catch(() => null)
  const hit = await cache?.match(url)
  if (hit) return hit
  const res = await fetch(url)
  if (!res.ok) throw new Error(`OCR file ${url}: HTTP ${res.status}`)
  await cache?.put(url, res.clone()).catch(() => undefined) // 存不进去（空间不够、隐私模式）也照样识别
  return res
}

async function createService(): Promise<PaddleOcrService> {
  const [ort, { PaddleOcrService, parseRecognitionDictionary }] = await Promise.all([
    // 用完整网址：开发模式下 Vite 会给以“/”开头的动态 import 加 ?import，导致加载失败
    import(/* @vite-ignore */ new URL(ORT_URL, location.href).href) as Promise<typeof import('onnxruntime-web/wasm')>,
    import('paddleocr'),
  ])
  const [det, rec, dict] = await Promise.all([
    fetchCached(`${MODELS}/ch_PP-OCRv4_det_infer.onnx`).then((r) => r.arrayBuffer()),
    fetchCached(`${MODELS}/ch_PP-OCRv4_rec_infer.onnx`).then((r) => r.arrayBuffer()),
    fetchCached(`${MODELS}/ppocr_keys_v1.txt`).then((r) => r.text()),
  ])
  // PP-OCRv4 和 v5 手机版的前后处理相同，用 v5 手机版的预设
  return PaddleOcrService.createInstance({
    // onnxruntime-web 的类型声明有多个重载，和 paddleocr 要求的单一签名对不上；运行时是同一个接口
    ort: ort as unknown as OrtModule,
    modelPreset: 'PP-OCRv5_mobile',
    detection: { modelBuffer: det },
    recognition: { modelBuffer: rec, charactersDictionary: parseRecognitionDictionary(dict) },
  })
}

async function pixelsOf(image: Blob): Promise<{ width: number; height: number; data: Uint8Array }> {
  const bitmap = await createImageBitmap(image)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return { width: canvas.width, height: canvas.height, data: new Uint8Array(data.buffer) }
}

// 识别卡住时不让页面一直等（2026-12-22 发现：引擎出错时可能既不报错也不结束）
function withTimeout<T>(p: Promise<T>, seconds: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`OCR timed out after ${seconds} s`)), seconds * 1000)
    p.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e: unknown) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

export async function recognizeText(image: Blob, onStage?: (stage: OcrStage) => void): Promise<string> {
  onStage?.('loading')
  if (!servicePromise) {
    servicePromise = createService().catch((e: unknown) => {
      servicePromise = null // 下次重试
      throw e
    })
  }
  const [service, pixels] = await Promise.all([servicePromise, pixelsOf(image)])
  onStage?.('recognizing')
  let results
  try {
    results = await withTimeout(service.recognize(pixels), RECOGNITION.ocrTimeoutS)
  } catch (e) {
    servicePromise = null // 卡住或出错：下次重新创建（照片不会重复上传，模型从缓存读）
    throw e
  }
  const boxes: TextBox[] = results.flatMap(({ text, box }) =>
    box.points ? [{ text, points: box.points.map((p) => [p.x, p.y] as const) }] : [],
  )
  return boxesToLines(boxes).join('\n')
}
