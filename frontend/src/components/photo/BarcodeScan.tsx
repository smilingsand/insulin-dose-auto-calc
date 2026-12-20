import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, lookupBarcode } from '../../api/client'
import { decodeBarcode } from '../../lib/barcodeDecode'
import { draftFromBarcode } from '../../lib/barcodeDraft'
import { isGtinFormat } from '../../lib/gtin'
import type { LabelDraft } from '../../types/recognition'
import PhotoButton from './PhotoButton'
import RecognitionFallback from './RecognitionFallback'

interface Props {
  onDraft: (draft: LabelDraft) => void
  onTryNutrition?: () => void // 拍营养表关闭时不提供
  onManual: () => void
}

// 扫条码（T30.2，PRD 3.4）：拍条码照片（浏览器里识别）或手动输入数字 → 后端查 Open Food Facts → 预填“标签”。
export default function BarcodeScan({ onDraft, onTryNutrition, onManual }: Props) {
  const { t, i18n } = useTranslation()
  const inputId = useId()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<'decoding' | 'looking' | null>(null)
  const [message, setMessage] = useState<string | null>(null) // i18n key

  const lookup = async (raw: string) => {
    setBusy('looking')
    setMessage(null)
    try {
      onDraft(draftFromBarcode(await lookupBarcode(raw.trim())))
    } catch (e) {
      const key = e instanceof ApiError ? `error.${e.errorCode}` : 'error.UNKNOWN_ERROR'
      setMessage(i18n.exists(key) ? key : 'error.UNKNOWN_ERROR')
    } finally {
      setBusy(null)
    }
  }

  const onPhoto = async (file: File) => {
    setBusy('decoding')
    setMessage(null)
    let found: string | null
    try {
      found = await decodeBarcode(file)
    } catch {
      found = null
    }
    if (found) {
      setCode(found)
      await lookup(found)
    } else {
      setBusy(null)
      setMessage('recognition.barcode.notDetected')
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-600">{t('recognition.barcode.tip')}</p>
      <PhotoButton label={t('recognition.barcode.takePhoto')} disabled={busy !== null} onFile={onPhoto} />
      <div>
        <label htmlFor={inputId} className="mb-1 block text-base font-medium text-gray-800">
          {t('recognition.barcode.or')}
        </label>
        <div className="flex gap-2">
          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label={t('recognition.barcode.code')}
            placeholder={t('recognition.barcode.code')}
            value={code}
            onChange={(e) => {
              setCode(e.target.value)
              setMessage(null)
            }}
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-300 px-3 text-base"
          />
          <button
            type="button"
            disabled={busy !== null || !isGtinFormat(code)}
            onClick={() => lookup(code)}
            className="min-h-11 shrink-0 rounded-lg bg-blue-700 px-4 text-base font-medium text-white disabled:bg-gray-300 disabled:text-gray-600"
          >
            {t('recognition.barcode.lookup')}
          </button>
        </div>
      </div>
      {busy && (
        <p role="status" className="text-base text-gray-700">
          {t(busy === 'decoding' ? 'recognition.barcode.decoding' : 'recognition.barcode.looking')}
        </p>
      )}
      {message && <RecognitionFallback message={t(message)} onTryNutrition={onTryNutrition} onManual={onManual} />}
    </div>
  )
}
