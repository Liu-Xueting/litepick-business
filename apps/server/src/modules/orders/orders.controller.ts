import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common'
import { CurrentUser } from '../../common/current-user.decorator'
import { JwtAuthGuard, AuthUser } from '../../common/jwt-auth.guard'
import { OrdersService } from './orders.service'

@UseGuards(JwtAuthGuard)
@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('orders')
  createOrder(
    @CurrentUser() user: AuthUser,
    @Body() body: {
      items?: Array<{ skuId?: number; quantity?: number }>
      couponId?: number
      addressId?: number
      expVariants?: Record<string, string>
      anonymousId?: string
    },
  ) {
    const items = (body?.items ?? []).map((i) => ({
      skuId: Number(i?.skuId),
      quantity: Number(i?.quantity) || 1,
    }))
    return this.ordersService.createOrder(user.id, {
      items,
      couponId: body?.couponId ? Number(body.couponId) : undefined,
      addressId: body?.addressId ? Number(body.addressId) : undefined,
      expVariants: body?.expVariants,
      anonymousId: body?.anonymousId,
    })
  }

  @Get('orders')
  listOrders(@CurrentUser() user: AuthUser) {
    return this.ordersService.listOrders(user.id)
  }

  @Get('orders/:id')
  async getOrder(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.ordersService.getOrder(id, user.id)
  }

  @Post('orders/:id/pay')
  pay(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() body: { channel?: string; simulate?: string; anonymousId?: string },
  ) {
    return this.ordersService.pay(id, user.id, {
      channel: body?.channel || 'wechat',
      simulate: (body?.simulate || 'success') as 'success' | 'fail' | 'cancel',
      anonymousId: body?.anonymousId,
    })
  }

  @Post('orders/:id/confirm-receipt')
  confirmReceipt(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() body: { anonymousId?: string },
  ) {
    return this.ordersService.confirmReceipt(id, user.id, body?.anonymousId)
  }

  @Post('orders/:id/refund')
  refund(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() body: { reason?: string; anonymousId?: string },
  ) {
    return this.ordersService.refund(id, user.id, {
      reason: body?.reason,
      anonymousId: body?.anonymousId,
    })
  }
}
