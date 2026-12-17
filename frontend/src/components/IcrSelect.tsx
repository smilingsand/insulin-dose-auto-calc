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

// ICR 强/弱下拉选择，选项上显示对应数值（PRD 3.1）；未设置时显示 "—"
export default function IcrSelect({ mode, values, onChange }: Props) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-base font-medium text-gray-800">
        {t('calc.icr.title')}
      </label>
      <select
        id={id}
        value={mode}
        onChange={(e) => onChange(e.target.value as IcrMode)}
        className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-base text-gray-900"
      >
        {MODES.map((m) => {
          const v = values[m]
          return (
            <option key={m} value={m}>
              {t('calc.icr.option', { mode: t(`calc.icr.mode.${m}`), value: v === null ? '—' : formatNumber(v) })}
            </option>
          )
        })}
      </select>
    </div>
  )
}
