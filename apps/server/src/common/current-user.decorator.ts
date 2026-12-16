import { createParamDecorator, ExecutionContext } from '@nestjs/common'
import { AuthUser } from './jwt-auth.guard'

// 取 JwtAuthGuard 挂载到 req.user 的当前用户
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest()
    return req.user as AuthUser
  }
)
