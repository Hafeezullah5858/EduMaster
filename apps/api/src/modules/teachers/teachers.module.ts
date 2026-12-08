import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../prisma/prisma.service';
import { TeachersController } from './teachers.controller';
import { TeachersService } from './teachers.service';

@Module({ imports: [AuthModule], controllers: [TeachersController], providers: [TeachersService, PrismaService] })
export class TeachersModule {}
