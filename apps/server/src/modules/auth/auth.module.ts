import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Address, Attribution, User } from '../../database/entities'
import { AuthController } from './auth.controller'

@Module({
  imports: [TypeOrmModule.forFeature([User, Address, Attribution])],
  controllers: [AuthController],
})
export class AuthModule {}
