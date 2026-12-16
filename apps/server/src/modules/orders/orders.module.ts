import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import {
  Address,
  Attribution,
  Coupon,
  Order,
  OrderItem,
  Payment,
  Product,
  ProductSku,
  Refund,
  UserCoupon,
} from '../../database/entities'
import { OrdersController } from './orders.controller'
import { OrdersService } from './orders.service'
import { AddressesController } from './addresses.controller'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      Payment,
      Refund,
      ProductSku,
      Product,
      UserCoupon,
      Coupon,
      Address,
      Attribution,
    ]),
  ],
  controllers: [OrdersController, AddressesController],
  providers: [OrdersService],
})
export class OrdersModule {}
