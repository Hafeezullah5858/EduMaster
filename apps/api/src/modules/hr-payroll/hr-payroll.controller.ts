import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateEmployeeDto, CreateEmployeeLeaveDto, CreatePayrollRunDto, RecordEmployeeAttendanceDto, RecordPayrollPaymentDto, ReviewEmployeeLeaveDto, UpdateEmployeeDto } from './hr-payroll.dto';
import { HrPayrollService } from './hr-payroll.service';

@Controller('hr-payroll')
@UseGuards(JwtAuthGuard)
export class HrPayrollController {
  constructor(private readonly service: HrPayrollService) {}
  private assertAdmin(user: { schoolId?: string; role: string }): asserts user is { schoolId: string; role: string } {
    if (!user.schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required');
    if (!['school_admin','super_admin'].includes(user.role)) throw new ForbiddenException('School administrator access required');
  }
  @Get('employees') employees(@CurrentUser() u: {schoolId?:string;role:string}, @Query('includeInactive') inactive?:string) { this.assertAdmin(u); return this.service.listEmployees(u.schoolId,inactive==='true'); }
  @Post('employees') createEmployee(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Body() d:CreateEmployeeDto){this.assertAdmin(u);return this.service.createEmployee(u.schoolId,u.sub,d);}
  @Delete('employees/:id') deactivateEmployee(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string){this.assertAdmin(u);return this.service.deactivateEmployee(u.schoolId,id,u.sub);}
  @Patch('employees/:id') updateEmployee(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string,@Body() d:UpdateEmployeeDto){this.assertAdmin(u);return this.service.updateEmployee(u.schoolId,id,u.sub,d);}
  @Get('attendance') attendance(@CurrentUser() u:{schoolId?:string;role:string},@Query('from') from?:string,@Query('to') to?:string){this.assertAdmin(u);return this.service.listEmployeeAttendance(u.schoolId,from,to);}
  @Post('attendance') recordAttendance(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Body() d:RecordEmployeeAttendanceDto){this.assertAdmin(u);return this.service.recordEmployeeAttendance(u.schoolId,u.sub,d);}
  @Get('leaves') leaves(@CurrentUser() u:{schoolId?:string;role:string},@Query('status') status?:string){this.assertAdmin(u);return this.service.listEmployeeLeaves(u.schoolId,status);}
  @Post('leaves') createLeave(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Body() d:CreateEmployeeLeaveDto){this.assertAdmin(u);return this.service.createEmployeeLeave(u.schoolId,u.sub,d);}
  @Post('leaves/:id/review') reviewLeave(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string,@Body() d:ReviewEmployeeLeaveDto){this.assertAdmin(u);return this.service.reviewEmployeeLeave(u.schoolId,u.sub,id,d);}
  @Get('runs') runs(@CurrentUser() u:{schoolId?:string;role:string}){this.assertAdmin(u);return this.service.listPayrollRuns(u.schoolId);}
  @Post('runs') createRun(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Body() d:CreatePayrollRunDto){this.assertAdmin(u);return this.service.createPayrollRun(u.schoolId,u.sub,d);}
  @Post('runs/:id/finalize') finalize(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string){this.assertAdmin(u);return this.service.finalizePayrollRun(u.schoolId,id,u.sub);}
  @Post('runs/:id/items/:itemId/payment') payment(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string,@Param('itemId',new ParseUUIDPipe()) itemId:string,@Body() d:RecordPayrollPaymentDto){this.assertAdmin(u);return this.service.recordPayrollPayment(u.schoolId,id,itemId,u.sub,d);}
}
