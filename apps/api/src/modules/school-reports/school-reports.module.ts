import { Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SchoolReportsController } from './school-reports.controller';
import { SchoolReportsService } from './school-reports.service';
@Module({controllers:[SchoolReportsController],providers:[SchoolReportsService,PrismaService]})
export class SchoolReportsModule {}
