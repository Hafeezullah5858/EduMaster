import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AcademicAdminService } from './academic-admin.service';
import { AssignTeacherDto, CreateExamDto, CreateSubjectDto, CreateTimetableDto, SaveExamResultDto, UpdateExamDto, UpdateSubjectDto, UpdateTimetableDto, UpdateSchoolSettingsDto } from './academic-admin.dto';

@Controller('academic-admin')
@UseGuards(JwtAuthGuard)
export class AcademicAdminController {
  constructor(private readonly academic: AcademicAdminService) {}
  private assertAdmin(role: string) { if (!['school_admin', 'super_admin'].includes(role)) throw new ForbiddenException('School administrator access required'); }
  private assertSchoolContext(schoolId?: string): asserts schoolId is string { if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required'); }
  @Get('school-profile') schoolProfile(@CurrentUser() u: { schoolId?: string; role: string }) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.getSchoolProfile(u.schoolId); }
  @Patch('school-profile') updateSchoolProfile(@CurrentUser() u: { schoolId?: string; role: string; sub: string }, @Body() d: UpdateSchoolSettingsDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.updateSchoolProfile(u.schoolId, d, u.sub); }
  @Get('subjects') subjects(@CurrentUser() u: { schoolId?: string; role: string }) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.listSubjects(u.schoolId); }
  @Post('subjects') createSubject(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: CreateSubjectDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.createSubject(u.schoolId, d); }
  @Patch('subjects/:id') updateSubject(@CurrentUser() u: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() d: UpdateSubjectDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.updateSubject(u.schoolId, id, d); }
  @Delete('subjects/:id') deleteSubject(@CurrentUser() u: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.deleteSubject(u.schoolId, id); }
  @Post('teacher-assignments') assignTeacher(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: AssignTeacherDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.assignTeacher(u.schoolId, d); }
  @Post('timetable') createTimetable(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: CreateTimetableDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.createTimetable(u.schoolId, d); }
  @Patch('timetable/:id') updateTimetable(@CurrentUser() u: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() d: UpdateTimetableDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.updateTimetable(u.schoolId, id, d); }
  @Delete('timetable/:id') deleteTimetable(@CurrentUser() u: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.deleteTimetable(u.schoolId, id); }
  @Get('exams') exams(@CurrentUser() u: { schoolId?: string; role: string }) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.listExams(u.schoolId); }
  @Get('timetable') timetable(@CurrentUser() u: { schoolId?: string; role: string }, @Query('classId') classId?: string, @Query('dayOfWeek') dayOfWeek?: string) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.listTimetable(u.schoolId, classId, dayOfWeek); }
  @Patch('exams/:id') updateExam(@CurrentUser() u: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() d: UpdateExamDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.updateExam(u.schoolId, id, d); }
  @Delete('exams/:id') deleteExam(@CurrentUser() u: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.deleteExam(u.schoolId, id); }
  @Post('exams') createExam(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: CreateExamDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.createExam(u.schoolId, d); }
  @Post('results') saveResult(@CurrentUser() u: { schoolId: string; role: string }, @Body() d: SaveExamResultDto) { this.assertAdmin(u.role); this.assertSchoolContext(u.schoolId); return this.academic.saveResult(u.schoolId, d); }
}
