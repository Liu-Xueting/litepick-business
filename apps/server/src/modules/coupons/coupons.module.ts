import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Activity, Campaign, Coupon, LandingPage, User, UserCoupon } from '../../database/entities'
import { CouponsController } from './coupons.controller'
import { CouponsService } from './coupons.service'

@Module({
  imports: [
    TypeOrmModule.forFeature([Activity, Coupon, UserCoupon, LandingPage, User, Campaign]),
  ],
  controllers: [CouponsController],
  providers: [CouponsService],
})
export class CouponsModule {}
