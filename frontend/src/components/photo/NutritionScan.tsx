import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { shrinkImage } from '../../lib/image'
import { parseNutritionText } from '../../lib/nutritionParse'
import { recognizeText, type OcrStage } from '../../lib/ocr'
import type { LabelDraft } from '../../types/recognition'
import PhotoButton from './PhotoButton'
import RecognitionFallback from './RecognitionFallback'

interface Props {
  onDraft: (draft: LabelDraft) => void
  onManual: () => void
}

// 拍营养表（T30.3，PRD 3.4）：浏览器里文字识别 → 解析碳水 → 预填“标签”。照片不上传；拿不准就不预填。
export default function NutritionScan({ onDraft, onManual }: Props) {
  const { t } = useTranslation()
  const [stage, setStage] = useState<OcrStage | null>(null)
  const [failure, setFailure] = useState<{ key: string; evidence: string | null } | null>(null)

  const onPhoto = async (file: File) => {
    setFailure(null)
    setStage('loading')
    try {
      const text = await recognizeText(await shrinkImage(file), setStage)
      const result = parseNutritionText(text)
      if (result.ok) onDraft(result.draft)
      else setFailure({ key: `error.${result.error}`, evidence: result.evidence })
    } catch {
      setFailure({ key: 'error.OCR_FAILED', evidence: null })
    } finally {
      setStage(null)
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-600">{t('recognition.nutrition.tip')}</p>
      <PhotoButton label={t('recognition.nutrition.takePhoto')} disabled={stage !== null} onFile={onPhoto} />
      {stage && (
        <p role="status" className="text-base text-gray-700">
          {t(stage === 'loading' ? 'recognition.nutrition.loading' : 'recognition.nutrition.reading')}
        </p>
      )}
      {failure && <RecognitionFallback message={t(failure.key)} evidence={failure.evidence} onManual={onManual} />}
    </div>
  )
}
