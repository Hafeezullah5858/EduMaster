import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignTeacherDto, CreateExamDto, CreateSubjectDto, CreateTimetableDto, SaveExamResultDto, UpdateExamDto, UpdateSubjectDto, UpdateTimetableDto, UpdateSchoolSettingsDto } from './academic-admin.dto';

@Injectable()
export class AcademicAdminService {
  constructor(private readonly prisma: PrismaService) {}

  listSubjects(schoolId: string) {
    return this.prisma.subject.findMany({ where: { schoolId }, orderBy: { name: 'asc' } });
  }
  async createSubject(schoolId: string, dto: CreateSubjectDto) {
    const name = dto.name.trim();
    const code = dto.code.trim().toUpperCase();
    if (!name || !code) throw new BadRequestException('Subject name and code are required');
    try { return await this.prisma.subject.create({ data: { schoolId, name, code } }); }
    catch (e: any) { if (e?.code === 'P2002') throw new ConflictException('Subject code already exists in this school'); throw e; }
  }

  async updateSubject(schoolId: string, id: string, dto: UpdateSubjectDto) {
    const existing = await this.prisma.subject.findFirst({ where: { id, schoolId }, select: { id: true } });
    if (!existing) throw new NotFoundException('Subject not found in this school');
    const name = dto.name?.trim();
    const code = dto.code?.trim().toUpperCase();
    if (dto.name !== undefined && !name) throw new BadRequestException('Subject name is required');
    if (dto.code !== undefined && !code) throw new BadRequestException('Subject code is required');
    try {
      return await this.prisma.subject.update({ where: { id }, data: { ...(name ? { name } : {}), ...(code ? { code } : {}) } });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('Subject code already exists in this school');
      throw error;
    }
  }

  async deleteSubject(schoolId: string, id: string) {
    const subject = await this.prisma.subject.findFirst({
      where: { id, schoolId },
      include: { _count: { select: { timetableEntries: true, exams: true } } },
    });
    if (!subject) throw new NotFoundException('Subject not found in this school');
    if (subject._count.timetableEntries + subject._count.exams > 0) {
      throw new ConflictException('This subject is linked to timetable or exam records. Keep it to preserve academic history.');
    }
    await this.prisma.subject.delete({ where: { id } });
    return { deleted: true, id };
  }

  async assignTeacher(schoolId: string, dto: AssignTeacherDto) {
    const [klass, teacher] = await Promise.all([
      this.prisma.schoolClass.findFirst({ where: { id: dto.classId, schoolId }, select: { id: true } }),
      this.prisma.teacher.findFirst({ where: { id: dto.teacherId, schoolId, isActive: true }, select: { id: true } }),
    ]);
    if (!klass || !teacher) throw new NotFoundException('Class or active teacher was not found in this school');
    try {
      return await this.prisma.$transaction(async (tx) => {
        // A class can have only one class lead. Clear the previous lead atomically
        // when this assignment is explicitly promoted.
        if (dto.isClassLead === true) {
          await tx.classTeacher.updateMany({
            where: { schoolId, classId: dto.classId, isClassLead: true },
            data: { isClassLead: false },
          });
        }
        return tx.classTeacher.upsert({
          where: { classId_teacherId: { classId: dto.classId, teacherId: dto.teacherId } },
          create: { schoolId, classId: dto.classId, teacherId: dto.teacherId, isClassLead: dto.isClassLead ?? false },
          // Omitted isClassLead means "leave unchanged", not "demote".
          update: dto.isClassLead === undefined ? {} : { isClassLead: dto.isClassLead },
        });
      });
    } catch (e: any) {
      if (e?.code === 'P2002') throw new ConflictException('Teacher is already assigned');
      throw e;
    }
  }

  async createTimetable(schoolId: string, dto: CreateTimetableDto) {
    if (dto.endsAt <= dto.startsAt) throw new BadRequestException('End time must be after start time');
    const [klass, subject, teacher, assignment] = await Promise.all([
      this.prisma.schoolClass.findFirst({ where: { id: dto.classId, schoolId }, select: { id: true } }),
      this.prisma.subject.findFirst({ where: { id: dto.subjectId, schoolId }, select: { id: true } }),
      this.prisma.teacher.findFirst({ where: { id: dto.teacherId, schoolId, isActive: true }, select: { id: true } }),
      this.prisma.classTeacher.findFirst({ where: { schoolId, classId: dto.classId, teacherId: dto.teacherId }, select: { id: true } }),
    ]);
    if (!klass || !subject || !teacher || !assignment) throw new NotFoundException('Class, subject, or assigned active teacher is invalid for this school');
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Run the overlap read and insert at serializable isolation so concurrent
        // requests cannot both reserve the same class/teacher time slot.
        const overlap = await tx.timetableEntry.findFirst({
          where: {
            schoolId,
            dayOfWeek: dto.dayOfWeek,
            OR: [{ classId: dto.classId }, { teacherId: dto.teacherId }],
            startsAt: { lt: dto.endsAt },
            endsAt: { gt: dto.startsAt },
          },
          select: { id: true },
        });
        if (overlap) throw new ConflictException('This class or teacher already has a timetable entry during that time');
        return tx.timetableEntry.create({
          data: {
            schoolId,
            classId: dto.classId,
            subjectId: dto.subjectId,
            teacherId: dto.teacherId,
            dayOfWeek: dto.dayOfWeek,
            startsAt: dto.startsAt,
            endsAt: dto.endsAt,
            room: dto.room?.trim() || null,
          },
        });
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2034') throw new ConflictException('Timetable changed concurrently; please retry');
      throw error;
    }
  }

  async updateTimetable(schoolId: string, id: string, dto: UpdateTimetableDto) {
    const current = await this.prisma.timetableEntry.findFirst({ where: { id, schoolId } });
    if (!current) throw new NotFoundException('Timetable entry not found in this school');
    const next = { classId: dto.classId ?? current.classId, subjectId: dto.subjectId ?? current.subjectId, teacherId: dto.teacherId ?? current.teacherId, dayOfWeek: dto.dayOfWeek ?? current.dayOfWeek, startsAt: dto.startsAt ?? current.startsAt, endsAt: dto.endsAt ?? current.endsAt };
    if (next.endsAt <= next.startsAt) throw new BadRequestException('End time must be after start time');
    const [klass, subject, teacher, assignment] = await Promise.all([
      this.prisma.schoolClass.findFirst({ where: { id: next.classId, schoolId }, select: { id: true } }),
      this.prisma.subject.findFirst({ where: { id: next.subjectId, schoolId }, select: { id: true } }),
      this.prisma.teacher.findFirst({ where: { id: next.teacherId, schoolId, isActive: true }, select: { id: true } }),
      this.prisma.classTeacher.findFirst({ where: { schoolId, classId: next.classId, teacherId: next.teacherId }, select: { id: true } }),
    ]);
    if (!klass || !subject || !teacher || !assignment) throw new NotFoundException('Class, subject, or assigned active teacher is invalid for this school');
    const overlap = await this.prisma.timetableEntry.findFirst({ where: { schoolId, id: { not: id }, dayOfWeek: next.dayOfWeek, OR: [{ classId: next.classId }, { teacherId: next.teacherId }], startsAt: { lt: next.endsAt }, endsAt: { gt: next.startsAt } }, select: { id: true } });
    if (overlap) throw new ConflictException('This class or teacher already has a timetable entry during that time');
    return this.prisma.timetableEntry.update({ where: { id }, data: { ...next, ...(dto.room !== undefined ? { room: dto.room?.trim() || null } : {}) } });
  }

  async deleteTimetable(schoolId: string, id: string) {
    const entry = await this.prisma.timetableEntry.findFirst({ where: { id, schoolId }, select: { id: true } });
    if (!entry) throw new NotFoundException('Timetable entry not found in this school');
    await this.prisma.timetableEntry.delete({ where: { id } });
    return { deleted: true, id };
  }

  async updateExam(schoolId: string, id: string, dto: UpdateExamDto) {
    const exam = await this.prisma.exam.findFirst({ where: { id, schoolId }, select: { id: true } });
    if (!exam) throw new NotFoundException('Exam not found in this school');
    const [klass, subject] = await Promise.all([
      dto.classId ? this.prisma.schoolClass.findFirst({ where: { id: dto.classId, schoolId }, select: { id: true } }) : Promise.resolve(true),
      dto.subjectId ? this.prisma.subject.findFirst({ where: { id: dto.subjectId, schoolId }, select: { id: true } }) : Promise.resolve(true),
    ]);
    if (!klass || !subject) throw new NotFoundException('Class or subject not found in this school');
    return this.prisma.exam.update({ where: { id }, data: { ...(dto.classId ? { classId: dto.classId } : {}), ...(dto.subjectId ? { subjectId: dto.subjectId } : {}), ...(dto.title !== undefined ? { title: dto.title.trim() } : {}), ...(dto.examDate ? { examDate: new Date(dto.examDate) } : {}), ...(dto.totalMarks !== undefined ? { totalMarks: dto.totalMarks } : {}) } });
  }

  async deleteExam(schoolId: string, id: string) {
    const exam = await this.prisma.exam.findFirst({ where: { id, schoolId }, include: { _count: { select: { results: true } } } });
    if (!exam) throw new NotFoundException('Exam not found in this school');
    if (exam._count.results > 0) throw new ConflictException('This exam already has student results. Keep it to preserve academic history.');
    await this.prisma.exam.delete({ where: { id } });
    return { deleted: true, id };
  }

  async createExam(schoolId: string, dto: CreateExamDto) {
    const [klass, subject] = await Promise.all([
      this.prisma.schoolClass.findFirst({ where: { id: dto.classId, schoolId }, select: { id: true } }),
      this.prisma.subject.findFirst({ where: { id: dto.subjectId, schoolId }, select: { id: true } }),
    ]);
    if (!klass || !subject) throw new NotFoundException('Class or subject not found in this school');
    return this.prisma.exam.create({ data: { schoolId, classId: dto.classId, subjectId: dto.subjectId, title: dto.title.trim(), examDate: new Date(dto.examDate), totalMarks: dto.totalMarks } });
  }

  async saveResult(schoolId: string, dto: SaveExamResultDto) {
    const [exam, student] = await Promise.all([
      this.prisma.exam.findFirst({ where: { id: dto.examId, schoolId }, select: { id: true, classId: true, totalMarks: true } }),
      this.prisma.student.findFirst({ where: { id: dto.studentId, schoolId, isActive: true }, select: { id: true, classId: true } }),
    ]);
    if (!exam || !student) throw new NotFoundException('Exam or active student not found in this school');
    if (student.classId !== exam.classId) throw new BadRequestException('Student does not belong to the exam class');
    if (dto.obtainedMarks > Number(exam.totalMarks)) throw new BadRequestException('Obtained marks cannot exceed total marks');
    return this.prisma.examResult.upsert({ where: { examId_studentId: { examId: dto.examId, studentId: dto.studentId } }, create: { schoolId, examId: dto.examId, studentId: dto.studentId, obtainedMarks: dto.obtainedMarks, remarks: dto.remarks?.trim() || null }, update: { obtainedMarks: dto.obtainedMarks, remarks: dto.remarks?.trim() || null } });
  }

  async listTimetable(schoolId: string, classId?: string, dayOfWeek?: string) {
    const where: any = { schoolId };
    if (classId?.trim()) {
      const klass = await this.prisma.schoolClass.findFirst({ where: { id: classId.trim(), schoolId }, select: { id: true } });
      if (!klass) throw new NotFoundException('Class not found in this school');
      where.classId = klass.id;
    }
    if (dayOfWeek !== undefined) {
      if (!/^[0-6]$/.test(dayOfWeek)) throw new BadRequestException('dayOfWeek must be an integer from 0 to 6');
      where.dayOfWeek = Number(dayOfWeek);
    }
    return this.prisma.timetableEntry.findMany({ where, orderBy: [{ dayOfWeek: 'asc' }, { startsAt: 'asc' }], include: { schoolClass: { select: { id: true, name: true } }, subject: { select: { id: true, name: true, code: true } }, teacher: { select: { id: true, firstName: true, lastName: true } } } });
  }

  listExams(schoolId: string) {
    return this.prisma.exam.findMany({ where: { schoolId }, orderBy: { examDate: 'desc' }, include: { schoolClass: { select: { name: true } }, subject: { select: { name: true, code: true } }, _count: { select: { results: true } } } });
  }

  async getSchoolProfile(schoolId: string) {
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { id: true, name: true, slug: true, email: true, phone: true, preferredLocale: true, logoDataUrl: true },
    });
    if (!school) throw new NotFoundException('School profile not found');
    return school;
  }

  async updateSchoolProfile(schoolId: string, dto: UpdateSchoolSettingsDto, actorUserId: string) {
    if (dto.name !== undefined && !dto.name.trim()) throw new BadRequestException('School name is required');
    if (dto.logoDataUrl !== undefined && dto.logoDataUrl !== null) {
      const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dto.logoDataUrl);
      if (!match) throw new BadRequestException('Logo must be a PNG, JPG or WebP image');
      const bytes = Buffer.from(match[2], 'base64');
      if (!bytes.length || bytes.length > 512 * 1024) throw new BadRequestException('Logo image must be smaller than 512 KB');
    }
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.school.findUnique({ where: { id: schoolId } });
      if (!before) throw new NotFoundException('School profile not found');
      const updated = await tx.school.update({
        where: { id: schoolId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email?.trim().toLowerCase() || null } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
          ...(dto.preferredLocale !== undefined ? { preferredLocale: dto.preferredLocale } : {}),
          ...(dto.logoDataUrl !== undefined ? { logoDataUrl: dto.logoDataUrl } : {}),
        },
        select: { id: true, name: true, slug: true, email: true, phone: true, preferredLocale: true, logoDataUrl: true },
      });
      await tx.platformAuditLog.create({
        data: {
          actorUserId,
          action: 'school.settings.updated',
          entityType: 'school',
          entityId: schoolId,
          metadata: {
            before: { name: before.name, email: before.email, phone: before.phone, preferredLocale: before.preferredLocale, hasLogo: !!before.logoDataUrl },
            after: { name: updated.name, email: updated.email, phone: updated.phone, preferredLocale: updated.preferredLocale, hasLogo: !!updated.logoDataUrl },
          },
        },
      });
      return updated;
    });
  }

}
