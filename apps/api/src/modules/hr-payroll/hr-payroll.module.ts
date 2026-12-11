import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { HrPayrollController } from './hr-payroll.controller';
import { HrPayrollService } from './hr-payroll.service';
@Module({ imports: [AuthModule], controllers: [HrPayrollController], providers: [HrPayrollService] })
export class HrPayrollModule {}
