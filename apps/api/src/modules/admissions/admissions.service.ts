import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateAdmissionApplicationDto, RejectAdmissionApplicationDto, ReviewAdmissionApplicationDto, UpdateAdmissionApplicationDto } from './admissions.dto';

@Injectable()
export class AdmissionsService {
  constructor(private readonly prisma: PrismaService) {}

  list(schoolId: string, status?: string) {
    const normalized = status?.trim().toUpperCase();
    if (normalized && !['PENDING', 'APPROVED', 'REJECTED'].includes(normalized)) throw new BadRequestException('Invalid admission status');
    return this.prisma.admissionApplication.findMany({ where: { schoolId, ...(normalized ? { status: normalized as any } : {}) }, orderBy: { createdAt: 'desc' } });
  }

  async create(schoolId: string, dto: CreateAdmissionApplicationDto) {
    const firstName = dto.firstName.trim();
    const guardianName = dto.guardianName.trim();
    const guardianPhone = dto.guardianPhone.trim();
    if (!firstName || !guardianName || !guardianPhone) throw new BadRequestException('Student and guardian details are required');
    if (dto.requestedClassId) {
      const cls = await this.prisma.schoolClass.findFirst({ where: { id: dto.requestedClassId, schoolId } });
      if (!cls) throw new NotFoundException('Requested class not found in this school');
    }
    let dateOfBirth: Date | undefined;
    if (dto.dateOfBirth) {
      dateOfBirth = new Date(dto.dateOfBirth);
      if (Number.isNaN(dateOfBirth.getTime()) || dateOfBirth.getTime() > Date.now()) throw new BadRequestException('Date of birth must be a valid date in the past');
    }
    return this.prisma.admissionApplication.create({ data: { schoolId, firstName, lastName: dto.lastName?.trim() || null, guardianName, guardianPhone, requestedClassId: dto.requestedClassId, dateOfBirth } });
  }

  async update(schoolId: string, id: string, dto: UpdateAdmissionApplicationDto) {
    const current = await this.prisma.admissionApplication.findFirst({ where: { id, schoolId } });
    if (!current) throw new NotFoundException('Admission application not found');
    if (current.status !== 'PENDING') throw new ConflictException('Only pending applications can be edited');
    if (dto.requestedClassId) {
      const cls = await this.prisma.schoolClass.findFirst({ where: { id: dto.requestedClassId, schoolId } });
      if (!cls) throw new NotFoundException('Requested class not found in this school');
    }
    let dateOfBirth: Date | undefined;
    if (dto.dateOfBirth !== undefined) {
      dateOfBirth = new Date(dto.dateOfBirth);
      if (Number.isNaN(dateOfBirth.getTime()) || dateOfBirth.getTime() > Date.now()) throw new BadRequestException('Date of birth must be a valid date in the past');
    }
    const data: any = {};
    if (dto.firstName !== undefined) { if (!dto.firstName.trim()) throw new BadRequestException('Student first name is required'); data.firstName = dto.firstName.trim(); }
    if (dto.lastName !== undefined) data.lastName = dto.lastName.trim() || null;
    if (dto.guardianName !== undefined) { if (!dto.guardianName.trim()) throw new BadRequestException('Guardian name is required'); data.guardianName = dto.guardianName.trim(); }
    if (dto.guardianPhone !== undefined) { if (!dto.guardianPhone.trim()) throw new BadRequestException('Guardian phone is required'); data.guardianPhone = dto.guardianPhone.trim(); }
    if (dto.requestedClassId !== undefined) data.requestedClassId = dto.requestedClassId || null;
    if (dateOfBirth !== undefined) data.dateOfBirth = dateOfBirth;
    const result = await this.prisma.admissionApplication.updateMany({ where: { id, schoolId, status: 'PENDING' }, data });
    if (!result.count) throw new ConflictException('Application was reviewed while being edited');
    return this.prisma.admissionApplication.findFirstOrThrow({ where: { id, schoolId } });
  }

  async approve(schoolId: string, id: string, dto: ReviewAdmissionApplicationDto) {
    const application = await this.prisma.admissionApplication.findFirst({ where: { id, schoolId } });
    if (!application) throw new NotFoundException('Admission application not found');
    if (application.status !== 'PENDING') throw new ConflictException('Only pending applications can be approved');
    const admissionNo = dto.admissionNo.trim();
    if (!admissionNo) throw new BadRequestException('Admission number is required');
    const classId = dto.classId || application.requestedClassId || undefined;
    if (classId && !await this.prisma.schoolClass.findFirst({ where: { id: classId, schoolId } })) throw new NotFoundException('Class not found in this school');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const student = await tx.student.create({ data: { schoolId, admissionNo, firstName: application.firstName, lastName: application.lastName, dateOfBirth: application.dateOfBirth, guardianName: application.guardianName, guardianPhone: application.guardianPhone, classId } });
        const guardian = await tx.guardian.create({ data: {
          schoolId,
          guardianCode: `ADM-${application.id}`,
          fullName: application.guardianName,
          phone: application.guardianPhone,
        } });
        await tx.studentGuardian.create({ data: { studentId: student.id, guardianId: guardian.id, relationship: 'Parent/Guardian', isPrimary: true } });
        const updated = await tx.admissionApplication.updateMany({ where: { id, schoolId, status: 'PENDING' }, data: { status: 'APPROVED', reviewNote: dto.reviewNote?.trim() || null, studentId: student.id, reviewedAt: new Date() } });
        if (updated.count !== 1) throw new ConflictException('Application was already reviewed');
        return { application: await tx.admissionApplication.findFirstOrThrow({ where: { id, schoolId } }), student, guardian };
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('Admission number already exists in this school');
      if (error?.code === 'P2034') throw new ConflictException('Application changed concurrently; please retry');
      throw error;
    }
  }

  async reject(schoolId: string, id: string, dto: RejectAdmissionApplicationDto) {
    const result = await this.prisma.admissionApplication.updateMany({ where: { id, schoolId, status: 'PENDING' }, data: { status: 'REJECTED', reviewNote: dto.reviewNote?.trim() || null, reviewedAt: new Date() } });
    if (!result.count) {
      const exists = await this.prisma.admissionApplication.findFirst({ where: { id, schoolId }, select: { id: true } });
      if (!exists) throw new NotFoundException('Admission application not found');
      throw new ConflictException('Only pending applications can be rejected');
    }
    return this.prisma.admissionApplication.findFirstOrThrow({ where: { id, schoolId } });
  }
}
