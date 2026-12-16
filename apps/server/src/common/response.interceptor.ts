import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common'
import { Observable } from 'rxjs'
import { map } from 'rxjs/operators'

// 成功响应统一包装为 { code: 0, message: 'ok', data }；SSE 流不包装
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest()
    return next.handle().pipe(
      map((data) => {
        if (data && typeof data === 'object' && (data as { __raw?: boolean }).__raw) {
          return data
        }
        return { code: 0, message: 'ok', data: data === undefined ? null : data }
      })
    )
  }
}
