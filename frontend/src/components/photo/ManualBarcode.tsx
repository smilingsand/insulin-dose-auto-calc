import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, lookupBarcode } from '../../api/client'
import { draftFromBarcode } from '../../lib/barcodeDraft'
import { isGtinFormat } from '../../lib/gtin'
import type { LabelDraft } from '../../types/recognition'

interface Props {
  disabled: boolean
  onDraft: (draft: LabelDraft) => void
  onError: (messageKey: string) => void
}

// 手动输入条码数字（T30 E3）：照片读不出条码、或在电脑上使用时的备用办法。
export default function ManualBarcode({ disabled, onDraft, onError }: Props) {
  const { t, i18n } = useTranslation()
  const inputId = useId()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  const lookup = async () => {
    setBusy(true)
    try {
      onDraft(draftFromBarcode(await lookupBarcode(code.trim())))
    } catch (e) {
      const key = e instanceof ApiError ? `error.${e.errorCode}` : 'error.UNKNOWN_ERROR'
      onError(i18n.exists(key) ? key : 'error.UNKNOWN_ERROR')
    } finally {
      setBusy(false)
    }
  }

  return (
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
          onChange={(e) => setCode(e.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-gray-300 px-3 text-base"
        />
        <button
          type="button"
          disabled={disabled || busy || !isGtinFormat(code)}
          onClick={lookup}
          className="min-h-11 shrink-0 rounded-lg bg-blue-700 px-4 text-base font-medium text-white disabled:bg-gray-300 disabled:text-gray-600"
        >
          {t('recognition.barcode.lookup')}
        </button>
      </div>
      {busy && (
        <p role="status" className="mt-2 text-base text-gray-700">
          {t('recognition.photo.stage.lookup')}
        </p>
      )}
    </div>
  )
}
