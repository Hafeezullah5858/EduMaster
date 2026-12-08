import { BadRequestException, Body, Controller, Get, Post, Query, UseGuards, ForbiddenException } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { AttendanceService } from './attendance.service';
import { MarkAttendanceDto } from './attendance.dto';
@Controller('attendance')
@UseGuards(JwtAuthGuard)
export class AttendanceController {
 constructor(private attendance: AttendanceService) {}
 @Get() list(@CurrentUser() user: { schoolId?: string; role: string }, @Query('date') date?: string) {
  this.assertSchoolContext(user.schoolId);
  if (!['school_admin', 'super_admin'].includes(user.role)) throw new ForbiddenException('Only school administrators can view the full attendance register');
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00.000Z`)) || new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date) throw new BadRequestException('date query must be a valid calendar date (YYYY-MM-DD)');
  return this.attendance.list(user.schoolId, date);
 }
 @Post() mark(@CurrentUser() user: { schoolId?: string; role: string }, @Body() dto: MarkAttendanceDto) {
  this.assertSchoolContext(user.schoolId);
  if (!['school_admin','teacher','super_admin'].includes(user.role)) throw new ForbiddenException('Role cannot mark attendance');
  return this.attendance.mark(user.schoolId, dto);
 }
 private assertSchoolContext(schoolId?: string): asserts schoolId is string {
  if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required');
 }
}
