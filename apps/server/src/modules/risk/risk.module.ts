import { Global, Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { LoginLog, Order, RiskRecord, UserCoupon } from '../../database/entities'
import { RiskService } from './risk.service'

// 风控模块（全局，业务模块直接注入 RiskService）
@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([RiskRecord, LoginLog, Order, UserCoupon]),
  ],
  providers: [RiskService],
  exports: [RiskService],
})
export class RiskModule {}
