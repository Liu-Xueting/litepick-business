import { BadRequestException, HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository, DataSource } from 'typeorm'
import {
  Address,
  Attribution,
  Coupon,
  Order,
  OrderItem,
  Payment,
  Product,
  ProductSku,
  Refund,
  UserCoupon,
} from '../../database/entities'
import { RiskService } from '../risk/risk.service'

// 金额保留 2 位
export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

interface AttributionSnapshot {
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(OrderItem) private readonly orderItemRepo: Repository<OrderItem>,
    @InjectRepository(Payment) private readonly paymentRepo: Repository<Payment>,
    @InjectRepository(Refund) private readonly refundRepo: Repository<Refund>,
    @InjectRepository(ProductSku) private readonly skuRepo: Repository<ProductSku>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(UserCoupon) private readonly userCouponRepo: Repository<UserCoupon>,
    @InjectRepository(Coupon) private readonly couponRepo: Repository<Coupon>,
    @InjectRepository(Address) private readonly addressRepo: Repository<Address>,
    @InjectRepository(Attribution) private readonly attributionRepo: Repository<Attribution>,
    private readonly riskService: RiskService,
    private readonly dataSource: DataSource,
  ) {}

  // 归因查询：userId 优先，其次 anonymousId
  private async findAttribution(userId: number, anonymousId?: string) {
    if (userId) {
      const byUser = await this.attributionRepo.findOne({ where: { userId } })
      if (byUser) return byUser
    }
    if (anonymousId) {
      const byAnon = await this.attributionRepo.findOne({ where: { anonymousId } })
      if (byAnon) return byAnon
    }
    return null
  }

  private toSnapshot(attr: Attribution | null): AttributionSnapshot {
    return {
      utmSource: attr?.utmSource ?? null,
      utmMedium: attr?.utmMedium ?? null,
      utmCampaign: attr?.utmCampaign ?? null,
    }
  }

  // 生成订单号：LP + yyyyMMddHHmmss + 4 位随机数
  private genOrderNo(): string {
    const d = new Date()
    const pad = (n: number, w = 2) => String(n).padStart(w, '0')
    const ts = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
    const rand = String(Math.floor(Math.random() * 10000)).padStart(4, '0')
    return `LP${ts}${rand}`
  }

  async createOrder(
    userId: number,
    input: {
      items: Array<{ skuId: number; quantity: number }>
      couponId?: number
      addressId?: number
      expVariants?: Record<string, string>
      anonymousId?: string
    },
  ) {
    if (!input.items.length) {
      throw new BadRequestException({ code: 'PARAM_INVALID', message: '订单商品不能为空' })
    }

    // 校验数量
    for (const it of input.items) {
      if (!Number.isFinite(it.skuId) || it.quantity < 1 || it.quantity > 99) {
        throw new BadRequestException({ code: 'PARAM_INVALID', message: '下单参数错误' })
      }
    }

    // 加载 SKU 与商品，校验库存
    const skuIds = input.items.map((i) => i.skuId)
    const skus = await this.skuRepo.find({ where: { id: In(skuIds) } })
    const skuMap = new Map(skus.map((s) => [s.id, s]))
    const productIds = [...new Set(skus.map((s) => s.productId))]
    const products = productIds.length
      ? await this.productRepo.find({ where: { id: In(productIds) } })
      : []
    const productMap = new Map(products.map((p) => [p.id, p]))

    for (const it of input.items) {
      const sku = skuMap.get(it.skuId)
      if (!sku) {
        throw new BadRequestException({ code: 'OUT_OF_STOCK', message: '商品库存不足' })
      }
      if (sku.stock < it.quantity) {
        throw new BadRequestException({ code: 'OUT_OF_STOCK', message: '商品库存不足' })
      }
    }

    // 金额
    const totalAmount = round2(
      input.items.reduce((sum, it) => sum + (skuMap.get(it.skuId)?.price ?? 0) * it.quantity, 0)
    )

    // 优惠券校验
    let discountAmount = 0
    let usedCoupon: UserCoupon | null = null
    let couponEntity: Coupon | null = null
    if (input.couponId) {
      usedCoupon = await this.userCouponRepo.findOne({
        where: { id: input.couponId, userId, status: 'unused' },
      })
      couponEntity = usedCoupon
        ? await this.couponRepo.findOne({ where: { id: usedCoupon.couponId } })
        : null
      const now = new Date()
      const expired =
        !!couponEntity &&
        ((couponEntity.startAt !== null && now < couponEntity.startAt) ||
          (couponEntity.endAt !== null && now > couponEntity.endAt))
      const thresholdOk = !!couponEntity && totalAmount >= couponEntity.threshold
      if (!usedCoupon || !couponEntity || expired || !thresholdOk) {
        throw new BadRequestException({ code: 'COUPON_INVALID', message: '优惠券不可用' })
      }
      discountAmount = couponEntity.discountAmount
    }
    const payAmount = round2(Math.max(0, totalAmount - discountAmount))
    const couponDefId = usedCoupon?.couponId ?? null

    // 地址：指定则查且属于用户；否则取第一个地址
    let address: Address | null = null
    if (input.addressId) {
      address = await this.addressRepo.findOne({ where: { id: input.addressId, userId } })
    } else {
      address = await this.addressRepo.findOne({ where: { userId }, order: { id: 'ASC' } })
    }
    if (!address) {
      throw new BadRequestException({ code: 'ADDRESS_REQUIRED', message: '请先添加收货地址' })
    }

    // 风控：下单频率
    const risk = await this.riskService.checkOrderBurst(userId, input.anonymousId)
    if (risk?.blocked) {
      throw new HttpException(
        { code: 'RISK_BLOCKED', message: '操作过于频繁，请稍后再试', riskId: risk.riskId },
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }

    // 归因快照
    const attr = await this.findAttribution(userId, input.anonymousId)
    const attribution = this.toSnapshot(attr)
    const addressSnapshot = {
      receiver: address.receiver,
      phone: address.phone,
      province: address.province,
      city: address.city,
      detail: address.detail,
    }

    // 事务：订单/订单项/扣库存/券置 used
    const order = await this.dataSource.transaction(async (manager) => {
      const now = new Date()
      const orderEntity = await manager.save(
        manager.create(Order, {
          orderNo: this.genOrderNo(),
          userId,
          status: 'pending_pay',
          totalAmount,
          discountAmount,
          payAmount,
          couponId: couponDefId,
          addressSnapshot,
          attribution: { ...attribution },
          expVariants: input.expVariants ?? null,
          createdAt: now,
        })
      )
      for (const it of input.items) {
        const sku = skuMap.get(it.skuId)!
        const product = productMap.get(sku.productId)
        await manager.insert(OrderItem, {
          orderId: orderEntity.id,
          productId: sku.productId,
          skuId: sku.id,
          title: product?.title ?? '',
          cover: product?.cover ?? null,
          skuName: sku.name,
          price: sku.price,
          quantity: it.quantity,
        })
        // 扣库存（最低 0）
        await manager.update(
          ProductSku,
          { id: sku.id },
          { stock: Math.max(0, sku.stock - it.quantity) }
        )
      }
      if (usedCoupon) {
        await manager.update(
          UserCoupon,
          { id: usedCoupon.id },
          { status: 'used', orderId: orderEntity.id, usedAt: new Date() }
        )
      }
      return orderEntity
    })

    return {
      orderId: order.id,
      orderNo: order.orderNo,
      totalAmount,
      discountAmount,
      payAmount,
    }
  }

  async listOrders(userId: number) {
    const orders = await this.orderRepo.find({ where: { userId }, order: { createdAt: 'DESC' } })
    const ids = orders.map((o) => o.id)
    const items = ids.length
      ? await this.orderItemRepo.find({ where: { orderId: In(ids) }, order: { id: 'ASC' } })
      : []
    const itemsByOrder = new Map<number, OrderItem[]>()
    for (const it of items) {
      const list = itemsByOrder.get(it.orderId) ?? []
      list.push(it)
      itemsByOrder.set(it.orderId, list)
    }
    return orders.map((o) => {
      const orderItems = itemsByOrder.get(o.id) ?? []
      return {
        id: o.id,
        orderNo: o.orderNo,
        status: o.status,
        payAmount: o.payAmount,
        itemCount: orderItems.reduce((sum, i) => sum + i.quantity, 0),
        createdAt: o.createdAt,
        items: orderItems.map((i) => ({
          title: i.title,
          cover: i.cover,
          skuName: i.skuName,
          price: i.price,
          quantity: i.quantity,
        })),
      }
    })
  }

  private async requireOrder(orderId: number, userId: number): Promise<Order> {
    const order = await this.orderRepo.findOne({ where: { id: orderId, userId } })
    if (!order) throw new NotFoundException({ code: 'NOT_FOUND', message: '订单不存在' })
    return order
  }

  async getOrder(orderId: number, userId: number) {
    const order = await this.requireOrder(orderId, userId)
    const items = await this.orderItemRepo.find({ where: { orderId: order.id }, order: { id: 'ASC' } })
    const payments = await this.paymentRepo.find({ where: { orderId: order.id }, order: { id: 'DESC' } })
    const payment = payments[0] ?? null
    return {
      id: order.id,
      orderNo: order.orderNo,
      status: order.status,
      totalAmount: order.totalAmount,
      discountAmount: order.discountAmount,
      payAmount: order.payAmount,
      couponId: order.couponId,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      items: items.map((i) => ({
        id: i.id,
        orderId: i.orderId,
        productId: i.productId,
        skuId: i.skuId,
        title: i.title,
        cover: i.cover,
        skuName: i.skuName,
        price: i.price,
        quantity: i.quantity,
      })),
      payment: payment
        ? {
            channel: payment.channel,
            status: payment.status,
            failReason: payment.failReason,
            paidAt: payment.paidAt,
          }
        : null,
      addressSnapshot: order.addressSnapshot,
    }
  }

  // 模拟支付
  async pay(
    orderId: number,
    userId: number,
    input: { channel: string; simulate: 'success' | 'fail' | 'cancel'; anonymousId?: string },
  ) {
    const order = await this.requireOrder(orderId, userId)
    if (order.status !== 'pending_pay') {
      throw new BadRequestException({ code: 'INVALID_STATUS', message: '订单状态不可支付' })
    }
    // 归因：订单快照优先，其次按身份查
    let attr = order.attribution as AttributionSnapshot | null
    if (!attr) {
      const found = await this.findAttribution(userId, input.anonymousId)
      attr = this.toSnapshot(found)
    } else {
      attr = {
        utmSource: attr.utmSource ?? null,
        utmMedium: attr.utmMedium ?? null,
        utmCampaign: attr.utmCampaign ?? null,
      }
    }

    if (input.simulate === 'cancel') {
      await this.paymentRepo.insert({
        orderId: order.id,
        channel: input.channel,
        amount: order.payAmount,
        status: 'cancel',
        failReason: null,
        paidAt: null,
      })
      await this.orderRepo.update(
        { id: order.id },
        { status: 'cancelled', cancelledAt: new Date() }
      )
      return { status: 'cancelled' as const }
    }

    if (input.simulate === 'fail') {
      await this.paymentRepo.insert({
        orderId: order.id,
        channel: input.channel,
        amount: order.payAmount,
        status: 'fail',
        failReason: 'payment_failed',
        paidAt: null,
      })
      return { status: 'failed' as const, reason: 'payment_failed' as const }
    }

    // 成功：事务内插 payment + 订单状态更新
    await this.dataSource.transaction(async (manager) => {
      const now = new Date()
      await manager.insert(Payment, {
        orderId: order.id,
        channel: input.channel,
        amount: order.payAmount,
        status: 'success',
        failReason: null,
        paidAt: now,
      })
      await manager.update(Order, { id: order.id }, { status: 'paid', paidAt: now })
    })
    return { status: 'paid' as const }
  }

  async confirmReceipt(orderId: number, userId: number, anonymousId?: string) {
    const order = await this.requireOrder(orderId, userId)
    if (order.status !== 'paid' && order.status !== 'shipped') {
      throw new BadRequestException({ code: 'INVALID_STATUS', message: '订单状态不可确认收货' })
    }
    await this.orderRepo.update({ id: order.id }, { status: 'completed' })
    return { status: 'completed' as const }
  }

  async refund(
    orderId: number,
    userId: number,
    input: { reason?: string; anonymousId?: string },
  ) {
    const order = await this.requireOrder(orderId, userId)
    if (!['paid', 'shipped', 'completed'].includes(order.status)) {
      throw new BadRequestException({ code: 'INVALID_STATUS', message: '订单状态不可退款' })
    }
    const reason = (input.reason ?? '').trim() || '不想要了'
    if (reason.length > 200) {
      throw new BadRequestException({ code: 'PARAM_INVALID', message: '退款原因不能超过200字' })
    }
    await this.dataSource.transaction(async (manager) => {
      await manager.update(Order, { id: order.id }, { status: 'refunded', refundedAt: new Date() })
      await manager.insert(Refund, {
        orderId: order.id,
        userId,
        reason,
        amount: order.payAmount,
        status: 'success',
      })
    })
    return { status: 'refunded' as const }
  }
}
