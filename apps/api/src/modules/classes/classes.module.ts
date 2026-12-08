import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../prisma/prisma.service';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';
@Module({ imports: [AuthModule], controllers: [ClassesController], providers: [ClassesService, PrismaService] })
export class ClassesModule {}
