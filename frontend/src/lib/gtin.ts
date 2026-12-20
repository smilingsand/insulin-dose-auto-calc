// 条码格式的即时检查（T30.2）：只含数字、长度 8/12/13/14。校验位由后端检查（BARCODE_INVALID）。
export function isGtinFormat(code: string): boolean {
  return /^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(code.trim())
}
