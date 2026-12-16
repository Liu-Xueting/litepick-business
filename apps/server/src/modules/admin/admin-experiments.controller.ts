import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../../common/jwt-auth.guard'
import { AdminService } from './admin.service'

@Controller('admin/experiments')
@UseGuards(AdminGuard)
export class AdminExperimentsController {
  constructor(private readonly adminService: AdminService) {}

  // 返回数组（非分页）
  @Get()
  list() {
    return this.adminService.listExperiments()
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.adminService.updateExperiment(Number(id), body)
  }
}
