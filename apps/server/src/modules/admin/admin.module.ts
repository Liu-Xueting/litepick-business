import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import {
  Activity,
  AdminUser,
  Campaign,
  Category,
  Coupon,
  Experiment,
  Product,
  ProductSku,
  RiskRecord,
  UserCoupon,
} from '../../database/entities'
import { AdminService } from './admin.service'
import { AdminAuthController, AdminGuideController } from './admin-auth.controller'
import { AdminProductsController } from './admin-products.controller'
import { AdminActivitiesController } from './admin-activities.controller'
import { AdminCouponsController } from './admin-coupons.controller'
import { AdminCampaignsController } from './admin-campaigns.controller'
import { AdminExperimentsController } from './admin-experiments.controller'
import { AdminRisksController } from './admin-risks.controller'

// 运营后台模块：鉴权 + 商品/活动/券/渠道/实验/风控管理
@Module({
  imports: [
    TypeOrmModule.forFeature([
      AdminUser,
      Product,
      ProductSku,
      Category,
      Activity,
      Coupon,
      UserCoupon,
      Campaign,
      Experiment,
      RiskRecord,
    ]),
  ],
  controllers: [
    AdminAuthController,
    AdminGuideController,
    AdminProductsController,
    AdminActivitiesController,
    AdminCouponsController,
    AdminCampaignsController,
    AdminExperimentsController,
    AdminRisksController,
  ],
  providers: [AdminService],
})
export class AdminModule {}
