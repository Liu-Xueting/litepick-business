import axios from 'axios'

const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('lp_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  (res) => res.data?.data,
  (error) => {
    const d = error.response?.data
    const e: any = new Error(d?.message || '请求失败')
    e.code = d?.code
    e.reason = d?.reason
    e.riskId = d?.riskId
    e.status = error.response?.status
    return Promise.reject(e)
  }
)

export async function apiGet<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  return (await http.get(url, { params })) as T
}

export async function apiPost<T>(url: string, data?: Record<string, unknown>): Promise<T> {
  return (await http.post(url, data)) as T
}

export async function apiPatch<T>(url: string, data?: Record<string, unknown>): Promise<T> {
  return (await http.patch(url, data)) as T
}

export async function apiDelete<T>(url: string): Promise<T> {
  return (await http.delete(url)) as T
}

export default http
