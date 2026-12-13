import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateFeeInvoiceDto, RecordFeePaymentDto, UpdateFeeInvoiceDto } from './fees.dto';
import { FeesService } from './fees.service';

@Controller('fees')
@UseGuards(JwtAuthGuard)
export class FeesController {
  constructor(private fees: FeesService) {}
  @Get('invoices') list(@CurrentUser() user: { schoolId?: string; role: string }, @Query('status') status?: string) {
    this.assertSchoolContext(user.schoolId);
    this.assertFinanceRole(user.role);
    if (status && !['unpaid', 'partial', 'paid', 'overdue'].includes(status)) throw new BadRequestException('Invalid invoice status filter');
    return this.fees.list(user.schoolId, status);
  }
  @Post('invoices') create(@CurrentUser() user: { schoolId?: string; role: string }, @Body() dto: CreateFeeInvoiceDto) {
    this.assertSchoolContext(user.schoolId);
    this.assertFinanceRole(user.role);
    return this.fees.create(user.schoolId, dto);
  }
  @Patch('invoices/:id')
  update(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateFeeInvoiceDto) {
    this.assertSchoolContext(user.schoolId);
    this.assertFinanceRole(user.role);
    return this.fees.update(user.schoolId, id, dto);
  }
  @Patch('invoices/:id/cancel')
  cancel(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) {
    this.assertSchoolContext(user.schoolId);
    this.assertFinanceRole(user.role);
    return this.fees.cancel(user.schoolId, id);
  }
  @Get('invoices/:id/receipt') receipt(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) {
    this.assertSchoolContext(user.schoolId);
    this.assertFinanceRole(user.role);
    return this.fees.receipt(user.schoolId, id);
  }
  @Post('invoices/:id/payments') payment(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id') id: string, @Body() dto: RecordFeePaymentDto) {
    this.assertSchoolContext(user.schoolId);
    this.assertFinanceRole(user.role);
    return this.fees.recordPayment(user.schoolId, id, dto);
  }
  private assertSchoolContext(schoolId?: string): asserts schoolId is string {
    if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required');
  }
  private assertFinanceRole(role: string) {
    if (!['school_admin', 'accountant', 'super_admin'].includes(role)) throw new ForbiddenException('Role cannot manage school fees');
  }
}
