import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common'
import { CurrentUser } from '../../common/current-user.decorator'
import { JwtAuthGuard, AuthUser } from '../../common/jwt-auth.guard'
import { CartService } from './cart.service'

@UseGuards(JwtAuthGuard)
@Controller()
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get('cart')
  getCart(@CurrentUser() user: AuthUser) {
    return this.cartService.getCart(user.id)
  }

  @Post('cart/items')
  addItem(
    @CurrentUser() user: AuthUser,
    @Body() body: { productId?: number; skuId?: number; quantity?: number; from?: string },
  ) {
    return this.cartService.addItem(
      user.id,
      Number(body?.productId),
      Number(body?.skuId),
      Number(body?.quantity) || 1,
    )
  }

  @Patch('cart/items/:id')
  updateItem(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Body() body: { quantity?: number; selected?: boolean },
  ) {
    return this.cartService.updateItem(user.id, id, {
      quantity: body?.quantity === undefined ? undefined : Number(body.quantity),
      selected: body?.selected,
    })
  }

  @Delete('cart/items/:id')
  async deleteItem(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    await this.cartService.deleteItem(user.id, id)
    return { ok: true }
  }
}
