import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../../common/jwt-auth.guard'
import { AdminService } from './admin.service'

@Controller('admin/products')
@UseGuards(AdminGuard)
export class AdminProductsController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  list(@Query() query: Record<string, unknown>) {
    return this.adminService.listProducts(query)
  }

  @Post()
  create(@Body() body: Record<string, unknown>) {
    return this.adminService.createProduct(body)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.adminService.updateProduct(Number(id), body)
  }
}
