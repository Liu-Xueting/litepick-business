import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Activity, Campaign, Coupon, LandingPage, User, UserCoupon } from '../../database/entities'
import { RiskService } from '../risk/risk.service'

export interface CouponView {
  id: number
  title: string
  activityId: number | null
  discountAmount: number
  threshold: number
  totalStock: number
  remaining: number
  perUserLimit: number
  claimed: number
  claimable: boolean
  expired: boolean
}

// 金额保留 2 位
export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

@Injectable()
export class CouponsService {
  constructor(
    @InjectRepository(Activity) private readonly activityRepo: Repository<Activity>,
    @InjectRepository(Coupon) private readonly couponRepo: Repository<Coupon>,
    @InjectRepository(UserCoupon) private readonly userCouponRepo: Repository<UserCoupon>,
    @InjectRepository(LandingPage) private readonly landingRepo: Repository<LandingPage>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Campaign) private readonly campaignRepo: Repository<Campaign>,
    private readonly riskService: RiskService,
  ) {}

  // 查询券列表（带余量/领取状态）
  async getCoupons(activityId: number | undefined, userId: number | null): Promise<CouponView[]> {
    const qb = this.couponRepo.createQueryBuilder('c').orderBy('c.id', 'ASC')
    if (activityId !== undefined && Number.isFinite(activityId)) {
      qb.andWhere('c.activityId = :activityId', { activityId })
    }
    const coupons = await qb.getMany()
    const now = new Date()

    // 每张券的已领总数
    const claimedAll = await this.userCouponRepo
      .createQueryBuilder('uc')
      .select('uc.couponId', 'couponId')
      .addSelect('COUNT(*)', 'cnt')
      .groupBy('uc.couponId')
      .getRawMany<{ couponId: number; cnt: string }>()
    const claimedMap = new Map(claimedAll.map((r) => [Number(r.couponId), Number(r.cnt)]))

    // 当前用户每张券的已领数
    let mineMap = new Map<number, number>()
    if (userId) {
      const mine = await this.userCouponRepo
        .createQueryBuilder('uc')
        .select('uc.couponId', 'couponId')
        .addSelect('COUNT(*)', 'cnt')
        .where('uc.userId = :userId', { userId })
        .groupBy('uc.couponId')
        .getRawMany<{ couponId: number; cnt: string }>()
      mineMap = new Map(mine.map((r) => [Number(r.couponId), Number(r.cnt)]))
    }

    return coupons.map((c) => {
      const claimedCount = claimedMap.get(c.id) ?? 0
      const remaining = Math.max(0, c.totalStock - claimedCount)
      const myClaimed = mineMap.get(c.id) ?? 0
      const expired =
        (c.startAt !== null && now < c.startAt) || (c.endAt !== null && now > c.endAt)
      const claimable = !expired && remaining > 0 && myClaimed < c.perUserLimit
      return {
        id: c.id,
        title: c.title,
        activityId: c.activityId,
        discountAmount: round2(c.discountAmount),
        threshold: round2(c.threshold),
        totalStock: c.totalStock,
        remaining,
        perUserLimit: c.perUserLimit,
        claimed: myClaimed,
        claimable,
        expired,
      }
    })
  }

  // 领取优惠券：有效期/限领/库存/风控依次校验
  async claim(couponId: number, userId: number, anonymousId?: string) {
    const coupon = await this.couponRepo.findOne({ where: { id: couponId } })
    if (!coupon) throw new NotFoundException({ code: 'NOT_FOUND', message: '优惠券不存在' })
    const now = new Date()

    let reason: 'expired' | 'limit' | 'stock' | null = null
    const expired =
      (coupon.startAt !== null && now < coupon.startAt) || (coupon.endAt !== null && now > coupon.endAt)
    const myClaimed = await this.userCouponRepo.count({ where: { couponId, userId } })
    const claimedTotal = await this.userCouponRepo.count({ where: { couponId } })
    const remaining = Math.max(0, coupon.totalStock - claimedTotal)

    if (expired) reason = 'expired'
    else if (myClaimed >= coupon.perUserLimit) reason = 'limit'
    else if (remaining <= 0) reason = 'stock'
    else {
      const risk = await this.riskService.checkCouponAbuse(userId, anonymousId)
      if (risk?.blocked) reason = 'limit'
    }

    if (reason) {
      const message =
        reason === 'stock' ? '优惠券已抢光' : reason === 'limit' ? '已达领取上限' : '优惠券已过期'
      throw new BadRequestException({ code: 'COUPON_CLAIM_FAILED', message, reason })
    }

    const userCoupon = await this.userCouponRepo.save(
      this.userCouponRepo.create({ userId, couponId: coupon.id, status: 'unused' })
    )
    return { userCouponId: userCoupon.id, couponId: coupon.id }
  }

  async getUserCoupons(userId: number) {
    const rows = await this.userCouponRepo
      .createQueryBuilder('uc')
      .leftJoin(Coupon, 'c', 'c.id = uc.couponId')
      .where('uc.userId = :userId', { userId })
      .orderBy('uc.id', 'DESC')
      // 显式列别名，避免 getRawMany 返回的蛇形列名与类型声明不一致
      .select('uc.id', 'uc_id')
      .addSelect('uc.couponId', 'uc_coupon_id')
      .addSelect('uc.status', 'uc_status')
      .addSelect('c.title', 'c_title')
      .addSelect('c.discountAmount', 'c_discount_amount')
      .addSelect('c.threshold', 'c_threshold')
      .addSelect('c.endAt', 'c_end_at')
      .getRawMany<{
        uc_id: number
        uc_coupon_id: number
        uc_status: string
        c_title: string | null
        c_discount_amount: number | string
        c_threshold: number | string
        c_end_at: Date | string | null
      }>()
    const now = new Date()
    return rows.map((r) => {
      const endAt = r.c_end_at ? new Date(r.c_end_at) : null
      const expired = endAt !== null && now > endAt
      return {
        id: Number(r.uc_id),
        couponId: Number(r.uc_coupon_id),
        title: r.c_title ?? '',
        discountAmount: round2(Number(r.c_discount_amount ?? 0)),
        threshold: round2(Number(r.c_threshold ?? 0)),
        status: r.uc_status === 'unused' && expired ? 'expired' : r.uc_status,
        expiresAt: endAt,
      }
    })
  }

  async getActivities() {
    const list = await this.activityRepo.find({ where: { status: 'on' }, order: { id: 'ASC' } })
    return list.map((a) => ({
      id: a.id,
      title: a.title,
      type: a.type,
      cover: a.cover,
      description: a.description,
      startAt: a.startAt,
      endAt: a.endAt,
      status: a.status,
    }))
  }

  async getActivityDetail(activityId: number, userId: number | null) {
    const activity = await this.activityRepo.findOne({ where: { id: activityId } })
    if (!activity) return null
    const coupons = await this.getCoupons(activityId, userId)
    return {
      activity: {
        id: activity.id,
        title: activity.title,
        type: activity.type,
        cover: activity.cover,
        description: activity.description,
        startAt: activity.startAt,
        endAt: activity.endAt,
        status: activity.status,
      },
      coupons,
    }
  }

  async getLanding(slug: string) {
    const landing = await this.landingRepo.findOne({ where: { slug } })
    if (!landing) return null
    let campaign: {
      id: number
      utmSource: string | null
      utmMedium: string | null
      utmCampaign: string | null
      landingId: number | null
    } | null = null
    if (landing.campaignId) {
      const campaignEntity = await this.campaignRepo.findOne({ where: { id: landing.campaignId } })
      if (campaignEntity) {
        campaign = {
          id: campaignEntity.id,
          utmSource: campaignEntity.utmSource,
          utmMedium: campaignEntity.utmMedium,
          utmCampaign: campaignEntity.utmCampaign,
          landingId: campaignEntity.landingId,
        }
      }
    }
    return {
      slug: landing.slug,
      title: landing.title,
      subtitle: landing.subtitle,
      ctaText: landing.ctaText,
      targetType: landing.targetType,
      targetId: landing.targetId,
      campaign,
    }
  }

  async resolveInvite(code: string) {
    if (!code) return null
    const user = await this.userRepo.findOne({ where: { inviteCode: code } })
    if (!user) return null
    return { inviterId: user.id, inviterNickname: user.nickname }
  }
}
