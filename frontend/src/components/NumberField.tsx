import { useId, useState, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { RANGES, type RangeKey } from '../params'
import { parseNumber } from '../state/settings'

interface Props {
  label: string
  unit: string
  value: number | null
  onChange: (value: number | null) => void
  rangeKey?: RangeKey // 没有 params.json 范围的字段（如每份重量）不显示范围提示
  required?: boolean
  error?: string // 错误码，显示为 error.<CODE>
  hint?: string // 额外的说明文字（已翻译）
  invalid?: boolean // 由外部显示错误（例如低血糖的醒目提示）时，只把输入框标红
  compact?: boolean // 放在半宽的栏里时，单位列按内容宽度，不固定 w-24
  labelClassName?: string // 附加到标签上的样式（例如与相邻栏的输入框对齐时预留两行高度）
  autoFocus?: boolean // 刚加入的食品：光标直接放进重量框
  inputRef?: Ref<HTMLInputElement>
}

// 允许范围提示文字（范围来自 params.json）
export function RangeHint({ rangeKey }: { rangeKey: RangeKey }) {
  const { t } = useTranslation()
  const { min, min_inclusive, max } = RANGES[rangeKey]
  return <>{t(min_inclusive ? 'common.rangeInclusive' : 'common.rangeExclusive', { min, max })}</>
}

// 文字输入 + 本地草稿（允许输入过程中出现 "5."）；输入合法数字时回调数字，否则回调 null
export default function NumberField({ label, unit, value, onChange, rangeKey, required, error, hint, invalid, compact, labelClassName = '', autoFocus, inputRef }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [draft, setDraft] = useState(value === null ? '' : String(value))
  const [touched, setTouched] = useState(false)

  const parsed = parseNumber(draft)
  const invalidText = draft.trim() !== '' && parsed === null
  // 必填项在失焦后才提示"必填"，避免一进页面就满屏红字
  const code: string | null = invalidText ? 'INVALID_NUMBER' : error && (error !== 'REQUIRED' || touched) ? error : null

  return (
    <div>
      <label htmlFor={id} className={`mb-1 block text-base font-medium text-gray-800 ${labelClassName}`}>
        {label}
        {required && <span className="text-red-600"> *</span>}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          ref={inputRef}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          value={draft}
          aria-invalid={code !== null || invalid === true}
          onChange={(e) => {
            setDraft(e.target.value)
            onChange(parseNumber(e.target.value))
          }}
          onBlur={() => setTouched(true)}
          className={`min-h-11 w-full rounded-lg border px-3 text-base ${code || invalid ? 'border-red-500' : 'border-gray-300'}`}
        />
        <span className={`shrink-0 text-base text-gray-600 ${compact ? '' : 'w-24'}`}>{unit}</span>
      </div>
      {(code || rangeKey || hint) && (
        <p className={`mt-1 text-sm ${code ? 'text-red-600' : 'text-gray-500'}`}>
          {code ? `${t(`error.${code}`)} ` : ''}
          {hint ? `${hint} ` : ''}
          {rangeKey && <RangeHint rangeKey={rangeKey} />}
        </p>
      )}
    </div>
  )
}
