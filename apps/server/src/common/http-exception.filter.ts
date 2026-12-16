import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common'
import { Response } from 'express'

// 统一错误格式：{ code, message, reason?, riskId? }
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>()
    if (res.headersSent) return

    if (exception instanceof HttpException) {
      const status = exception.getStatus()
      const resp = exception.getResponse()
      let code = 'ERROR'
      let message = exception.message
      const extra: Record<string, unknown> = {}
      if (typeof resp === 'string') {
        message = resp
      } else if (resp && typeof resp === 'object') {
        const r = resp as Record<string, unknown>
        if (typeof r.code === 'string') code = r.code
        if (r.message) {
          message = Array.isArray(r.message) ? r.message.join('; ') : String(r.message)
        }
        if (r.reason !== undefined) extra.reason = r.reason
        if (r.riskId !== undefined) extra.riskId = r.riskId
        if (r.risk_id !== undefined) extra.riskId = r.risk_id
      }
      res.status(status).json({ code, message, ...extra })
      return
    }

    console.error('[UnhandledException]', exception)
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      code: 'INTERNAL_ERROR',
      message: '服务器内部错误',
    })
  }
}
