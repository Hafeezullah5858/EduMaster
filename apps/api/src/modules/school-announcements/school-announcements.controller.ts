import { Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Delete, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateSchoolAnnouncementDto, UpdateSchoolAnnouncementDto } from './school-announcements.dto';
import { SchoolAnnouncementsService } from './school-announcements.service';
@Controller('school-announcements')
@UseGuards(JwtAuthGuard)
export class SchoolAnnouncementsController{
  constructor(private readonly service:SchoolAnnouncementsService){}
  private assertAdmin(u:{schoolId?:string;role:string}):asserts u is {schoolId:string;role:string}{if(!u.schoolId?.trim())throw new ForbiddenException('A school-scoped account is required');if(!['school_admin','super_admin'].includes(u.role))throw new ForbiddenException('School administrator access required');}
  @Get() list(@CurrentUser() u:{schoolId?:string;role:string},@Query('includeUnpublished') unpublished?:string){this.assertAdmin(u);return this.service.list(u.schoolId,unpublished==='true');}
  @Post() create(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Body() d:CreateSchoolAnnouncementDto){this.assertAdmin(u);return this.service.create(u.schoolId,u.sub,d);}
  @Delete(':id') remove(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string){this.assertAdmin(u);return this.service.remove(u.schoolId,u.sub,id);}
  @Patch(':id') update(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string,@Body() d:UpdateSchoolAnnouncementDto){this.assertAdmin(u);return this.service.update(u.schoolId,u.sub,id,d);}
}
