import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../../common/jwt-auth.guard'
import { AdminService } from './admin.service'

@Controller('admin/activities')
@UseGuards(AdminGuard)
export class AdminActivitiesController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  list(@Query() query: Record<string, unknown>) {
    return this.adminService.listActivities(query)
  }

  @Post()
  create(@Body() body: Record<string, unknown>) {
    return this.adminService.createActivity(body)
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.adminService.updateActivity(Number(id), body)
  }
}
