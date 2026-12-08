import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';
import { PrismaService } from '../../prisma/prisma.service';
@Module({ imports: [AuthModule], controllers: [StudentsController], providers: [StudentsService, PrismaService] })
export class StudentsModule {}
