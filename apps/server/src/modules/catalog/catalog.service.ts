import { Injectable, NotFoundException } from '@nestjs/common'
import { Repository, DataSource } from 'typeorm'
import { InjectRepository } from '@nestjs/typeorm'
import {
  Banner,
  Category,
  Comment,
  Content,
  ContentCollect,
  ContentLike,
  Product,
  ProductCollect,
  ProductSku,
  User,
} from '../../database/entities'

export interface ProductCard {
  id: number
  title: string
  price: number
  originalPrice: number | null
  cover: string | null
  categoryId: number | null
}

export interface ContentCard {
  id: number
  title: string
  cover: string | null
  type: string
  authorName: string | null
  likeCount: number
  collectCount: number
  commentCount: number
}

// 分页参数钳制：page>=1，pageSize 1~50
export function clampPage(page: number, pageSize: number) {
  return {
    page: Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1,
    pageSize: Number.isFinite(pageSize) ? Math.min(50, Math.max(1, Math.floor(pageSize))) : 10,
  }
}

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Banner) private readonly bannerRepo: Repository<Banner>,
    @InjectRepository(Category) private readonly categoryRepo: Repository<Category>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductCollect) private readonly productCollectRepo: Repository<ProductCollect>,
    @InjectRepository(ProductSku) private readonly skuRepo: Repository<ProductSku>,
    @InjectRepository(Content) private readonly contentRepo: Repository<Content>,
    @InjectRepository(Comment) private readonly commentRepo: Repository<Comment>,
    @InjectRepository(ContentLike) private readonly likeRepo: Repository<ContentLike>,
    @InjectRepository(ContentCollect) private readonly collectRepo: Repository<ContentCollect>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  async getBanners() {
    const list = await this.bannerRepo.find({
      where: { status: 'on' },
      order: { sort: 'ASC', id: 'ASC' },
    })
    return list.map((b) => ({
      id: b.id,
      title: b.title,
      image: b.image,
      targetType: b.targetType,
      targetId: b.targetId,
      position: b.position,
    }))
  }

  async getCategories() {
    const list = await this.categoryRepo.find({ order: { sort: 'ASC' } })
    return list.map((c) => ({ id: c.id, name: c.name }))
  }

  async getProducts(categoryId: number | undefined, page: number, pageSize: number) {
    const { page: p, pageSize: size } = clampPage(page, pageSize)
    const qb = this.productRepo
      .createQueryBuilder('p')
      .where('p.status = :status', { status: 'on' })
    if (categoryId !== undefined && Number.isFinite(categoryId)) {
      qb.andWhere('p.categoryId = :categoryId', { categoryId })
    }
    const [rows, total] = await qb
      .orderBy('p.id', 'ASC')
      .skip((p - 1) * size)
      .take(size)
      .getManyAndCount()
    return { list: rows.map((r) => this.toProductCard(r)), total, page: p, size }
  }

  private toProductCard(p: Product): ProductCard {
    return {
      id: p.id,
      title: p.title,
      price: p.price,
      originalPrice: p.originalPrice,
      cover: p.cover,
      categoryId: p.categoryId,
    }
  }

  private toContentCard(c: Content): ContentCard {
    return {
      id: c.id,
      title: c.title,
      cover: c.cover,
      type: c.type,
      authorName: c.authorName,
      likeCount: c.likeCount,
      collectCount: c.collectCount,
      commentCount: c.commentCount,
    }
  }

  async getProductDetail(id: number, viewerId: number | null = null) {
    const product = await this.productRepo.findOne({ where: { id, status: 'on' } })
    if (!product) return null
    const skus = await this.skuRepo.find({ where: { productId: id }, order: { id: 'ASC' } })
    let collected = false
    if (viewerId) {
      const row = await this.productCollectRepo.findOne({ where: { productId: id, userId: viewerId } })
      collected = !!row
    }
    return {
      id: product.id,
      title: product.title,
      price: product.price,
      originalPrice: product.originalPrice,
      cover: product.cover,
      images: product.images ?? [],
      detail: product.detail,
      categoryId: product.categoryId,
      collectCount: product.collectCount ?? 0,
      shareCount: product.shareCount ?? 0,
      collected,
      skus: skus.map((s) => ({ id: s.id, name: s.name, price: s.price, stock: s.stock, attrs: s.attrs })),
    }
  }

  // 商品收藏：持久化到 product_collects 并维护 products.collect_count（幂等切换）
  async toggleProductCollect(productId: number, userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const product = await manager.findOne(Product, { where: { id: productId, status: 'on' } })
      if (!product) throw new NotFoundException({ code: 'NOT_FOUND', message: '商品不存在' })
      const existing = await manager.findOne(ProductCollect, { where: { productId, userId } })
      let collected: boolean
      if (existing) {
        await manager.remove(ProductCollect, existing)
        product.collectCount = Math.max(0, (product.collectCount ?? 0) - 1)
        collected = false
      } else {
        await manager.insert(ProductCollect, { productId, userId })
        product.collectCount = (product.collectCount ?? 0) + 1
        collected = true
      }
      await manager.save(Product, product)
      return { collected, collectCount: product.collectCount }
    })
  }

  // 商品分享：累加 products.share_count（每次成功分享 +1）
  async recordProductShare(productId: number) {
    const product = await this.productRepo.findOne({ where: { id: productId, status: 'on' } })
    if (!product) throw new NotFoundException({ code: 'NOT_FOUND', message: '商品不存在' })
    product.shareCount = (product.shareCount ?? 0) + 1
    await this.productRepo.save(product)
    return { shareCount: product.shareCount }
  }

  async getContents(page: number, pageSize: number) {
    const { page: p, pageSize: size } = clampPage(page, pageSize)
    const [rows, total] = await this.contentRepo
      .createQueryBuilder('c')
      .where('c.status = :status', { status: 'on' })
      .orderBy('c.id', 'DESC')
      .skip((p - 1) * size)
      .take(size)
      .getManyAndCount()
    return { list: rows.map((r) => this.toContentCard(r)), total, page: p, size }
  }

  async getContentDetail(id: number, viewerId: number | null) {
    const content = await this.contentRepo.findOne({ where: { id, status: 'on' } })
    if (!content) return null
    const comments = await this.commentRepo
      .createQueryBuilder('cm')
      .leftJoin(User, 'u', 'u.id = cm.userId')
      .where('cm.contentId = :id', { id })
      .orderBy('cm.id', 'DESC')
      .take(20)
      .getRawMany<{ cm_id: number; cm_body: string; cm_createdAt: Date; u_nickname: string }>()
    let liked = false
    let collected = false
    if (viewerId) {
      const [l, c] = await Promise.all([
        this.likeRepo.findOne({ where: { contentId: id, userId: viewerId } }),
        this.collectRepo.findOne({ where: { contentId: id, userId: viewerId } }),
      ])
      liked = !!l
      collected = !!c
    }
    return {
      id: content.id,
      title: content.title,
      type: content.type,
      cover: content.cover,
      videoUrl: content.videoUrl,
      body: content.body,
      authorName: content.authorName,
      likeCount: content.likeCount,
      collectCount: content.collectCount,
      commentCount: content.commentCount,
      liked,
      collected,
      comments: comments.map((r) => ({
        id: r.cm_id,
        nickname: r.u_nickname ?? '',
        body: r.cm_body,
        createdAt: r.cm_createdAt,
      })),
    }
  }

  // 点赞/取消点赞（幂等切换）
  async toggleLike(contentId: number, userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const content = await manager.findOne(Content, { where: { id: contentId } })
      if (!content) throw new NotFoundException({ code: 'NOT_FOUND', message: '内容不存在' })
      const existing = await manager.findOne(ContentLike, { where: { contentId, userId } })
      let liked: boolean
      if (existing) {
        await manager.remove(ContentLike, existing)
        content.likeCount = Math.max(0, content.likeCount - 1)
        liked = false
      } else {
        await manager.insert(ContentLike, { contentId, userId })
        content.likeCount += 1
        liked = true
      }
      await manager.save(Content, content)
      return { liked, likeCount: content.likeCount }
    })
  }

  async toggleCollect(contentId: number, userId: number) {
    return this.dataSource.transaction(async (manager) => {
      const content = await manager.findOne(Content, { where: { id: contentId } })
      if (!content) throw new NotFoundException({ code: 'NOT_FOUND', message: '内容不存在' })
      const existing = await manager.findOne(ContentCollect, { where: { contentId, userId } })
      let collected: boolean
      if (existing) {
        await manager.remove(ContentCollect, existing)
        content.collectCount = Math.max(0, content.collectCount - 1)
        collected = false
      } else {
        await manager.insert(ContentCollect, { contentId, userId })
        content.collectCount += 1
        collected = true
      }
      await manager.save(Content, content)
      return { collected }
    })
  }

  async addComment(contentId: number, userId: number, text: string) {
    const content = await this.contentRepo.findOne({ where: { id: contentId } })
    if (!content) throw new NotFoundException({ code: 'NOT_FOUND', message: '内容不存在' })
    const user = await this.userRepo.findOne({ where: { id: userId } })
    return this.dataSource.transaction(async (manager) => {
      const now = new Date()
      const result = await manager.insert(Comment, { contentId, userId, body: text, createdAt: now })
      content.commentCount += 1
      await manager.save(Content, content)
      const comment = {
        id: Number(result.identifiers[0]?.id ?? 0),
        nickname: user?.nickname ?? '',
        body: text,
        createdAt: now,
      }
      return { comment, commentCount: content.commentCount }
    })
  }

  async search(keyword: string, page: number, pageSize: number) {
    const { page: p, pageSize: size } = clampPage(page, pageSize)
    const kw = (keyword ?? '').trim()
    if (!kw) {
      return { products: [] as ProductCard[], contents: [] as ContentCard[], resultCount: 0 }
    }
    const like = `%${kw}%`
    const productRows = await this.productRepo
      .createQueryBuilder('p')
      .where('p.status = :status', { status: 'on' })
      .andWhere('p.title LIKE :like', { like })
      .orderBy('p.id', 'ASC')
      .skip((p - 1) * size)
      .take(size)
      .getMany()
    const contentRows = await this.contentRepo
      .createQueryBuilder('c')
      .where('c.status = :status', { status: 'on' })
      .andWhere('c.title LIKE :like', { like })
      .orderBy('c.id', 'DESC')
      .skip((p - 1) * size)
      .take(size)
      .getMany()
    const productTotal = await this.productRepo
      .createQueryBuilder('p')
      .where('p.status = :status', { status: 'on' })
      .andWhere('p.title LIKE :like', { like })
      .getCount()
    const contentTotal = await this.contentRepo
      .createQueryBuilder('c')
      .where('c.status = :status', { status: 'on' })
      .andWhere('c.title LIKE :like', { like })
      .getCount()
    return {
      products: productRows.map((r) => this.toProductCard(r)),
      contents: contentRows.map((r) => this.toContentCard(r)),
      resultCount: productTotal + contentTotal,
    }
  }

  // 固定热门词（后续接第三方分析服务后可改为动态计算）
  async getHotKeywords() {
    return ['咖啡', '耳机', '护手霜', '机械键盘', '连衣裙']
  }

  async homeFeed(page: number, pageSize: number, strategy?: string) {
    const { page: p, pageSize: size } = clampPage(page, pageSize)
    // strategy 未指定时按页码轮换：1→rec, 2→hot, 0→random
    const resolved =
      strategy === 'rec' || strategy === 'hot' || strategy === 'random'
        ? strategy
        : p % 3 === 1 ? 'rec' : p % 3 === 2 ? 'hot' : 'random'

    // TypeORM 需把排序字段与方向分开传，否则方向会被拼成 "... DESC ASC" 导致 SQL 语法错误
    const productOrder =
      resolved === 'rec' ? { col: 'p.createdAt', dir: 'DESC' as const }
        : resolved === 'hot' ? { col: 'p.price', dir: 'DESC' as const }
          : { col: 'RAND()', dir: 'ASC' as const }
    const contentOrder =
      resolved === 'rec' ? { col: 'c.createdAt', dir: 'DESC' as const }
        : resolved === 'hot' ? { col: 'c.likeCount', dir: 'DESC' as const }
          : { col: 'RAND()', dir: 'ASC' as const }

    const take = p * size // 先取前 page*pageSize 条再合并切片
    const productRows = await this.productRepo
      .createQueryBuilder('p')
      .where('p.status = :status', { status: 'on' })
      .orderBy(productOrder.col, productOrder.dir)
      .limit(take)
      .getMany()
    const contentRows = await this.contentRepo
      .createQueryBuilder('c')
      .where('c.status = :status', { status: 'on' })
      .orderBy(contentOrder.col, contentOrder.dir)
      .limit(take)
      .getMany()

    const total = await Promise.all([
      this.productRepo.count({ where: { status: 'on' } }),
      this.contentRepo.count({ where: { status: 'on' } }),
    ]).then(([a, b]) => a + b)

    // 交替合并：content, product, content, product...
    const merged: Array<ContentCard | ProductCard> = []
    const maxLen = Math.max(contentRows.length, productRows.length)
    for (let i = 0; i < maxLen; i++) {
      if (i < contentRows.length) merged.push(this.toContentCard(contentRows[i]))
      if (i < productRows.length) merged.push(this.toProductCard(productRows[i]))
    }
    const offset = (p - 1) * size
    const slice = merged.slice(offset, offset + size)

    const list = slice.map((item) => {
      const isContent = 'likeCount' in item
      return {
        itemType: isContent ? ('content' as const) : ('product' as const),
        itemId: item.id,
        title: item.title,
        cover: item.cover,
        ...(isContent
          ? { authorName: (item as ContentCard).authorName, contentType: (item as ContentCard).type }
          : { price: (item as ProductCard).price }),
        strategy: resolved,
      }
    })

    return { list, total, hasMore: p * size < total }
  }
}
