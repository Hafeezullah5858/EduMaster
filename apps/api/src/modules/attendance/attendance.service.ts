import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { MarkAttendanceDto } from './attendance.dto';
@Injectable()
export class AttendanceService {
 constructor(private prisma: PrismaService) {}
 list(schoolId: string, date: string) {
  return this.prisma.attendanceRecord.findMany({ where: { schoolId, attendanceDate: new Date(`${date}T00:00:00.000Z`) }, include: { student: true } });
 }
 async mark(schoolId: string, dto: MarkAttendanceDto) {
  const student = await this.prisma.student.findFirst({ where: { id: dto.studentId, schoolId } });
  if (!student) throw new NotFoundException('Student not found in this school');
  const day = new Date(`${dto.attendanceDate.slice(0, 10)}T00:00:00.000Z`);
  return this.prisma.attendanceRecord.upsert({
   where: { studentId_attendanceDate: { studentId: dto.studentId, attendanceDate: day } },
   create: { schoolId, studentId: dto.studentId, attendanceDate: day, status: dto.status },
   update: { schoolId, status: dto.status }
  });
 }
}
