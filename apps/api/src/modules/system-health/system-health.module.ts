import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OperationalAlertsModule } from '../operational-alerts/operational-alerts.module';
import { PrismaService } from '../../prisma/prisma.service';
import { SystemHealthController } from './system-health.controller';
import { SystemHealthService } from './system-health.service';
@Module({ imports: [AuthModule, OperationalAlertsModule], controllers: [SystemHealthController], providers: [SystemHealthService, PrismaService] })
export class SystemHealthModule {}
