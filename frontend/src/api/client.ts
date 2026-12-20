// 所有后端调用集中在这里
import type { CalculateRequest, CalculateResponse, SearchResponse } from '../types/food'
import type { BarcodeResponse } from '../types/recognition'

export interface HealthResponse {
  status: string
  datasets: Record<string, number>
}

// 后端只返回错误码（error_code）和出错字段（field），文案由前端映射为 error.<CODE>
export class ApiError extends Error {
  readonly errorCode: string
  readonly field: string | null
  readonly status: number
  constructor(errorCode: string, field: string | null, status: number) {
    super(errorCode)
    this.errorCode = errorCode
    this.field = field
    this.status = status
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError('NETWORK_ERROR', null, 0)
  }
  if (!res.ok) {
    let body: { error_code?: string; field?: string | null } = {}
    try {
      body = await res.json()
    } catch {
      // 非 JSON 响应
    }
    throw new ApiError(body.error_code ?? 'UNKNOWN_ERROR', body.field ?? null, res.status)
  }
  return res.json() as Promise<T>
}

export function fetchHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/api/health')
}

export function searchFoods(dataset: string, q: string, signal?: AbortSignal): Promise<SearchResponse> {
  const params = new URLSearchParams({ dataset, q })
  return request<SearchResponse>(`/api/foods/search?${params}`, { signal })
}

export function calculateDose(body: CalculateRequest): Promise<CalculateResponse> {
  return request<CalculateResponse>('/api/calculate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

// 扫条码（T30.2）：后端向 Open Food Facts 查询，只发送条码数字
export function lookupBarcode(code: string): Promise<BarcodeResponse> {
  return request<BarcodeResponse>(`/api/barcode/${encodeURIComponent(code)}`)
}
