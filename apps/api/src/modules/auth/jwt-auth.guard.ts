import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import type { Request } from 'express';

export interface AuthRequest extends Request {
  user?: { sub: string; schoolId: string; role: string; portal?: boolean; tokenVersion?: number; sid?: string };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  private moduleKeyForPath(rawPath: string): string | null {
    const path = rawPath.split('?')[0].replace(/^\/api\/v[0-9]+\//, '').replace(/^\//, '');
    if (path.startsWith('students')) return 'students';
    if (path.startsWith('admissions')) return 'admissions';
    if (path.startsWith('teachers')) return 'teachers';
    if (path.startsWith('guardians')) return 'parents';
    if (path.startsWith('attendance')) return 'attendance';
    if (path.startsWith('classes')) return 'classes';
    if (path.startsWith('fees')) return 'fees';
    if (path.startsWith('library')) return 'library';
    if (path.startsWith('transport')) return 'transport';
    if (path.startsWith('school-announcements')) return 'announcements';
    if (path.startsWith('school-reports')) return 'reports';
    if (path.startsWith('homework-admin')) return 'homework';
    if (path.startsWith('hr-payroll')) return 'hr_payroll';
    if (path.startsWith('accounting')) return 'accounting';
    if (path.startsWith('academic-admin/subjects') || path.startsWith('academic-admin/teacher-assignments')) return 'classes';
    if (path.startsWith('academic-admin/timetable')) return 'timetable';
    if (path.startsWith('academic-admin/exams') || path.startsWith('academic-admin/results')) return 'exams';
    if (path.startsWith('portal')) return 'messaging';
    return null;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const header = req.headers['authorization'];
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');

    let claims: { sub: string; schoolId: string; role: string; portal?: boolean; tokenVersion?: number; sid?: string };
    try {
      claims = await this.jwt.verifyAsync<{ sub: string; schoolId: string; role: string; portal?: boolean; tokenVersion?: number; sid?: string }>(header.slice(7));
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    if (!claims.sub || !claims.schoolId || !claims.role || !claims.sid || claims.portal === true) {
      throw new UnauthorizedException('Invalid staff access token');
    }

    const membership = await this.prisma.schoolMembership.findFirst({
      where: {
        userId: claims.sub,
        schoolId: claims.schoolId,
        role: claims.role,
        user: { status: 'ACTIVE' },
        school: claims.role === 'super_admin' ? undefined : { status: { in: ['TRIAL', 'ACTIVE'] } },
      },
      select: { id: true, user: { select: { tokenVersion: true } } },
    });
    if (!membership || claims.tokenVersion !== membership.user.tokenVersion) throw new UnauthorizedException('Membership or session is no longer active');
    const activeSession = await this.prisma.userSession.findFirst({ where: { id: claims.sid, userId: claims.sub, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } });
    if (!activeSession) throw new UnauthorizedException('Session has expired or been revoked');

    // Super Admin access is global and must remain available to resolve school billing issues.
    if (claims.role !== 'super_admin') {
      const subscription = await this.prisma.schoolSubscription.findFirst({
        where: { schoolId: claims.schoolId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, status: true, startsAt: true, endsAt: true },
      });
      if (subscription) {
        const now = new Date();
        const expired = subscription.endsAt !== null && subscription.endsAt <= now;
        const notStarted = subscription.startsAt > now;
        if (expired && ['TRIAL', 'ACTIVE', 'PAST_DUE'].includes(subscription.status)) {
          await this.prisma.schoolSubscription.updateMany({
            where: { id: subscription.id, status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } },
            data: { status: 'EXPIRED' },
          });
          throw new ForbiddenException('School subscription has expired. Contact EduMaster administrator to renew access.');
        }
        if (notStarted || ['PAST_DUE', 'CANCELLED', 'EXPIRED'].includes(subscription.status)) {
          throw new ForbiddenException('School subscription is not active. Contact EduMaster administrator.');
        }
      }
    }

    if (claims.role !== 'super_admin') {
      const maintenance = await this.prisma.platformSetting.findUnique({ where: { key: 'maintenanceMode' }, select: { value: true } });
      if (maintenance?.value === true) throw new ForbiddenException('EduMaster is temporarily in maintenance mode. Please try again later.');
    }

    // Enforce Super Admin module policy on every school-admin API request.
    // `visible` controls navigation only; `enabled` is the server-side access switch.
    if (claims.role !== 'super_admin') {
      const moduleKey = this.moduleKeyForPath(req.url || '');
      if (moduleKey) {
        const [platformPolicy, schoolPolicy] = await Promise.all([
          this.prisma.platformModuleSetting.findUnique({ where: { moduleKey }, select: { enabled: true, maintenanceMessage: true } }),
          this.prisma.schoolModuleSetting.findUnique({ where: { schoolId_moduleKey: { schoolId: claims.schoolId, moduleKey } }, select: { enabled: true } }),
        ]);
        if (platformPolicy?.enabled === false || schoolPolicy?.enabled === false) {
          throw new ForbiddenException(platformPolicy?.maintenanceMessage || 'This module has been disabled by EduMaster administrator.');
        }
      }
    }

    req.user = { sub: claims.sub, schoolId: claims.schoolId, role: claims.role, sid: claims.sid };
    return true;
  }
}
