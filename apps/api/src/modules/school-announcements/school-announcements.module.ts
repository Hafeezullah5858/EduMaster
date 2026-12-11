import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SchoolAnnouncementsController } from './school-announcements.controller';
import { SchoolAnnouncementsService } from './school-announcements.service';

@Module({
  imports: [AuthModule],
  controllers: [SchoolAnnouncementsController],
  providers: [SchoolAnnouncementsService],
  exports: [SchoolAnnouncementsService],
})
export class SchoolAnnouncementsModule {}
