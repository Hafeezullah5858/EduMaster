import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import type { Request } from 'express';

export interface PortalRequest extends Request {
  user?: { sub: string; schoolId: string; role: string; portal: true };
}

@Injectable()
export class PortalAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<PortalRequest>();
    const header = req.headers['authorization'];
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    try {
      const claims = await this.jwt.verifyAsync<{ sub: string; schoolId: string; role: string; portal?: boolean; tokenVersion?: number }>(header.slice(7));
      if (!claims.sub || !claims.schoolId || claims.portal !== true || !['student', 'teacher', 'parent'].includes(claims.role)) throw new Error('Invalid portal claims');
      const account = await this.prisma.portalAccount.findFirst({
        where: {
          id: claims.sub,
          schoolId: claims.schoolId,
          role: claims.role.toUpperCase() as 'STUDENT' | 'TEACHER' | 'PARENT',
          isActive: true,
          revokedAt: null,
          school: { status: { in: ['TRIAL', 'ACTIVE'] } },
          OR: [
            { role: 'STUDENT', student: { isActive: true } },
            { role: 'TEACHER', teacher: { isActive: true } },
            { role: 'PARENT', guardian: { isActive: true } },
          ],
        },
        select: { id: true, tokenVersion: true },
      });
      if (!account || claims.tokenVersion !== account.tokenVersion) throw new Error('Portal account or session is inactive');
      const maintenance = await this.prisma.platformSetting.findUnique({ where: { key: 'maintenanceMode' }, select: { value: true } });
      if (maintenance?.value === true) throw new ForbiddenException('EduMaster is temporarily in maintenance mode. Please try again later.');
      const appModule = claims.role === 'teacher' ? 'teacher_app' : claims.role === 'student' ? 'student_app' : 'parent_app';
      const appPolicy = await this.prisma.platformModuleSetting.findUnique({ where: { moduleKey: appModule }, select: { enabled: true, maintenanceMessage: true } });
      const schoolAppPolicy = await this.prisma.schoolModuleSetting.findUnique({ where: { schoolId_moduleKey: { schoolId: claims.schoolId, moduleKey: appModule } }, select: { enabled: true } });
      if (appPolicy?.enabled === false || schoolAppPolicy?.enabled === false) throw new ForbiddenException(appPolicy?.maintenanceMessage || 'This mobile application has been disabled by EduMaster administrator.');
      const route = req.url.split('?')[0];
      const featureKey = route.includes('/announcements') ? 'announcements' : route.includes('/messages') ? 'messaging' : route.includes('/homework') ? 'homework' : route.includes('/attendance') ? 'attendance' : route.includes('/results') || route.includes('/exams') ? 'exams' : route.includes('/children') ? 'parents' : route.includes('/student/') ? 'students' : route.includes('/teacher/') ? 'teachers' : null;
      if (featureKey) {
        const [globalFeature, schoolFeature] = await Promise.all([
          this.prisma.platformModuleSetting.findUnique({ where: { moduleKey: featureKey }, select: { enabled: true, maintenanceMessage: true } }),
          this.prisma.schoolModuleSetting.findUnique({ where: { schoolId_moduleKey: { schoolId: claims.schoolId, moduleKey: featureKey } }, select: { enabled: true } }),
        ]);
        if (globalFeature?.enabled === false || schoolFeature?.enabled === false) throw new ForbiddenException(globalFeature?.maintenanceMessage || 'This mobile feature has been disabled by EduMaster administrator.');
      }
      req.user = { sub: claims.sub, schoolId: claims.schoolId, role: claims.role, portal: true };
      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      throw new UnauthorizedException('Invalid, expired, or inactive portal access');
    }
  }
}
