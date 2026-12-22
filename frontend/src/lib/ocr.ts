// 营养表文字识别（T30.3）：PaddleOCR（PP-OCRv4 手机版模型，中英文）在浏览器里识别，照片不上传（T30 D5）。
// 2026-12-22 由 tesseract 换成 PaddleOCR：用户真实照片 5 张里 tesseract 只读对 1 张，PaddleOCR 5 张都读对（T30 spec 8.8）。
// 识别在后台线程 ocrWorker.ts 里运行（页面不卡、提示能正常切换）；运行引擎和模型第一次从本站下载，
// 之后从 Cache Storage 读。识别结果是一个个文字块，由 ocrLines 按位置拼成行，再交给 nutritionParse。
import { RECOGNITION } from '../params'
import { boxesToLines, type TextBox } from './ocrLines'
import type { OcrStage, OcrWorkerRequest, OcrWorkerResponse } from './ocrProtocol'

export type { OcrStage } from './ocrProtocol'

let worker: Worker | null = null
let nextId = 1

function getWorker(): Worker {
  worker ??= new Worker(new URL('./ocrWorker.ts', import.meta.url), { type: 'module' })
  return worker
}

// 卡住或出错时整个停掉后台线程（释放内存），下次重新创建：文件从缓存读，不会重新下载
function dropWorker() {
  worker?.terminate()
  worker = null
}

async function pixelsOf(image: Blob): Promise<Omit<OcrWorkerRequest, 'id'>> {
  const bitmap = await createImageBitmap(image)
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return { width: canvas.width, height: canvas.height, data: data.buffer as ArrayBuffer }
}

function runInWorker(pixels: Omit<OcrWorkerRequest, 'id'>, onStage?: (stage: OcrStage) => void): Promise<TextBox[]> {
  const w = getWorker()
  const id = nextId++
  return new Promise((resolve, reject) => {
    // 识别卡住时不让页面一直等（引擎出错时可能既不报错也不结束）。每进入一个阶段重新计时；
    // 第一次下载文件时不计时（手机网络慢时下载可能超过时限）
    let timer: ReturnType<typeof setTimeout> | null = null
    const restartTimer = (stage: OcrStage | null) => {
      if (timer) clearTimeout(timer)
      timer =
        stage === 'downloading'
          ? null
          : setTimeout(() => finish(new Error(`OCR timed out after ${RECOGNITION.ocrTimeoutS} s`)), RECOGNITION.ocrTimeoutS * 1000)
    }
    const onMessage = ({ data: msg }: MessageEvent<OcrWorkerResponse>) => {
      if (msg.type === 'stage') {
        onStage?.(msg.stage)
        restartTimer(msg.stage)
      } else if (msg.id === id) {
        if (msg.type === 'result') finish(null, msg.boxes)
        else finish(new Error(msg.message))
      }
    }
    const onError = (e: ErrorEvent) => finish(new Error(`OCR worker: ${e.message || 'failed to start'}`))
    function finish(err: Error | null, boxes: TextBox[] = []) {
      if (timer) clearTimeout(timer)
      w.removeEventListener('message', onMessage)
      w.removeEventListener('error', onError)
      if (err) {
        dropWorker()
        reject(err)
      } else resolve(boxes)
    }
    w.addEventListener('message', onMessage)
    w.addEventListener('error', onError)
    restartTimer(null)
    w.postMessage({ id, ...pixels } satisfies OcrWorkerRequest, [pixels.data])
  })
}

export async function recognizeText(image: Blob, onStage?: (stage: OcrStage) => void): Promise<string> {
  onStage?.('starting')
  const boxes = await runInWorker(await pixelsOf(image), onStage)
  return boxesToLines(boxes).join('\n')
}
