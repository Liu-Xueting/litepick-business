import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AppController } from './app.controller'
import { ALL_ENTITIES } from './database/entities'
import { ensureDatabase } from './database/ensure-database'
import { AuthModule } from './modules/auth/auth.module'
import { RiskModule } from './modules/risk/risk.module'
import { ExperimentsModule } from './modules/experiments/experiments.module'
import { CatalogModule } from './modules/catalog/catalog.module'
import { CartModule } from './modules/cart/cart.module'
import { CouponsModule } from './modules/coupons/coupons.module'
import { OrdersModule } from './modules/orders/orders.module'
import { AdminModule } from './modules/admin/admin.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const host = config.get<string>('DB_HOST', '127.0.0.1')
        const port = Number(config.get<string>('DB_PORT', '3306'))
        const username = config.get<string>('DB_USER', 'root')
        const password = config.get<string>('DB_PASSWORD', '')
        const database = config.get<string>('DB_NAME', 'litepick')
        await ensureDatabase({ host, port, username, password, database })
        return {
          type: 'mysql' as const,
          host,
          port,
          username,
          password,
          database,
          entities: ALL_ENTITIES,
          synchronize: true,
          charset: 'utf8mb4',
          timezone: '+08:00',
          logging: false,
        }
      },
    }),
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'litepick-demo-secret'),
        signOptions: { expiresIn: '7d' },
      }),
    }),
    RiskModule,
    AuthModule,
    ExperimentsModule,
    CatalogModule,
    CartModule,
    CouponsModule,
    OrdersModule,
    AdminModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
