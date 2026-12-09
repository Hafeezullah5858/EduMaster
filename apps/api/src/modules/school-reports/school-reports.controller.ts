import { Controller, ForbiddenException, Get, Header, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SchoolReportsService } from './school-reports.service';
@Controller('school-reports')
@UseGuards(JwtAuthGuard)
export class SchoolReportsController {
  constructor(private readonly reports:SchoolReportsService){}
  private assertAdmin(u:{schoolId?:string;role:string}):asserts u is {schoolId:string;role:string}{if(!u.schoolId?.trim())throw new ForbiddenException('A school-scoped account is required');if(!['school_admin','super_admin'].includes(u.role))throw new ForbiddenException('School administrator access required');}
  @Get('students/:studentId/report-card') reportCard(@CurrentUser() u:{schoolId?:string;role:string},@Param('studentId',new ParseUUIDPipe()) id:string,@Query('from') from?:string,@Query('to') to?:string){this.assertAdmin(u);return this.reports.studentReportCard(u.schoolId,id,from,to);}
  @Get('exams/:examId/results') classExamResults(@CurrentUser() u:{schoolId?:string;role:string},@Param('examId',new ParseUUIDPipe()) id:string){this.assertAdmin(u);return this.reports.classExamResults(u.schoolId,id);}
  @Get('exams/:examId/results.csv')
  @Header('Content-Type','text/csv; charset=utf-8')
  @Header('Content-Disposition','attachment; filename=edumaster-exam-results.csv')
  exportExamResults(@CurrentUser() u:{schoolId?:string;role:string},@Param('examId',new ParseUUIDPipe()) id:string){this.assertAdmin(u);return this.reports.exportClassExamCsv(u.schoolId,id);}
}
