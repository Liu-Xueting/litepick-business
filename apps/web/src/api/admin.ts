import axios from 'axios'

// ---------- 类型 ----------
export interface AdminInfo {
  id: number
  username: string
  nickname: string
  role: string
  guideCompleted: boolean
}

export interface AdminSku {
  id: number
  name: string
  price: number
  stock: number
  attrs: string
}

export interface AdminProduct {
  id: number
  title: string
  categoryId: number
  categoryName: string
  price: number
  originalPrice: number | null
  cover: string
  detail: string
  status: string
  collectCount: number
  shareCount: number
  stockTotal: number
  skus: AdminSku[]
  createdAt: string
}

export interface AdminActivity {
  id: number
  title: string
  type: string
  cover: string
  description: string
  startAt: string | null
  endAt: string | null
  status: string
  couponCount: number
  createdAt: string
}

export interface AdminCoupon {
  id: number
  title: string
  activityId: number | null
  activityTitle: string
  discountAmount: number
  threshold: number
  totalStock: number
  perUserLimit: number
  claimed: number
  startAt: string | null
  endAt: string | null
  createdAt: string
}

export interface AdminCampaign {
  id: number
  name: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
  cost: number
  landingId: number | null
  startedAt: string | null
  endedAt: string | null
}

export interface AdminExperiment {
  id: number
  experimentKey: string
  name: string
  status: string
  trafficPct: number
  variants: string[]
  updatedAt: string
}

export interface AdminRisk {
  id: number
  ruleCode: string
  riskLevel: string
  scene: string
  userId: number | null
  anonymousId: string
  detail: string
  status: string
  createdAt: string
  handledAt: string | null
  handledBy: number | null
}

export interface PageResult<T> {
  list: T[]
  total: number
  page: number
  size: number
}

export interface ProductPayload {
  title: string
  categoryId: number
  price: number
  originalPrice?: number
  cover?: string
  detail?: string
  status?: string
  skus?: { id?: number; name: string; price: number; stock: number }[]
}

// ---------- axios 实例 ----------
const adminHttp = axios.create({
  baseURL: '/api',
  timeout: 20000,
})

// 401 统一清理并跳登录页（登录页自身除外，避免死循环）
function onUnauthorized(): void {
  localStorage.removeItem('lp_admin_token')
  localStorage.removeItem('lp_admin_user')
  if (!window.location.pathname.startsWith('/admin/login')) {
    window.location.href = '/admin/login'
  }
}

adminHttp.interceptors.request.use((config) => {
  const token = localStorage.getItem('lp_admin_token')
  if (token) (config.headers as Record<string, unknown>).Authorization = `Bearer ${token}`
  return config
})

function normalizeError(error: unknown): Error {
  const err = error as { response?: { status?: number; data?: { code?: string; message?: string; reason?: unknown } }; message?: string }
  const d = err.response?.data
  const e: any = new Error(d?.message || err.message || '请求失败')
  e.code = d?.code
  e.reason = d?.reason
  e.status = err.response?.status
  return e
}

adminHttp.interceptors.response.use(
  (res) => res.data?.data,
  (error) => {
    if (error.response?.status === 401) onUnauthorized()
    return Promise.reject(normalizeError(error))
  }
)

async function adminGet<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  return (await adminHttp.get(url, { params })) as T
}

async function adminPost<T>(url: string, data?: unknown): Promise<T> {
  return (await adminHttp.post(url, data)) as T
}

async function adminPut<T>(url: string, data?: unknown): Promise<T> {
  return (await adminHttp.put(url, data)) as T
}

async function adminPatch<T>(url: string, data?: unknown): Promise<T> {
  return (await adminHttp.patch(url, data)) as T
}

// ---------- 接口 ----------
export function adminLogin(payload: { username: string; password: string; anonymousId?: string }): Promise<{ token: string; admin: AdminInfo }> {
  return adminPost('/admin/auth/login', payload)
}

export function adminMe(): Promise<AdminInfo> {
  return adminGet('/admin/auth/me')
}

export function adminCompleteGuide(): Promise<{ guideCompleted: boolean }> {
  return adminPost('/admin/guide/complete')
}

export function adminGetProducts(params: { keyword?: string; categoryId?: number; status?: string; page?: number; pageSize?: number }): Promise<PageResult<AdminProduct>> {
  return adminGet('/admin/products', params as Record<string, unknown>)
}

export function adminCreateProduct(payload: ProductPayload): Promise<AdminProduct> {
  return adminPost('/admin/products', payload)
}

export function adminUpdateProduct(id: number, payload: Partial<ProductPayload>): Promise<AdminProduct> {
  return adminPut(`/admin/products/${id}`, payload)
}

export function adminGetActivities(params: { page?: number; pageSize?: number }): Promise<PageResult<AdminActivity>> {
  return adminGet('/admin/activities', params as Record<string, unknown>)
}

export function adminCreateActivity(payload: Partial<AdminActivity>): Promise<AdminActivity> {
  return adminPost('/admin/activities', payload)
}

export function adminUpdateActivity(id: number, payload: Partial<AdminActivity>): Promise<AdminActivity> {
  return adminPut(`/admin/activities/${id}`, payload)
}

export function adminGetCoupons(params: { activityId?: number; page?: number; pageSize?: number }): Promise<PageResult<AdminCoupon>> {
  return adminGet('/admin/coupons', params as Record<string, unknown>)
}

export function adminCreateCoupon(payload: {
  title: string
  activityId?: number
  discountAmount: number
  threshold: number
  totalStock: number
  perUserLimit?: number
  startAt?: string | null
  endAt?: string | null
}): Promise<AdminCoupon> {
  return adminPost('/admin/coupons', payload)
}

export function adminUpdateCoupon(id: number, payload: Record<string, unknown>): Promise<AdminCoupon> {
  return adminPut(`/admin/coupons/${id}`, payload)
}

export function adminGetCampaigns(params: { page?: number; pageSize?: number }): Promise<PageResult<AdminCampaign>> {
  return adminGet('/admin/campaigns', params as Record<string, unknown>)
}

export function adminCreateCampaign(payload: {
  name: string
  utmSource: string
  utmMedium?: string
  utmCampaign?: string
  cost: number
  landingId?: number
}): Promise<AdminCampaign> {
  return adminPost('/admin/campaigns', payload)
}

export function adminUpdateCampaign(id: number, payload: Record<string, unknown>): Promise<AdminCampaign> {
  return adminPut(`/admin/campaigns/${id}`, payload)
}

export function adminGetExperiments(): Promise<AdminExperiment[]> {
  return adminGet('/admin/experiments')
}

export function adminUpdateExperiment(id: number, payload: { status?: string; trafficPct?: number }): Promise<AdminExperiment> {
  return adminPatch(`/admin/experiments/${id}`, payload)
}

export function adminGetRisks(params: { status?: string; ruleCode?: string; page?: number; pageSize?: number }): Promise<PageResult<AdminRisk>> {
  return adminGet('/admin/risks', params as Record<string, unknown>)
}

export function adminHandleRisk(id: number, payload: { result: 'pass' | 'block' }): Promise<{ ok: boolean; id: number; status: string }> {
  return adminPost(`/admin/risks/${id}/handle`, payload)
}
