// 与后端 docs/03 §3.4 接口字段一一对应的类型

export interface User {
  id: number
  phone: string
  nickname: string
  inviteCode: string
  guideStep?: number
  [k: string]: unknown
}

export interface Sku {
  id: number
  name: string
  price: number
  stock: number
  attrs?: Record<string, unknown>
}

export interface ProductCard {
  id: number
  title: string
  price: number
  originalPrice?: number | null
  cover: string
  likeCount?: number
  sales?: number
  categoryName?: string
}

export interface ProductDetail extends ProductCard {
  images: string[]
  detail: string
  skus: Sku[]
  collectCount: number
  shareCount: number
  collected: boolean
}

export interface ContentCard {
  id: number
  title: string
  type: 'article' | 'video'
  cover: string
  authorName?: string
  likeCount?: number
  collectCount?: number
  commentCount?: number
  excerpt?: string
}

export interface Comment {
  id: number
  nickname: string
  body: string
  createdAt: string
}

export interface ContentDetail extends ContentCard {
  videoUrl?: string | null
  body: string
  liked: boolean
  collected: boolean
  comments: Comment[]
}

export interface FeedItem {
  type: 'product' | 'content'
  strategy: string
  product?: ProductCard
  content?: ContentCard
}

export interface Banner {
  id: number
  title: string
  image: string
  targetType: string
  targetId: number
  position: number
}

export interface Category {
  id: number
  name: string
}

export interface CartItem {
  id: number
  productId: number
  skuId: number
  title: string
  cover: string
  skuName: string
  price: number
  quantity: number
  selected: boolean
  stock: number
}

export interface CartData {
  items: CartItem[]
  itemCount: number
  totalAmount: number
}

export interface Coupon {
  id: number
  title: string
  discountAmount: number
  threshold: number
  totalStock: number
  remaining: number
  perUserLimit: number
  claimed: boolean
  claimable: boolean
  activityId?: number
  status?: string
  expiresAt?: string
}

export interface UserCoupon {
  id: number
  couponId: number
  title: string
  discountAmount: number
  threshold: number
  status: string
  expiresAt: string
}

export interface Activity {
  id: number
  title: string
  type: string
  cover: string
  startAt: string
  endAt: string
  status: string
}

export interface LandingConfig {
  slug: string
  title: string
  subtitle?: string
  ctaText: string
  targetType: string
  targetId: number
  campaign: {
    utmSource?: string
    utmMedium?: string
    utmCampaign?: string
    landingId: number
    id?: number
  }
}

export interface Address {
  id: number
  receiver: string
  phone: string
  province: string
  city: string
  detail: string
  isDefault: boolean
}

export interface OrderItem {
  title: string
  cover: string
  skuName: string
  price: number
  quantity: number
}

export interface OrderListItem {
  id: number
  orderNo: string
  status: string
  payAmount: number
  itemCount: number
  createdAt: string
  items: OrderItem[]
}

export interface PaymentInfo {
  status: string
  reason?: string
  channel?: string
}

export interface OrderDetail extends OrderListItem {
  totalAmount: number
  discountAmount: number
  couponId?: number | null
  paidAt?: string | null
  payment?: PaymentInfo | null
  addressSnapshot?: Record<string, unknown> | null
}

export interface ExperimentConfig {
  experimentKey: string
  name: string
  trafficPct: number
  variants: { key: string; label: string; payload?: Record<string, unknown> }[]
}

export interface AuthResult {
  token: string
  user: User
}

export interface FeedResult {
  list: FeedItem[]
  total: number
  hasMore: boolean
}

export interface ListResult<T> {
  list: T[]
  total: number
}

export interface SearchResult {
  products: ProductCard[]
  contents: ContentCard[]
  resultCount: number
}

export interface CreateOrderResult {
  orderId: number
  orderNo: string
  totalAmount: number
  discountAmount: number
  payAmount: number
}

export interface PayResult {
  status: 'paid' | 'failed' | 'cancelled'
  reason?: string
}
