import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SchoolAnnouncementsModule } from '../school-announcements/school-announcements.module';

@Module({ imports: [AuthModule, SchoolAnnouncementsModule], controllers: [PortalController], providers: [PortalService, PortalAuthGuard, PrismaService] })
export class PortalModule {}
