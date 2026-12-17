import { useTranslation } from 'react-i18next'
import Layout from './components/Layout'
import { usePath } from './hooks/usePath'
import CalculatePage from './pages/CalculatePage'
import SettingsPage from './pages/SettingsPage'
import { SettingsProvider } from './state/SettingsContext'

function Routes() {
  const { t } = useTranslation()
  const [path, navigate] = usePath()
  if (path === '/settings') {
    return (
      <Layout title={t('settings.title')} onBack={() => navigate('/')}>
        <SettingsPage />
      </Layout>
    )
  }
  return (
    <Layout title={t('common.appTitle')} onSettings={() => navigate('/settings')}>
      <CalculatePage onGoSettings={() => navigate('/settings')} />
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
