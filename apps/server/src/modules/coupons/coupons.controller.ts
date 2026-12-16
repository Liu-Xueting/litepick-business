import { BadRequestException, Body, Controller, Get, Inject, NotFoundException, Param, ParseIntPipe, Post, Query, Req, UseGuards } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Request } from 'express'
import { CurrentUser } from '../../common/current-user.decorator'
import { JwtAuthGuard, AuthUser } from '../../common/jwt-auth.guard'
import { CouponsService } from './coupons.service'

// 可选登录：解析 Bearer token，成功且 scope==='user' 得 userId，否则 null
function parseOptionalUserId(jwtService: JwtService, req: Request): number | null {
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
export class CouponsController {
  @Inject(JwtService) private readonly jwtService!: JwtService

  constructor(private readonly couponsService: CouponsService) {}

  @Get('coupons')
  getCoupons(
    @Req() req: Request,
    @Query('activityId') activityId?: string,
  ) {
    const userId = parseOptionalUserId(this.jwtService, req)
    return this.couponsService.getCoupons(
      activityId ? Number(activityId) : undefined,
      userId,
    )
  }

  @UseGuards(JwtAuthGuard)
  @Post('coupons/:id/claim')
  claim(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() body: { anonymousId?: string },
  ) {
    return this.couponsService.claim(id, user.id, body?.anonymousId)
  }

  @UseGuards(JwtAuthGuard)
  @Get('user/coupons')
  getUserCoupons(@CurrentUser() user: AuthUser) {
    return this.couponsService.getUserCoupons(user.id)
  }

  @Get('activities')
  getActivities() {
    return this.couponsService.getActivities()
  }

  @Get('activities/:id')
  async getActivityDetail(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    const userId = parseOptionalUserId(this.jwtService, req)
    const result = await this.couponsService.getActivityDetail(id, userId)
    if (!result) throw new NotFoundException({ code: 'NOT_FOUND', message: '活动不存在' })
    return result
  }

  @Get('landing/:slug')
  async getLanding(@Param('slug') slug: string) {
    const result = await this.couponsService.getLanding(slug)
    if (!result) throw new NotFoundException({ code: 'NOT_FOUND', message: '落地页不存在' })
    return result
  }

  @Get('invite/resolve')
  async resolveInvite(@Query('code') code?: string) {
    const result = await this.couponsService.resolveInvite(String(code ?? '').trim())
    if (!result) throw new NotFoundException({ code: 'NOT_FOUND', message: '邀请码无效' })
    return result
  }
}
