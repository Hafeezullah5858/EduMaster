import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../prisma/prisma.service';
import { OperationalAlertsController } from './operational-alerts.controller';
import { OperationalAlertsService } from './operational-alerts.service';
@Module({ imports: [AuthModule], controllers: [OperationalAlertsController], providers: [OperationalAlertsService, PrismaService], exports: [OperationalAlertsService] })
export class OperationalAlertsModule {}
