import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateClassDto } from './classes.dto';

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
    if (!name) throw new (require('@nestjs/common').BadRequestException)('Class name is required');
    const duplicate = await this.prisma.schoolClass.findFirst({ where: { schoolId, name } });
    if (duplicate) throw new ConflictException('A class with this name already exists in this school');
    try {
      return await this.prisma.schoolClass.create({ data: { schoolId, name, gradeLevel: dto.gradeLevel ?? null } });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('A class with this name already exists in this school');
      throw error;
    }
  }
}
