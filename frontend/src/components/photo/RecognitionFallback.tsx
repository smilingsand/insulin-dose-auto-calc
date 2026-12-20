import { useTranslation } from 'react-i18next'

interface Props {
  message: string // 已翻译
  evidence?: string | null
  onTryNutrition?: () => void
  onManual: () => void
}

// 识别失败：说明原因，并提供“改为拍营养表 / 改为手工填写”（T30 spec 2.1）
export default function RecognitionFallback({ message, evidence, onTryNutrition, onManual }: Props) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="space-y-2 rounded-lg border border-red-300 bg-red-50 p-3">
      <p className="text-base text-red-700">{message}</p>
      {evidence && <p className="text-sm break-words text-gray-700">{t('recognition.evidence', { text: evidence })}</p>}
      <div className="flex flex-wrap gap-2">
        {onTryNutrition && (
          <button
            type="button"
            onClick={onTryNutrition}
            className="min-h-11 flex-1 rounded-lg border border-blue-700 bg-white px-3 text-base text-blue-700"
          >
            {t('recognition.action.tryNutrition')}
          </button>
        )}
        <button
          type="button"
          onClick={onManual}
          className="min-h-11 flex-1 rounded-lg border border-blue-700 bg-white px-3 text-base text-blue-700"
        >
          {t('recognition.action.manual')}
        </button>
      </div>
    </div>
  )
}
