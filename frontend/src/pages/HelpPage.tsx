import { useTranslation } from 'react-i18next'

// 帮助页（T41，规划和文案见 proj-info/T40-help-plan-CN.md）：适用对象、免责声明、计算公式、食品数据来源。
// 全部是静态文字；网址不是界面文案，放在这里（不进 i18n）。

const URL_RCH_GUIDELINE = 'https://www.rch.org.au/clinicalguide/guideline_index/Diabetes_Mellitus__new_presentation/'
const URL_RCH_SETTINGS = 'https://www.rch.org.au/diabetes/Understanding_the_dose_settings/'
const URL_UCSF = 'https://diabetesteachingcenter.ucsf.edu/about-diabetes/type-2-diabetes/use-insulin-type-2-diabetes/calculating-insulin-dose'
const URL_AUSNUT = 'https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut'
const URL_CN = 'https://nlc.chinanutri.cn/fq/'
const URL_OFF = 'https://world.openfoodfacts.org'

const DISCLAIMERS = ['1', '2', '3', '4', '5', '6'] as const
const PARAMS = [
  { key: 'icr', unit: 'unit.gPerU' },
  { key: 'isf', unit: 'unit.mmolLPerU' },
  { key: 'target', unit: 'unit.mmolL' },
  { key: 'limits', unit: 'unit.u' },
] as const
const SOURCES = [
  { key: 'rch', urls: [URL_RCH_GUIDELINE, URL_RCH_SETTINGS] },
  { key: 'ucsf', urls: [URL_UCSF] },
] as const
const DIFFS = ['rounding', 'params', 'units', 'hypo'] as const
const DATA = [
  { key: 'ausnut', url: URL_AUSNUT },
  { key: 'cn', url: URL_CN },
  { key: 'off', url: URL_OFF },
] as const

const sectionTitle = 'mb-3 text-lg font-semibold text-gray-900'
const subTitle = 'mb-2 mt-4 font-semibold text-gray-900'
const list = 'list-disc space-y-2 pl-5'

function ExtLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="break-all text-blue-700 underline">
      {href}
    </a>
  )
}

export default function HelpPage() {
  const { t } = useTranslation()
  return (
    <div className="space-y-8 text-base leading-relaxed text-gray-800">
      <section>
        <h2 className={sectionTitle}>{t('help.who.title')}</h2>
        <p>{t('help.who.p1')}</p>
        <p className="mt-2">{t('help.who.p2')}</p>
      </section>

      <section>
        <h2 className={sectionTitle}>{t('help.disclaimer.title')}</h2>
        <ul className={`${list} rounded-lg border border-amber-300 bg-amber-50 py-3 pr-3 pl-8`}>
          {DISCLAIMERS.map((n) => (
            <li key={n} className={n === '1' ? 'font-semibold' : undefined}>
              {t(`help.disclaimer.${n}`)}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={sectionTitle}>{t('help.formula.title')}</h2>

        <h3 className={subTitle}>{t('help.formula.formulaTitle')}</h3>
        <div className="space-y-1 rounded-lg bg-gray-100 p-3 text-sm font-medium">
          <p>{t('help.formula.line1')}</p>
          <p>{t('help.formula.line2')}</p>
          <p>{t('help.formula.line3')}</p>
        </div>
        <ul className={`${list} mt-3`}>
          <li>
            <strong>{t('help.formula.meal.lead')}</strong>
            {t('help.formula.meal.text')}
          </li>
          <li>
            <strong>{t('help.formula.correction.lead')}</strong>
            {t('help.formula.correction.text')}
          </li>
          <li>{t('help.formula.direct')}</li>
          <li>{t('help.formula.multi')}</li>
        </ul>

        <h3 className={subTitle}>{t('help.formula.paramsTitle')}</h3>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-gray-300 text-left">
              <th className="py-2 pr-2 font-semibold">{t('help.formula.col.param')}</th>
              <th className="py-2 pr-2 font-semibold">{t('help.formula.col.meaning')}</th>
              <th className="py-2 font-semibold whitespace-nowrap">{t('help.formula.col.unit')}</th>
            </tr>
          </thead>
          <tbody>
            {PARAMS.map((p) => (
              <tr key={p.key} className="border-b border-gray-200 align-top">
                <td className="py-2 pr-2 font-medium">{t(`help.formula.param.${p.key}.name`)}</td>
                <td className="py-2 pr-2">{t(`help.formula.param.${p.key}.meaning`)}</td>
                <td className="py-2 whitespace-nowrap">{t(p.unit)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3 className={subTitle}>{t('help.formula.sourceTitle')}</h3>
        <p>{t('help.formula.sourceIntro')}</p>
        <ul className={`${list} mt-2`}>
          {SOURCES.map((s) => (
            <li key={s.key}>
              {t(`help.formula.source.${s.key}`)}
              {s.urls.map((u) => (
                <span key={u} className="block">
                  <ExtLink href={u} />
                </span>
              ))}
            </li>
          ))}
        </ul>
        <p className="mt-3 font-semibold">{t('help.formula.notAffiliated')}</p>
        <p className="mt-3">{t('help.formula.diffIntro')}</p>
        <ul className={`${list} mt-2`}>
          {DIFFS.map((d) => (
            <li key={d}>
              <strong>{t(`help.formula.diff.${d}.lead`)}</strong>
              {t(`help.formula.diff.${d}.text`)}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={sectionTitle}>{t('help.data.title')}</h2>
        <ul className={list}>
          {DATA.map((d) => (
            <li key={d.key}>
              <strong>{t(`help.data.${d.key}.lead`)}</strong>
              {t(`help.data.${d.key}.text`)}
              <span className="block">
                <ExtLink href={d.url} />
              </span>
            </li>
          ))}
          <li>{t('help.data.translation')}</li>
        </ul>
      </section>
    </div>
  )
}
