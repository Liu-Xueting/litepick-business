import { BadRequestException, ConflictException, Controller, Get, HttpCode, Injectable, Post, Body, Req, UnauthorizedException, UseGuards } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { InjectRepository } from '@nestjs/typeorm'
import * as bcrypt from 'bcryptjs'
import { Repository } from 'typeorm'
import type { Request } from 'express'
import { Address, Attribution, User } from '../../database/entities'
import { JwtAuthGuard } from '../../common/jwt-auth.guard'
import { CurrentUser } from '../../common/current-user.decorator'
import { RiskService } from '../risk/risk.service'

@Injectable()
@Controller('auth')
export class AuthController {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Address) private readonly addressRepo: Repository<Address>,
    @InjectRepository(Attribution) private readonly attributionRepo: Repository<Attribution>,
    private readonly jwtService: JwtService,
    private readonly riskService: RiskService,
  ) {}

  // 注册：校验 → 查重 → 建号 → 默认地址 → 归因绑定
  @Post('register')
  async register(@Body() body: Record<string, unknown>) {
    const phone = String(body.phone ?? '')
    const nickname = String(body.nickname ?? '')
    const password = String(body.password ?? '')
    const anonymousId = body.anonymousId ? String(body.anonymousId) : undefined
    const inviterCode = body.inviterCode ? String(body.inviterCode) : undefined

    if (!/^1\d{10}$/.test(phone)) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '手机号格式不正确' })
    }
    if (password.length < 6 || password.length > 32) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '密码长度需为 6~32 位' })
    }
    if (!nickname || nickname.length > 20) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: '昵称不能为空且不超过 20 字' })
    }

    const exists = await this.userRepo.findOne({ where: { phone } })
    if (exists) {
      throw new ConflictException({ code: 'PHONE_EXISTS', message: '手机号已注册' })
    }

    // 生成唯一邀请码（6 位大写字母数字，查重重试）
    const inviteCode = await this.genInviteCode()

    // 邀请人：找不到则忽略
    let inviter: User | null = null
    if (inviterCode) {
      inviter = await this.userRepo.findOne({ where: { inviteCode: inviterCode } })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await this.userRepo.save(
      this.userRepo.create({
        phone,
        nickname,
        passwordHash,
        inviteCode,
        inviterId: inviter?.id ?? null,
      }),
    )

    // 默认收货地址
    await this.addressRepo.insert({
      userId: user.id,
      receiver: nickname,
      phone,
      province: '浙江省',
      city: '杭州市',
      detail: '文三路 100 号',
      isDefault: true,
    })

    // 绑定归因（匿名 ID 行存在且未绑定 user_id 时补上，查不到忽略）
    if (anonymousId) {
      const attr = await this.attributionRepo.findOne({ where: { anonymousId } })
      if (attr && !attr.userId) {
        await this.attributionRepo.update({ id: attr.id }, { userId: user.id })
      }
    }

    const token = await this.signToken(user)
    return { token, user: this.toPublic(user) }
  }

  // 登录：失败写日志/风控，成功签发 token
  @Post('login')
  @HttpCode(200)
  async login(@Body() body: Record<string, unknown>, @Req() req: Request) {
    const phone = String(body.phone ?? '')
    const password = String(body.password ?? '')
    const anonymousId = body.anonymousId ? String(body.anonymousId) : undefined
    const ip = this.getClientIp(req)

    const user = await this.userRepo.findOne({ where: { phone } })
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false
    if (!user || !ok) {
      await this.riskService.handleLoginFail({
        account: phone,
        userId: user?.id ?? null,
        anonymousId,
        ip,
      })
      throw new UnauthorizedException({ code: 'LOGIN_FAILED', message: '手机号或密码错误' })
    }

    await this.riskService.handleLoginSuccess({ account: phone, userId: user.id, anonymousId, ip })

    const token = await this.signToken(user)
    return { token, user: this.toPublic(user) }
  }

  // 当前用户信息
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() current: { id: number }) {
    const user = await this.userRepo.findOne({ where: { id: current.id } })
    if (!user) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: '用户不存在' })
    return {
      id: user.id,
      phone: user.phone,
      nickname: user.nickname,
      inviteCode: user.inviteCode,
      guideStep: user.guideStep,
    }
  }

  // ---------------- 内部工具 ----------------

  private async genInviteCode(): Promise<string> {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    for (;;) {
      let code = ''
      for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)]
      }
      const dup = await this.userRepo.findOne({ where: { inviteCode: code } })
      if (!dup) return code
    }
  }

  // 取客户端 IP（Vite 代理场景优先 x-forwarded-for）
  private getClientIp(req: Request): string | undefined {
    const xff = (req.headers?.['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim()
    return xff || req.ip || req.socket?.remoteAddress || undefined
  }

  private signToken(user: User) {
    return this.jwtService.signAsync({ sub: user.id, phone: user.phone, scope: 'user' })
  }

  private toPublic(user: User) {
    return { id: user.id, phone: user.phone, nickname: user.nickname, inviteCode: user.inviteCode }
  }
}
