import { Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { HrPayrollController } from './hr-payroll.controller';
import { HrPayrollService } from './hr-payroll.service';
@Module({ controllers: [HrPayrollController], providers: [HrPayrollService, PrismaService] })
export class HrPayrollModule {}
