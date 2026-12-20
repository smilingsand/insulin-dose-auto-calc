import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RECOGNITION } from '../../params'
import type { LabelDraft, RecognitionResult } from '../../types/recognition'
import BarcodeScan from './BarcodeScan'
import NutritionScan from './NutritionScan'

interface Props {
  onResult: (result: RecognitionResult) => void
  onManual: () => void // 切到“标签”手工填写
}

const MODES = ['barcode', 'nutrition'] as const
type Mode = (typeof MODES)[number]
const VISIBLE_MODES: readonly Mode[] = RECOGNITION.nutritionPhotoEnabled ? MODES : [MODES[0]]

// “拍照”标签页（PRD 3.4，T30）：扫条码 / 拍营养表（T30.3，暂缓，开关关闭时不显示）/ 拍食物（T30.4，开关关闭时不显示）。
// 前两种的结果是预填“标签”的 LabelDraft；拍食物将来返回食品表候选（RecognitionResult 的 candidates）。
export default function PhotoTab({ onResult, onManual }: Props) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<Mode | null>(null)
  const toLabel = (draft: LabelDraft) => onResult({ kind: 'labelDraft', draft })
  const tryNutrition = () => setMode(MODES[1])

  if (mode === null) {
    const choice = (m: Mode) => (
      <button
        key={m}
        type="button"
        onClick={() => setMode(m)}
        className="flex min-h-14 w-full flex-col items-start justify-center rounded-lg border border-blue-200 bg-white px-4 py-2 text-left"
      >
        <span className="text-base font-medium text-blue-700">{t(`recognition.mode.${m}`)}</span>
        <span className="text-sm text-gray-600">{t(`recognition.mode.${m}Hint`)}</span>
      </button>
    )
    return (
      <div className="space-y-3">
        <p className="text-sm text-gray-600">{t('recognition.intro')}</p>
        {VISIBLE_MODES.map(choice)}
        {RECOGNITION.foodPhotoEnabled && (
          // T30.4 预留：实现后改为进入拍食物流程
          <button
            type="button"
            disabled
            className="flex min-h-14 w-full flex-col items-start justify-center rounded-lg border border-gray-200 bg-gray-50 px-4 py-2 text-left"
          >
            <span className="text-base font-medium text-gray-500">{t('recognition.mode.food')}</span>
            <span className="text-sm text-gray-500">{t('food.photo.comingSoon')}</span>
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={() => setMode(null)} className="min-h-11 rounded-lg px-1 text-base text-blue-700">
        {t('recognition.otherWay')}
      </button>
      {mode === 'barcode' ? (
        <BarcodeScan
          onDraft={toLabel}
          onTryNutrition={RECOGNITION.nutritionPhotoEnabled ? tryNutrition : undefined}
          onManual={onManual}
        />
      ) : (
        <NutritionScan onDraft={toLabel} onManual={onManual} />
      )}
    </div>
  )
}
