// 把识别用的库文件和语言数据从 node_modules 复制到 public/（T30 D8：放在本站，不从第三方 CDN 加载）。
// 在 dev / build 之前自动运行（package.json 的 predev / prebuild）。复制结果不进 git（见 .gitignore）。
// 语言列表来自根目录 params.json 的 recognition.ocr_languages。
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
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
if (params.recognition.nutrition_photo_enabled) {
  copy(join(nm, 'tesseract.js', 'dist', 'worker.min.js'), ocr)
  // tesseract 按设备能力在这些文件里选一个（只下载其中一个）
  for (const f of readdirSync(join(nm, 'tesseract.js-core'))) {
    if (f.endsWith('.wasm.js')) copy(join(nm, 'tesseract.js-core', f), join(ocr, 'core'))
  }
  for (const lang of params.recognition.ocr_languages) {
    copy(join(nm, '@tesseract.js-data', lang, '4.0.0_best_int', `${lang}.traineddata.gz`), join(ocr, 'lang'))
  }
} else {
  rmSync(ocr, { recursive: true, force: true }) // 拍营养表关闭时不部署文字识别文件（约 30 MB）
}
copy(join(nm, 'zxing-wasm', 'dist', 'reader', 'zxing_reader.wasm'), join(root, 'public', 'barcode'))
console.log(`recognition assets copied (text recognition: ${params.recognition.nutrition_photo_enabled ? 'on' : 'off'})`)
