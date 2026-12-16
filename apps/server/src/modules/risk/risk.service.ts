import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { createHash } from 'crypto'
import { DataSource, MoreThan, MoreThanOrEqual, Repository } from 'typeorm'
import { LoginLog, Order, RiskRecord, UserCoupon } from '../../database/entities'

// 风控上下文身份
export interface RiskCtx {
  userId?: number | null
  anonymousId?: string
}

const CITIES = ['北京', '上海', '广州', '深圳', '杭州', '成都']

@Injectable()
export class RiskService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(RiskRecord) private readonly riskRepo: Repository<RiskRecord>,
    @InjectRepository(LoginLog) private readonly loginLogRepo: Repository<LoginLog>,
    @InjectRepository(Order) private readonly orderRepo: Repository<Order>,
    @InjectRepository(UserCoupon) private readonly userCouponRepo: Repository<UserCoupon>,
  ) {}

  // 记录风控命中：写 risk_records
  async recordRisk(
    ruleCode: string,
    riskLevel: string,
    scene: string,
    detail: Record<string, unknown>,
    ctx: RiskCtx,
  ): Promise<number> {
    const record = await this.riskRepo.save(
      this.riskRepo.create({
        ruleCode,
        riskLevel,
        scene,
        userId: ctx.userId ?? null,
        anonymousId: ctx.anonymousId ?? null,
        detail,
        status: 'pending',
      }),
    )
    return record.id
  }

  // 用 IP 哈希模拟城市归属
  getCityFromIp(ip?: string): string {
    if (!ip) return CITIES[0]
    let hash = 0
    for (const ch of ip) {
      hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
    }
    return CITIES[hash % CITIES.length]
  }

  // 登录失败：写日志，10 分钟内同账号失败 ≥5 → brute force
  async handleLoginFail(params: {
    account: string
    userId?: number | null
    anonymousId?: string
    ip?: string
  }): Promise<void> {
    try {
      const { account, userId = null, anonymousId, ip } = params
      await this.loginLogRepo.insert({
        userId: userId ?? null,
        account,
        anonymousId: anonymousId ?? null,
        success: false,
        city: ip ? this.getCityFromIp(ip) : null,
        ipHash: ip ? this.hashIp(ip) : null,
      })
      const since = new Date(Date.now() - 10 * 60 * 1000)
      const failCount = await this.countLoginLogs(account, false, since)
      if (failCount >= 5) {
        await this.recordRisk('login_brute_force', 'mid', 'login', { fail_count: failCount }, {
          userId,
          anonymousId,
        })
      }
    } catch {
      // 风控失败不影响主流程
    }
  }

  // 登录成功：写日志，1 小时内同账号不同 city ≥2 → 异地登录
  async handleLoginSuccess(params: {
    account: string
    userId: number
    anonymousId?: string
    ip?: string
  }): Promise<void> {
    try {
      const { account, userId, anonymousId, ip } = params
      const city = this.getCityFromIp(ip)
      await this.loginLogRepo.insert({
        userId,
        account,
        anonymousId: anonymousId ?? null,
        success: true,
        city,
        ipHash: ip ? this.hashIp(ip) : null,
      })
      const since = new Date(Date.now() - 60 * 60 * 1000)
      const rows = (await this.dataSource.query(
        `SELECT DISTINCT city FROM login_logs WHERE account = ? AND success = 1 AND created_at >= ? AND city IS NOT NULL`,
        [account, since],
      )) as Array<{ city: string }>
      const cities = rows.map((r) => r.city)
      if (cities.length >= 2) {
        await this.recordRisk('abnormal_region_login', 'low', 'login', { cities }, { userId, anonymousId })
      }
    } catch {
      // 风控失败不影响主流程
    }
  }

  // 下单频次：60 秒内同 user 订单 ≥3 → 拦截
  async checkOrderBurst(
    userId: number,
    anonymousId?: string,
  ): Promise<{ blocked: boolean; riskId?: number }> {
    try {
      const since = new Date(Date.now() - 60 * 1000)
      const orderCount = await this.orderRepo.count({ where: { userId, createdAt: MoreThan(since) } })
      if (orderCount >= 3) {
        const riskId = await this.recordRisk(
          'order_burst',
          'high',
          'order',
          { recent_count: orderCount },
          { userId, anonymousId },
        )
        return { blocked: true, riskId }
      }
      return { blocked: false }
    } catch {
      return { blocked: false }
    }
  }

  // 领券滥用：当日同用户领券 ≥5 → 拦截
  async checkCouponAbuse(
    userId: number,
    anonymousId?: string,
  ): Promise<{ blocked: boolean; riskId?: number }> {
    try {
      const midnight = this.todayMidnight()
      const claimed = await this.userCouponRepo.count({
        where: { userId, claimedAt: MoreThanOrEqual(midnight) },
      })
      if (claimed >= 5) {
        const riskId = await this.recordRisk(
          'coupon_abuse',
          'mid',
          'coupon',
          { claimed_today: claimed },
          { userId, anonymousId },
        )
        return { blocked: true, riskId }
      }
      return { blocked: false }
    } catch {
      return { blocked: false }
    }
  }

  // ---------------- 内部工具 ----------------

  private hashIp(ip: string): string {
    return createHash('sha256').update(ip).digest('hex').slice(0, 32)
  }

  private todayMidnight(): Date {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }

  private async countLoginLogs(account: string, success: boolean, since: Date): Promise<number> {
    const rows = (await this.dataSource.query(
      `SELECT COUNT(*) AS cnt FROM login_logs WHERE account = ? AND success = ? AND created_at >= ?`,
      [account, success ? 1 : 0, since],
    )) as Array<{ cnt: number }>
    return Number(rows[0]?.cnt ?? 0)
  }
}
