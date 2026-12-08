import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async schoolSummary(schoolId: string) {
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);

    const [students, activeStudents, teachers, classes, guardians, subjects, exams, homework, attendanceToday, unpaidInvoices, overdueInvoices, unpaidTotal] = await Promise.all([
      this.prisma.student.count({ where: { schoolId } }),
      this.prisma.student.count({ where: { schoolId, isActive: true } }),
      this.prisma.teacher.count({ where: { schoolId, isActive: true } }),
      this.prisma.schoolClass.count({ where: { schoolId } }),
      this.prisma.guardian.count({ where: { schoolId, isActive: true } }),
      this.prisma.subject.count({ where: { schoolId } }),
      this.prisma.exam.count({ where: { schoolId } }),
      this.prisma.homework.count({ where: { schoolId } }),
      this.prisma.attendanceRecord.count({ where: { schoolId, attendanceDate: { gte: todayStart, lt: tomorrowStart } } }),
      this.prisma.feeInvoice.count({ where: { schoolId, status: { in: ['unpaid', 'partial', 'overdue'] } } }),
      this.prisma.feeInvoice.count({ where: { schoolId, dueDate: { lt: todayStart }, status: { in: ['unpaid', 'partial', 'overdue'] } } }),
      this.prisma.feeInvoice.aggregate({ where: { schoolId, status: { in: ['unpaid', 'partial', 'overdue'] } }, _sum: { amount: true } }),
    ]);

    return {
      generatedAt: now.toISOString(),
      students: { total: students, active: activeStudents },
      teachers,
      classes,
      guardians,
      subjects,
      exams,
      homework,
      attendance: { recordedToday: attendanceToday },
      fees: {
        unpaidInvoices,
        overdueInvoices,
        unpaidInvoiceAmountPkr: Number(unpaidTotal._sum.amount ?? 0),
        collectionMode: 'MANUAL_ADMIN',
      },
    };
  }
}
