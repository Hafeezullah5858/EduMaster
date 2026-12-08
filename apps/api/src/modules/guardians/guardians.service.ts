import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateGuardianDto, LinkGuardianStudentDto, UpdateGuardianDto } from './guardians.dto';

@Injectable()
export class GuardiansService {
  constructor(private readonly prisma: PrismaService) {}

  list(schoolId: string, includeInactive = false) {
    return this.prisma.guardian.findMany({
      where: { schoolId, ...(includeInactive ? {} : { isActive: true }) },
      include: { students: { include: { student: { select: { id: true, admissionNo: true, firstName: true, lastName: true, isActive: true } } } } },
      orderBy: { fullName: 'asc' }, take: 500,
    });
  }

  async create(schoolId: string, dto: CreateGuardianDto) {
    if (!dto.guardianCode.trim() || !dto.fullName.trim()) throw new BadRequestException('Guardian code and full name are required');
    try {
      return await this.prisma.guardian.create({ data: {
        schoolId, guardianCode: dto.guardianCode.trim(), fullName: dto.fullName.trim(),
        phone: dto.phone?.trim() || null, email: dto.email?.trim().toLowerCase() || null,
      } });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('Guardian code already exists in this school');
      throw error;
    }
  }

  async update(schoolId: string, id: string, dto: UpdateGuardianDto) {
    await this.get(schoolId, id);
    if ((dto.guardianCode !== undefined && !dto.guardianCode.trim()) || (dto.fullName !== undefined && !dto.fullName.trim())) {
      throw new BadRequestException('Guardian code and full name cannot be blank');
    }
    try {
      return await this.prisma.guardian.update({ where: { id }, data: {
        ...(dto.guardianCode !== undefined ? { guardianCode: dto.guardianCode.trim() } : {}),
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
        ...(dto.email !== undefined ? { email: dto.email.trim().toLowerCase() || null } : {}),
      } });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('Guardian code already exists in this school');
      throw error;
    }
  }

  async deactivate(schoolId: string, id: string) {
    await this.get(schoolId, id);
    // Keep guardian/student relationships and portal history for audit and historical records.
    return this.prisma.guardian.update({ where: { id }, data: { isActive: false } });
  }

  async reactivate(schoolId: string, id: string) {
    await this.get(schoolId, id);
    return this.prisma.guardian.update({ where: { id }, data: { isActive: true } });
  }

  async linkStudent(schoolId: string, guardianId: string, dto: LinkGuardianStudentDto) {
    const guardian = await this.get(schoolId, guardianId);
    if (!guardian.isActive) throw new BadRequestException('Reactivate the guardian before linking a student');
    const student = await this.prisma.student.findFirst({ where: { id: dto.studentId, schoolId, isActive: true }, select: { id: true } });
    if (!student) throw new NotFoundException('Active student not found in this school');
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dto.isPrimary) await tx.studentGuardian.updateMany({ where: { studentId: student.id }, data: { isPrimary: false } });
        return tx.studentGuardian.upsert({
          where: { studentId_guardianId: { studentId: student.id, guardianId } },
          create: { studentId: student.id, guardianId, relationship: dto.relationship?.trim() || null, isPrimary: dto.isPrimary ?? false },
          update: { relationship: dto.relationship?.trim() || null, isPrimary: dto.isPrimary ?? false },
        });
      });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('This guardian is already linked to the student');
      throw error;
    }
  }

  async unlinkStudent(schoolId: string, guardianId: string, studentId: string) {
    await this.get(schoolId, guardianId);
    const link = await this.prisma.studentGuardian.findFirst({ where: { guardianId, studentId, student: { schoolId } } });
    if (!link) throw new NotFoundException('Guardian/student link not found in this school');
    await this.prisma.studentGuardian.delete({ where: { studentId_guardianId: { studentId, guardianId } } });
    return { success: true };
  }

  async get(schoolId: string, id: string) {
    const guardian = await this.prisma.guardian.findFirst({ where: { id, schoolId } });
    if (!guardian) throw new NotFoundException('Guardian not found in this school');
    return guardian;
  }
}
