import { Controller, Get, UseGuards } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Address } from '../../database/entities'
import { JwtAuthGuard } from '../../common/jwt-auth.guard'
import { CurrentUser } from '../../common/current-user.decorator'

// 收货地址查询（C 端结算页使用）
@Controller('addresses')
@UseGuards(JwtAuthGuard)
export class AddressesController {
  constructor(@InjectRepository(Address) private readonly addressRepo: Repository<Address>) {}

  @Get()
  async list(@CurrentUser() user: { id: number }) {
    const rows = await this.addressRepo.find({
      where: { userId: user.id },
      order: { isDefault: 'DESC', id: 'ASC' },
    })
    return rows.map((r) => ({
      id: r.id,
      receiver: r.receiver,
      phone: r.phone,
      province: r.province,
      city: r.city,
      detail: r.detail,
      isDefault: r.isDefault,
    }))
  }
}
