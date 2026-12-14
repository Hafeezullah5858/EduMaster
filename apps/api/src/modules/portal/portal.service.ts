import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class PortalService {
  constructor(private readonly prisma: PrismaService) {}


  async experienceConfig(accountId: string, schoolId: string, role: string, area: string) {
    if (!['navigation', 'dashboards'].includes(area)) throw new NotFoundException('Experience configuration not found');
    const normalizedRole = role.toUpperCase() as 'STUDENT' | 'TEACHER' | 'PARENT';
    const account = await this.prisma.portalAccount.findFirst({
      where: { id: accountId, schoolId, role: normalizedRole, isActive: true, revokedAt: null },
      select: { id: true },
    });
    if (!account) throw new NotFoundException('Active portal account not found');
    const [platformSetting, schoolSetting] = await Promise.all([
      this.prisma.platformSetting.findUnique({ where: { key: `experience.${area}` }, select: { value: true } }),
      this.prisma.platformSetting.findUnique({ where: { key: `experience.school.${schoolId}.${area}` }, select: { value: true } }),
    ]);
    const readConfig = (value: unknown): Record<string, unknown> =>
      value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
    const config = readConfig(platformSetting?.value);
    const schoolConfig = readConfig(schoolSetting?.value);
    const roleKey = role.toLowerCase();
    const platformItems = Array.isArray(config[roleKey]) ? config[roleKey] as Record<string, unknown>[] : [];
    const overrides = Array.isArray(schoolConfig[roleKey]) ? schoolConfig[roleKey] as Record<string, unknown>[] : [];
    const hasSchoolOverride = Object.prototype.hasOwnProperty.call(schoolConfig, roleKey) && Array.isArray(schoolConfig[roleKey]);
    const items = hasSchoolOverride ? overrides : platformItems;
    const visible = area === 'navigation'
      ? items.filter(item => item.enabled === true && item.visible === true)
      : items.filter(item => item.enabled === true).sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
    return { area, items: visible };
  }

  async schoolBranding(accountId: string, schoolId: string, role: string) {
    const account = await this.prisma.portalAccount.findFirst({
      where: { id: accountId, schoolId, role: role.toUpperCase() as 'STUDENT' | 'TEACHER' | 'PARENT', isActive: true, revokedAt: null },
      select: { id: true },
    });
    if (!account) throw new NotFoundException('Active portal account not found');
    const school = await this.prisma.school.findFirst({
      where: { id: schoolId },
      select: { name: true, logoDataUrl: true, preferredLocale: true },
    });
    if (!school) throw new NotFoundException('School not found');
    return school;
  }

  async notifications(accountId: string, schoolId: string, unreadOnly = false) {
    const account = await this.prisma.portalAccount.findFirst({
      where: { id: accountId, schoolId, isActive: true, revokedAt: null },
      select: { id: true },
    });
    if (!account) throw new NotFoundException('Active portal account not found');
    const where = { schoolId, recipientAccountId: accountId, ...(unreadOnly ? { readAt: null } : {}) };
    const [items, unreadCount] = await Promise.all([
      this.prisma.inAppNotification.findMany({
        where, orderBy: { createdAt: 'desc' }, take: 100,
        select: { id: true, type: true, title: true, message: true, invoiceId: true, readAt: true, createdAt: true },
      }),
      this.prisma.inAppNotification.count({ where: { schoolId, recipientAccountId: accountId, readAt: null } }),
    ]);
    return { items, unreadCount };
  }

  async markNotificationRead(accountId: string, schoolId: string, notificationId: string) {
    const account = await this.prisma.portalAccount.findFirst({
      where: { id: accountId, schoolId, isActive: true, revokedAt: null }, select: { id: true },
    });
    if (!account) throw new NotFoundException('Active portal account not found');
    const updated = await this.prisma.inAppNotification.updateMany({
      where: { id: notificationId, schoolId, recipientAccountId: accountId, readAt: null },
      data: { readAt: new Date() },
    });
    if (!updated.count) {
      const exists = await this.prisma.inAppNotification.findFirst({ where: { id: notificationId, schoolId, recipientAccountId: accountId }, select: { id: true } });
      if (!exists) throw new NotFoundException('Notification not found');
    }
    return { id: notificationId, read: true };
  }

  async markAllNotificationsRead(accountId: string, schoolId: string) {
    const account = await this.prisma.portalAccount.findFirst({
      where: { id: accountId, schoolId, isActive: true, revokedAt: null }, select: { id: true },
    });
    if (!account) throw new NotFoundException('Active portal account not found');
    const updated = await this.prisma.inAppNotification.updateMany({
      where: { schoolId, recipientAccountId: accountId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: updated.count };
  }

  async me(accountId: string, schoolId: string, role: string) {
    const account = await this.prisma.portalAccount.findFirst({
      where: { id: accountId, schoolId, role: role.toUpperCase() as 'STUDENT' | 'TEACHER' | 'PARENT', isActive: true, revokedAt: null },
      select: { identifier: true, displayName: true, role: true, lastLoginAt: true, studentId: true, teacherId: true, guardianId: true },
    });
    if (!account) throw new NotFoundException('Portal account not found');
    return { identifier: account.identifier, displayName: account.displayName, role: account.role, lastLoginAt: account.lastLoginAt };
  }

  async studentOverview(accountId: string, schoolId: string) {
    const account = await this.prisma.portalAccount.findFirst({ where: { id: accountId, schoolId, role: 'STUDENT', isActive: true, revokedAt: null }, select: { studentId: true } });
    if (!account?.studentId) throw new NotFoundException('Student profile is not linked');
    const student = await this.prisma.student.findFirst({
      where: { id: account.studentId, schoolId, isActive: true },
      select: {
        id: true, admissionNo: true, firstName: true, lastName: true, classId: true,
        schoolClass: { select: { name: true } },
        transportAssignment: { select: { isActive: true, pickupPoint: true, monthlyFee: true, startDate: true, endDate: true, vehicle: { select: { vehicleNo: true, registrationNo: true, driverName: true, driverPhone: true, route: { select: { name: true, description: true } } } } } },
        attendance: { orderBy: { attendanceDate: 'desc' }, take: 20, select: { attendanceDate: true, status: true } },
        invoices: { orderBy: { dueDate: 'desc' }, take: 20, select: { id: true, invoiceNo: true, amount: true, dueDate: true, status: true, payments: { select: { amount: true, paidAt: true, method: true } } } },
      },
    });
    if (!student) throw new NotFoundException('Active student profile not found');
    return student;
  }

  async parentChildren(accountId: string, schoolId: string) {
    const account = await this.prisma.portalAccount.findFirst({ where: { id: accountId, schoolId, role: 'PARENT', isActive: true, revokedAt: null }, select: { guardianId: true } });
    if (!account?.guardianId) throw new NotFoundException('Parent profile is not linked');
    const guardian = await this.prisma.guardian.findFirst({
      where: { id: account.guardianId, schoolId, isActive: true },
      select: {
        id: true, guardianCode: true, fullName: true,
        students: { where: { student: { schoolId } }, select: { relationship: true, isPrimary: true, student: {
          select: { id: true, admissionNo: true, firstName: true, lastName: true, schoolClass: { select: { name: true, teacherAssignments: { where: { schoolId }, select: { teacher: { select: { id: true, firstName: true, lastName: true } } } }, timetableEntries: { where: { schoolId }, orderBy: [{ dayOfWeek: 'asc' }, { startsAt: 'asc' }], take: 30, select: { dayOfWeek: true, startsAt: true, endsAt: true, room: true, subject: { select: { name: true, code: true } }, teacher: { select: { firstName: true, lastName: true } } } }, homeworks: { where: { schoolId, isActive: true }, orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, title: true, instructions: true, dueDate: true, totalMarks: true, teacher: { select: { firstName: true, lastName: true } } } }, exams: { where: { schoolId }, orderBy: { examDate: 'desc' }, take: 30, select: { id: true, title: true, examDate: true, totalMarks: true, subject: { select: { name: true, code: true } } } } } }, transportAssignment: { select: { isActive: true, pickupPoint: true, monthlyFee: true, startDate: true, endDate: true, vehicle: { select: { vehicleNo: true, registrationNo: true, driverName: true, driverPhone: true, route: { select: { name: true, description: true } } } } } }, homeworkSubmissions: { where: { schoolId }, orderBy: { submittedAt: 'desc' }, take: 30, select: { id: true, responseText: true, submittedAt: true, teacherFeedback: true, obtainedMarks: true, gradedAt: true, homework: { select: { id: true, title: true, totalMarks: true, dueDate: true } } } }, examResults: { where: { schoolId }, orderBy: { exam: { examDate: 'desc' } }, take: 50, select: { obtainedMarks: true, remarks: true, exam: { select: { title: true, examDate: true, totalMarks: true, subject: { select: { name: true, code: true } } } } } }, attendance: { orderBy: { attendanceDate: 'desc' }, take: 10, select: { attendanceDate: true, status: true } }, invoices: { orderBy: { dueDate: 'desc' }, take: 10, select: { id: true, invoiceNo: true, amount: true, dueDate: true, status: true, payments: { select: { amount: true, paidAt: true } } } } },
        } } },
      },
    });
    if (!guardian) throw new NotFoundException('Active parent profile not found');
    return guardian;
  }

  async studentLearning(accountId: string, schoolId: string) {
    const account = await this.prisma.portalAccount.findFirst({ where: { id: accountId, schoolId, role: 'STUDENT', isActive: true, revokedAt: null }, select: { studentId: true } });
    if (!account?.studentId) throw new NotFoundException('Student profile is not linked');
    const student = await this.prisma.student.findFirst({ where: { id: account.studentId, schoolId, isActive: true }, select: { id: true, classId: true } });
    if (!student) throw new NotFoundException('Active student profile not found');
    if (!student.classId) return { timetable: [], homework: [], exams: [], results: [] };
    const [timetable, homework, exams, results] = await Promise.all([
      this.prisma.timetableEntry.findMany({ where: { schoolId, classId: student.classId }, orderBy: [{ dayOfWeek: 'asc' }, { startsAt: 'asc' }], select: { dayOfWeek: true, startsAt: true, endsAt: true, room: true, subject: { select: { name: true, code: true } }, teacher: { select: { firstName: true, lastName: true } } } }),
      this.prisma.homework.findMany({ where: { schoolId, classId: student.classId, isActive: true }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, title: true, instructions: true, dueDate: true, totalMarks: true, createdAt: true, teacher: { select: { firstName: true, lastName: true } }, submissions: { where: { studentId: student.id }, select: { id: true, responseText: true, submittedAt: true, teacherFeedback: true, obtainedMarks: true, gradedAt: true } } } }),
      this.prisma.exam.findMany({ where: { schoolId, classId: student.classId }, orderBy: { examDate: 'asc' }, select: { id: true, title: true, examDate: true, totalMarks: true, subject: { select: { name: true, code: true } } } }),
      this.prisma.examResult.findMany({ where: { schoolId, studentId: student.id }, orderBy: { exam: { examDate: 'desc' } }, select: { obtainedMarks: true, remarks: true, exam: { select: { title: true, examDate: true, totalMarks: true, subject: { select: { name: true } } } } } }),
    ]);
    return { timetable, homework, exams, results };
  }

  async teacherWorkspace(accountId: string, schoolId: string) {
    const account = await this.prisma.portalAccount.findFirst({ where: { id: accountId, schoolId, role: 'TEACHER', isActive: true, revokedAt: null }, select: { teacherId: true } });
    if (!account?.teacherId) throw new NotFoundException('Teacher profile is not linked');
    const teacher = await this.prisma.teacher.findFirst({ where: { id: account.teacherId, schoolId, isActive: true }, select: { id: true } });
    if (!teacher) throw new NotFoundException('Active teacher profile not found');
    const [classes, timetable, homework] = await Promise.all([
      this.prisma.classTeacher.findMany({ where: { schoolId, teacherId: teacher.id }, select: { isClassLead: true, schoolClass: { select: { id: true, name: true, gradeLevel: true, _count: { select: { students: true } } } } } }),
      this.prisma.timetableEntry.findMany({ where: { schoolId, teacherId: teacher.id }, orderBy: [{ dayOfWeek: 'asc' }, { startsAt: 'asc' }], select: { dayOfWeek: true, startsAt: true, endsAt: true, room: true, subject: { select: { name: true } }, schoolClass: { select: { id: true, name: true } } } }),
      this.prisma.homework.findMany({ where: { schoolId, teacherId: teacher.id, isActive: true }, orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, title: true, dueDate: true, totalMarks: true, schoolClass: { select: { name: true } } } }),
    ]);
    return { classes, timetable, homework };
  }

  async createHomework(accountId: string, schoolId: string, dto: { classId: string; title: string; instructions: string; dueDate?: string }) {
    const account = await this.prisma.portalAccount.findFirst({ where: { id: accountId, schoolId, role: 'TEACHER', isActive: true, revokedAt: null }, select: { teacherId: true } });
    if (!account?.teacherId) throw new NotFoundException('Teacher profile is not linked');
    const assignment = await this.prisma.classTeacher.findFirst({ where: { schoolId, teacherId: account.teacherId, classId: dto.classId }, select: { id: true } });
    if (!assignment) throw new NotFoundException('Class is not assigned to this teacher');
    return this.prisma.homework.create({ data: { schoolId, classId: dto.classId, teacherId: account.teacherId, title: dto.title, instructions: dto.instructions, dueDate: dto.dueDate ? new Date(dto.dueDate) : null }, select: { id: true, title: true, instructions: true, dueDate: true, createdAt: true } });
  }

  async submitHomework(accountId: string, schoolId: string, homeworkId: string, responseText: string) {
    const account = await this.prisma.portalAccount.findFirst({ where: { id: accountId, schoolId, role: 'STUDENT', isActive: true, revokedAt: null }, select: { studentId: true } });
    if (!account?.studentId) throw new NotFoundException('Student profile is not linked');
    const student = await this.prisma.student.findFirst({ where: { id: account.studentId, schoolId, isActive: true }, select: { id: true, classId: true, firstName: true, lastName: true, admissionNo: true } });
    if (!student?.classId) throw new NotFoundException('Active student profile with a class was not found');
    const homework = await this.prisma.homework.findFirst({ where: { id: homeworkId, schoolId, classId: student.classId, isActive: true }, select: { id: true, title: true, teacherId: true, dueDate: true } });
    if (!homework) throw new NotFoundException('Homework was not found for this student class');
    if (homework.dueDate && homework.dueDate.getTime() < Date.now()) throw new BadRequestException('Homework submission deadline has passed');
    const content = responseText.trim();
    if (!content) throw new BadRequestException('Submission response cannot be empty');
    const submission = await this.prisma.homeworkSubmission.upsert({
      where: { homeworkId_studentId: { homeworkId, studentId: student.id } },
      create: { schoolId, homeworkId, studentId: student.id, responseText: content },
      update: { schoolId, responseText: content, submittedAt: new Date(), teacherFeedback: null, obtainedMarks: null, gradedAt: null },
      select: { id: true, homeworkId: true, responseText: true, submittedAt: true, teacherFeedback: true, gradedAt: true },
    });
    const teacherAccount = await this.prisma.portalAccount.findFirst({ where: { schoolId, role: 'TEACHER', teacherId: homework.teacherId, isActive: true, revokedAt: null }, select: { id: true } });
    if (teacherAccount) await this.prisma.inAppNotification.create({ data: { schoolId, recipientAccountId: teacherAccount.id, invoiceId: null, eventKey: 'homework_submission:' + submission.id + ':' + submission.submittedAt.getTime(), type: 'homework_submission', title: 'New homework submission', message: student.firstName + ' ' + (student.lastName ?? '') + ' (' + student.admissionNo + ') submitted ' + homework.title } });
    return submission;
  }

  async homeworkSubmissions(accountId: string, schoolId: string, homeworkId: string) {
    const teacher = await this.requireAssignedTeacher(accountId, schoolId);
    const homework = await this.prisma.homework.findFirst({ where: { id: homeworkId, schoolId, teacherId: teacher.id }, select: { id: true, classId: true, title: true } });
    if (!homework) throw new NotFoundException('Homework not found for this teacher');
    return this.prisma.homeworkSubmission.findMany({ where: { schoolId, homeworkId }, orderBy: { submittedAt: 'desc' }, select: { id: true, responseText: true, submittedAt: true, teacherFeedback: true, obtainedMarks: true, gradedAt: true, student: { select: { id: true, admissionNo: true, firstName: true, lastName: true } } } });
  }

  async homeworkFeedback(accountId: string, schoolId: string, submissionId: string, feedback: string, obtainedMarks?: number) {
    const teacher = await this.requireAssignedTeacher(accountId, schoolId);
    const content = feedback.trim();
    if (!content) throw new BadRequestException('Teacher feedback cannot be empty');
    const submission = await this.prisma.homeworkSubmission.findFirst({ where: { id: submissionId, schoolId, homework: { teacherId: teacher.id } }, select: { id: true, studentId: true, homework: { select: { title: true, totalMarks: true } } } });
    if (!submission) throw new NotFoundException('Submission not found for this teacher');
    if (obtainedMarks !== undefined && obtainedMarks > Number(submission.homework.totalMarks)) throw new BadRequestException('Obtained marks cannot exceed homework total marks');
    const gradedAt = new Date();
    const updated = await this.prisma.homeworkSubmission.update({ where: { id: submission.id }, data: { teacherFeedback: content, obtainedMarks, gradedAt }, select: { id: true, obtainedMarks: true, teacherFeedback: true, gradedAt: true } });
    const studentAccount = await this.prisma.portalAccount.findFirst({ where: { schoolId, role: 'STUDENT', studentId: submission.studentId, isActive: true, revokedAt: null }, select: { id: true } });
    const links = await this.prisma.studentGuardian.findMany({ where: { studentId: submission.studentId }, select: { guardianId: true } });
    const parentAccounts = links.length ? await this.prisma.portalAccount.findMany({ where: { schoolId, role: 'PARENT', guardianId: { in: links.map(x => x.guardianId) }, isActive: true, revokedAt: null }, select: { id: true } }) : [];
    const recipients = [...(studentAccount ? [studentAccount.id] : []), ...parentAccounts.map(x => x.id)];
    if (recipients.length) await this.prisma.inAppNotification.createMany({ data: recipients.map(recipientAccountId => ({ schoolId, recipientAccountId, invoiceId: null, eventKey: 'homework_graded:' + submission.id + ':' + gradedAt.getTime(), type: 'homework_graded', title: 'Homework graded', message: submission.homework.title + ' has been graded. ' + (obtainedMarks === undefined ? '' : 'Score: ' + obtainedMarks + ' / ' + submission.homework.totalMarks.toString()) })) });
    return updated;
  }

  async sendParentTeacherMessage(accountId: string, schoolId: string, role: string, dto: { studentId: string; counterpartId: string; content: string }) {
    const content = dto.content.trim();
    if (!content) throw new BadRequestException('Message cannot be empty');
    const account = await this.prisma.portalAccount.findFirst({ where: { id: accountId, schoolId, role: role.toUpperCase() as 'PARENT' | 'TEACHER', isActive: true, revokedAt: null }, select: { id: true, role: true, guardianId: true, teacherId: true } });
    if (!account) throw new NotFoundException('Active portal account not found');
    const student = await this.prisma.student.findFirst({ where: { id: dto.studentId, schoolId, isActive: true }, select: { id: true, classId: true, guardianLinks: { select: { guardianId: true } } } });
    if (!student) throw new NotFoundException('Student not found in this school');
    let guardianId: string; let teacherId: string; let receiverAccountId: string;
    if (role === 'parent') {
      if (!account.guardianId || !student.guardianLinks.some(link => link.guardianId === account.guardianId)) throw new NotFoundException('Student is not linked to this parent');
      if (!student.classId) throw new NotFoundException('Student has no assigned class');
      const assignment = await this.prisma.classTeacher.findFirst({ where: { schoolId, classId: student.classId, teacherId: dto.counterpartId }, select: { teacherId: true } });
      if (!assignment) throw new NotFoundException('Teacher is not assigned to this student class');
      const recipient = await this.prisma.portalAccount.findFirst({ where: { schoolId, role: 'TEACHER', teacherId: assignment.teacherId, isActive: true, revokedAt: null }, select: { id: true } });
      if (!recipient) throw new NotFoundException('Teacher portal account is unavailable');
      guardianId = account.guardianId; teacherId = assignment.teacherId; receiverAccountId = recipient.id;
    } else {
      if (!account.teacherId || !student.classId) throw new NotFoundException('Teacher or student class profile is unavailable');
      const assignment = await this.prisma.classTeacher.findFirst({ where: { schoolId, classId: student.classId, teacherId: account.teacherId }, select: { id: true } });
      if (!assignment) throw new NotFoundException('Student is not in a class assigned to this teacher');
      const link = student.guardianLinks.find(item => item.guardianId === dto.counterpartId);
      if (!link) throw new NotFoundException('Parent is not linked to this student');
      const recipient = await this.prisma.portalAccount.findFirst({ where: { schoolId, role: 'PARENT', guardianId: link.guardianId, isActive: true, revokedAt: null }, select: { id: true } });
      if (!recipient) throw new NotFoundException('Parent portal account is unavailable');
      guardianId = link.guardianId; teacherId = account.teacherId; receiverAccountId = recipient.id;
    }
    return this.prisma.parentTeacherMessage.create({ data: { schoolId, studentId: student.id, guardianId, teacherId, senderAccountId: accountId, receiverAccountId, senderRole: account.role, content }, select: { id: true, studentId: true, guardianId: true, teacherId: true, senderRole: true, content: true, createdAt: true } });
  }

  async listParentTeacherMessages(accountId: string, schoolId: string, role: string, studentId: string, counterpartId: string) {
    const account = await this.prisma.portalAccount.findFirst({ where: { id: accountId, schoolId, role: role.toUpperCase() as 'PARENT' | 'TEACHER', isActive: true, revokedAt: null }, select: { guardianId: true, teacherId: true } });
    if (!account) throw new NotFoundException('Active portal account not found');
    const student = await this.prisma.student.findFirst({ where: { id: studentId, schoolId, isActive: true }, select: { id: true, classId: true, guardianLinks: { select: { guardianId: true } } } });
    if (!student) throw new NotFoundException('Student not found in this school');
    let guardianId: string; let teacherId: string;
    if (role === 'parent') {
      if (!account.guardianId || !student.guardianLinks.some(link => link.guardianId === account.guardianId)) throw new NotFoundException('Student is not linked to this parent');
      if (!student.classId || !(await this.prisma.classTeacher.findFirst({ where: { schoolId, classId: student.classId, teacherId: counterpartId }, select: { id: true } }))) throw new NotFoundException('Teacher is not assigned to this student class');
      guardianId = account.guardianId; teacherId = counterpartId;
    } else {
      if (!account.teacherId || !student.classId || !(await this.prisma.classTeacher.findFirst({ where: { schoolId, classId: student.classId, teacherId: account.teacherId }, select: { id: true } }))) throw new NotFoundException('Student is not in a class assigned to this teacher');
      if (!student.guardianLinks.some(link => link.guardianId === counterpartId)) throw new NotFoundException('Parent is not linked to this student');
      guardianId = counterpartId; teacherId = account.teacherId;
    }
    const messages = await this.prisma.parentTeacherMessage.findMany({ where: { schoolId, studentId, guardianId, teacherId }, orderBy: { createdAt: 'asc' }, take: 200, select: { id: true, senderRole: true, content: true, createdAt: true, readAt: true } });
    await this.prisma.parentTeacherMessage.updateMany({ where: { schoolId, studentId, guardianId, teacherId, receiverAccountId: accountId, readAt: null }, data: { readAt: new Date() } });
    return messages;
  }

  async teacherProfile(accountId: string, schoolId: string) {
    const account = await this.prisma.portalAccount.findFirst({ where: { id: accountId, schoolId, role: 'TEACHER', isActive: true, revokedAt: null }, select: { teacherId: true } });
    if (!account?.teacherId) throw new NotFoundException('Teacher profile is not linked');
    const teacher = await this.prisma.teacher.findFirst({ where: { id: account.teacherId, schoolId, isActive: true }, select: { id: true, employeeNo: true, firstName: true, lastName: true, email: true, phone: true } });
    if (!teacher) throw new NotFoundException('Active teacher profile not found');
    return teacher;
  }

  private async requireAssignedTeacher(accountId: string, schoolId: string) {
    const account = await this.prisma.portalAccount.findFirst({
      where: { id: accountId, schoolId, role: 'TEACHER', isActive: true, revokedAt: null },
      select: { teacherId: true },
    });
    if (!account?.teacherId) throw new NotFoundException('Teacher profile is not linked');
    const teacher = await this.prisma.teacher.findFirst({ where: { id: account.teacherId, schoolId, isActive: true }, select: { id: true } });
    if (!teacher) throw new NotFoundException('Active teacher profile not found');
    return teacher;
  }

  async teacherClassStudents(accountId: string, schoolId: string, classId: string) {
    const teacher = await this.requireAssignedTeacher(accountId, schoolId);
    const assignment = await this.prisma.classTeacher.findFirst({ where: { schoolId, teacherId: teacher.id, classId }, select: { id: true } });
    if (!assignment) throw new NotFoundException('Class is not assigned to this teacher');
    const students = await this.prisma.student.findMany({
      where: { schoolId, classId, isActive: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      select: { id: true, admissionNo: true, firstName: true, lastName: true, guardianLinks: { select: { guardian: { select: { id: true, fullName: true } } } } },
    });
    return { classId, students };
  }

  async teacherClassExams(accountId: string, schoolId: string, classId: string) {
    const teacher = await this.requireAssignedTeacher(accountId, schoolId);
    const assignment = await this.prisma.classTeacher.findFirst({ where: { schoolId, teacherId: teacher.id, classId }, select: { id: true } });
    if (!assignment) throw new NotFoundException('Class is not assigned to this teacher');
    return this.prisma.exam.findMany({ where: { schoolId, classId }, orderBy: { examDate: 'desc' }, select: { id: true, title: true, totalMarks: true, examDate: true, subject: { select: { name: true } } } });
  }

  async markTeacherAttendance(accountId: string, schoolId: string, dto: { studentId: string; attendanceDate: string; status: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE' }) {
    const teacher = await this.requireAssignedTeacher(accountId, schoolId);
    const student = await this.prisma.student.findFirst({ where: { id: dto.studentId, schoolId, isActive: true }, select: { id: true, classId: true } });
    if (!student?.classId) throw new NotFoundException('Active student with an assigned class was not found');
    const assignment = await this.prisma.classTeacher.findFirst({ where: { schoolId, teacherId: teacher.id, classId: student.classId }, select: { id: true } });
    if (!assignment) throw new NotFoundException('Student class is not assigned to this teacher');
    const day = new Date(`${dto.attendanceDate.slice(0, 10)}T00:00:00.000Z`);
    return this.prisma.attendanceRecord.upsert({
      where: { studentId_attendanceDate: { studentId: student.id, attendanceDate: day } },
      create: { schoolId, studentId: student.id, attendanceDate: day, status: dto.status },
      update: { schoolId, status: dto.status },
    });
  }

  async saveTeacherResult(accountId: string, schoolId: string, dto: { examId: string; studentId: string; obtainedMarks: number; remarks?: string }) {
    const teacher = await this.requireAssignedTeacher(accountId, schoolId);
    const exam = await this.prisma.exam.findFirst({ where: { id: dto.examId, schoolId }, select: { id: true, classId: true, totalMarks: true } });
    if (!exam) throw new NotFoundException('Exam not found in this school');
    const assignment = await this.prisma.classTeacher.findFirst({ where: { schoolId, teacherId: teacher.id, classId: exam.classId }, select: { id: true } });
    if (!assignment) throw new NotFoundException('Exam class is not assigned to this teacher');
    const student = await this.prisma.student.findFirst({ where: { id: dto.studentId, schoolId, classId: exam.classId, isActive: true }, select: { id: true } });
    if (!student) throw new NotFoundException('Active student does not belong to this exam class');
    if (dto.obtainedMarks > Number(exam.totalMarks)) throw new BadRequestException('Obtained marks cannot exceed the exam total');
    return this.prisma.examResult.upsert({
      where: { examId_studentId: { examId: exam.id, studentId: student.id } },
      create: { schoolId, examId: exam.id, studentId: student.id, teacherId: teacher.id, obtainedMarks: dto.obtainedMarks, remarks: dto.remarks },
      update: { schoolId, teacherId: teacher.id, obtainedMarks: dto.obtainedMarks, remarks: dto.remarks },
      select: { id: true, examId: true, studentId: true, obtainedMarks: true, remarks: true },
    });
  }

}
