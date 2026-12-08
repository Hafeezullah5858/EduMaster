import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../prisma/prisma.service';
import { SuperAdminController } from './super-admin.controller';
import { SuperAdminService } from './super-admin.service';
import { ModulePolicyController } from './module-policy.controller';
import { SupportController } from './support.controller';
import { PlatformConfigController } from './platform-config.controller';

@Module({ imports: [AuthModule], controllers: [SuperAdminController, ModulePolicyController, SupportController, PlatformConfigController], providers: [SuperAdminService, PrismaService] })
export class SuperAdminModule {}
