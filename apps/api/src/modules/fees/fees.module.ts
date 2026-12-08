import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../prisma/prisma.service';
import { FeesController } from './fees.controller';
import { FeesService } from './fees.service';
@Module({ imports: [AuthModule], controllers: [FeesController], providers: [FeesService, PrismaService] })
export class FeesModule {}
