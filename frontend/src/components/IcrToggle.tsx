import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '../lib/format'
import type { IcrMode } from '../types/food'

interface Props {
  mode: IcrMode
  values: Record<IcrMode, number | null>
  onChange: (mode: IcrMode) => void
}

const MODES: readonly IcrMode[] = ['strong', 'weak']

// 强/弱两段式按钮，按钮上显示对应 ICR 数值（PRD 3.1）；未设置时显示 "—"
export default function IcrToggle({ mode, values, onChange }: Props) {
  const { t } = useTranslation()
  const labelId = useId()
  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="mb-1 text-base font-medium text-gray-800">
        {t('calc.icr.title')}
      </p>
      <div className="flex gap-2">
        {MODES.map((m) => {
          const v = values[m]
          return (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => onChange(m)}
              className={`min-h-11 flex-1 rounded-lg px-2 text-base ${
                mode === m ? 'bg-blue-700 font-medium text-white' : 'border border-gray-300 bg-white text-gray-700'
              }`}
            >
              {t('calc.icr.option', { mode: t(`calc.icr.mode.${m}`), value: v === null ? '—' : formatNumber(v) })}
            </button>
          )
        })}
      </div>
    </div>
  )
}
