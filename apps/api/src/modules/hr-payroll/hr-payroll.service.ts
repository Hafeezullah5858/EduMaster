import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEmployeeDto, CreateEmployeeLeaveDto, CreatePayrollRunDto, RecordEmployeeAttendanceDto, RecordPayrollPaymentDto, ReviewEmployeeLeaveDto, UpdateEmployeeDto } from './hr-payroll.dto';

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
  async deactivateEmployee(schoolId: string, id: string, actorUserId: string) {
    const employee = await this.prisma.employee.findFirst({ where: { id, schoolId }, select: { id: true, isActive: true } });
    if (!employee) throw new NotFoundException('Employee not found in this school');
    if (!employee.isActive) return employee;
    const updated = await this.prisma.employee.update({ where: { id }, data: { isActive: false } });
    await this.prisma.platformAuditLog.create({ data: { actorUserId, action: 'hr.employee.deactivated', entityType: 'employee', entityId: id, metadata: { schoolId } } });
    return updated;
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

  listEmployeeAttendance(schoolId:string, from?:string, to?:string) {
    const where:any={schoolId};
    if(from||to){where.attendanceDate={};if(from){const d=new Date(from);if(Number.isNaN(d.getTime()))throw new BadRequestException('Invalid from date');where.attendanceDate.gte=d;}if(to){const d=new Date(to);if(Number.isNaN(d.getTime()))throw new BadRequestException('Invalid to date');where.attendanceDate.lte=d;}if(from&&to&&where.attendanceDate.gte>where.attendanceDate.lte)throw new BadRequestException('From date must be on or before to date');}
    return this.prisma.employeeAttendance.findMany({where,orderBy:[{attendanceDate:'desc'},{employee:{employeeNo:'asc'}}],include:{employee:{select:{id:true,employeeNo:true,firstName:true,lastName:true,department:true}}},take:1000});
  }
  async recordEmployeeAttendance(schoolId:string,actorUserId:string,dto:RecordEmployeeAttendanceDto) {
    const employee=await this.prisma.employee.findFirst({where:{id:dto.employeeId,schoolId,isActive:true},select:{id:true}});
    if(!employee)throw new NotFoundException('Active employee not found in this school');
    const attendanceDate=new Date(dto.attendanceDate);
    if(Number.isNaN(attendanceDate.getTime()))throw new BadRequestException('Invalid attendance date');
    const checkInAt=dto.checkInAt?new Date(dto.checkInAt):null;const checkOutAt=dto.checkOutAt?new Date(dto.checkOutAt):null;
    if(checkInAt&&Number.isNaN(checkInAt.getTime())||checkOutAt&&Number.isNaN(checkOutAt.getTime()))throw new BadRequestException('Invalid check-in or check-out time');
    if(checkInAt&&checkOutAt&&checkOutAt<checkInAt)throw new BadRequestException('Check-out cannot be earlier than check-in');
    const record=await this.prisma.employeeAttendance.upsert({where:{employeeId_attendanceDate:{employeeId:employee.id,attendanceDate}},create:{schoolId,employeeId:employee.id,attendanceDate,status:dto.status,checkInAt,checkOutAt,notes:dto.notes?.trim()||null,recordedByUserId:actorUserId},update:{status:dto.status,checkInAt,checkOutAt,notes:dto.notes?.trim()||null,recordedByUserId:actorUserId},include:{employee:{select:{employeeNo:true,firstName:true,lastName:true}}}});
    await this.prisma.platformAuditLog.create({data:{actorUserId,action:'hr.employee.attendance.recorded',entityType:'employee_attendance',entityId:record.id,metadata:{schoolId,employeeId:employee.id,attendanceDate:dto.attendanceDate,status:dto.status}}});
    return record;
  }
  listEmployeeLeaves(schoolId:string,status?:string) {
    if(status&&!['PENDING','APPROVED','REJECTED'].includes(status))throw new BadRequestException('Invalid leave status');
    return this.prisma.employeeLeaveRequest.findMany({where:{schoolId,...(status?{status}:{})},orderBy:[{startsOn:'desc'},{createdAt:'desc'}],include:{employee:{select:{id:true,employeeNo:true,firstName:true,lastName:true,department:true}}},take:500});
  }
  async createEmployeeLeave(schoolId:string,actorUserId:string,dto:CreateEmployeeLeaveDto) {
    const startsOn=new Date(dto.startsOn);const endsOn=new Date(dto.endsOn);
    if(Number.isNaN(startsOn.getTime())||Number.isNaN(endsOn.getTime())||endsOn<startsOn)throw new BadRequestException('Leave end date must be on or after its start date');
    const employee=await this.prisma.employee.findFirst({where:{id:dto.employeeId,schoolId,isActive:true},select:{id:true}});
    if(!employee)throw new NotFoundException('Active employee not found in this school');
    try{return await this.prisma.$transaction(async tx=>{
      const overlap=await tx.employeeLeaveRequest.findFirst({where:{schoolId,employeeId:employee.id,status:{in:['PENDING','APPROVED']},startsOn:{lte:endsOn},endsOn:{gte:startsOn}},select:{id:true}});
      if(overlap)throw new ConflictException('This employee already has a pending or approved leave request for overlapping dates');
      const leave=await tx.employeeLeaveRequest.create({data:{schoolId,employeeId:employee.id,leaveType:dto.leaveType,startsOn,endsOn,reason:dto.reason.trim()}});
      await tx.platformAuditLog.create({data:{actorUserId,action:'hr.employee.leave.created',entityType:'employee_leave_request',entityId:leave.id,metadata:{schoolId,employeeId:employee.id,startsOn:dto.startsOn,endsOn:dto.endsOn,leaveType:dto.leaveType}}});
      return leave;
    },{isolationLevel:'Serializable'});}catch(e:any){if(e?.code==='P2034')throw new ConflictException('Leave data changed concurrently; refresh and retry');throw e;}
  }
  async reviewEmployeeLeave(schoolId:string,actorUserId:string,leaveId:string,dto:ReviewEmployeeLeaveDto) {
    try { return await this.prisma.$transaction(async tx=>{
      const leave=await tx.employeeLeaveRequest.findFirst({where:{id:leaveId,schoolId},select:{id:true,employeeId:true,startsOn:true,endsOn:true,status:true}});
      if(!leave)throw new NotFoundException('Leave request not found in this school');
      if(leave.status!=='PENDING')throw new ConflictException('Only pending leave requests can be reviewed');
      if(dto.status==='APPROVED'){
        const overlap=await tx.employeeLeaveRequest.findFirst({where:{schoolId,employeeId:leave.employeeId,id:{not:leaveId},status:'APPROVED',startsOn:{lte:leave.endsOn},endsOn:{gte:leave.startsOn}},select:{id:true}});
        if(overlap)throw new ConflictException('Another approved leave overlaps these dates');
      }
      const changed=await tx.employeeLeaveRequest.updateMany({where:{id:leaveId,schoolId,status:'PENDING'},data:{status:dto.status,reviewNote:dto.reviewNote?.trim()||null,reviewedByUserId:actorUserId,reviewedAt:new Date()}});
      if(!changed.count)throw new ConflictException('Leave request was reviewed by another administrator');
      const updated=await tx.employeeLeaveRequest.findUniqueOrThrow({where:{id:leaveId},include:{employee:{select:{employeeNo:true,firstName:true,lastName:true}}}});
      await tx.platformAuditLog.create({data:{actorUserId,action:'hr.employee.leave.reviewed',entityType:'employee_leave_request',entityId:leaveId,metadata:{schoolId,status:dto.status,reviewNote:dto.reviewNote?.trim()||null}}});
      return updated;
    },{isolationLevel:'Serializable'}); } catch(e:any) { if(e?.code==='P2034') throw new ConflictException('Leave data changed concurrently; refresh and retry'); throw e; }
  }
}
