import { createParamDecorator, ExecutionContext } from '@nestjs/common'

export interface CurrentAdminInfo {
  id: number
  username: string
  scope: 'admin'
}

// 读取 AdminGuard 挂载的 req.admin
export const CurrentAdmin = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentAdminInfo | undefined => {
    const req = ctx.switchToHttp().getRequest()
    return req.admin as CurrentAdminInfo | undefined
  }
)
