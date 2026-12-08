import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';
import { PrismaService } from '../../prisma/prisma.service';

@Module({ imports: [AuthModule], controllers: [PortalController], providers: [PortalService, PortalAuthGuard, PrismaService] })
export class PortalModule {}
