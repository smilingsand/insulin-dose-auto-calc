// 营养表文字识别的后台线程（Web Worker）。识别要算十几秒，放在页面主线程里会让屏幕停止刷新，
// 提示文字换不过去（2026-12-22 用户反馈“每次都显示正在加载”）；放在这里，页面照常响应。
// 由 ocr.ts 创建和管理；照片的像素由页面传进来，照片不上传（T30 D5）。
// 第一次使用时从本站下载运行引擎和模型，存进 Cache Storage；之后从缓存读，不联网也能识别。
import { PaddleOcrService, parseRecognitionDictionary, type OrtModule } from 'paddleocr'
import type { TextBox } from './ocrLines'
import type { OcrStage, OcrWorkerRequest, OcrWorkerResponse } from './ocrProtocol'

const BASE = '/ocr'
// 运行引擎原样从本站加载、不经 Vite 打包（多线程时它用自己的文件开子线程），见 scripts/copy-recognition-assets.mjs
const ORT_URL = `${BASE}/ort/ort.wasm.bundle.min.mjs`
const FILES = {
  wasm: `${BASE}/ort/ort-wasm-simd-threaded.wasm`,
  det: `${BASE}/models/ch_PP-OCRv4_det_infer.onnx`,
  rec: `${BASE}/models/ch_PP-OCRv4_rec_infer.onnx`,
  dict: `${BASE}/models/ppocr_keys_v1.txt`,
}
// 换引擎或模型时改名，旧缓存不再使用（v1 只存了模型，v2 起引擎 wasm 也存）
const CACHE_NAME = 'ocr-ppocrv4-mobile-v2'
const OLD_CACHES = ['ocr-ppocrv4-mobile-v1']

const scope = globalThis as unknown as {
  postMessage: (message: OcrWorkerResponse) => void
  addEventListener: (type: 'message', listener: (e: MessageEvent<OcrWorkerRequest>) => void) => void
  location: Location
}

const stage = (s: OcrStage) => scope.postMessage({ type: 'stage', stage: s })

async function openCache(): Promise<Cache | null> {
  if (typeof caches === 'undefined') return null
  for (const old of OLD_CACHES) await caches.delete(old).catch(() => false)
  return caches.open(CACHE_NAME).catch(() => null)
}

// 先看缓存里缺不缺文件：缺才提示“正在下载”
async function loadFiles(): Promise<{ wasm: ArrayBuffer; det: ArrayBuffer; rec: ArrayBuffer; dict: string }> {
  const cache = await openCache()
  const cached = await Promise.all(Object.values(FILES).map((url) => cache?.match(url) ?? Promise.resolve(undefined)))
  if (cached.some((r) => !r)) stage('downloading')
  const get = async (url: string, hit: Response | undefined): Promise<Response> => {
    if (hit) return hit
    const res = await fetch(url)
    if (!res.ok) throw new Error(`OCR file ${url}: HTTP ${res.status}`)
    await cache?.put(url, res.clone()).catch(() => undefined) // 存不进去（空间不够、隐私模式）也照样识别
    return res
  }
  const [wasm, det, rec, dict] = await Promise.all(Object.values(FILES).map((url, i) => get(url, cached[i])))
  return { wasm: await wasm.arrayBuffer(), det: await det.arrayBuffer(), rec: await rec.arrayBuffer(), dict: await dict.text() }
}

async function createService(): Promise<PaddleOcrService> {
  // 用完整网址：开发模式下 Vite 会给以“/”开头的动态 import 加 ?import，导致加载失败
  const ortPromise = import(/* @vite-ignore */ new URL(ORT_URL, scope.location.href).href) as Promise<
    typeof import('onnxruntime-web/wasm')
  >
  const [ort, files] = await Promise.all([ortPromise, loadFiles()])
  stage('starting')
  ort.env.wasm.wasmBinary = files.wasm // 引擎 wasm 也从缓存读，不再联网
  // PP-OCRv4 和 v5 手机版的前后处理相同，用 v5 手机版的预设
  return PaddleOcrService.createInstance({
    // onnxruntime-web 的类型声明有多个重载，和 paddleocr 要求的单一签名对不上；运行时是同一个接口
    ort: ort as unknown as OrtModule,
    modelPreset: 'PP-OCRv5_mobile',
    detection: { modelBuffer: files.det },
    recognition: { modelBuffer: files.rec, charactersDictionary: parseRecognitionDictionary(files.dict) },
  })
}

let servicePromise: Promise<PaddleOcrService> | null = null

scope.addEventListener('message', async ({ data: req }) => {
  try {
    if (!servicePromise) {
      servicePromise = createService().catch((e: unknown) => {
        servicePromise = null // 下次重试
        throw e
      })
    }
    const service = await servicePromise
    stage('recognizing')
    const results = await service.recognize({ width: req.width, height: req.height, data: new Uint8Array(req.data) })
    const boxes: TextBox[] = results.flatMap(({ text, box }) =>
      box.points ? [{ text, points: box.points.map((p) => [p.x, p.y] as const) }] : [],
    )
    scope.postMessage({ type: 'result', id: req.id, boxes })
  } catch (e) {
    scope.postMessage({ type: 'error', id: req.id, message: e instanceof Error ? `${e.name}: ${e.message}` : String(e) })
  }
})
