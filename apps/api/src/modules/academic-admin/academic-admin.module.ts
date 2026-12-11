import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AcademicAdminController } from './academic-admin.controller';
import { AcademicAdminService } from './academic-admin.service';
@Module({ imports: [AuthModule], controllers: [AcademicAdminController], providers: [AcademicAdminService] })
export class AcademicAdminModule {}
