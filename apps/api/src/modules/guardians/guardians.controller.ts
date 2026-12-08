import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateGuardianDto, LinkGuardianStudentDto, UpdateGuardianDto } from './guardians.dto';
import { GuardiansService } from './guardians.service';

@Controller('guardians')
@UseGuards(JwtAuthGuard)
export class GuardiansController {
  constructor(private readonly guardians: GuardiansService) {}

  @Get() list(@CurrentUser() user: { schoolId?: string; role: string }, @Query('includeInactive') includeInactive?: string) {
    this.assertAdmin(user.role);
    this.assertSchoolContext(user.schoolId);
    if (includeInactive && !['true', 'false'].includes(includeInactive)) throw new ForbiddenException('Invalid includeInactive value');
    return this.guardians.list(user.schoolId, includeInactive === 'true');
  }
  @Post() create(@CurrentUser() user: { schoolId: string; role: string }, @Body() dto: CreateGuardianDto) {
    this.assertAdmin(user.role); this.assertSchoolContext(user.schoolId); return this.guardians.create(user.schoolId, dto);
  }
  @Put(':id') update(@CurrentUser() user: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateGuardianDto) {
    this.assertAdmin(user.role); this.assertSchoolContext(user.schoolId); return this.guardians.update(user.schoolId, id, dto);
  }
  @Delete(':id') deactivate(@CurrentUser() user: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) {
    this.assertAdmin(user.role); this.assertSchoolContext(user.schoolId); return this.guardians.deactivate(user.schoolId, id);
  }
  @Post(':id/reactivate') reactivate(@CurrentUser() user: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) {
    this.assertAdmin(user.role); this.assertSchoolContext(user.schoolId); return this.guardians.reactivate(user.schoolId, id);
  }
  @Post(':id/students') linkStudent(@CurrentUser() user: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: LinkGuardianStudentDto) {
    this.assertAdmin(user.role); this.assertSchoolContext(user.schoolId); return this.guardians.linkStudent(user.schoolId, id, dto);
  }
  @Delete(':id/students/:studentId') unlinkStudent(@CurrentUser() user: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Param('studentId', new ParseUUIDPipe()) studentId: string) {
    this.assertAdmin(user.role); this.assertSchoolContext(user.schoolId); return this.guardians.unlinkStudent(user.schoolId, id, studentId);
  }
  private assertSchoolContext(schoolId?: string): asserts schoolId is string {
    if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required');
  }
  private assertAdmin(role: string) {
    if (!['school_admin', 'super_admin'].includes(role)) throw new ForbiddenException('Only school administrators can manage guardians');
  }
}
