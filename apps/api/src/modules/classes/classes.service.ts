import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateClassDto, UpdateClassDto } from './classes.dto';

@Injectable()
export class ClassesService {
  constructor(private readonly prisma: PrismaService) {}

  list(schoolId: string) {
    return this.prisma.schoolClass.findMany({
      where: { schoolId },
      include: { _count: { select: { students: true } } },
      orderBy: [{ gradeLevel: 'asc' }, { name: 'asc' }],
    });
  }

  async create(schoolId: string, dto: CreateClassDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Class name is required');
    const duplicate = await this.prisma.schoolClass.findFirst({ where: { schoolId, name } });
    if (duplicate) throw new ConflictException('A class with this name already exists in this school');
    try {
      return await this.prisma.schoolClass.create({ data: { schoolId, name, gradeLevel: dto.gradeLevel ?? null } });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('A class with this name already exists in this school');
      throw error;
    }
  }
  async update(schoolId: string, id: string, dto: UpdateClassDto) {
    const existing = await this.prisma.schoolClass.findFirst({ where: { id, schoolId }, select: { id: true } });
    if (!existing) throw new BadRequestException('Class not found in this school');
    const name = dto.name?.trim();
    if (dto.name !== undefined && !name) throw new BadRequestException('Class name is required');
    if (name) {
      const duplicate = await this.prisma.schoolClass.findFirst({ where: { schoolId, name, id: { not: id } }, select: { id: true } });
      if (duplicate) throw new ConflictException('A class with this name already exists in this school');
    }
    try {
      return await this.prisma.schoolClass.update({ where: { id }, data: { ...(name ? { name } : {}), ...(dto.gradeLevel !== undefined ? { gradeLevel: dto.gradeLevel } : {}) }, include: { _count: { select: { students: true } } } });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('A class with this name already exists in this school');
      throw error;
    }
  }

  async remove(schoolId: string, id: string) {
    const row = await this.prisma.schoolClass.findFirst({
      where: { id, schoolId },
      include: { _count: { select: { students: true, teacherAssignments: true, timetableEntries: true, announcements: true, homeworks: true, exams: true, admissionApplications: true } } },
    });
    if (!row) throw new BadRequestException('Class not found in this school');
    const references = Object.values(row._count).reduce((sum, count) => sum + count, 0);
    if (references > 0) throw new ConflictException('This class has linked students or academic records. It cannot be deleted; edit its name or retain it to preserve history.');
    await this.prisma.schoolClass.delete({ where: { id } });
    return { deleted: true, id };
  }
}
