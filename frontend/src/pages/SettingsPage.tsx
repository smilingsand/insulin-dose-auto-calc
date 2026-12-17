import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import LanguageSwitch from '../components/LanguageSwitch'
import NumberField from '../components/NumberField'
import { DATASET_IDS } from '../datasets'
import { NUTRIENT_KEYS, type NutrientKey } from '../nutrients'
import { useSettings } from '../state/SettingsContext'

const sectionTitle = 'mb-3 text-lg font-semibold text-gray-900'

export default function SettingsPage() {
  const { t } = useTranslation()
  const { settings, updateSettings, clearSettings, errors, isComplete } = useSettings()
  const [confirming, setConfirming] = useState(false)
  // 清除设置后换 key，让输入框丢掉本地草稿
  const [formKey, setFormKey] = useState(0)

  const toggleNutrient = (key: NutrientKey) =>
    updateSettings({
      visibleNutrients: settings.visibleNutrients.includes(key)
        ? settings.visibleNutrients.filter((k) => k !== key)
        : NUTRIENT_KEYS.filter((k) => k === key || settings.visibleNutrients.includes(k)),
    })

  return (
    <div className="space-y-8">
      <p className="text-sm text-gray-600">{t('settings.saveNote')}</p>

      <section>
        <h2 className={sectionTitle}>{t('settings.language')}</h2>
        <LanguageSwitch value={settings.language} onChange={(language) => updateSettings({ language })} />
      </section>

      <section>
        <h2 className={sectionTitle}>{t('settings.dataset')}</h2>
        <div className="space-y-2">
          {DATASET_IDS.map((id) => (
            <label key={id} className="flex min-h-11 items-center gap-3 rounded-lg border border-gray-300 px-3 text-base">
              <input
                type="radio"
                name="dataset"
                checked={settings.datasetId === id}
                onChange={() => updateSettings({ datasetId: id })}
                className="h-5 w-5 accent-blue-700"
              />
              {t(`dataset.${id}`)}
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-gray-500">{t('settings.datasetNote')}</p>
      </section>

      <section key={formKey}>
        <h2 className={sectionTitle}>
          {t('settings.paramsTitle')}{' '}
          <span className="text-base font-medium text-amber-800">{t('settings.paramsRisk')}</span>
        </h2>
        {!isComplete && (
          <p role="status" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-base text-amber-900">
            {t('settings.incomplete')}
          </p>
        )}
        <div className="space-y-5">
          <NumberField label={t('settings.icrStrong')} unit={t('unit.gPerU')} required rangeKey="icr"
            value={settings.icrStrong} onChange={(v) => updateSettings({ icrStrong: v })} error={errors.icrStrong} />
          <NumberField label={t('settings.icrWeak')} unit={t('unit.gPerU')} required rangeKey="icr"
            value={settings.icrWeak} onChange={(v) => updateSettings({ icrWeak: v })} error={errors.icrWeak} />
          <NumberField label={t('settings.isf')} unit={t('unit.mmolLPerU')} required rangeKey="isf"
            value={settings.isf} onChange={(v) => updateSettings({ isf: v })} error={errors.isf} />
          <NumberField label={t('settings.targetBg')} unit={t('unit.mmolL')} required rangeKey="target_bg"
            value={settings.targetBg} onChange={(v) => updateSettings({ targetBg: v })} error={errors.targetBg} />
          <NumberField label={t('settings.doseMin')} unit={t('unit.u')} rangeKey="dose_limit"
            value={settings.doseMin} onChange={(v) => updateSettings({ doseMin: v })} error={errors.doseMin} />
          <NumberField label={t('settings.doseMax')} unit={t('unit.u')} rangeKey="dose_limit"
            value={settings.doseMax} onChange={(v) => updateSettings({ doseMax: v })} error={errors.doseMax} />
        </div>
      </section>

      <section>
        <h2 className={sectionTitle}>{t('settings.nutrientsTitle')}</h2>
        <div className="space-y-2">
          {NUTRIENT_KEYS.map((key) => (
            <label key={key} className="flex min-h-11 items-center gap-3 rounded-lg border border-gray-300 px-3 text-base">
              <input
                type="checkbox"
                checked={settings.visibleNutrients.includes(key)}
                onChange={() => toggleNutrient(key)}
                className="h-5 w-5 accent-blue-700"
              />
              {t(`nutrient.${key}`)}
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-gray-500">{t('settings.nutrientsNote')}</p>
      </section>

      <section>
        <h2 className={sectionTitle}>{t('settings.resultTitle')}</h2>
        <label className="flex min-h-11 items-center gap-3 rounded-lg border border-gray-300 px-3 text-base">
          <input
            type="checkbox"
            checked={settings.showBreakdown}
            onChange={(e) => updateSettings({ showBreakdown: e.target.checked })}
            className="h-5 w-5 accent-blue-700"
          />
          {t('settings.showBreakdown')}
        </label>
      </section>

      <section>
        {confirming ? (
          <div role="alertdialog" aria-label={t('settings.clear')} className="rounded-lg border border-red-300 bg-red-50 p-4">
            <p className="mb-3 text-base text-red-900">{t('settings.clearConfirm')}</p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  clearSettings()
                  setFormKey((k) => k + 1)
                  setConfirming(false)
                }}
                className="min-h-11 flex-1 rounded-lg bg-red-700 px-4 text-base font-medium text-white"
              >
                {t('settings.clearYes')}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="min-h-11 flex-1 rounded-lg border border-gray-300 bg-white px-4 text-base text-gray-800"
              >
                {t('settings.clearNo')}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="min-h-11 w-full rounded-lg border border-red-300 px-4 text-base font-medium text-red-700"
          >
            {t('settings.clear')}
          </button>
        )}
      </section>
    </div>
  )
}
