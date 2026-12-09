import { Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SchoolAnnouncementsController } from './school-announcements.controller';
import { SchoolAnnouncementsService } from './school-announcements.service';
@Module({controllers:[SchoolAnnouncementsController],providers:[SchoolAnnouncementsService,PrismaService],exports:[SchoolAnnouncementsService]})
export class SchoolAnnouncementsModule {}
