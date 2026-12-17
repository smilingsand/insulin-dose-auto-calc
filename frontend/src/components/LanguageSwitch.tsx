import { useTranslation } from 'react-i18next'
import { LANGUAGES, type Language } from '../i18n'

interface Props {
  value: Language
  onChange: (lang: Language) => void
}

export default function LanguageSwitch({ value, onChange }: Props) {
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={t('common.language')} className="inline-flex overflow-hidden rounded-lg border border-gray-300">
      {LANGUAGES.map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={value === lang}
          onClick={() => onChange(lang)}
          className={`min-h-11 px-4 text-base ${value === lang ? 'bg-blue-700 text-white' : 'bg-white text-gray-700'}`}
        >
          {t(`lang.${lang}`)}
        </button>
      ))}
    </div>
  )
}
