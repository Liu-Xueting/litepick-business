import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../../common/jwt-auth.guard'
import { AdminService } from './admin.service'
import { CurrentAdmin, CurrentAdminInfo } from './current-admin.decorator'

@Controller('admin/risks')
@UseGuards(AdminGuard)
export class AdminRisksController {
  constructor(private readonly adminService: AdminService) {}

  @Get()
  list(@Query() query: Record<string, unknown>) {
    return this.adminService.listRisks(query)
  }

  @Post(':id/handle')
  handle(
    @Param('id') id: string,
    @CurrentAdmin() admin: CurrentAdminInfo,
    @Body() body: Record<string, unknown>
  ) {
    return this.adminService.handleRisk(Number(id), admin.id, body)
  }
}
