// 从照片里读出商品条码（T30.2）。zxing-wasm 只在第一次使用时动态加载；wasm 文件放在本站 /barcode/（T30 D8），
// 由 scripts/copy-recognition-assets.mjs 复制。照片只在浏览器里处理，不上传（T30 D5）。
let prepared = false

export async function decodeBarcode(image: Blob): Promise<string | null> {
  const { prepareZXingModule, readBarcodes } = await import('zxing-wasm/reader')
  if (!prepared) {
    prepareZXingModule({
      overrides: {
        locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? '/barcode/zxing_reader.wasm' : prefix + path),
      },
    })
    prepared = true
  }
  const results = await readBarcodes(image, { formats: ['EAN13', 'EAN8', 'UPCA'], tryHarder: true, maxNumberOfSymbols: 1 })
  return results.find((r) => r.isValid)?.text ?? null
}
