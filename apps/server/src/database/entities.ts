import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm'

// ============================================================
// 用户与地址
// ============================================================

@Entity('users')
export class User {
  @PrimaryGeneratedColumn() id: number
  @Column({ unique: true, length: 32 }) phone: string
  @Column({ length: 64 }) nickname: string
  @Column({ name: 'password_hash', length: 100 }) passwordHash: string
  @Column({ name: 'invite_code', unique: true, length: 16 }) inviteCode: string
  @Column({ name: 'inviter_id', type: 'int', nullable: true }) inviterId: number | null
  @Column({ name: 'guide_step', type: 'int', default: 0 }) guideStep: number
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('addresses')
export class Address {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'user_id', type: 'int' }) userId: number
  @Column({ length: 32 }) receiver: string
  @Column({ length: 32 }) phone: string
  @Column({ length: 32 }) province: string
  @Column({ length: 32 }) city: string
  @Column({ length: 255 }) detail: string
  @Column({ name: 'is_default', type: 'boolean', default: false }) isDefault: boolean
}

@Entity('admin_users')
export class AdminUser {
  @PrimaryGeneratedColumn() id: number
  @Column({ unique: true, length: 32 }) username: string
  @Column({ name: 'password_hash', length: 100 }) passwordHash: string
  @Column({ length: 64 }) nickname: string
  @Column({ length: 16, default: 'operator' }) role: string
  @Column({ name: 'guide_completed', type: 'boolean', default: false }) guideCompleted: boolean
  @Column({ name: 'guide_started_at', type: 'datetime', precision: 3, nullable: true })
  guideStartedAt: Date | null
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

// ============================================================
// 商品 / 分类 / 内容
// ============================================================

@Entity('categories')
export class Category {
  @PrimaryGeneratedColumn() id: number
  @Column({ length: 32 }) name: string
  @Column({ type: 'int', default: 0 }) sort: number
}

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn() id: number
  @Column({ length: 128 }) title: string
  @Column({ name: 'category_id', type: 'int', nullable: true }) categoryId: number | null
  @Column({ type: 'double' }) price: number
  @Column({ name: 'original_price', type: 'double', nullable: true }) originalPrice: number | null
  @Column({ type: 'text', nullable: true }) cover: string | null
  @Column({ type: 'json', nullable: true }) images: string[] | null
  @Column({ type: 'longtext', nullable: true }) detail: string | null
  @Column({ length: 16, default: 'on' }) status: string
  @Column({ name: 'collect_count', type: 'int', default: 0 }) collectCount: number
  @Column({ name: 'share_count', type: 'int', default: 0 }) shareCount: number
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('product_collects')
@Index('uk_product_collect', ['productId', 'userId'], { unique: true })
export class ProductCollect {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'product_id', type: 'int' }) productId: number
  @Column({ name: 'user_id', type: 'int' }) userId: number
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('product_skus')
export class ProductSku {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'product_id', type: 'int' }) productId: number
  @Column({ length: 64 }) name: string
  @Column({ type: 'double' }) price: number
  @Column({ type: 'int', default: 100 }) stock: number
  @Column({ type: 'json', nullable: true }) attrs: Record<string, unknown> | null
}

@Entity('contents')
export class Content {
  @PrimaryGeneratedColumn() id: number
  @Column({ length: 128 }) title: string
  @Column({ length: 16, default: 'article' }) type: string
  @Column({ type: 'text', nullable: true }) cover: string | null
  @Column({ name: 'video_url', type: 'text', nullable: true }) videoUrl: string | null
  @Column({ type: 'longtext', nullable: true }) body: string | null
  @Column({ type: 'varchar', name: 'author_name', length: 64, nullable: true }) authorName: string | null
  @Column({ name: 'like_count', type: 'int', default: 0 }) likeCount: number
  @Column({ name: 'collect_count', type: 'int', default: 0 }) collectCount: number
  @Column({ name: 'comment_count', type: 'int', default: 0 }) commentCount: number
  @Column({ length: 16, default: 'on' }) status: string
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('comments')
export class Comment {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'content_id', type: 'int' }) contentId: number
  @Column({ name: 'user_id', type: 'int' }) userId: number
  @Column({ length: 500 }) body: string
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('content_likes')
@Index('uk_content_like', ['contentId', 'userId'], { unique: true })
export class ContentLike {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'content_id', type: 'int' }) contentId: number
  @Column({ name: 'user_id', type: 'int' }) userId: number
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('content_collects')
@Index('uk_content_collect', ['contentId', 'userId'], { unique: true })
export class ContentCollect {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'content_id', type: 'int' }) contentId: number
  @Column({ name: 'user_id', type: 'int' }) userId: number
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('banners')
export class Banner {
  @PrimaryGeneratedColumn() id: number
  @Column({ length: 128 }) title: string
  @Column({ type: 'text', nullable: true }) image: string | null
  @Column({ name: 'target_type', length: 16, default: 'product' }) targetType: string
  @Column({ name: 'target_id', type: 'int', nullable: true }) targetId: number | null
  @Column({ type: 'int', default: 0 }) position: number
  @Column({ type: 'int', default: 0 }) sort: number
  @Column({ length: 16, default: 'on' }) status: string
}

// ============================================================
// 活动 / 优惠�?// ============================================================

@Entity('activities')
export class Activity {
  @PrimaryGeneratedColumn() id: number
  @Column({ length: 128 }) title: string
  @Column({ length: 32, default: 'coupon_center' }) type: string
  @Column({ type: 'text', nullable: true }) cover: string | null
  @Column({ type: 'varchar', length: 255, nullable: true }) description: string | null
  @Column({ name: 'start_at', type: 'datetime', precision: 3, nullable: true }) startAt: Date | null
  @Column({ name: 'end_at', type: 'datetime', precision: 3, nullable: true }) endAt: Date | null
  @Column({ length: 16, default: 'on' }) status: string
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('coupons')
export class Coupon {
  @PrimaryGeneratedColumn() id: number
  @Column({ length: 128 }) title: string
  @Column({ name: 'activity_id', type: 'int', nullable: true }) activityId: number | null
  @Column({ name: 'discount_amount', type: 'double', default: 0 }) discountAmount: number
  @Column({ type: 'double', default: 0 }) threshold: number
  @Column({ name: 'total_stock', type: 'int', default: 100 }) totalStock: number
  @Column({ name: 'per_user_limit', type: 'int', default: 1 }) perUserLimit: number
  @Column({ name: 'start_at', type: 'datetime', precision: 3, nullable: true }) startAt: Date | null
  @Column({ name: 'end_at', type: 'datetime', precision: 3, nullable: true }) endAt: Date | null
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('user_coupons')
export class UserCoupon {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'user_id', type: 'int' }) userId: number
  @Column({ name: 'coupon_id', type: 'int' }) couponId: number
  @Column({ length: 16, default: 'unused' }) status: string
  @Column({ name: 'order_id', type: 'int', nullable: true }) orderId: number | null
  @CreateDateColumn({ name: 'claimed_at', type: 'datetime', precision: 6 }) claimedAt: Date
  @Column({ name: 'used_at', type: 'datetime', precision: 3, nullable: true }) usedAt: Date | null
}

// ============================================================
// 购物�?/ 订单 / 支付
// ============================================================

@Entity('carts')
export class Cart {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'user_id', type: 'int', unique: true }) userId: number
}

@Entity('cart_items')
@Index('uk_cart_sku', ['cartId', 'skuId'], { unique: true })
export class CartItem {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'cart_id', type: 'int' }) cartId: number
  @Column({ name: 'product_id', type: 'int' }) productId: number
  @Column({ name: 'sku_id', type: 'int' }) skuId: number
  @Column({ type: 'int', default: 1 }) quantity: number
  @Column({ type: 'boolean', default: true }) selected: boolean
}

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'order_no', unique: true, length: 40 }) orderNo: string
  @Column({ name: 'user_id', type: 'int' }) userId: number
  @Column({ length: 16, default: 'pending_pay' }) status: string
  @Column({ name: 'total_amount', type: 'double', default: 0 }) totalAmount: number
  @Column({ name: 'discount_amount', type: 'double', default: 0 }) discountAmount: number
  @Column({ name: 'pay_amount', type: 'double', default: 0 }) payAmount: number
  @Column({ name: 'coupon_id', type: 'int', nullable: true }) couponId: number | null
  @Column({ name: 'address_snapshot', type: 'json', nullable: true }) addressSnapshot: Record<string, unknown> | null
  @Column({ type: 'json', nullable: true }) attribution: Record<string, unknown> | null
  @Column({ name: 'exp_variants', type: 'json', nullable: true }) expVariants: Record<string, string> | null
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
  @Column({ name: 'paid_at', type: 'datetime', precision: 3, nullable: true }) paidAt: Date | null
  @Column({ name: 'cancelled_at', type: 'datetime', precision: 3, nullable: true }) cancelledAt: Date | null
  @Column({ name: 'refunded_at', type: 'datetime', precision: 3, nullable: true }) refundedAt: Date | null
}

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'order_id', type: 'int' }) orderId: number
  @Column({ name: 'product_id', type: 'int' }) productId: number
  @Column({ name: 'sku_id', type: 'int' }) skuId: number
  @Column({ length: 128 }) title: string
  @Column({ type: 'text', nullable: true }) cover: string | null
  @Column({ type: 'varchar', name: 'sku_name', length: 64, nullable: true }) skuName: string | null
  @Column({ type: 'double' }) price: number
  @Column({ type: 'int' }) quantity: number
}

@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'order_id', type: 'int' }) orderId: number
  @Column({ length: 16, default: 'mock' }) channel: string
  @Column({ type: 'double' }) amount: number
  @Column({ length: 16 }) status: string
  @Column({ type: 'varchar', name: 'fail_reason', length: 64, nullable: true }) failReason: string | null
  @Column({ name: 'paid_at', type: 'datetime', precision: 3, nullable: true }) paidAt: Date | null
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('refunds')
export class Refund {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'order_id', type: 'int' }) orderId: number
  @Column({ name: 'user_id', type: 'int' }) userId: number
  @Column({ length: 255 }) reason: string
  @Column({ type: 'double' }) amount: number
  @Column({ length: 16, default: 'success' }) status: string
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

// ============================================================
// 渠道 / 落地�?/ 实验
// ============================================================

@Entity('campaigns')
export class Campaign {
  @PrimaryGeneratedColumn() id: number
  @Column({ length: 128 }) name: string
  @Column({ type: 'varchar', name: 'utm_source', length: 64, nullable: true }) utmSource: string | null
  @Column({ type: 'varchar', name: 'utm_medium', length: 64, nullable: true }) utmMedium: string | null
  @Column({ type: 'varchar', name: 'utm_campaign', length: 64, nullable: true }) utmCampaign: string | null
  @Column({ type: 'double', default: 0 }) cost: number
  @Column({ name: 'landing_id', type: 'int', nullable: true }) landingId: number | null
  @Column({ name: 'started_at', type: 'datetime', precision: 3, nullable: true }) startedAt: Date | null
  @Column({ name: 'ended_at', type: 'datetime', precision: 3, nullable: true }) endedAt: Date | null
}

@Entity('landing_pages')
export class LandingPage {
  @PrimaryGeneratedColumn() id: number
  @Column({ unique: true, length: 64 }) slug: string
  @Column({ length: 128 }) title: string
  @Column({ type: 'varchar', length: 255, nullable: true }) subtitle: string | null
  @Column({ type: 'varchar', name: 'cta_text', length: 64, nullable: true }) ctaText: string | null
  @Column({ name: 'target_type', length: 16, default: 'activity' }) targetType: string
  @Column({ name: 'target_id', type: 'int', nullable: true }) targetId: number | null
  @Column({ name: 'campaign_id', type: 'int', nullable: true }) campaignId: number | null
  @Column({ type: 'json', nullable: true }) payload: Record<string, unknown> | null
}

@Entity('experiments')
export class Experiment {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'experiment_key', unique: true, length: 64 }) experimentKey: string
  @Column({ length: 128 }) name: string
  @Column({ length: 16, default: 'on' }) status: string
  @Column({ name: 'traffic_pct', type: 'int', default: 100 }) trafficPct: number
  @Column({ type: 'json' }) variants: Array<Record<string, unknown>>
  @Column({ type: 'json', nullable: true }) metrics: Record<string, unknown> | null
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 }) updatedAt: Date
}

// ============================================================
// 风控 / 登录日志 / 归因
// ============================================================

@Entity('risk_records')
export class RiskRecord {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'rule_code', length: 64 }) ruleCode: string
  @Column({ name: 'risk_level', length: 16 }) riskLevel: string
  @Column({ length: 32 }) scene: string
  @Column({ name: 'user_id', type: 'int', nullable: true }) userId: number | null
  @Column({ type: 'varchar', name: 'anonymous_id', length: 64, nullable: true }) anonymousId: string | null
  @Column({ type: 'json', nullable: true }) detail: Record<string, unknown> | null
  @Column({ length: 16, default: 'pending' }) status: string
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
  @Column({ name: 'handled_at', type: 'datetime', precision: 3, nullable: true }) handledAt: Date | null
  @Column({ name: 'handled_by', type: 'int', nullable: true }) handledBy: number | null
}

@Entity('login_logs')
export class LoginLog {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'user_id', type: 'int', nullable: true }) userId: number | null
  @Column({ length: 32 }) account: string
  @Column({ type: 'varchar', name: 'anonymous_id', length: 64, nullable: true }) anonymousId: string | null
  @Column({ type: 'boolean' }) success: boolean
  @Column({ type: 'varchar', length: 32, nullable: true }) city: string | null
  @Column({ type: 'varchar', name: 'ip_hash', length: 64, nullable: true }) ipHash: string | null
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 }) createdAt: Date
}

@Entity('attribution')
export class Attribution {
  @PrimaryGeneratedColumn() id: number
  @Column({ name: 'anonymous_id', unique: true, length: 64 }) anonymousId: string
  @Column({ name: 'user_id', type: 'int', nullable: true }) userId: number | null
  @Column({ type: 'varchar', name: 'utm_source', length: 64, nullable: true }) utmSource: string | null
  @Column({ type: 'varchar', name: 'utm_medium', length: 64, nullable: true }) utmMedium: string | null
  @Column({ type: 'varchar', name: 'utm_campaign', length: 64, nullable: true }) utmCampaign: string | null
  @Column({ type: 'varchar', name: 'utm_content', length: 64, nullable: true }) utmContent: string | null
  @Column({ type: 'varchar', name: 'utm_term', length: 64, nullable: true }) utmTerm: string | null
  @Column({ name: 'landing_id', type: 'int', nullable: true }) landingId: number | null
  @Column({ name: 'campaign_id', type: 'int', nullable: true }) campaignId: number | null
  @CreateDateColumn({ name: 'first_seen_at', type: 'datetime', precision: 6 }) firstSeenAt: Date
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 }) updatedAt: Date
}

// ============================================================
// 埋点事件明细 / 字典 / 告警
// ============================================================

export const ALL_ENTITIES = [
  User,
  Address,
  AdminUser,
  Category,
  Product,
  ProductSku,
  Content,
  Comment,
  ContentLike,
  ContentCollect,
  ProductCollect,
  Banner,
  Activity,
  Coupon,
  UserCoupon,
  Cart,
  CartItem,
  Order,
  OrderItem,
  Payment,
  Refund,
  Campaign,
  LandingPage,
  Experiment,
  RiskRecord,
  LoginLog,
  Attribution,
]
