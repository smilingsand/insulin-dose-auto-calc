import { useTranslation } from 'react-i18next'

interface Props {
  lines: string[] // 已翻译：失败原因，一行一条
  evidence?: string | null
  onManual: () => void
}

// 识别失败：说明原因，并提供“改为手工填写”（T30 spec 2.1、8.3 R04）
export default function RecognitionFallback({ lines, evidence, onManual }: Props) {
  const { t } = useTranslation()
  return (
    <div role="alert" className="space-y-2 rounded-lg border border-red-300 bg-red-50 p-3">
      {lines.map((line) => (
        <p key={line} className="text-base text-red-700">
          {line}
        </p>
      ))}
      {evidence && <p className="text-sm break-words text-gray-700">{t('recognition.evidence', { text: evidence })}</p>}
      <button
        type="button"
        onClick={onManual}
        className="min-h-11 w-full rounded-lg border border-blue-700 bg-white px-3 text-base text-blue-700"
      >
        {t('recognition.action.manual')}
      </button>
    </div>
  )
}
