import { BadRequestException, Controller, Get, Inject, NotFoundException, Param, ParseIntPipe, Post, Query, Req, Body, UseGuards } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Request } from 'express'
import { CurrentUser } from '../../common/current-user.decorator'
import { JwtAuthGuard, AuthUser } from '../../common/jwt-auth.guard'
import { CatalogService } from './catalog.service'

// 从请求头解析可选登录用户（解析失败返回 null，不抛错）
export function parseOptionalUserId(jwtService: JwtService, req: Request): number | null {
  const auth: string = req.headers?.authorization || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  if (!token) return null
  try {
    const payload = jwtService.verify(token) as { sub?: unknown; scope?: string }
    if (payload.scope !== 'user') return null
    return Number(payload.sub) || null
  } catch {
    return null
  }
}

@Controller()
export class CatalogController {
  @Inject(JwtService) private readonly jwtService!: JwtService

  constructor(private readonly catalogService: CatalogService) {}

  @Get('banners')
  getBanners() {
    return this.catalogService.getBanners()
  }

  @Get('categories')
  getCategories() {
    return this.catalogService.getCategories()
  }

  @Get('products')
  getProducts(
    @Query('categoryId') categoryId?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.catalogService.getProducts(
      categoryId ? Number(categoryId) : undefined,
      Number(page) || 1,
      Number(pageSize) || 10,
    )
  }

  @Get('products/:id')
  async getProduct(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    const viewerId = parseOptionalUserId(this.jwtService, req)
    const product = await this.catalogService.getProductDetail(id, viewerId)
    if (!product) throw new NotFoundException({ code: 'NOT_FOUND', message: '商品不存在' })
    return product
  }

  @UseGuards(JwtAuthGuard)
  @Post('products/:id/collect')
  collectProduct(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.catalogService.toggleProductCollect(id, user.id)
  }

  @Post('products/:id/share')
  shareProduct(@Param('id', ParseIntPipe) id: number) {
    return this.catalogService.recordProductShare(id)
  }

  @Get('contents')
  getContents(@Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.catalogService.getContents(Number(page) || 1, Number(pageSize) || 10)
  }

  @Get('contents/:id')
  async getContentDetail(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    const viewerId = parseOptionalUserId(this.jwtService, req)
    const content = await this.catalogService.getContentDetail(id, viewerId)
    if (!content) throw new NotFoundException({ code: 'NOT_FOUND', message: '内容不存在' })
    return content
  }

  @UseGuards(JwtAuthGuard)
  @Post('contents/:id/like')
  like(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.catalogService.toggleLike(id, user.id)
  }

  @UseGuards(JwtAuthGuard)
  @Post('contents/:id/collect')
  collect(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.catalogService.toggleCollect(id, user.id)
  }

  @UseGuards(JwtAuthGuard)
  @Post('contents/:id/comments')
  async addComment(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() body: { body?: string },
  ) {
    const text = (body?.body ?? '').trim()
    if (!text || text.length > 500) {
      throw new BadRequestException({ code: 'PARAM_INVALID', message: '评论内容不能为空且不超过500字' })
    }
    return this.catalogService.addComment(id, user.id, text)
  }

  @Get('search')
  search(
    @Query('keyword') keyword?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.catalogService.search(keyword ?? '', Number(page) || 1, Number(pageSize) || 10)
  }

  @Get('hot-keywords')
  getHotKeywords() {
    return this.catalogService.getHotKeywords()
  }

  @Get('home/feed')
  homeFeed(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('strategy') strategy?: string,
  ) {
    return this.catalogService.homeFeed(
      Number(page) || 1,
      Number(pageSize) || 10,
      strategy || undefined,
    )
  }
}
