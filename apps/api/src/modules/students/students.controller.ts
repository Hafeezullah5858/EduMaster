import { Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Post, Put, Delete, UseGuards } from '@nestjs/common';
import { StudentsService } from './students.service';
import { CreateStudentDto, UpdateStudentDto } from './students.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';

@Controller('students')
@UseGuards(JwtAuthGuard)
export class StudentsController {
  constructor(private students: StudentsService) {}

  @Get()
  list(@CurrentUser() user: { schoolId?: string; role: string }) {
    this.assertSchoolContext(user.schoolId);
    this.assertAdminRole(user.role);
    return this.students.list(user.schoolId);
  }

  @Post()
  create(@CurrentUser() user: { schoolId?: string; role: string }, @Body() dto: CreateStudentDto) {
    this.assertSchoolContext(user.schoolId);
    this.assertAdminRole(user.role);
    return this.students.create(user.schoolId, dto);
  }

  @Put(':id')
  update(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateStudentDto) {
    this.assertSchoolContext(user.schoolId);
    this.assertAdminRole(user.role);
    return this.students.update(user.schoolId, id, dto);
  }

  @Delete(':id')
  deactivate(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) {
    this.assertSchoolContext(user.schoolId);
    this.assertAdminRole(user.role);
    return this.students.deactivate(user.schoolId, id);
  }

  @Get(':id')
  get(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) {
    this.assertSchoolContext(user.schoolId);
    this.assertAdminRole(user.role);
    return this.students.get(user.schoolId, id);
  }

  private assertSchoolContext(schoolId?: string): asserts schoolId is string {
    if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required');
  }

  private assertAdminRole(role: string) {
    if (!['school_admin', 'super_admin'].includes(role)) throw new ForbiddenException('Only school administrators can manage student records');
  }
}
