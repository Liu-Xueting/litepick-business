import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../../common/jwt-auth.guard'
import { AdminService } from './admin.service'

@Controller('admin/coupons')
@UseGuards(AdminGuard)
export class AdminCouponsController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  list(@Query() query: Record<string, unknown>) {
    return this.adminService.listCoupons(query)
  }

  @Post()
  create(@Body() body: Record<string, unknown>) {
    return this.adminService.createCoupon(body)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.adminService.updateCoupon(Number(id), body)
  }
}
