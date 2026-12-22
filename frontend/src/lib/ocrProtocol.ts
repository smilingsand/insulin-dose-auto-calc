// 页面（ocr.ts）和文字识别后台线程（ocrWorker.ts）之间的消息格式。
import type { TextBox } from './ocrLines'

// starting：启动识别程序（从缓存读文件、准备引擎）；downloading：缓存里缺文件，正在从本站下载；recognizing：正在识别
export type OcrStage = 'starting' | 'downloading' | 'recognizing'

export interface OcrWorkerRequest {
  id: number
  width: number
  height: number
  data: ArrayBuffer // RGBA 像素，转交给后台线程
}

export type OcrWorkerResponse =
  | { type: 'stage'; stage: OcrStage }
  | { type: 'result'; id: number; boxes: TextBox[] }
  | { type: 'error'; id: number; message: string }
