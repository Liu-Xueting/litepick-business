import {
  apiGet,
  apiPost,
  apiPatch,
  apiDelete,
} from './http'
import type {
  AuthResult,
  User,
  FeedResult,
  Banner,
  Category,
  ListResult,
  ProductCard,
  ProductDetail,
  SearchResult,
  ContentCard,
  ContentDetail,
  Comment,
  CartData,
  Coupon,
  UserCoupon,
  Activity,
  LandingConfig,
  ExperimentConfig,
  Address,
  OrderListItem,
  OrderDetail,
  CreateOrderResult,
  PayResult,
} from './types'

// ---------- auth ----------
export function register(payload: {
  phone: string
  nickname: string
  password: string
  anonymousId: string
  inviterCode?: string
  expVariants?: Record<string, string>
}): Promise<AuthResult> {
  return apiPost('/auth/register', payload as unknown as Record<string, unknown>)
}

export function login(payload: { phone: string; password: string; anonymousId: string }): Promise<AuthResult> {
  return apiPost('/auth/login', payload as unknown as Record<string, unknown>)
}

export function me(): Promise<User> {
  return apiGet('/auth/me')
}

// ---------- home ----------
export function getFeed(params: { page: number; pageSize: number; strategy?: string }): Promise<FeedResult> {
  return apiGet('/home/feed', params)
}

export function getBanners(): Promise<Banner[]> {
  return apiGet('/banners')
}

export function getCategories(): Promise<Category[]> {
  return apiGet('/categories')
}

// ---------- products ----------
export function getProducts(params: { categoryId?: number; page: number; pageSize: number }): Promise<ListResult<ProductCard>> {
  return apiGet('/products', params)
}

export function collectProduct(id: number): Promise<{ collected: boolean; collectCount: number }> {
  return apiPost(`/products/${id}/collect`)
}

export function shareProduct(id: number): Promise<{ shareCount: number }> {
  return apiPost(`/products/${id}/share`)
}

export function getProduct(id: number): Promise<ProductDetail> {
  return apiGet(`/products/${id}`)
}

// ---------- search ----------
export function search(params: { keyword: string; page: number; pageSize: number }): Promise<SearchResult> {
  return apiGet('/search', params)
}

export function getHotKeywords(): Promise<string[]> {
  return apiGet('/hot-keywords')
}

// ---------- contents ----------
export function getContents(params: { page: number; pageSize: number }): Promise<ListResult<ContentCard>> {
  return apiGet('/contents', params)
}

export function getContent(id: number): Promise<ContentDetail> {
  return apiGet(`/contents/${id}`)
}

export function likeContent(id: number): Promise<{ liked: boolean; likeCount: number }> {
  return apiPost(`/contents/${id}/like`)
}

export function collectContent(id: number): Promise<{ collected: boolean }> {
  return apiPost(`/contents/${id}/collect`)
}

export function commentContent(id: number, body: string): Promise<{ comment: Comment; commentCount: number }> {
  return apiPost(`/contents/${id}/comments`, { body })
}

// ---------- cart ----------
export function getCart(): Promise<CartData> {
  return apiGet('/cart')
}

export function addCartItem(payload: { productId: number; skuId: number; quantity: number; from?: string }): Promise<{ itemId: number }> {
  return apiPost('/cart/items', payload as unknown as Record<string, unknown>)
}

export function updateCartItem(id: number, payload: { quantity?: number; selected?: boolean }): Promise<{ ok: boolean; itemCount: number; totalAmount: number }> {
  return apiPatch(`/cart/items/${id}`, payload as unknown as Record<string, unknown>)
}

export function deleteCartItem(id: number): Promise<{ ok: boolean }> {
  return apiDelete(`/cart/items/${id}`)
}

// ---------- coupons ----------
export function getCoupons(activityId?: number): Promise<Coupon[]> {
  return apiGet('/coupons', activityId ? { activityId } : undefined)
}

export function claimCoupon(id: number, anonymousId: string): Promise<{ userCouponId: number; couponId: number }> {
  return apiPost(`/coupons/${id}/claim`, { anonymousId })
}

export function getUserCoupons(): Promise<UserCoupon[]> {
  return apiGet('/user/coupons')
}

// ---------- activities / landing / invite ----------
export function getActivities(): Promise<Activity[]> {
  return apiGet('/activities')
}

export function getActivity(id: number): Promise<{ activity: Activity; coupons: Coupon[] }> {
  return apiGet(`/activities/${id}`)
}

export function getLanding(slug: string): Promise<LandingConfig> {
  return apiGet(`/landing/${slug}`)
}

export function resolveInvite(code: string): Promise<{ inviterId: number; inviterNickname: string }> {
  return apiGet('/invite/resolve', { code })
}

// ---------- experiments ----------
export function getActiveExperiments(): Promise<ExperimentConfig[]> {
  return apiGet('/experiments/active')
}

// ---------- addresses ----------
export function getAddresses(): Promise<Address[]> {
  return apiGet('/addresses')
}

// ---------- orders ----------
export function createOrder(payload: {
  items: { skuId: number; quantity: number }[]
  couponId?: number
  addressId?: number
  expVariants?: Record<string, string>
  anonymousId?: string
}): Promise<CreateOrderResult> {
  return apiPost('/orders', payload as unknown as Record<string, unknown>)
}

export function getOrders(): Promise<OrderListItem[]> {
  return apiGet('/orders')
}

export function getOrder(id: number): Promise<OrderDetail> {
  return apiGet(`/orders/${id}`)
}

export function payOrder(id: number, payload: { channel: string; simulate: 'success' | 'fail' | 'cancel'; anonymousId?: string }): Promise<PayResult> {
  return apiPost(`/orders/${id}/pay`, payload as unknown as Record<string, unknown>)
}

export function confirmReceipt(id: number, anonymousId?: string): Promise<{ status: string }> {
  return apiPost(`/orders/${id}/confirm-receipt`, anonymousId ? { anonymousId } : undefined)
}

export function refundOrder(id: number, payload: { reason: string; anonymousId?: string }): Promise<{ status: string }> {
  return apiPost(`/orders/${id}/refund`, payload as unknown as Record<string, unknown>)
}

