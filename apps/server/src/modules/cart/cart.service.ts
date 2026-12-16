import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { Cart, CartItem, Product, ProductSku } from '../../database/entities'

export interface CartItemView {
  id: number
  productId: number
  skuId: number
  title: string
  cover: string | null
  skuName: string
  price: number
  quantity: number
  selected: boolean
  stock: number
}

export interface CartSummary {
  items: CartItemView[]
  itemCount: number
  totalAmount: number
}

// 金额保留 2 位
export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Cart) private readonly cartRepo: Repository<Cart>,
    @InjectRepository(CartItem) private readonly cartItemRepo: Repository<CartItem>,
    @InjectRepository(Product) private readonly productRepo: Repository<Product>,
    @InjectRepository(ProductSku) private readonly skuRepo: Repository<ProductSku>,
  ) {}

  async getOrCreateCart(userId: number): Promise<Cart> {
    let cart = await this.cartRepo.findOne({ where: { userId } })
    if (!cart) {
      cart = await this.cartRepo.save(this.cartRepo.create({ userId }))
    }
    return cart
  }

  // 计算购物车汇总：itemCount 为全部条目数量之和，totalAmount 为选中条目金额
  private async buildSummary(cartId: number): Promise<CartSummary> {
    const items = await this.cartItemRepo.find({ where: { cartId }, order: { id: 'ASC' } })
    const productIds = [...new Set(items.map((i) => i.productId))]
    const skuIds = [...new Set(items.map((i) => i.skuId))]
    const [products, skus] = await Promise.all([
      productIds.length ? this.productRepo.find({ where: { id: In(productIds) } }) : Promise.resolve([]),
      skuIds.length ? this.skuRepo.find({ where: { id: In(skuIds) } }) : Promise.resolve([]),
    ])
    const productMap = new Map(products.map((p) => [p.id, p]))
    const skuMap = new Map(skus.map((s) => [s.id, s]))

    const views: CartItemView[] = items.map((i) => {
      const product = productMap.get(i.productId)
      const sku = skuMap.get(i.skuId)
      return {
        id: i.id,
        productId: i.productId,
        skuId: i.skuId,
        title: product?.title ?? '',
        cover: product?.cover ?? null,
        skuName: sku?.name ?? '',
        price: sku?.price ?? 0,
        quantity: i.quantity,
        selected: i.selected,
        stock: sku?.stock ?? 0,
      }
    })
    const itemCount = views.reduce((sum, i) => sum + i.quantity, 0)
    const totalAmount = round2(
      views.filter((i) => i.selected).reduce((sum, i) => sum + i.price * i.quantity, 0)
    )
    return { items: views, itemCount, totalAmount }
  }

  async getCart(userId: number): Promise<CartSummary> {
    const cart = await this.getOrCreateCart(userId)
    return this.buildSummary(cart.id)
  }

  async addItem(userId: number, productId: number, skuId: number, quantity: number) {
    if (!Number.isFinite(productId) || !Number.isFinite(skuId)) {
      throw new BadRequestException({ code: 'PARAM_INVALID', message: '参数错误' })
    }
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 99) {
      throw new BadRequestException({ code: 'PARAM_INVALID', message: '购买数量需在 1~99 之间' })
    }
    const sku = await this.skuRepo.findOne({ where: { id: skuId } })
    if (!sku || sku.productId !== productId) {
      throw new BadRequestException({ code: 'PARAM_INVALID', message: '商品规格不存在' })
    }
    if (sku.stock < quantity) {
      throw new BadRequestException({ code: 'OUT_OF_STOCK', message: '库存不足' })
    }
    const cart = await this.getOrCreateCart(userId)
    const existing = await this.cartItemRepo.findOne({ where: { cartId: cart.id, skuId } })
    if (existing) {
      existing.quantity = Math.min(existing.quantity + quantity, sku.stock)
      existing.quantity = Math.max(1, existing.quantity)
      await this.cartItemRepo.save(existing)
      return { itemId: existing.id }
    }
    const item = await this.cartItemRepo.save(
      this.cartItemRepo.create({ cartId: cart.id, productId, skuId, quantity, selected: true })
    )
    return { itemId: item.id }
  }

  async updateItem(
    userId: number,
    itemId: number,
    patch: { quantity?: number; selected?: boolean },
  ) {
    const cart = await this.getOrCreateCart(userId)
    const item = await this.cartItemRepo.findOne({ where: { id: itemId, cartId: cart.id } })
    if (!item) throw new NotFoundException({ code: 'NOT_FOUND', message: '购物车条目不存在' })
    const sku = await this.skuRepo.findOne({ where: { id: item.skuId } })
    const stock = sku?.stock ?? 0
    if (patch.quantity !== undefined) {
      if (!Number.isFinite(patch.quantity) || patch.quantity < 1 || patch.quantity > 99) {
        throw new BadRequestException({ code: 'PARAM_INVALID', message: '购买数量需在 1~99 之间' })
      }
      item.quantity = Math.min(patch.quantity, Math.max(1, stock))
      item.quantity = Math.max(1, item.quantity)
    }
    if (patch.selected !== undefined) item.selected = !!patch.selected
    await this.cartItemRepo.save(item)
    const summary = await this.buildSummary(cart.id)
    return { ok: true as const, itemCount: summary.itemCount, totalAmount: summary.totalAmount }
  }

  async deleteItem(userId: number, itemId: number) {
    const cart = await this.getOrCreateCart(userId)
    const item = await this.cartItemRepo.findOne({ where: { id: itemId, cartId: cart.id } })
    if (!item) throw new NotFoundException({ code: 'NOT_FOUND', message: '购物车条目不存在' })
    await this.cartItemRepo.remove(item)
  }
}
