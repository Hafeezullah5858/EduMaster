import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthRateLimitGuard } from './auth/auth-rate-limit.guard';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';
import { AuthModule } from './auth/auth.module';
import { StudentsModule } from './students/students.module';
import { AdmissionsModule } from './admissions/admissions.module';
import { AttendanceModule } from './attendance/attendance.module';
import { FeesModule } from './fees/fees.module';
import { ClassesModule } from './classes/classes.module';
import { PortalModule } from './portal/portal.module';
import { AcademicAdminModule } from './academic-admin/academic-admin.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { TeachersModule } from './teachers/teachers.module';
import { GuardiansModule } from './guardians/guardians.module';
import { SuperAdminModule } from './super-admin/super-admin.module';
import { OperationalAlertsModule } from './operational-alerts/operational-alerts.module';
import { SystemHealthModule } from './system-health/system-health.module';
import { LibraryModule } from './library/library.module';
import { TransportModule } from './transport/transport.module';
import { HrPayrollModule } from './hr-payroll/hr-payroll.module';
import { AccountingModule } from './accounting/accounting.module';
import { HomeworkAdminModule } from './homework-admin/homework-admin.module';
import { SchoolReportsModule } from './school-reports/school-reports.module';
import { SchoolAnnouncementsModule } from './school-announcements/school-announcements.module';
@Module({ imports: [ConfigModule.forRoot({ isGlobal: true }), AuthModule, StudentsModule, AdmissionsModule, AttendanceModule, FeesModule, ClassesModule, PortalModule, AcademicAdminModule, DashboardModule, TeachersModule, GuardiansModule, SuperAdminModule, OperationalAlertsModule, SystemHealthModule, LibraryModule, TransportModule, HrPayrollModule, AccountingModule, HomeworkAdminModule, SchoolReportsModule, SchoolAnnouncementsModule], controllers: [HealthController], providers: [{ provide: APP_GUARD, useClass: AuthRateLimitGuard }] })
export class AppModule {}
