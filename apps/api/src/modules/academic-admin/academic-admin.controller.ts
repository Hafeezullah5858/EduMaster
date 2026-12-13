import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AcademicAdminService } from './academic-admin.service';
import { AssignTeacherDto, CreateExamDto, CreateSubjectDto, CreateTimetableDto, SaveExamResultDto, UpdateSubjectDto } from './academic-admin.dto';

@Controller('academic-admin')
@UseGuards(JwtAuthGuard)
export class AcademicAdminController {
  constructor(private readonly academic: AcademicAdminService) {}
  private assertAdmin(role: string) { if (!['school_admin', 'super_admin'].includes(role)) throw new ForbiddenException('School administrator access required'); }
  private assertSchoolContext(schoolId?: string): asserts schoolId is string { if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required'); }
  @Get('subjects') subjects(@CurrentUser() u: { schoolId?: string; role: string }) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.listSubjects(u.schoolId); }
  @Post('subjects') createSubject(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: CreateSubjectDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.createSubject(u.schoolId, d); }
  @Patch('subjects/:id') updateSubject(@CurrentUser() u: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() d: UpdateSubjectDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.updateSubject(u.schoolId, id, d); }
  @Delete('subjects/:id') deleteSubject(@CurrentUser() u: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.deleteSubject(u.schoolId, id); }
  @Post('teacher-assignments') assignTeacher(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: AssignTeacherDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.assignTeacher(u.schoolId, d); }
  @Post('timetable') createTimetable(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: CreateTimetableDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.createTimetable(u.schoolId, d); }
  @Get('exams') exams(@CurrentUser() u: { schoolId?: string; role: string }) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.listExams(u.schoolId); }
  @Get('timetable') timetable(@CurrentUser() u: { schoolId?: string; role: string }, @Query('classId') classId?: string, @Query('dayOfWeek') dayOfWeek?: string) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.listTimetable(u.schoolId, classId, dayOfWeek); }
  @Post('exams') createExam(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: CreateExamDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.createExam(u.schoolId, d); }
  @Post('results') saveResult(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: SaveExamResultDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.saveResult(u.schoolId, d); }
}
