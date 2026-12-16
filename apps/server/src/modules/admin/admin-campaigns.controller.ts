import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../../common/jwt-auth.guard'
import { AdminService } from './admin.service'

@Controller('admin/campaigns')
@UseGuards(AdminGuard)
export class AdminCampaignsController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  list(@Query() query: Record<string, unknown>) {
    return this.adminService.listCampaigns(query)
  }

  @Post()
  create(@Body() body: Record<string, unknown>) {
    return this.adminService.createCampaign(body)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.adminService.updateCampaign(Number(id), body)
  }
}
