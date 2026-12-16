import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import {
  Banner,
  Category,
  Comment,
  Content,
  ContentCollect,
  ContentLike,
  Product,
  ProductCollect,
  ProductSku,
  User,
} from '../../database/entities'
import { CatalogController } from './catalog.controller'
import { CatalogService } from './catalog.service'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Banner,
      Category,
      Product,
      ProductCollect,
      ProductSku,
      Content,
      Comment,
      ContentLike,
      ContentCollect,
      User,
    ]),
  ],
  controllers: [CatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}
