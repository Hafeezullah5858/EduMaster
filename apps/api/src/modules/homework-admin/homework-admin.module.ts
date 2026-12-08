import { Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { HomeworkAdminController } from './homework-admin.controller';
import { HomeworkAdminService } from './homework-admin.service';
@Module({controllers:[HomeworkAdminController],providers:[HomeworkAdminService,PrismaService]})
export class HomeworkAdminModule {}
