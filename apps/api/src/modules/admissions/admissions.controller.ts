import { Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AdmissionsService } from './admissions.service';
import { CreateAdmissionApplicationDto, RejectAdmissionApplicationDto, ReviewAdmissionApplicationDto, UpdateAdmissionApplicationDto } from './admissions.dto';

@Controller('admissions')
@UseGuards(JwtAuthGuard)
export class AdmissionsController {
  constructor(private readonly admissions: AdmissionsService) {}
  private assertAdmin(role: string) { if (!['school_admin', 'super_admin'].includes(role)) throw new ForbiddenException('School administrator access required'); }
  private assertSchool(schoolId?: string): asserts schoolId is string { if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required'); }
  @Get() list(@CurrentUser() u: { schoolId?: string; role: string }, @Query('status') status?: string) { this.assertAdmin(u.role); this.assertSchool(u.schoolId); return this.admissions.list(u.schoolId, status); }
  @Post() create(@CurrentUser() u: { schoolId?: string; role: string }, @Body() d: CreateAdmissionApplicationDto) { this.assertAdmin(u.role); this.assertSchool(u.schoolId); return this.admissions.create(u.schoolId, d); }
  @Patch(':id') update(@CurrentUser() u: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() d: UpdateAdmissionApplicationDto) { this.assertAdmin(u.role); this.assertSchool(u.schoolId); return this.admissions.update(u.schoolId, id, d); }
  @Post(':id/approve') approve(@CurrentUser() u: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() d: ReviewAdmissionApplicationDto) { this.assertAdmin(u.role); this.assertSchool(u.schoolId); return this.admissions.approve(u.schoolId, id, d); }
  @Post(':id/reject') reject(@CurrentUser() u: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() d: RejectAdmissionApplicationDto) { this.assertAdmin(u.role); this.assertSchool(u.schoolId); return this.admissions.reject(u.schoolId, id, d); }
}
