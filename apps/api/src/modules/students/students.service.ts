import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateStudentDto, UpdateStudentDto } from './students.dto';
@Injectable()
export class StudentsService {
 constructor(private prisma: PrismaService) {}
 list(schoolId: string) { return this.prisma.student.findMany({ where: { schoolId, isActive: true }, orderBy: { createdAt: 'desc' } }); }
 async create(schoolId: string, dto: CreateStudentDto) {
  if (!dto.admissionNo.trim() || !dto.firstName.trim()) throw new BadRequestException('Admission number and first name are required');
  if (dto.classId) {
   const cls = await this.prisma.schoolClass.findFirst({ where: { id: dto.classId, schoolId } });
   if (!cls) throw new NotFoundException('Class not found in this school');
  }
  try {
   return await this.prisma.student.create({ data: { ...dto, admissionNo: dto.admissionNo.trim(), firstName: dto.firstName.trim(), lastName: dto.lastName?.trim() || null, guardianName: dto.guardianName?.trim() || null, guardianPhone: dto.guardianPhone?.trim() || null, schoolId } });
  } catch (error: any) {
   if (error?.code === 'P2002') throw new ConflictException('Admission number already exists in this school');
   throw error;
  }
 }
 async update(schoolId: string, id: string, dto: UpdateStudentDto) {
  await this.get(schoolId, id);
  if ((dto.admissionNo !== undefined && !dto.admissionNo.trim()) || (dto.firstName !== undefined && !dto.firstName.trim())) throw new BadRequestException('Admission number and first name cannot be blank');
  if (dto.classId) {
   const cls = await this.prisma.schoolClass.findFirst({ where: { id: dto.classId, schoolId } });
   if (!cls) throw new NotFoundException('Class not found in this school');
  }
  const data = { ...dto, ...(dto.admissionNo !== undefined ? { admissionNo: dto.admissionNo.trim() } : {}), ...(dto.firstName !== undefined ? { firstName: dto.firstName.trim() } : {}), ...(dto.lastName !== undefined ? { lastName: dto.lastName?.trim() || null } : {}), ...(dto.guardianName !== undefined ? { guardianName: dto.guardianName?.trim() || null } : {}), ...(dto.guardianPhone !== undefined ? { guardianPhone: dto.guardianPhone?.trim() || null } : {}) };
  try { return await this.prisma.student.update({ where: { id }, data }); }
  catch (error: any) {
   if (error?.code === 'P2002') throw new ConflictException('Admission number already exists in this school');
   throw error;
  }
 }
 async deactivate(schoolId: string, id: string) {
  await this.get(schoolId, id);
  // Soft deactivation preserves attendance, invoices, results and audit history.
  return this.prisma.student.update({ where: { id }, data: { isActive: false } });
 }
 async get(schoolId: string, id: string) {
  const student = await this.prisma.student.findFirst({ where: { id, schoolId } });
  if (!student) throw new NotFoundException('Student not found');
  return student;
 }
}
