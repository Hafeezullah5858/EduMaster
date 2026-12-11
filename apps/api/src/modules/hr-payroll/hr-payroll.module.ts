import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../prisma/prisma.service';
import { HrPayrollController } from './hr-payroll.controller';
import { HrPayrollService } from './hr-payroll.service';
@Module({ imports: [AuthModule], controllers: [HrPayrollController], providers: [HrPayrollService, PrismaService] })
export class HrPayrollModule {}
