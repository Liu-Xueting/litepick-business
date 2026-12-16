import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, In, DataSource } from 'typeorm'
import { InjectDataSource } from '@nestjs/typeorm'
import * as bcrypt from 'bcryptjs'
import { JwtService } from '@nestjs/jwt'
import {
  Activity,
  AdminUser,
  Campaign,
  Category,
  Coupon,
  Experiment,
  Product,
  ProductSku,
  RiskRecord,
  UserCoupon,
} from '../../database/entities'

type Row = Record<string, unknown>

// ============================================================
// 工具
// ============================================================

function toNum(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

// 日期字段：ISO / 'YYYY-MM-DD HH:mm:ss' / null → Date | null
export function parseDateParam(v: unknown): Date | null {
  if (v === null || v === undefined || v === '') return null
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v
  if (typeof v !== 'string') throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '日期格式不正确' })
  const s = v.trim()
  if (!s) return null
  const normalized = s.includes(' ') ? s.replace(' ', 'T') : s
  const d = new Date(normalized)
  if (isNaN(d.getTime())) throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '日期格式不正确' })
  return d
}

// 分页参数：默认 page=1 pageSize=10，上限 100
function parsePage(query: Row, defaultSize = 10): { page: number; size: number; offset: number } {
  const page = Math.max(1, Math.floor(toNum(query.page) || 1))
  const size = Math.min(100, Math.max(1, Math.floor(toNum(query.pageSize) || defaultSize)))
  return { page, size, offset: (page - 1) * size }
}

function str(v: unknown): string {
  return v === null || v === undefined ? '' : String(v)
}

// 内联 SVG 占位图：宽度 600，纯色背景 + 文字
function svgPlaceholder(id: number, title: string): string {
  const palette = [
    ['#5B8CFF', '#EAF1FF'],
    ['#8F7BFF', '#F1EDFF'],
    ['#3EC8A8', '#E6FBF5'],
    ['#FF9A62', '#FFF2E8'],
    ['#F7739B', '#FFEAF1'],
    ['#4CB9E7', '#E8F7FD'],
  ]
  const [fg, bg] = palette[id % palette.length]
  // 标题截断，避免过长撑出画布
  const text = (title || 'LitePick').slice(0, 12)
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400">` +
    `<rect width="600" height="400" fill="${bg}"/>` +
    `<text x="300" y="210" font-family="sans-serif" font-size="36" font-weight="bold" fill="${fg}" text-anchor="middle">${text
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</text>` +
    `<text x="300" y="260" font-family="sans-serif" font-size="20" fill="${fg}" opacity="0.7" text-anchor="middle">LitePick</text>` +
    `</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

// 校验有限数字且 ≥ min
function requireNumber(v: unknown, field: string, min: number, exclusive = false): number {
  const n = Number(v)
  if (!Number.isFinite(n) || (exclusive ? n <= min : n < min)) {
    throw new BadRequestException({ code: 'VALIDATION_ERROR', message: `${field}不合法` })
  }
  return n
}

function checkStatus(v: unknown, field: string, allowed: string[]): string {
  const s = str(v)
  if (!allowed.includes(s)) throw new BadRequestException({ code: 'VALIDATION_ERROR', message: `${field}不合法` })
  return s
}

@Injectable()
export class AdminService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(AdminUser) private readonly adminRepo: Repository<AdminUser>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductSku) private readonly skuRepo: Repository<ProductSku>,
    @InjectRepository(Category) private readonly categoryRepo: Repository<Category>,
    @InjectRepository(Activity) private readonly activityRepo: Repository<Activity>,
    @InjectRepository(Coupon) private readonly couponRepo: Repository<Coupon>,
    @InjectRepository(UserCoupon) private readonly userCouponRepo: Repository<UserCoupon>,
    @InjectRepository(Campaign) private readonly campaignRepo: Repository<Campaign>,
    @InjectRepository(Experiment) private readonly experimentRepo: Repository<Experiment>,
    @InjectRepository(RiskRecord) private readonly riskRepo: Repository<RiskRecord>,
    private readonly jwtService: JwtService
  ) {}

  private async query<T extends Row = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
    return (await this.dataSource.query(sql, params)) as T[]
  }

  // ============================================================
  // 鉴权
  // ============================================================

  async login(body: { username?: string; password?: string; anonymousId?: string }) {
    const username = str(body?.username).trim()
    const password = str(body?.password)
    if (!username || !password) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '用户名和密码不能为空' })
    }
    const admin = await this.adminRepo.findOne({ where: { username } })
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      throw new UnauthorizedException({ code: 'LOGIN_FAILED', message: '用户名或密码错误' })
    }
    const token = await this.jwtService.signAsync({ sub: admin.id, username: admin.username, scope: 'admin' })
    return {
      token,
      admin: {
        id: admin.id,
        username: admin.username,
        nickname: admin.nickname,
        role: admin.role,
        guideCompleted: admin.guideCompleted,
      },
    }
  }

  async me(adminId: number) {
    const admin = await this.adminRepo.findOne({ where: { id: adminId } })
    if (!admin) throw new NotFoundException({ code: 'NOT_FOUND', message: '管理员不存在' })
    return {
      id: admin.id,
      username: admin.username,
      nickname: admin.nickname,
      role: admin.role,
      guideCompleted: admin.guideCompleted,
    }
  }

  async completeGuide(adminId: number) {
    await this.adminRepo.update({ id: adminId }, { guideCompleted: true })
    return { guideCompleted: true }
  }

  // ============================================================
  // 商品管理
  // ============================================================

  private async buildProductItems(rows: Array<Row & Record<string, unknown>>): Promise<Row[]> {
    if (rows.length === 0) return []
    const ids = rows.map((r) => Number(r.id))
    const skus = await this.skuRepo.find({ where: { productId: In(ids) } })
    const skuByProduct = new Map<number, typeof skus>()
    for (const s of skus) {
      const list = skuByProduct.get(s.productId) ?? []
      list.push(s)
      skuByProduct.set(s.productId, list)
    }
    return rows.map((r) => {
      const id = Number(r.id)
      const list = (skuByProduct.get(id) ?? []).sort((a, b) => a.id - b.id)
      return {
        id,
        title: r.title,
        categoryId: r.category_id === null ? null : Number(r.category_id),
        categoryName: r.categoryName ?? null,
        price: toNum(r.price),
        originalPrice: r.original_price === null ? null : toNum(r.original_price),
        cover: r.cover ?? null,
        detail: r.detail ?? null,
        status: r.status,
        collectCount: toNum(r.collect_count),
        shareCount: toNum(r.share_count),
        stockTotal: list.reduce((sum, s) => sum + s.stock, 0),
        skus: list.map((s) => ({ id: s.id, name: s.name, price: s.price, stock: s.stock, attrs: s.attrs })),
        createdAt: r.created_at,
      }
    })
  }

  async listProducts(q: Row) {
    const { page, size, offset } = parsePage(q)
    const where: string[] = []
    const params: unknown[] = []
    const keyword = str(q.keyword).trim()
    if (keyword) {
      where.push('p.title LIKE ?')
      params.push(`%${keyword}%`)
    }
    const categoryId = toNum(q.categoryId)
    if (categoryId > 0) {
      where.push('p.category_id = ?')
      params.push(categoryId)
    }
    const status = str(q.status).trim()
    if (status) {
      where.push('p.status = ?')
      params.push(status)
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const [countRows, rows] = await Promise.all([
      this.query(`SELECT COUNT(*) AS total FROM products p ${whereSql}`, params),
      this.query(
        `SELECT p.*, c.name AS categoryName FROM products p
         LEFT JOIN categories c ON c.id = p.category_id ${whereSql}
         ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?`,
        [...params, size, offset]
      ),
    ])
    const list = await this.buildProductItems(rows as Array<Row & Record<string, unknown>>)
    return { list, total: toNum((countRows[0] as Row)?.total), page, size }
  }

  private async validateCategoryId(categoryId: number) {
    const cat = await this.categoryRepo.findOne({ where: { id: categoryId } })
    if (!cat) throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '分类不存在' })
  }

  // 校验 SKU 输入并返回规范化数组
  private normalizeSkus(input: unknown, defaultPrice: number): Array<{ name: string; price: number; stock: number }> {
    if (!Array.isArray(input) || input.length === 0) {
      return [{ name: '标准款', price: defaultPrice, stock: 100 }]
    }
    return input.map((s: Row) => ({
      name: str(s?.name).trim() || '标准款',
      price: requireNumber(s?.price, 'SKU 价格', 0),
      stock: Math.trunc(requireNumber(s?.stock, 'SKU 库存', 0)),
    }))
  }

  async createProduct(body: Row) {
    const title = str(body.title).trim()
    if (!title || title.length > 128) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '标题不能为空且不超过 128 字' })
    }
    const categoryId = Math.trunc(Number(body.categoryId))
    if (!Number.isInteger(categoryId)) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'categoryId不合法' })
    }
    await this.validateCategoryId(categoryId)
    const price = requireNumber(body.price, '价格', 0)
    const originalPrice = body.originalPrice === undefined || body.originalPrice === null || body.originalPrice === ''
      ? null
      : requireNumber(body.originalPrice, '原价', 0)
    const status = body.status === undefined || body.status === null || body.status === '' ? 'on' : checkStatus(body.status, '状态', ['on', 'off'])
    const skus = this.normalizeSkus(body.skus, price)

    const created = await this.productRepo.manager.transaction(async (em) => {
      const product = await em.getRepository(Product).save({
        title,
        categoryId,
        price,
        originalPrice,
        detail: body.detail === undefined ? null : str(body.detail) || null,
        status,
        cover: str(body.cover) || null,
      })
      // cover 缺省：用商品 id + 标题生成 SVG 占位图
      if (!product.cover) {
        product.cover = svgPlaceholder(product.id, title)
        await em.getRepository(Product).update(product.id, { cover: product.cover })
      }
      await em.getRepository(ProductSku).save(skus.map((s) => ({ ...s, productId: product.id })))
      return product
    })
    return (await this.buildProductItems([{ ...(created as unknown as Row) }]))[0]
  }

  async updateProduct(id: number, body: Row) {
    const product = await this.productRepo.findOne({ where: { id } })
    if (!product) throw new NotFoundException({ code: 'NOT_FOUND', message: '商品不存在' })
    const patch: Partial<Product> = {}
    if (body.title !== undefined) {
      const title = str(body.title).trim()
      if (!title || title.length > 128) {
        throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '标题不能为空且不超过 128 字' })
      }
      patch.title = title
    }
    if (body.categoryId !== undefined) {
      const categoryId = Math.trunc(Number(body.categoryId))
      if (!Number.isInteger(categoryId)) {
        throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'categoryId不合法' })
      }
      await this.validateCategoryId(categoryId)
      patch.categoryId = categoryId
    }
    if (body.price !== undefined) patch.price = requireNumber(body.price, '价格', 0)
    if (body.originalPrice !== undefined) {
      patch.originalPrice = body.originalPrice === null ? null : requireNumber(body.originalPrice, '原价', 0)
    }
    if (body.detail !== undefined) patch.detail = str(body.detail) || null
    if (body.status !== undefined) patch.status = checkStatus(body.status, '状态', ['on', 'off'])
    if (body.cover !== undefined) patch.cover = str(body.cover) || null

    await this.productRepo.manager.transaction(async (em) => {
      if (Object.keys(patch).length > 0) {
        await em.getRepository(Product).update(id, patch)
      }
      if (body.skus !== undefined) {
        const skuRepo = em.getRepository(ProductSku)
        const input = Array.isArray(body.skus) ? (body.skus as Row[]) : []
        const keepIds: number[] = []
        for (const s of input) {
          const name = str(s?.name).trim()
          if (!name) throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'SKU 名称不能为空' })
          const price = requireNumber(s?.price, 'SKU 价格', 0)
          const stock = Math.trunc(requireNumber(s?.stock, 'SKU 库存', 0))
          const skuId = Number(s?.id)
          if (Number.isInteger(skuId) && skuId > 0) {
            const exist = await skuRepo.findOne({ where: { id: skuId, productId: id } })
            if (!exist) throw new NotFoundException({ code: 'NOT_FOUND', message: 'SKU 不存在' })
            await skuRepo.update(skuId, { name, price, stock })
            keepIds.push(skuId)
          } else {
            const saved = await skuRepo.save({ name, price, stock, productId: id })
            keepIds.push(saved.id)
          }
        }
        // 删除不在列表里的旧 SKU
        const oldList = await skuRepo.find({ where: { productId: id } })
        const removeIds = oldList.filter((s) => !keepIds.includes(s.id)).map((s) => s.id)
        if (removeIds.length > 0) await skuRepo.delete(removeIds)
      }
    })
    return (await this.getProductItem(id))!
  }

  private async getProductItem(id: number): Promise<Row | null> {
    const rows = await this.query(
      `SELECT p.*, c.name AS categoryName FROM products p
       LEFT JOIN categories c ON c.id = p.category_id WHERE p.id = ?`,
      [id]
    )
    const items = await this.buildProductItems(rows as Array<Row & Record<string, unknown>>)
    return items[0] ?? null
  }

  // ============================================================
  // 活动管理
  // ============================================================

  private mapActivity(r: Row): Row {
    return {
      id: Number(r.id),
      title: r.title,
      type: r.type,
      cover: r.cover ?? null,
      description: r.description ?? null,
      startAt: r.start_at ?? null,
      endAt: r.end_at ?? null,
      status: r.status,
      couponCount: toNum(r.couponCount),
      createdAt: r.created_at,
    }
  }

  async listActivities(q: Row) {
    const { page, size, offset } = parsePage(q)
    const [countRows, rows] = await Promise.all([
      this.query(`SELECT COUNT(*) AS total FROM activities`),
      this.query(
        `SELECT a.*, (SELECT COUNT(*) FROM coupons cp WHERE cp.activity_id = a.id) AS couponCount
         FROM activities a ORDER BY a.created_at DESC, a.id DESC LIMIT ? OFFSET ?`,
        [size, offset]
      ),
    ])
    return { list: rows.map((r) => this.mapActivity(r)), total: toNum((countRows[0] as Row)?.total), page, size }
  }

  async createActivity(body: Row) {
    const title = str(body.title).trim()
    if (!title || title.length > 128) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '标题不能为空且不超过 128 字' })
    }
    const type = str(body.type).trim() || 'coupon_center'
    const created = await this.activityRepo.save({
      title,
      type,
      cover: str(body.cover) || null,
      description: body.description === undefined || body.description === null ? null : str(body.description) || null,
      startAt: parseDateParam(body.startAt),
      endAt: parseDateParam(body.endAt),
      status: body.status === undefined || body.status === null || body.status === '' ? 'on' : checkStatus(body.status, '状态', ['on', 'off']),
    })
    // cover 缺省：生成 SVG 占位图
    if (!created.cover) {
      created.cover = svgPlaceholder(created.id, title)
      await this.activityRepo.update(created.id, { cover: created.cover })
    }
    const rows = await this.query(`SELECT a.*, 0 AS couponCount FROM activities a WHERE a.id = ?`, [created.id])
    return this.mapActivity(rows[0])
  }

  async updateActivity(id: number, body: Row) {
    const activity = await this.activityRepo.findOne({ where: { id } })
    if (!activity) throw new NotFoundException({ code: 'NOT_FOUND', message: '活动不存在' })
    const patch: Partial<Activity> = {}
    if (body.title !== undefined) {
      const title = str(body.title).trim()
      if (!title || title.length > 128) {
        throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '标题不能为空且不超过 128 字' })
      }
      patch.title = title
    }
    if (body.type !== undefined) patch.type = str(body.type).trim() || 'coupon_center'
    if (body.cover !== undefined) patch.cover = str(body.cover) || null
    if (body.description !== undefined) patch.description = body.description === null ? null : str(body.description) || null
    if (body.startAt !== undefined) patch.startAt = parseDateParam(body.startAt)
    if (body.endAt !== undefined) patch.endAt = parseDateParam(body.endAt)
    if (body.status !== undefined) patch.status = checkStatus(body.status, '状态', ['on', 'off'])
    if (Object.keys(patch).length > 0) await this.activityRepo.update(id, patch)
    const rows = await this.query(
      `SELECT a.*, (SELECT COUNT(*) FROM coupons cp WHERE cp.activity_id = a.id) AS couponCount
       FROM activities a WHERE a.id = ?`,
      [id]
    )
    return this.mapActivity(rows[0])
  }

  // ============================================================
  // 优惠券管理
  // ============================================================

  private mapCoupon(r: Row): Row {
    return {
      id: Number(r.id),
      title: r.title,
      activityId: r.activity_id === null ? null : Number(r.activity_id),
      activityTitle: r.activityTitle ?? null,
      discountAmount: toNum(r.discount_amount),
      threshold: toNum(r.threshold),
      totalStock: toNum(r.total_stock),
      perUserLimit: toNum(r.per_user_limit),
      claimed: toNum(r.claimed),
      startAt: r.start_at ?? null,
      endAt: r.end_at ?? null,
      createdAt: r.created_at,
    }
  }

  async listCoupons(q: Row) {
    const { page, size, offset } = parsePage(q)
    const where: string[] = []
    const params: unknown[] = []
    const activityId = toNum(q.activityId)
    if (activityId > 0) {
      where.push('cp.activity_id = ?')
      params.push(activityId)
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const [countRows, rows] = await Promise.all([
      this.query(`SELECT COUNT(*) AS total FROM coupons cp ${whereSql}`, params),
      this.query(
        `SELECT cp.*, a.title AS activityTitle,
                (SELECT COUNT(*) FROM user_coupons uc WHERE uc.coupon_id = cp.id) AS claimed
         FROM coupons cp LEFT JOIN activities a ON a.id = cp.activity_id ${whereSql}
         ORDER BY cp.created_at DESC, cp.id DESC LIMIT ? OFFSET ?`,
        [...params, size, offset]
      ),
    ])
    return { list: rows.map((r) => this.mapCoupon(r)), total: toNum((countRows[0] as Row)?.total), page, size }
  }

  private validateCouponBody(body: Row, partial = false): Partial<Coupon> {
    const patch: Partial<Coupon> = {}
    if (!partial || body.title !== undefined) {
      const title = str(body.title).trim()
      if (!title || title.length > 128) {
        throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '名称不能为空且不超过 128 字' })
      }
      patch.title = title
    }
    if (body.discountAmount !== undefined || !partial) {
      patch.discountAmount = requireNumber(body.discountAmount, '面额', 0, true)
    }
    if (body.threshold !== undefined || !partial) {
      patch.threshold = requireNumber(body.threshold, '门槛', 0)
    }
    if (body.totalStock !== undefined || !partial) {
      patch.totalStock = Math.trunc(requireNumber(body.totalStock, '总库存', 0))
    }
    if (body.perUserLimit !== undefined) {
      patch.perUserLimit = Math.trunc(requireNumber(body.perUserLimit, '每人限领', 1))
    } else if (!partial) {
      patch.perUserLimit = 1
    }
    if (body.startAt !== undefined) patch.startAt = parseDateParam(body.startAt)
    if (body.endAt !== undefined) patch.endAt = parseDateParam(body.endAt)
    return patch
  }

  private async validateCouponActivity(activityId: unknown): Promise<number | null> {
    if (activityId === undefined || activityId === null || activityId === '') return null
    const id = Math.trunc(Number(activityId))
    if (!Number.isInteger(id)) throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'activityId不合法' })
    const act = await this.activityRepo.findOne({ where: { id } })
    if (!act) throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '活动不存在' })
    return id
  }

  async createCoupon(body: Row) {
    const patch = this.validateCouponBody(body)
    const activityId = await this.validateCouponActivity(body.activityId)
    const created = await this.couponRepo.save({ ...patch, activityId } as Partial<Coupon>)
    const rows = await this.query(
      `SELECT cp.*, a.title AS activityTitle, 0 AS claimed FROM coupons cp
       LEFT JOIN activities a ON a.id = cp.activity_id WHERE cp.id = ?`,
      [created.id]
    )
    return this.mapCoupon(rows[0])
  }

  async updateCoupon(id: number, body: Row) {
    const coupon = await this.couponRepo.findOne({ where: { id } })
    if (!coupon) throw new NotFoundException({ code: 'NOT_FOUND', message: '优惠券不存在' })
    const patch = this.validateCouponBody(body, true)
    if (body.activityId !== undefined) patch.activityId = await this.validateCouponActivity(body.activityId)
    if (Object.keys(patch).length > 0) await this.couponRepo.update(id, patch)
    const rows = await this.query(
      `SELECT cp.*, a.title AS activityTitle,
              (SELECT COUNT(*) FROM user_coupons uc WHERE uc.coupon_id = cp.id) AS claimed
       FROM coupons cp LEFT JOIN activities a ON a.id = cp.activity_id WHERE cp.id = ?`,
      [id]
    )
    return this.mapCoupon(rows[0])
  }

  // ============================================================
  // 渠道投放
  // ============================================================

  private mapCampaign(r: Row): Row {
    return {
      id: Number(r.id),
      name: r.name,
      utmSource: r.utm_source ?? null,
      utmMedium: r.utm_medium ?? null,
      utmCampaign: r.utm_campaign ?? null,
      cost: toNum(r.cost),
      landingId: r.landing_id === null ? null : Number(r.landing_id),
      startedAt: r.started_at ?? null,
      endedAt: r.ended_at ?? null,
    }
  }

  async listCampaigns(q: Row) {
    const { page, size, offset } = parsePage(q)
    const [countRows, rows] = await Promise.all([
      this.query(`SELECT COUNT(*) AS total FROM campaigns`),
      this.query(`SELECT * FROM campaigns ORDER BY id DESC LIMIT ? OFFSET ?`, [size, offset]),
    ])
    return { list: rows.map((r) => this.mapCampaign(r)), total: toNum((countRows[0] as Row)?.total), page, size }
  }

  private validateCampaignBody(body: Row, partial = false): Partial<Campaign> {
    const patch: Partial<Campaign> = {}
    if (!partial || body.name !== undefined) {
      const name = str(body.name).trim()
      if (!name || name.length > 128) {
        throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '名称不能为空且不超过 128 字' })
      }
      patch.name = name
    }
    if (body.utmSource !== undefined || !partial) {
      patch.utmSource = str(body.utmSource).trim() || null
    }
    if (body.utmMedium !== undefined) patch.utmMedium = str(body.utmMedium).trim() || null
    if (body.utmCampaign !== undefined) patch.utmCampaign = str(body.utmCampaign).trim() || null
    if (body.cost !== undefined || !partial) {
      patch.cost = requireNumber(body.cost, '成本', 0)
    }
    if (body.landingId !== undefined) {
      patch.landingId = body.landingId === null || body.landingId === '' ? null : Math.trunc(Number(body.landingId)) || null
    }
    return patch
  }

  async createCampaign(body: Row) {
    const created = await this.campaignRepo.save(this.validateCampaignBody(body) as Partial<Campaign>)
    return this.mapCampaign(created as unknown as Row)
  }

  async updateCampaign(id: number, body: Row) {
    const campaign = await this.campaignRepo.findOne({ where: { id } })
    if (!campaign) throw new NotFoundException({ code: 'NOT_FOUND', message: '渠道不存在' })
    const patch = this.validateCampaignBody(body, true)
    if (Object.keys(patch).length > 0) await this.campaignRepo.update(id, patch)
    const updated = await this.campaignRepo.findOne({ where: { id } })
    return this.mapCampaign(updated as unknown as Row)
  }

  // ============================================================
  // 实验管理
  // ============================================================

  private mapExperiment(e: Experiment): Row {
    return {
      id: e.id,
      experimentKey: e.experimentKey,
      name: e.name,
      status: e.status,
      trafficPct: e.trafficPct,
      variants: e.variants,
      updatedAt: e.updatedAt,
    }
  }

  async listExperiments(): Promise<Row[]> {
    const rows = await this.experimentRepo.find({ order: { id: 'ASC' } })
    return rows.map((e) => this.mapExperiment(e))
  }

  async updateExperiment(id: number, body: Row) {
    const exp = await this.experimentRepo.findOne({ where: { id } })
    if (!exp) throw new NotFoundException({ code: 'NOT_FOUND', message: '实验不存在' })
    const patch: Partial<Experiment> = {}
    if (body.status !== undefined) patch.status = checkStatus(body.status, '状态', ['on', 'off'])
    if (body.trafficPct !== undefined) {
      const n = Math.trunc(Number(body.trafficPct))
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'trafficPct 必须是 0~100 的整数' })
      }
      patch.trafficPct = n
    }
    if (Object.keys(patch).length > 0) {
      await this.experimentRepo.update(id, patch as unknown as Record<string, unknown>)
    }
    const updated = await this.experimentRepo.findOne({ where: { id } })
    return this.mapExperiment(updated!)
  }

  // ============================================================
  // 风控处理
  // ============================================================

  private mapRisk(r: Row): Row {
    return {
      id: Number(r.id),
      ruleCode: r.rule_code,
      riskLevel: r.risk_level,
      scene: r.scene,
      userId: r.user_id === null ? null : Number(r.user_id),
      anonymousId: r.anonymous_id ?? null,
      detail: r.detail ?? null,
      status: r.status,
      createdAt: r.created_at,
      handledAt: r.handled_at ?? null,
      handledBy: r.handled_by === null ? null : Number(r.handled_by),
    }
  }

  async listRisks(q: Row) {
    const { page, size, offset } = parsePage(q)
    const where: string[] = []
    const params: unknown[] = []
    const status = str(q.status).trim()
    if (status) {
      if (!['pending', 'pass', 'block'].includes(status)) {
        throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '状态不合法' })
      }
      where.push('status = ?')
      params.push(status)
    }
    const ruleCode = str(q.ruleCode).trim()
    if (ruleCode) {
      where.push('rule_code = ?')
      params.push(ruleCode)
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const [countRows, rows] = await Promise.all([
      this.query(`SELECT COUNT(*) AS total FROM risk_records ${whereSql}`, params),
      this.query(`SELECT * FROM risk_records ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [
        ...params,
        size,
        offset,
      ]),
    ])
    return { list: rows.map((r) => this.mapRisk(r)), total: toNum((countRows[0] as Row)?.total), page, size }
  }

  async handleRisk(id: number, adminId: number, body: Row) {
    const result = str(body?.result)
    if (!['pass', 'block'].includes(result)) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '处理结果仅支持 pass/block' })
    }
    const record = await this.riskRepo.findOne({ where: { id } })
    if (!record) throw new NotFoundException({ code: 'NOT_FOUND', message: '风控记录不存在' })
    await this.riskRepo.update(id, { status: result, handledAt: new Date(), handledBy: adminId })
    return { ok: true, id, status: result }
  }
}
