import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SchoolReportsController } from './school-reports.controller';
import { SchoolReportsService } from './school-reports.service';
@Module({ imports: [AuthModule], controllers: [SchoolReportsController], providers: [SchoolReportsService] })
export class SchoolReportsModule {}
