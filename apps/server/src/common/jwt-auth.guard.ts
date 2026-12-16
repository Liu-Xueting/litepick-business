import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'

export interface AuthUser {
  id: number
  phone?: string
  scope: 'user'
}

// C 端用户鉴权：校验 scope=user 的 JWT
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest()
    const auth: string = req.headers?.authorization || ''
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
    if (!token) {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: '请先登录' })
    }
    try {
      const payload = await this.jwtService.verifyAsync(token)
      if (payload.scope !== 'user') throw new Error('invalid scope')
      req.user = { id: Number(payload.sub), phone: payload.phone, scope: 'user' }
      return true
    } catch {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: '登录已失效，请重新登录',
      })
    }
  }
}

// 方案 A 预留：运营后台鉴权（scope=admin），当前未在任何路由启用
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest()
    const auth: string = req.headers?.authorization || ''
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
    if (!token) {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: '请先登录后台' })
    }
    try {
      const payload = await this.jwtService.verifyAsync(token)
      if (payload.scope !== 'admin') throw new Error('invalid scope')
      req.admin = { id: Number(payload.sub), username: payload.username, scope: 'admin' }
      return true
    } catch {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: '后台登录已失效，请重新登录',
      })
    }
  }
}
