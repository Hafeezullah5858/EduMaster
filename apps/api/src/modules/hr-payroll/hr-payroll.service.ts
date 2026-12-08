import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEmployeeDto, CreatePayrollRunDto, RecordPayrollPaymentDto, UpdateEmployeeDto } from './hr-payroll.dto';

@Injectable()
export class HrPayrollService {
  constructor(private readonly prisma: PrismaService) {}
  listEmployees(schoolId: string, includeInactive = false) {
    return this.prisma.employee.findMany({ where: { schoolId, ...(includeInactive ? {} : { isActive: true }) }, orderBy: [{ department: 'asc' }, { firstName: 'asc' }], take: 500 });
  }
  async createEmployee(schoolId: string, actorUserId: string, dto: CreateEmployeeDto) {
    try {
      const employee = await this.prisma.employee.create({ data: { schoolId, employeeNo: dto.employeeNo.trim(), firstName: dto.firstName.trim(), lastName: dto.lastName?.trim() || null, department: dto.department?.trim() || null, designation: dto.designation?.trim() || null, employmentType: dto.employmentType ?? 'PERMANENT', phone: dto.phone?.trim() || null, email: dto.email?.trim().toLowerCase() || null, dateOfJoining: dto.dateOfJoining ? new Date(dto.dateOfJoining) : null, baseSalary: new Prisma.Decimal(dto.baseSalary) } });
      await this.prisma.platformAuditLog.create({ data: { actorUserId, action: 'hr.employee.created', entityType: 'employee', entityId: employee.id, metadata: { schoolId, employeeNo: employee.employeeNo } } });
      return employee;
    } catch (e: any) { if (e?.code === 'P2002') throw new ConflictException('Employee number already exists in this school'); throw e; }
  }
  async updateEmployee(schoolId: string, id: string, actorUserId: string, dto: UpdateEmployeeDto) {
    const before = await this.prisma.employee.findFirst({ where: { id, schoolId }, select: { id: true } });
    if (!before) throw new NotFoundException('Employee not found in this school');
    const employee = await this.prisma.employee.update({ where: { id }, data: { firstName: dto.firstName?.trim(), lastName: dto.lastName?.trim(), department: dto.department?.trim(), designation: dto.designation?.trim(), employmentType: dto.employmentType, phone: dto.phone?.trim(), email: dto.email?.trim().toLowerCase(), dateOfJoining: dto.dateOfJoining ? new Date(dto.dateOfJoining) : undefined, baseSalary: dto.baseSalary === undefined ? undefined : new Prisma.Decimal(dto.baseSalary), isActive: dto.isActive } });
    await this.prisma.platformAuditLog.create({ data: { actorUserId, action: 'hr.employee.updated', entityType: 'employee', entityId: id, metadata: { schoolId, isActive: employee.isActive } } });
    return employee;
  }
  async createPayrollRun(schoolId: string, actorUserId: string, dto: CreatePayrollRunDto) {
    const start = new Date(dto.periodStart); const end = new Date(dto.periodEnd);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) throw new BadRequestException('Payroll period end must be on or after period start');
    if (new Set(dto.items.map(x => x.employeeId)).size !== dto.items.length) throw new BadRequestException('An employee can appear only once in a payroll run');
    for (const item of dto.items) if ((item.allowances ?? 0) + item.basicSalary < (item.deductions ?? 0)) throw new BadRequestException('Deductions cannot exceed gross salary');
    const employeeIds = dto.items.map(x => x.employeeId);
    try {
      return await this.prisma.$transaction(async tx => {
        const employees = await tx.employee.findMany({ where: { schoolId, id: { in: employeeIds }, isActive: true }, select: { id: true } });
        if (employees.length !== employeeIds.length) throw new NotFoundException('One or more employees are inactive or do not belong to this school');
        const items = dto.items.map(x => { const basic = Math.round(x.basicSalary * 100); const allowance = Math.round((x.allowances ?? 0) * 100); const deduction = Math.round((x.deductions ?? 0) * 100); return { schoolId, employeeId: x.employeeId, basicSalary: new Prisma.Decimal(basic).div(100), allowances: new Prisma.Decimal(allowance).div(100), deductions: new Prisma.Decimal(deduction).div(100), netSalary: new Prisma.Decimal(basic + allowance - deduction).div(100) }; });
        const grossCents = dto.items.reduce((sum,x) => sum + Math.round((x.basicSalary + (x.allowances ?? 0))*100),0);
        const deductionsCents = dto.items.reduce((sum,x) => sum + Math.round((x.deductions ?? 0)*100),0);
        const netCents = grossCents - deductionsCents;
        const run = await tx.payrollRun.create({ data: { schoolId, periodStart: start, periodEnd: end, createdByUserId: actorUserId, totalGross: new Prisma.Decimal(grossCents).div(100), totalDeductions: new Prisma.Decimal(deductionsCents).div(100), totalNet: new Prisma.Decimal(netCents).div(100), items: { create: items } }, include: { items: { include: { employee: { select: { employeeNo: true, firstName: true, lastName: true, department: true } } } } } });
        await tx.platformAuditLog.create({ data: { actorUserId, action: 'payroll.run.created', entityType: 'payroll_run', entityId: run.id, metadata: { schoolId, periodStart: start.toISOString(), periodEnd: end.toISOString(), employees: items.length, totalNet: run.totalNet.toString() } } });
        return run;
      }, { isolationLevel: 'Serializable' });
    } catch (e: any) { if (e?.code === 'P2002') throw new ConflictException('A payroll run already exists for this period'); if (e?.code === 'P2034') throw new ConflictException('Payroll data changed concurrently; please retry'); throw e; }
  }
  listPayrollRuns(schoolId: string) {
    return this.prisma.payrollRun.findMany({ where: { schoolId }, orderBy: { periodStart: 'desc' }, include: { _count: { select: { items: true } }, items: { select: { id: true, netSalary: true, paidAt: true } } }, take: 120 });
  }
  async finalizePayrollRun(schoolId: string, runId: string, actorUserId: string) {
    return this.prisma.$transaction(async tx => {
      const run = await tx.payrollRun.findFirst({ where: { id: runId, schoolId }, select: { id: true, status: true } });
      if (!run) throw new NotFoundException('Payroll run not found in this school');
      if (run.status !== 'DRAFT') throw new ConflictException('Only draft payroll runs can be finalized');
      const changed = await tx.payrollRun.updateMany({ where: { id: runId, schoolId, status: 'DRAFT' }, data: { status: 'FINALIZED', finalizedAt: new Date() } });
      if (!changed.count) throw new ConflictException('Payroll run was finalized by another request; refresh the payroll list');
      const updated = await tx.payrollRun.findUniqueOrThrow({ where: { id: runId } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'payroll.run.finalized', entityType: 'payroll_run', entityId: runId, metadata: { schoolId } } });
      return updated;
    });
  }
  async recordPayrollPayment(schoolId: string, runId: string, itemId: string, actorUserId: string, dto: RecordPayrollPaymentDto) {
    const paidAt = new Date(dto.paidAt);
    if (Number.isNaN(paidAt.getTime())) throw new BadRequestException('Invalid payment date');
    return this.prisma.$transaction(async tx => {
      const run = await tx.payrollRun.findFirst({ where: { id: runId, schoolId, status: 'FINALIZED' }, select: { id: true } });
      if (!run) throw new NotFoundException('Finalized payroll run not found in this school');
      const item = await tx.payrollItem.findFirst({ where: { id: itemId, runId, schoolId }, select: { id: true, paidAt: true, netSalary: true } });
      if (!item) throw new NotFoundException('Payroll item not found in this run');
      if (item.paidAt) throw new ConflictException('This payroll item has already been paid');
      const changed = await tx.payrollItem.updateMany({ where: { id: itemId, runId, schoolId, paidAt: null }, data: { paidAt, paymentMethod: dto.paymentMethod, paymentReference: dto.paymentReference?.trim() || null } });
      if (!changed.count) throw new ConflictException('This payroll item was paid by another request; refresh the payroll run');
      const updated = await tx.payrollItem.findUniqueOrThrow({ where: { id: itemId } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'payroll.payment.recorded', entityType: 'payroll_item', entityId: itemId, metadata: { schoolId, runId, amount: item.netSalary.toString(), paymentMethod: dto.paymentMethod } } });
      return updated;
    });
  }
}
