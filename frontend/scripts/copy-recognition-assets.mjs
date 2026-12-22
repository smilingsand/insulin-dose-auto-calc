// 把识别用的引擎和模型从 node_modules 复制到 public/（T30 D8：放在本站，不从第三方 CDN 加载）。
// 在 dev / build 之前自动运行（package.json 的 predev / prebuild）。复制结果不进 git（见 .gitignore）。
// 营养表文字识别（2026-12-22 由 tesseract 换成 PaddleOCR）：
//   - 运行引擎 onnxruntime-web（wasm 版，约 15 MB）→ public/ocr/ort/
//   - PP-OCRv4 手机版文字检测 + 识别模型和字表（@gutenye/ocr-models，约 15.6 MB）→ public/ocr/models/
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const nm = join(root, 'node_modules')
const params = JSON.parse(readFileSync(join(root, '..', 'params.json'), 'utf-8'))

function copy(from, toDir, name = from.split(/[\\/]/).pop()) {
  if (!existsSync(from)) throw new Error(`missing ${from} (run npm install)`)
  mkdirSync(toDir, { recursive: true })
  copyFileSync(from, join(toDir, name))
}

const ocr = join(root, 'public', 'ocr')
rmSync(ocr, { recursive: true, force: true }) // 先清掉旧文件（包括以前的 tesseract 文件）
if (params.recognition.nutrition_photo_enabled) {
  // 引擎原样放在本站、不经 Vite 打包：多线程时引擎会用它自己的文件再开子线程，打包后的代码块在子线程里跑不了。
  // bundle 版的 JS 会在同一目录找 wasm
  for (const f of ['ort.wasm.bundle.min.mjs', 'ort-wasm-simd-threaded.wasm']) {
    copy(join(nm, 'onnxruntime-web', 'dist', f), join(ocr, 'ort'))
  }
  const models = join(nm, '@gutenye', 'ocr-models', 'assets')
  for (const f of ['ch_PP-OCRv4_det_infer.onnx', 'ch_PP-OCRv4_rec_infer.onnx', 'ppocr_keys_v1.txt']) {
    copy(join(models, f), join(ocr, 'models'))
  }
}
copy(join(nm, 'zxing-wasm', 'dist', 'reader', 'zxing_reader.wasm'), join(root, 'public', 'barcode'))
console.log(`recognition assets copied (text recognition: ${params.recognition.nutrition_photo_enabled ? 'on' : 'off'})`)
