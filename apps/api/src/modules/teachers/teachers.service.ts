import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTeacherDto, UpdateTeacherDto } from './teachers.dto';

@Injectable()
export class TeachersService {
  constructor(private readonly prisma: PrismaService) {}

  list(schoolId: string, includeInactive = false) {
    return this.prisma.teacher.findMany({
      where: { schoolId, ...(includeInactive ? {} : { isActive: true }) },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      include: { _count: { select: { classAssignments: true, timetableEntries: true } } },
      take: 500,
    });
  }

  async create(schoolId: string, dto: CreateTeacherDto) {
    if (!dto.employeeNo.trim() || !dto.firstName.trim()) throw new BadRequestException('Employee number and first name are required');
    try {
      return await this.prisma.teacher.create({ data: {
        schoolId, employeeNo: dto.employeeNo.trim(), firstName: dto.firstName.trim(),
        lastName: dto.lastName?.trim() || null, email: dto.email?.trim().toLowerCase() || null,
        phone: dto.phone?.trim() || null,
      } });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('Employee number already exists in this school');
      throw error;
    }
  }

  async update(schoolId: string, id: string, dto: UpdateTeacherDto) {
    await this.get(schoolId, id);
    if ((dto.employeeNo !== undefined && !dto.employeeNo.trim()) || (dto.firstName !== undefined && !dto.firstName.trim())) {
      throw new BadRequestException('Employee number and first name cannot be blank');
    }
    try {
      return await this.prisma.teacher.update({ where: { id }, data: {
        ...(dto.employeeNo !== undefined ? { employeeNo: dto.employeeNo.trim() } : {}),
        ...(dto.firstName !== undefined ? { firstName: dto.firstName.trim() } : {}),
        ...(dto.lastName !== undefined ? { lastName: dto.lastName.trim() || null } : {}),
        ...(dto.email !== undefined ? { email: dto.email.trim().toLowerCase() || null } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
      } });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('Employee number already exists in this school');
      throw error;
    }
  }

  async deactivate(schoolId: string, id: string) {
    await this.get(schoolId, id);
    // Preserve assignments, timetable, homework and portal history; inactive teachers cannot sign in.
    return this.prisma.teacher.update({ where: { id }, data: { isActive: false } });
  }

  async get(schoolId: string, id: string) {
    const teacher = await this.prisma.teacher.findFirst({ where: { id, schoolId } });
    if (!teacher) throw new NotFoundException('Teacher not found in this school');
    return teacher;
  }
}
