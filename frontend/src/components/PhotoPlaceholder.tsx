import { useTranslation } from 'react-i18next'

// 拍照标签页的占位内容（PRD 3.4）：Phase 1 标签禁用，只显示"即将推出"。
export default function PhotoPlaceholder() {
  const { t } = useTranslation()
  return (
    <span className="flex flex-col items-center leading-tight">
      <span>{t('food.tab.photo')}</span>
      <span className="text-xs">{t('food.photo.comingSoon')}</span>
    </span>
  )
}
