import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Experiment } from '../../database/entities'
import { ExperimentsController } from './experiments.controller'

@Module({
  imports: [TypeOrmModule.forFeature([Experiment])],
  controllers: [ExperimentsController],
})
export class ExperimentsModule {}
