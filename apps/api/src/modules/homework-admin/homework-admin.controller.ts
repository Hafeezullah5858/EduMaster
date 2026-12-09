import { Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateAdminHomeworkDto, GradeAdminHomeworkDto, UpdateAdminHomeworkDto } from './homework-admin.dto';
import { HomeworkAdminService } from './homework-admin.service';
@Controller('homework-admin')
@UseGuards(JwtAuthGuard)
export class HomeworkAdminController {
  constructor(private readonly service:HomeworkAdminService){}
  private assertAdmin(u:{schoolId?:string;role:string}):asserts u is {schoolId:string;role:string}{if(!u.schoolId?.trim())throw new ForbiddenException('A school-scoped account is required');if(!['school_admin','super_admin'].includes(u.role))throw new ForbiddenException('School administrator access required');}
  @Get() list(@CurrentUser() u:{schoolId?:string;role:string},@Query('includeArchived') archived?:string){this.assertAdmin(u);return this.service.list(u.schoolId,archived==='true');}
  @Post() create(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Body() d:CreateAdminHomeworkDto){this.assertAdmin(u);return this.service.create(u.schoolId,u.sub,d);}
  @Patch(':id') update(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string,@Body() d:UpdateAdminHomeworkDto){this.assertAdmin(u);return this.service.update(u.schoolId,u.sub,id,d);}
  @Get(':id/submissions') submissions(@CurrentUser() u:{schoolId?:string;role:string},@Param('id',new ParseUUIDPipe()) id:string){this.assertAdmin(u);return this.service.submissions(u.schoolId,id);}
  @Post(':id/submissions/:submissionId/grade') grade(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string,@Param('submissionId',new ParseUUIDPipe()) submissionId:string,@Body() d:GradeAdminHomeworkDto){this.assertAdmin(u);return this.service.grade(u.schoolId,u.sub,id,submissionId,d);}
}
