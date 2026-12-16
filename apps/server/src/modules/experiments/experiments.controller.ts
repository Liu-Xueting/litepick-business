import { Controller, Get } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Experiment } from '../../database/entities'

interface VariantRow {
  key: string
  label: string
  payload: Record<string, unknown>
}

@Controller('experiments')
export class ExperimentsController {
  constructor(
    @InjectRepository(Experiment) private readonly experimentRepo: Repository<Experiment>,
  ) {}

  // 实验配置（公开）：C 端 SDK 拉取后本地分流
  @Get('active')
  async active() {
    const rows = await this.experimentRepo.find({ where: { status: 'on' }, order: { id: 'asc' } })
    return rows.map((row) => ({
      experimentKey: row.experimentKey,
      name: row.name,
      trafficPct: row.trafficPct,
      variants: (row.variants ?? []) as unknown as VariantRow[],
    }))
  }
}
