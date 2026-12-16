import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common'
import { AdminGuard } from '../../common/jwt-auth.guard'
import { AdminService } from './admin.service'
import { CurrentAdmin, CurrentAdminInfo } from './current-admin.decorator'

// 登录不需鉴权，me/guide 需后台登录态
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminService: AdminService) {}

  @Post('login')
  login(@Body() body: { username?: string; password?: string; anonymousId?: string }) {
    return this.adminService.login(body)
  }

  @UseGuards(AdminGuard)
  @Get('me')
  me(@CurrentAdmin() admin: CurrentAdminInfo) {
    return this.adminService.me(admin.id)
  }
}

@Controller('admin/guide')
@UseGuards(AdminGuard)
export class AdminGuideController {
  constructor(private readonly adminService: AdminService) {}

  @Post('complete')
  complete(@CurrentAdmin() admin: CurrentAdminInfo) {
    return this.adminService.completeGuide(admin.id)
  }
}
