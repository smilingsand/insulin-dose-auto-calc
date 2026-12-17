// 所有后端调用集中在这里
export interface HealthResponse {
  status: string
  datasets: Record<string, number>
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}
