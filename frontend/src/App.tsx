import { useTranslation } from 'react-i18next'
import Layout from './components/Layout'
import { usePath } from './hooks/usePath'
import CalculatePage from './pages/CalculatePage'
import HelpPage from './pages/HelpPage'
import SettingsPage from './pages/SettingsPage'
import { SettingsProvider, useSettings } from './state/SettingsContext'
import { useMeal } from './state/useMeal'

function Routes() {
  const { t } = useTranslation()
  const [path, navigate] = usePath()
  const { settings } = useSettings()
  // 已选食品放在这里（而不是计算页内），去设置页再回来也不会丢；切换食品表时清空
  const meal = useMeal(settings.datasetId)
  if (path === '/settings') {
    return (
      <Layout title={t('settings.title')} onBack={() => navigate('/')}>
        <SettingsPage />
      </Layout>
    )
  }
  if (path === '/help') {
    return (
      <Layout title={t('help.title')} onBack={() => navigate('/')}>
        <HelpPage />
      </Layout>
    )
  }
  return (
    <Layout title={t('common.appTitle')} onSettings={() => navigate('/settings')} onHelp={() => navigate('/help')}>
      <CalculatePage meal={meal} onGoSettings={() => navigate('/settings')} />
    </Layout>
  )
}

export default function App() {
  return (
    <SettingsProvider>
      <Routes />
    </SettingsProvider>
  )
}
