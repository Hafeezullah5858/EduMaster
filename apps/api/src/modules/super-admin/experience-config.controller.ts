import { Body, ConflictException, Controller, ForbiddenException, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../../prisma/prisma.service';

const AREAS = ['navigation', 'dashboards'] as const;
type Area = typeof AREAS[number];

@Controller('super-admin/experience-config')
@UseGuards(JwtAuthGuard)
export class ExperienceConfigController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':area')
  async getConfig(@CurrentUser() user: { role: string }, @Param('area') area: string, @Query('schoolId') schoolId?: string) {
    this.assertSuperAdmin(user.role);
    const key = await this.key(area, schoolId);
    const setting = await this.prisma.platformSetting.findUnique({ where: { key } });
    return { area, schoolId: schoolId ?? null, value: setting?.value ?? this.defaultValue(area), configured: !!setting };
  }

  @Get(':area/history')
  async history(@CurrentUser() user: { role: string }, @Param('area') area: string, @Query('schoolId') schoolId?: string) {
    this.assertSuperAdmin(user.role);
    await this.key(area, schoolId);
    const logs = await this.prisma.platformAuditLog.findMany({
      where: { action: 'platform_experience_config.updated', entityType: 'platform_setting' },
      orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, actorUserId: true, metadata: true, createdAt: true },
    });
    return { items: logs.filter(log => {
      const meta = log.metadata as Record<string, unknown> | null;
      return meta?.area === area && (meta?.schoolId ?? null) === (schoolId ?? null);
    }) };
  }

  @Post(':area/restore/:auditId')
  async restore(@CurrentUser() user: { role: string; sub: string }, @Param('area') area: string, @Param('auditId') auditId: string, @Query('schoolId') schoolId?: string) {
    this.assertSuperAdmin(user.role);
    const key = await this.key(area, schoolId);
    const audit = await this.prisma.platformAuditLog.findFirst({ where: { id: auditId, action: 'platform_experience_config.updated', entityType: 'platform_setting' } });
    const metadata = audit?.metadata as Record<string, unknown> | null;
    if (!audit || metadata?.area !== area || (metadata?.schoolId ?? null) !== (schoolId ?? null) || metadata?.previous === null || metadata?.previous === undefined) {
      throw new ConflictException('This configuration revision cannot be restored');
    }
    const value = metadata.previous as Record<string, unknown>;
    if (area === 'navigation') this.validateNavigation(value);
    if (area === 'dashboards') this.validateDashboards(value);
    return this.prisma.$transaction(async tx => {
      const previous = await tx.platformSetting.findUnique({ where: { key } });
      const setting = await tx.platformSetting.upsert({
        where: { key }, create: { key, value: value as Prisma.InputJsonValue, updatedByUserId: user.sub },
        update: { value: value as Prisma.InputJsonValue, updatedByUserId: user.sub },
      });
      await tx.platformAuditLog.create({ data: {
        actorUserId: user.sub, action: 'platform_experience_config.restored', entityType: 'platform_setting', entityId: setting.id,
        metadata: { area, schoolId: schoolId ?? null, restoredFromAuditId: auditId, previous: previous?.value ?? null, current: setting.value } as Prisma.InputJsonValue,
      }});
      return { area, schoolId: schoolId ?? null, value: setting.value, restored: true };
    });
  }

  @Patch(':area')
  async saveConfig(@CurrentUser() user: { role: string; sub: string }, @Param('area') area: string, @Body() body: { value?: unknown; schoolId?: string | null }) {
    this.assertSuperAdmin(user.role);
    const schoolId = body?.schoolId || undefined;
    const key = await this.key(area, schoolId);
    const value = body?.value;
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ConflictException('Configuration must be a JSON object');
    const serialized = JSON.stringify(value);
    if (serialized.length > 20000) throw new ConflictException('Configuration is too large (20 KB maximum)');
    if (area === 'navigation') this.validateNavigation(value as Record<string, unknown>);
    if (area === 'dashboards') this.validateDashboards(value as Record<string, unknown>);
    return this.prisma.$transaction(async (tx) => {
      const previous = await tx.platformSetting.findUnique({ where: { key } });
      const setting = await tx.platformSetting.upsert({
        where: { key },
        create: { key, value: value as Prisma.InputJsonValue, updatedByUserId: user.sub },
        update: { value: value as Prisma.InputJsonValue, updatedByUserId: user.sub },
      });
      await tx.platformAuditLog.create({ data: {
        actorUserId: user.sub,
        action: 'platform_experience_config.updated',
        entityType: 'platform_setting',
        entityId: setting.id,
        metadata: { area, schoolId: schoolId ?? null, previous: previous?.value ?? null, current: setting.value } as Prisma.InputJsonValue,
      }});
      return { area, schoolId: schoolId ?? null, value: setting.value, configured: true };
    });
  }

  private async key(area: string, schoolId?: string): Promise<string> {
    if (!AREAS.includes(area as Area)) throw new ConflictException('Unknown experience configuration area');
    if (schoolId) {
      const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { id: true } });
      if (!school) throw new ConflictException('Selected school does not exist');
      return `experience.school.${schoolId}.${area}`;
    }
    return `experience.${area}`;
  }

  private defaultValue(area: string) {
    return area === 'navigation'
      ? { schoolAdmin: [], teacher: [], student: [], parent: [] }
      : { schoolAdmin: [], teacher: [], student: [], parent: [] };
  }

  private validateNavigation(value: Record<string, unknown>) {
    const roles = ['schoolAdmin', 'teacher', 'student', 'parent'];
    for (const role of roles) {
      const items = value[role];
      if (items === undefined) continue;
      if (!Array.isArray(items) || items.length > 100) throw new ConflictException(`navigation.${role} must be an array of at most 100 items`);
      for (const item of items) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) throw new ConflictException('Each navigation item must be an object');
        const row = item as Record<string, unknown>;
        if (typeof row.key !== 'string' || !/^[a-z0-9_-]{2,64}$/.test(row.key) || typeof row.label !== 'string' || row.label.trim().length < 1 || row.label.length > 80 || typeof row.enabled !== 'boolean' || typeof row.visible !== 'boolean') {
          throw new ConflictException('Navigation items require key, label, enabled and visible fields');
        }
      }
    }
  }

  private validateDashboards(value: Record<string, unknown>) {
    for (const role of ['schoolAdmin', 'teacher', 'student', 'parent']) {
      const widgets = value[role];
      if (widgets === undefined) continue;
      if (!Array.isArray(widgets) || widgets.length > 60) throw new ConflictException(`dashboards.${role} must be an array of at most 60 widgets`);
      for (const widget of widgets) {
        if (!widget || typeof widget !== 'object' || Array.isArray(widget)) throw new ConflictException('Each dashboard widget must be an object');
        const row = widget as Record<string, unknown>;
        if (typeof row.key !== 'string' || !/^[a-z0-9_-]{2,64}$/.test(row.key) || typeof row.enabled !== 'boolean' || typeof row.order !== 'number' || !Number.isInteger(row.order) || row.order < 0 || row.order > 1000) {
          throw new ConflictException('Dashboard widgets require key, enabled and integer order fields');
        }
      }
    }
  }

  private assertSuperAdmin(role: string) {
    if (role !== 'super_admin') throw new ForbiddenException('Super Admin access required');
  }
}
