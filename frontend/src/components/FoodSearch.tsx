import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, searchFoods } from '../api/client'
import type { Language } from '../i18n'
import { displayFoodName } from '../lib/foodName'
import { SEARCH_DEBOUNCE_MS } from '../params'
import type { FoodHit, SearchResponse } from '../types/food'

interface Props {
  datasetId: string
  onSelect: (hit: FoodHit) => void
}

interface Result {
  key: string
  data?: SearchResponse
  errorCode?: string
}

const KNOWN_ERRORS = ['NETWORK_ERROR', 'INVALID_REQUEST', 'DATASET_NOT_FOUND', 'VALUE_OUT_OF_RANGE']

// 名称搜索：输入后防抖，候选列表可滚动（最多 params.json 的 max_results 条）
export default function FoodSearch({ datasetId, onSelect }: Props) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Language
  const inputId = useId()
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(id)
  }, [query])

  const key = `${datasetId}|${debounced}`
  useEffect(() => {
    if (!debounced) return
    const ac = new AbortController()
    searchFoods(datasetId, debounced, ac.signal)
      .then((data) => setResult({ key, data }))
      .catch((e: unknown) => {
        if (ac.signal.aborted) return
        setResult({ key, errorCode: e instanceof ApiError ? e.errorCode : 'NETWORK_ERROR' })
      })
    return () => ac.abort()
  }, [datasetId, debounced, key])

  const active = query.trim() !== '' && debounced !== ''
  const loading = active && result?.key !== key
  const current = active && result?.key === key ? result : null

  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block text-base font-medium text-gray-800">
        {t('food.searchLabel')}
      </label>
      <input
        id={inputId}
        type="search"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('food.searchPlaceholder')}
        className="min-h-11 w-full rounded-lg border border-gray-300 px-3 text-base"
      />

      {loading && <p className="mt-2 text-sm text-gray-500">{t('common.loading')}</p>}

      {current?.errorCode && (
        <p role="alert" className="mt-2 rounded-lg border border-red-300 bg-red-50 p-3 text-base text-red-800">
          {t(`error.${KNOWN_ERRORS.includes(current.errorCode) ? current.errorCode : 'UNKNOWN_ERROR'}`)}
        </p>
      )}

      {current?.data && (
        <>
          {current.data.warnings.map((code) => (
            <p key={code} role="status" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-base text-amber-900">
              {t(`warning.${code}`, { defaultValue: code })}
            </p>
          ))}
          {current.data.items.length === 0 ? (
            <p className="mt-2 text-base text-gray-600">{t('food.noResults')}</p>
          ) : (
            <ul className="mt-2 max-h-72 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200">
              {current.data.items.map((hit) => {
                const { primary, secondary } = displayFoodName({ nameEn: hit.name_en, nameZh: hit.name_zh }, lang)
                const subtitle = [secondary, hit.category].filter(Boolean).join(' · ')
                return (
                  <li key={hit.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(hit)}
                      className="flex min-h-11 w-full items-start justify-between gap-3 px-3 py-2 text-left"
                    >
                      <span className="min-w-0">
                        <span className="block text-base text-gray-900">
                          {primary}
                          {hit.match === 'fuzzy' && (
                            <span className="ml-2 inline-block whitespace-nowrap rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">{t('food.similar')}</span>
                          )}
                        </span>
                        {subtitle && <span className="block text-sm text-gray-500">{subtitle}</span>}
                      </span>
                      <span className="shrink-0 text-sm text-gray-700">{t('food.carbShort', { value: hit.carb_per_100g })}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
