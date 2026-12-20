import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { recognizePhoto, type PhotoFailure, type PhotoStage } from '../../lib/photoRecognition'
import type { LabelDraft, RecognitionResult } from '../../types/recognition'
import ManualBarcode from './ManualBarcode'
import PhotoButton from './PhotoButton'
import RecognitionFallback from './RecognitionFallback'

interface Props {
  onResult: (result: RecognitionResult) => void
  onManual: () => void // 切到“标签”手工填写
}

type Failure = { lines: string[]; evidence: string | null }

// “拍照”标签页（PRD 3.4，T30 第二版）：只拍一张照片，不让用户选择拍什么；
// 先找条码，再识别营养表，再（T30.4）识别食物，见 lib/photoRecognition.ts。另可手动输入条码数字。
export default function PhotoTab({ onResult, onManual }: Props) {
  const { t, i18n } = useTranslation()
  const [stage, setStage] = useState<PhotoStage | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)

  const reason = (code: string) => t(i18n.exists(`error.${code}`) ? `error.${code}` : 'error.UNKNOWN_ERROR')
  const describe = (f: PhotoFailure): Failure => ({
    lines: [
      t('recognition.photo.failed'),
      f.barcode.code === null
        ? t('recognition.photo.noBarcode')
        : t('recognition.photo.barcodeResult', { code: f.barcode.code, reason: reason(f.barcode.error ?? 'UNKNOWN_ERROR') }),
      ...(f.nutrition ? [t('recognition.photo.nutritionResult', { reason: reason(f.nutrition.error) })] : []),
      t('recognition.photo.retryTip'),
    ],
    evidence: f.nutrition?.evidence ?? null,
  })

  const onPhoto = async (file: File) => {
    setFailure(null)
    try {
      const outcome = await recognizePhoto(file, setStage)
      if (outcome.ok) onResult(outcome.result)
      else setFailure(describe(outcome.failure))
    } finally {
      setStage(null)
    }
  }
  const toLabel = (draft: LabelDraft) => onResult({ kind: 'labelDraft', draft })
  const manualError = (key: string) => setFailure({ lines: [t(key)], evidence: null })

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-600">{t('recognition.intro')}</p>
      <p className="text-sm text-gray-600">{t('recognition.photo.tip')}</p>
      <PhotoButton label={t('recognition.photo.take')} disabled={stage !== null} onFile={onPhoto} />
      {stage && (
        <p role="status" className="text-base text-gray-700">
          {t(`recognition.photo.stage.${stage}`)}
        </p>
      )}
      {failure && <RecognitionFallback lines={failure.lines} evidence={failure.evidence} onManual={onManual} />}
      <ManualBarcode
        disabled={stage !== null}
        onDraft={(draft) => {
          setFailure(null)
          toLabel(draft)
        }}
        onError={manualError}
      />
    </div>
  )
}
