import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateTeacherDto, UpdateTeacherDto } from './teachers.dto';
import { TeachersService } from './teachers.service';

@Controller('teachers')
@UseGuards(JwtAuthGuard)
export class TeachersController {
  constructor(private readonly teachers: TeachersService) {}

  @Get() list(@CurrentUser() user: { schoolId?: string; role: string }, @Query('includeInactive') includeInactive?: string) {
    this.assertAdmin(user.role);
    this.assertSchoolContext(user.schoolId);
    if (includeInactive && !['true', 'false'].includes(includeInactive)) throw new ForbiddenException('Invalid includeInactive value');
    return this.teachers.list(user.schoolId, includeInactive === 'true');
  }
  @Post() create(@CurrentUser() user: { schoolId: string; role: string }, @Body() dto: CreateTeacherDto) {
    this.assertAdmin(user.role); this.assertSchoolContext(user.schoolId); return this.teachers.create(user.schoolId, dto);
  }
  @Put(':id') update(@CurrentUser() user: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateTeacherDto) {
    this.assertAdmin(user.role); this.assertSchoolContext(user.schoolId); return this.teachers.update(user.schoolId, id, dto);
  }
  @Delete(':id') deactivate(@CurrentUser() user: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) {
    this.assertAdmin(user.role); this.assertSchoolContext(user.schoolId); return this.teachers.deactivate(user.schoolId, id);
  }
  private assertSchoolContext(schoolId?: string): asserts schoolId is string {
    if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required');
  }
  private assertAdmin(role: string) {
    if (!['school_admin', 'super_admin'].includes(role)) throw new ForbiddenException('Only school administrators can manage teachers');
  }
}
