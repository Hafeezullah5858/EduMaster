import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { HomeworkAdminController } from './homework-admin.controller';
import { HomeworkAdminService } from './homework-admin.service';
@Module({ imports: [AuthModule], controllers: [HomeworkAdminController], providers: [HomeworkAdminService] })
export class HomeworkAdminModule {}
