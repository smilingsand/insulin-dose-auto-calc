import { useEffect, useState } from 'react'
import { fetchHealth, type HealthResponse } from './api/client'

// T01 占位：验证前后端联通。文案会在 T08 接入 i18n 后替换。
export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchHealth().then(setHealth).catch((e: Error) => setError(e.message))
  }, [])

  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="text-xl font-bold text-blue-700">Mealtime Insulin Dose</h1>
      <p data-testid="health" className="mt-2 text-sm text-gray-700">
        {error ? `API error: ${error}` : health ? `API: ${health.status}` : 'Loading…'}
      </p>
    </main>
  )
}
