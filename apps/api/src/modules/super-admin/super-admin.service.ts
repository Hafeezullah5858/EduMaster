import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSchoolDto, UpdateSchoolStatusDto, InviteSchoolAdminDto, CreateSubscriptionPlanDto, UpdateSubscriptionPlanDto, AssignSchoolSubscriptionDto, RecordManualSubscriptionPaymentDto, UpdatePlatformModuleSettingDto, UpdateSchoolModuleSettingDto, UpdateSchoolProfileDto, CreatePlatformAnnouncementDto, UpdatePlatformAnnouncementDto, UpdatePlatformSettingDto, UpdateSupportTicketDto, CreateSupportTicketDto } from './super-admin.dto';

@Injectable()
export class SuperAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async securityOverview() {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const securityActions = ['auth.login.failed', 'auth.login.locked', 'auth.login.succeeded', 'auth.portal_login.failed', 'auth.portal_login.succeeded', 'auth.mfa.failed', 'auth.mfa.locked', 'auth.login.blocked_locked'];
    const where: Prisma.PlatformAuditLogWhereInput = { action: { in: securityActions }, createdAt: { gte: since } };
    const [failedLogins, portalFailures, successfulLogins, recentEvents, lockedUsers] = await Promise.all([
      this.prisma.platformAuditLog.count({ where: { ...where, action: { in: ['auth.login.failed', 'auth.login.locked'] } } }),
      this.prisma.platformAuditLog.count({ where: { ...where, action: 'auth.portal_login.failed' } }),
      this.prisma.platformAuditLog.count({ where: { ...where, action: { in: ['auth.login.succeeded', 'auth.portal_login.succeeded'] } } }),
      this.prisma.platformAuditLog.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100, select: { id: true, actorUserId: true, action: true, entityType: true, entityId: true, metadata: true, createdAt: true } }),
      this.prisma.user.count({ where: { lockedUntil: { gt: new Date() } } }),
    ]);
    return { window: '24h', since, totals: { failedLogins, portalFailures, successfulLogins, lockedUsers }, recentEvents };
  }

  async listAuditLogs(options: { page?: number; pageSize?: number; action?: string; entityType?: string; from?: string; to?: string }) {
    const page = options.page ?? 1;
    const pageSize = options.pageSize ?? 50;
    if (!Number.isInteger(page) || page < 1) throw new ConflictException('page must be a positive whole number');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new ConflictException('pageSize must be a whole number from 1 to 100');
    const action = options.action?.trim().slice(0, 120);
    const entityType = options.entityType?.trim().slice(0, 120);
    const where: Prisma.PlatformAuditLogWhereInput = {};
    if (action) where.action = { contains: action, mode: 'insensitive' };
    if (entityType) where.entityType = { contains: entityType, mode: 'insensitive' };
    if (options.from || options.to) {
      const from = options.from ? new Date(options.from) : undefined;
      const to = options.to ? new Date(options.to) : undefined;
      if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) throw new ConflictException('Invalid audit date range');
      if (from && to && from > to) throw new ConflictException('Audit start date must not be after end date');
      where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
    }
    const [total, items] = await this.prisma.$transaction([
      this.prisma.platformAuditLog.count({ where }),
      this.prisma.platformAuditLog.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }),
    ]);
    return { items, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
  }

  private readonly moduleCatalog = [
    { key: 'students', label: 'Students' }, { key: 'admissions', label: 'Admissions' }, { key: 'teachers', label: 'Teachers' },
    { key: 'parents', label: 'Parents & Guardians' }, { key: 'attendance', label: 'Attendance' },
    { key: 'classes', label: 'Classes & Subjects' }, { key: 'timetable', label: 'Timetable' },
    { key: 'homework', label: 'Homework' }, { key: 'exams', label: 'Examinations' },
    { key: 'fees', label: 'Fees & Accounts' }, { key: 'library', label: 'Library' }, { key: 'transport', label: 'Transport' }, { key: 'hr_payroll', label: 'HR & Payroll' }, { key: 'accounting', label: 'Accounting & Ledger' }, { key: 'reports', label: 'Reports' },
    { key: 'announcements', label: 'School Announcements' }, { key: 'messaging', label: 'Messaging' }, { key: 'teacher_app', label: 'Teacher App' },
    { key: 'student_app', label: 'Student App' }, { key: 'parent_app', label: 'Parent App' },
  ] as const;

  async listPlatformModuleSettings() {
    const rows = await this.prisma.platformModuleSetting.findMany();
    const byKey = new Map(rows.map((row) => [row.moduleKey, row]));
    return this.moduleCatalog.map((module) => ({ ...module, enabled: byKey.get(module.key)?.enabled ?? true, visible: byKey.get(module.key)?.visible ?? true, maintenanceMessage: byKey.get(module.key)?.maintenanceMessage ?? null, configured: byKey.has(module.key) }));
  }

  async updatePlatformModuleSetting(moduleKey: string, dto: UpdatePlatformModuleSettingDto, actorUserId: string) {
    if (!this.moduleCatalog.some((module) => module.key === moduleKey)) throw new NotFoundException('Unknown platform module');
    return this.prisma.$transaction(async (tx) => {
      const setting = await tx.platformModuleSetting.upsert({ where: { moduleKey }, create: { moduleKey, enabled: dto.enabled, visible: dto.visible ?? true, maintenanceMessage: dto.maintenanceMessage?.trim() || null, updatedByUserId: actorUserId }, update: { enabled: dto.enabled, visible: dto.visible, maintenanceMessage: dto.maintenanceMessage === undefined ? undefined : dto.maintenanceMessage.trim() || null, updatedByUserId: actorUserId } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'platform_module.setting.updated', entityType: 'platform_module_setting', entityId: setting.id, metadata: { moduleKey, enabled: setting.enabled, visible: setting.visible } } });
      return setting;
    });
  }

  async listSchoolModuleSettings(schoolId: string) {
    const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { id: true } });
    if (!school) throw new NotFoundException('School not found');
    const [platformRows, overrides] = await this.prisma.$transaction([this.prisma.platformModuleSetting.findMany(), this.prisma.schoolModuleSetting.findMany({ where: { schoolId } })]);
    const globalByKey = new Map(platformRows.map((row) => [row.moduleKey, row]));
    const schoolByKey = new Map(overrides.map((row) => [row.moduleKey, row]));
    return this.moduleCatalog.map((module) => {
      const global = globalByKey.get(module.key); const local = schoolByKey.get(module.key);
      const enabled = (global?.enabled ?? true) && (local?.enabled ?? true);
      const visible = (global?.visible ?? true) && (local?.visible ?? true);
      return { ...module, enabled, visible, platformEnabled: global?.enabled ?? true, schoolOverride: local ? { enabled: local.enabled, visible: local.visible, adminNote: local.adminNote } : null, effectiveAccess: enabled && visible };
    });
  }

  async updateSchoolModuleSetting(schoolId: string, moduleKey: string, dto: UpdateSchoolModuleSettingDto, actorUserId: string) {
    if (!this.moduleCatalog.some((module) => module.key === moduleKey)) throw new NotFoundException('Unknown platform module');
    return this.prisma.$transaction(async (tx) => {
      const school = await tx.school.findUnique({ where: { id: schoolId }, select: { id: true } });
      if (!school) throw new NotFoundException('School not found');
      const setting = await tx.schoolModuleSetting.upsert({ where: { schoolId_moduleKey: { schoolId, moduleKey } }, create: { schoolId, moduleKey, enabled: dto.enabled, visible: dto.visible ?? true, adminNote: dto.adminNote?.trim() || null, updatedByUserId: actorUserId }, update: { enabled: dto.enabled, visible: dto.visible, adminNote: dto.adminNote === undefined ? undefined : dto.adminNote.trim() || null, updatedByUserId: actorUserId } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'school_module.setting.updated', entityType: 'school_module_setting', entityId: setting.id, metadata: { schoolId, moduleKey, enabled: setting.enabled, visible: setting.visible } } });
      return setting;
    });
  }

  async resetSchoolModuleSetting(schoolId: string, moduleKey: string, actorUserId: string) {
    if (!this.moduleCatalog.some((module) => module.key === moduleKey)) throw new NotFoundException('Unknown platform module');
    return this.prisma.$transaction(async (tx) => {
      const deleted = await tx.schoolModuleSetting.deleteMany({ where: { schoolId, moduleKey } });
      if (!deleted.count) throw new NotFoundException('School module override not found');
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'school_module.setting.reset', entityType: 'school', entityId: schoolId, metadata: { schoolId, moduleKey } } });
      return { reset: true, moduleKey };
    });
  }

  private csv(rows: unknown[][]) {
    const cell = (value: unknown) => {
      const raw = value === null || value === undefined ? '' : value instanceof Date ? value.toISOString() : typeof value === 'string' ? value : String(value);
      const safe = /^[\s]*[=+@\-]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    return rows.map((row) => row.map(cell).join(',')).join('\r\n');
  }

  async exportSchoolsCsv() {
    const rows = await this.prisma.school.findMany({ take: 10000, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], include: { _count: { select: { students: true, teachers: true, memberships: true } } } });
    return this.csv([['id','name','slug','email','phone','status','preferredLocale','students','teachers','memberships','createdAt'], ...rows.map(x => [x.id,x.name,x.slug,x.email,x.phone,x.status,x.preferredLocale,x._count.students,x._count.teachers,x._count.memberships,x.createdAt])]);
  }

  async exportSubscriptionsCsv() {
    const rows = await this.prisma.schoolSubscription.findMany({ take: 10000, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], include: { school: { select: { name: true, slug: true } }, plan: { select: { code: true, name: true, billingInterval: true, pricePkr: true } } } });
    return this.csv([['id','school','schoolSlug','planCode','planName','billingInterval','pricePkr','status','startsAt','endsAt','createdAt'], ...rows.map(x => [x.id,x.school.name,x.school.slug,x.plan.code,x.plan.name,x.plan.billingInterval,x.plan.pricePkr.toString(),x.status,x.startsAt,x.endsAt,x.createdAt])]);
  }

  async exportManualCollectionsCsv() {
    const rows = await this.prisma.manualSubscriptionPayment.findMany({ take: 10000, orderBy: [{ receivedAt: 'desc' }, { id: 'asc' }], include: { school: { select: { name: true, slug: true } }, subscription: { include: { plan: { select: { code: true, name: true } } } } } });
    return this.csv([['receiptNo','school','schoolSlug','planCode','planName','amountPkr','method','reference','receivedAt','recordedByUserId','notes'], ...rows.map(x => [x.receiptNo,x.school.name,x.school.slug,x.subscription.plan.code,x.subscription.plan.name,x.amountPkr.toString(),x.method,x.reference,x.receivedAt,x.recordedByUserId,x.notes])]);
  }

  async exportAuditLogsCsv(options: { action?: string; entityType?: string; from?: string; to?: string }) {
    const where: Prisma.PlatformAuditLogWhereInput = {};
    const action = options.action?.trim().slice(0, 120);
    const entityType = options.entityType?.trim().slice(0, 120);
    if (action) where.action = { contains: action, mode: 'insensitive' };
    if (entityType) where.entityType = { contains: entityType, mode: 'insensitive' };
    if (options.from || options.to) {
      const from = options.from ? new Date(options.from) : undefined;
      const to = options.to ? new Date(options.to) : undefined;
      if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) throw new ConflictException('Invalid audit export date range');
      if (from && to && from > to) throw new ConflictException('Audit export start date must not be after end date');
      where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
    }
    const rows = await this.prisma.platformAuditLog.findMany({ where, take: 10000, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
    const cell = (value: unknown) => {
      const raw = value === null || value === undefined ? '' : typeof value === 'string' ? value : (JSON.stringify(value) ?? String(value));
      // Quote every field and neutralize spreadsheet formula prefixes.
      const safe = /^[\s]*[=+@\-]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = ['id', 'createdAt', 'actorUserId', 'action', 'entityType', 'entityId', 'metadata'];
    const lines = rows.map((row) => [row.id, row.createdAt.toISOString(), row.actorUserId, row.action, row.entityType, row.entityId, row.metadata].map(cell).join(','));
    return [header.join(','), ...lines].join('\r\n');
  }

  private readonly platformSettingKeys = ['brandName', 'defaultLocale', 'currency', 'timezone', 'maintenanceMode', 'maxUploadMb', 'sessionLifetimeMinutes'] as const;

  async listPlatformSettings() {
    const rows = await this.prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
    return this.platformSettingKeys.map((key) => ({ key, value: rows.find((row) => row.key === key)?.value ?? this.defaultPlatformSetting(key), configured: rows.some((row) => row.key === key) }));
  }

  private defaultPlatformSetting(key: string): unknown {
    const defaults: Record<string, unknown> = { brandName: 'EduMaster', defaultLocale: 'en', currency: 'PKR', timezone: 'Asia/Karachi', maintenanceMode: false, maxUploadMb: 10, sessionLifetimeMinutes: 480 };
    return defaults[key];
  }

  async updatePlatformSetting(key: string, dto: UpdatePlatformSettingDto, actorUserId: string) {
    if (!this.platformSettingKeys.includes(key as any)) throw new NotFoundException('Unknown platform setting');
    const value = dto.value;
    const valid = key === 'brandName' ? typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= 100
      : key === 'defaultLocale' ? value === 'en' || value === 'ur'
      : key === 'currency' ? value === 'PKR'
      : key === 'timezone' ? typeof value === 'string' && value.length <= 64 && value.length > 0
      : key === 'maintenanceMode' ? typeof value === 'boolean'
      : key === 'maxUploadMb' ? typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 100
      : typeof value === 'number' && Number.isInteger(value) && value >= 15 && value <= 1440;
    if (!valid) throw new ConflictException(`Invalid value for platform setting: ${key}`);
    return this.prisma.$transaction(async (tx) => {
      const setting = await tx.platformSetting.upsert({ where: { key }, create: { key, value: value as Prisma.InputJsonValue, updatedByUserId: actorUserId }, update: { value: value as Prisma.InputJsonValue, updatedByUserId: actorUserId } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'platform_setting.updated', entityType: 'platform_setting', entityId: setting.id, metadata: { key, value: value as Prisma.InputJsonValue } } });
      return { key: setting.key, value: setting.value, configured: true };
    });
  }

  async listCurrentAnnouncements(schoolId: string, role: string) {
    const now = new Date();
    return this.prisma.platformAnnouncement.findMany({ where: { isActive: true, AND: [{ OR: [{ schoolId: null }, { schoolId }] }, { startsAt: { lte: now } }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, { OR: [{ audienceRoles: { isEmpty: true } }, { audienceRoles: { has: role } }] }] }, orderBy: [{ startsAt: 'desc' }, { createdAt: 'desc' }], select: { id: true, title: true, message: true, startsAt: true, endsAt: true, createdAt: true } });
  }

  async createSupportTicket(schoolId: string, dto: CreateSupportTicketDto, actorUserId: string) {
    const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { id: true } });
    if (!school) throw new NotFoundException('School not found');
    return this.prisma.$transaction(async (tx) => {
      const ticket = await tx.supportTicket.create({ data: { schoolId, subject: dto.subject.trim(), description: dto.description.trim(), priority: dto.priority ?? 'NORMAL', createdByUserId: actorUserId } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'support_ticket.created', entityType: 'support_ticket', entityId: ticket.id, metadata: { schoolId, subject: ticket.subject, priority: ticket.priority } } });
      return ticket;
    });
  }

  async listSchoolSupportTickets(schoolId: string) {
    return this.prisma.supportTicket.findMany({ where: { schoolId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100, select: { id: true, subject: true, description: true, status: true, priority: true, resolutionNotes: true, createdAt: true, updatedAt: true, closedAt: true } });
  }

  async listPlatformAnnouncements() {
    return this.prisma.platformAnnouncement.findMany({ include: { school: { select: { id: true, name: true, slug: true } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 200 });
  }

  async createPlatformAnnouncement(dto: CreatePlatformAnnouncementDto, actorUserId: string) {
    const startsAt = dto.startsAt ? new Date(dto.startsAt) : new Date();
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if (endsAt && endsAt <= startsAt) throw new ConflictException('Announcement end must be after its start');
    if (dto.schoolId && !(await this.prisma.school.findUnique({ where: { id: dto.schoolId }, select: { id: true } }))) throw new NotFoundException('School not found');
    return this.prisma.$transaction(async (tx) => {
      const announcement = await tx.platformAnnouncement.create({ data: { schoolId: dto.schoolId || null, title: dto.title.trim(), message: dto.message.trim(), audienceRoles: dto.audienceRoles ?? [], startsAt, endsAt, createdByUserId: actorUserId } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'platform_announcement.created', entityType: 'platform_announcement', entityId: announcement.id, metadata: { schoolId: announcement.schoolId, audienceRoles: announcement.audienceRoles, title: announcement.title } } });
      return announcement;
    });
  }

  async updatePlatformAnnouncement(id: string, dto: UpdatePlatformAnnouncementDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.platformAnnouncement.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Announcement not found');
      const startsAt = dto.startsAt ? new Date(dto.startsAt) : before.startsAt;
      const endsAt = dto.endsAt ? new Date(dto.endsAt) : dto.endsAt === null ? null : before.endsAt;
      if (endsAt && endsAt <= startsAt) throw new ConflictException('Announcement end must be after its start');
      const updated = await tx.platformAnnouncement.update({ where: { id }, data: { title: dto.title?.trim(), message: dto.message?.trim(), isActive: dto.isActive, startsAt: dto.startsAt ? startsAt : undefined, endsAt: dto.endsAt !== undefined ? endsAt : undefined } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'platform_announcement.updated', entityType: 'platform_announcement', entityId: id, metadata: { beforeActive: before.isActive, afterActive: updated.isActive } } });
      return updated;
    });
  }

  async listSupportTickets(options: { page?: number; pageSize?: number; status?: string; schoolId?: string }) {
    const page = options.page ?? 1; const pageSize = options.pageSize ?? 25;
    if (!Number.isInteger(page) || page < 1) throw new ConflictException('page must be a positive whole number');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new ConflictException('pageSize must be a whole number from 1 to 100');
    if (options.status && !['OPEN', 'IN_PROGRESS', 'WAITING_FOR_SCHOOL', 'RESOLVED', 'CLOSED'].includes(options.status)) throw new ConflictException('Invalid ticket status');
    const where: Prisma.SupportTicketWhereInput = { ...(options.status ? { status: options.status } : {}), ...(options.schoolId ? { schoolId: options.schoolId } : {}) };
    const [total, items] = await this.prisma.$transaction([this.prisma.supportTicket.count({ where }), this.prisma.supportTicket.findMany({ where, include: { school: { select: { id: true, name: true, slug: true } } }, skip: (page - 1) * pageSize, take: pageSize, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] })]);
    return { items, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
  }

  async updateSupportTicket(id: string, dto: UpdateSupportTicketDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.supportTicket.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Support ticket not found');
      if (dto.assignedToUserId) {
        const assignee = await tx.schoolMembership.findFirst({ where: { userId: dto.assignedToUserId, role: 'super_admin', user: { status: 'ACTIVE' } }, select: { id: true } });
        if (!assignee) throw new ConflictException('Ticket assignee must be an active Super Admin member');
      }
      const status = dto.status ?? before.status;
      const updated = await tx.supportTicket.update({ where: { id }, data: { status, priority: dto.priority, assignedToUserId: dto.assignedToUserId, resolutionNotes: dto.resolutionNotes, closedAt: ['RESOLVED', 'CLOSED'].includes(status) ? before.closedAt ?? new Date() : null } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'support_ticket.updated', entityType: 'support_ticket', entityId: id, metadata: { beforeStatus: before.status, afterStatus: updated.status, beforePriority: before.priority, afterPriority: updated.priority, assignedToUserId: updated.assignedToUserId } } });
      return updated;
    });
  }

  async listPlatformUsers(options: { page?: number; pageSize?: number; search?: string; status?: string }) {
    const page = options.page ?? 1; const pageSize = options.pageSize ?? 25;
    if (!Number.isInteger(page) || page < 1) throw new ConflictException('page must be a positive whole number');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new ConflictException('pageSize must be a whole number from 1 to 100');
    if (options.status && !['INVITED', 'ACTIVE', 'SUSPENDED'].includes(options.status)) throw new ConflictException('Invalid user status filter');
    const search = options.search?.trim().slice(0, 120);
    const where: Prisma.UserWhereInput = { ...(options.status ? { status: options.status as any } : {}), ...(search ? { OR: [{ email: { contains: search, mode: 'insensitive' } }, { fullName: { contains: search, mode: 'insensitive' } }] } : {}) };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], select: { id: true, email: true, fullName: true, status: true, preferredLocale: true, failedLoginAttempts: true, lockedUntil: true, lastLoginAt: true, createdAt: true, memberships: { select: { role: true, school: { select: { id: true, name: true, slug: true, status: true } } } } } }),
    ]);
    return { items, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
  }

  async listUserSessions(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new NotFoundException('User not found');
    const sessions = await this.prisma.userSession.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, deviceLabel: true, userAgent: true, ipAddress: true, createdAt: true, expiresAt: true, revokedAt: true } });
    const now = new Date();
    return sessions.map((session) => ({ ...session, status: session.revokedAt ? 'REVOKED' : session.expiresAt <= now ? 'EXPIRED' : 'ACTIVE' }));
  }

  async revokeUserSession(userId: string, sessionId: string, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.userSession.updateMany({ where: { id: sessionId, userId, revokedAt: null }, data: { revokedAt: new Date() } });
      if (!result.count) throw new NotFoundException('Active user session not found');
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'platform_user.session.revoked', entityType: 'user_session', entityId: sessionId, metadata: { userId } } });
      return { revoked: true };
    });
  }

  async revokeAllUserSessions(userId: string, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { id: true } });
      if (!user) throw new NotFoundException('User not found');
      const result = await tx.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'platform_user.sessions.revoked_all', entityType: 'user', entityId: userId, metadata: { revokedCount: result.count } } });
      return { revokedCount: result.count };
    });
  }

  async updatePlatformUserStatus(userId: string, status: 'ACTIVE' | 'SUSPENDED', actorUserId: string) {
    if (userId === actorUserId && status === 'SUSPENDED') throw new ConflictException('You cannot suspend your own Super Admin account');
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({ where: { id: userId }, select: { id: true, email: true, fullName: true, status: true } });
      if (!before) throw new NotFoundException('User not found');
      const updated = await tx.user.update({ where: { id: userId }, data: { status, tokenVersion: { increment: 1 } }, select: { id: true, email: true, fullName: true, status: true } });
      await tx.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'platform_user.status.updated', entityType: 'user', entityId: userId, metadata: { beforeStatus: before.status, afterStatus: status, email: before.email } } });
      return updated;
    });
  }

  async issuePasswordResetToken(userId: string, actorUserId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, status: true } });
    if (!user) throw new NotFoundException('User not found');
    if (user.status !== 'ACTIVE') throw new ConflictException('Only active user accounts can receive a password reset token');
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    const reset = await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      const created = await tx.passwordResetToken.create({ data: { userId, tokenHash, expiresAt } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'platform_user.password_reset.issued', entityType: 'user', entityId: userId, metadata: { email: user.email, resetTokenId: created.id, expiresAt: expiresAt.toISOString() } } });
      return created;
    });
    return { user: { id: user.id, email: user.email }, resetToken: token, expiresAt: reset.expiresAt, deliveryRequired: true, message: 'Deliver this one-time token privately. It is shown only once.' };
  }

  async unlockPlatformUser(userId: string, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.user.findUnique({ where: { id: userId }, select: { id: true, email: true, lockedUntil: true, failedLoginAttempts: true } });
      if (!before) throw new NotFoundException('User not found');
      const updated = await tx.user.update({ where: { id: userId }, data: { failedLoginAttempts: 0, lockedUntil: null }, select: { id: true, email: true, failedLoginAttempts: true, lockedUntil: true } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'platform_user.lockout.cleared', entityType: 'user', entityId: userId, metadata: { email: before.email, previousLockedUntil: before.lockedUntil?.toISOString() ?? null, previousFailedAttempts: before.failedLoginAttempts } } });
      return updated;
    });
  }

  async platformHealth() {
    let database: 'connected' | 'disconnected' = 'connected';
    try { await this.prisma.$queryRaw`SELECT 1`; } catch { database = 'disconnected'; }
    return {
      api: 'ok', database,
      environment: process.env.NODE_ENV || 'development',
      uptimeSeconds: Math.floor(process.uptime()),
      checkedAt: new Date().toISOString(),
      configuration: {
        jwtSecretConfigured: Boolean(process.env.JWT_ACCESS_SECRET && process.env.JWT_ACCESS_SECRET.length >= 32 && !process.env.JWT_ACCESS_SECRET.startsWith('replace-with-')),
        mfaEncryptionKeyConfigured: /^[a-fA-F0-9]{64}$/.test(process.env.MFA_ENCRYPTION_KEY || ''),
        databaseUrlConfigured: Boolean(process.env.DATABASE_URL),
      },
    };
  }

  async overview() {
    const [total, trial, active, suspended, cancelled, users, memberships, subscriptions, paymentTotals, recentAudit] = await Promise.all([
      this.prisma.school.count(),
      this.prisma.school.count({ where: { status: 'TRIAL' } }),
      this.prisma.school.count({ where: { status: 'ACTIVE' } }),
      this.prisma.school.count({ where: { status: 'SUSPENDED' } }),
      this.prisma.school.count({ where: { status: 'CANCELLED' } }),
      this.prisma.user.count(),
      this.prisma.schoolMembership.count(),
      this.prisma.schoolSubscription.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.manualSubscriptionPayment.aggregate({ _sum: { amountPkr: true }, _count: { _all: true } }),
      this.prisma.platformAuditLog.findMany({ take: 10, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, action: true, entityType: true, entityId: true, actorUserId: true, createdAt: true } }),
    ]);
    const subscriptionCounts = Object.fromEntries(subscriptions.map((item) => [item.status.toLowerCase(), item._count._all]));
    return {
      schools: { total, trial, active, suspended, cancelled },
      accounts: { users, memberships },
      subscriptions: subscriptionCounts,
      manualPayments: { count: paymentTotals._count._all, totalPkr: (paymentTotals._sum.amountPkr ?? new Prisma.Decimal(0)).toFixed(2), currency: 'PKR' },
      recentAudit,
    };
  }

  async listSchoolsPage(options: { page?: number; pageSize?: number; search?: string; status?: string }) {
    const page = options.page ?? 1;
    const pageSize = options.pageSize ?? 25;
    if (!Number.isInteger(page) || page < 1) throw new ConflictException('page must be a positive whole number');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new ConflictException('pageSize must be a whole number from 1 to 100');
    const allowedStatuses = ['TRIAL', 'ACTIVE', 'SUSPENDED', 'CANCELLED'];
    if (options.status && !allowedStatuses.includes(options.status)) throw new ConflictException('Invalid school status filter');
    const search = options.search?.trim().slice(0, 120);
    const where: Prisma.SchoolWhereInput = {
      ...(options.status ? { status: options.status as any } : {}),
      ...(search ? { OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ] } : {}),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.school.count({ where }),
      this.prisma.school.findMany({
        where, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true, name: true, slug: true, email: true, phone: true,
          preferredLocale: true, status: true, createdAt: true,
          subscriptions: { where: { status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } }, orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, status: true, startsAt: true, endsAt: true, plan: { select: { code: true, name: true, billingInterval: true, pricePkr: true } } } },
          _count: { select: { students: true, teachers: true, memberships: true } },
        },
      }),
    ]);
    return { items, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
  }

  listSchools() {
    return this.prisma.school.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, name: true, slug: true, email: true, phone: true,
        preferredLocale: true, status: true, createdAt: true,
        subscriptions: { where: { status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } }, orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, status: true, startsAt: true, endsAt: true, plan: { select: { code: true, name: true, billingInterval: true, pricePkr: true } } } },
        _count: { select: { students: true, teachers: true, memberships: true } },
      },
    });
  }

  async updateSchoolProfile(schoolId: string, dto: UpdateSchoolProfileDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.school.findUnique({ where: { id: schoolId } });
      if (!before) throw new NotFoundException('School not found');
      const updated = await tx.school.update({ where: { id: schoolId }, data: {
        name: dto.name === undefined ? undefined : dto.name.trim(),
        email: dto.email === undefined ? undefined : dto.email?.trim().toLowerCase() || null,
        phone: dto.phone === undefined ? undefined : dto.phone?.trim() || null,
        preferredLocale: dto.preferredLocale,
      }, select: { id: true, name: true, slug: true, email: true, phone: true, preferredLocale: true, status: true, createdAt: true } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'school.profile.updated', entityType: 'school', entityId: schoolId, metadata: {
        before: { name: before.name, email: before.email, phone: before.phone, preferredLocale: before.preferredLocale },
        after: { name: updated.name, email: updated.email, phone: updated.phone, preferredLocale: updated.preferredLocale },
      } } });
      return updated;
    });
  }

  async createSchool(dto: CreateSchoolDto, actorUserId: string) {
    const slug = dto.slug.trim().toLowerCase();
    const existing = await this.prisma.school.findUnique({ where: { slug }, select: { id: true } });
    if (existing) throw new ConflictException('School URL is already in use');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const school = await tx.school.create({
          data: {
            name: dto.name.trim(), slug,
            email: dto.email?.trim().toLowerCase(),
            phone: dto.phone?.trim(),
            preferredLocale: dto.preferredLocale ?? 'en',
            status: 'TRIAL',
          },
          select: { id: true, name: true, slug: true, email: true, phone: true, preferredLocale: true, status: true, createdAt: true },
        });
        await tx.platformAuditLog.create({ data: { actorUserId, action: 'school.created', entityType: 'school', entityId: school.id, metadata: { slug: school.slug, status: school.status } } });
        return school;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('School URL is already in use');
      }
      throw error;
    }
  }

  async inviteSchoolAdmin(schoolId: string, dto: InviteSchoolAdminDto, actorUserId: string) {
    const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { id: true, status: true } });
    if (!school) throw new NotFoundException('School not found');
    if (school.status === 'SUSPENDED' || school.status === 'CANCELLED') throw new ConflictException('Cannot invite an administrator to a suspended or cancelled school');
    const email = dto.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({ where: { email }, include: { memberships: { where: { schoolId, role: 'school_admin' } } } });
    if (existingUser) throw new ConflictException('This email already has an EduMaster account. Use a dedicated account invitation flow or a different email.');
    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const invitation = await this.prisma.$transaction(async (tx) => {
      await tx.schoolAdminInvitation.updateMany({ where: { schoolId, email, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      const created = await tx.schoolAdminInvitation.create({ data: { schoolId, email, fullName: dto.fullName.trim(), tokenHash, expiresAt }, select: { id: true, email: true, fullName: true, expiresAt: true, createdAt: true } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'school_admin.invitation.created', entityType: 'school_admin_invitation', entityId: created.id, metadata: { schoolId, email, expiresAt: expiresAt.toISOString() } } });
      return created;
    });
    // The raw token is returned once for delivery by the trusted deployment/email layer. Only its hash is stored.
    return { invitation, invitationToken: token, deliveryRequired: true, message: 'Send this token to the invitee through a trusted private channel. It is shown only once.' };
  }

  async listAdminInvitations(schoolId: string) {
    const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { id: true } });
    if (!school) throw new NotFoundException('School not found');
    const invitations = await this.prisma.schoolAdminInvitation.findMany({ where: { schoolId }, orderBy: { createdAt: 'desc' }, select: { id: true, email: true, fullName: true, expiresAt: true, acceptedAt: true, revokedAt: true, createdAt: true } });
    const now = new Date();
    return invitations.map((invitation) => ({
      ...invitation,
      status: invitation.acceptedAt ? 'ACCEPTED' : invitation.revokedAt ? 'REVOKED' : invitation.expiresAt <= now ? 'EXPIRED' : 'PENDING',
    }));
  }

  async revokeAdminInvitation(schoolId: string, invitationId: string, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.schoolAdminInvitation.updateMany({ where: { id: invitationId, schoolId, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      if (!result.count) throw new NotFoundException('Pending invitation not found');
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'school_admin.invitation.revoked', entityType: 'school_admin_invitation', entityId: invitationId, metadata: { schoolId } } });
      return { revoked: true };
    });
  }

  async subscriptionAlerts(withinDays = 30) {
    if (!Number.isInteger(withinDays) || withinDays < 1 || withinDays > 365) {
      throw new ConflictException('withinDays must be a whole number from 1 to 365');
    }
    const now = new Date();
    const cutoff = new Date(now.getTime() + withinDays * 24 * 60 * 60 * 1000);
    const schools = await this.prisma.school.findMany({
      where: { status: { notIn: ['SUSPENDED', 'CANCELLED'] } },
      select: {
        id: true, name: true, slug: true, status: true,
        subscriptions: { orderBy: { createdAt: 'desc' }, take: 1, select: {
          id: true, status: true, startsAt: true, endsAt: true,
          plan: { select: { code: true, name: true, billingInterval: true, pricePkr: true } },
        } },
      },
      orderBy: { name: 'asc' },
    });
    const expired: any[] = [];
    const expiringSoon: any[] = [];
    const withoutSubscription: any[] = [];
    for (const school of schools) {
      const subscription = school.subscriptions[0];
      const item = { id: school.id, name: school.name, slug: school.slug, schoolStatus: school.status, subscription };
      if (!subscription) { withoutSubscription.push(item); continue; }
      if (subscription.endsAt && subscription.endsAt <= now && ['TRIAL', 'ACTIVE', 'PAST_DUE', 'EXPIRED'].includes(subscription.status)) expired.push(item);
      else if (subscription.endsAt && subscription.endsAt > now && subscription.endsAt <= cutoff && ['TRIAL', 'ACTIVE'].includes(subscription.status)) expiringSoon.push(item);
    }
    return { generatedAt: now.toISOString(), withinDays, counts: { expired: expired.length, expiringSoon: expiringSoon.length, withoutSubscription: withoutSubscription.length }, expired, expiringSoon, withoutSubscription };
  }

  async syncExpiredSubscriptions(actorUserId: string) {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.schoolSubscription.updateMany({
        where: { status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] }, endsAt: { lte: now } },
        data: { status: 'EXPIRED' },
      });
      if (result.count) await tx.platformAuditLog.create({ data: { actorUserId, action: 'subscription.expiry.synced', entityType: 'school_subscription', metadata: { updated: result.count, checkedAt: now.toISOString() } } });
      return { updated: result.count, checkedAt: now.toISOString() };
    });
  }

  listSubscriptionPlans() {
    return this.prisma.subscriptionPlan.findMany({ orderBy: [{ isActive: 'desc' }, { pricePkr: 'asc' }], select: { id: true, code: true, name: true, billingInterval: true, pricePkr: true, isActive: true, createdAt: true } });
  }

  async createSubscriptionPlan(dto: CreateSubscriptionPlanDto, actorUserId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const plan = await tx.subscriptionPlan.create({ data: { code: dto.code.trim().toUpperCase(), name: dto.name.trim(), billingInterval: dto.billingInterval, pricePkr: new Prisma.Decimal(dto.pricePkr) } });
        await tx.platformAuditLog.create({ data: { actorUserId, action: 'subscription_plan.created', entityType: 'subscription_plan', entityId: plan.id, metadata: { code: plan.code, name: plan.name, billingInterval: plan.billingInterval, pricePkr: plan.pricePkr.toString() } } });
        return plan;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Subscription plan code already exists');
      throw error;
    }
  }

  async updateSubscriptionPlan(planId: string, dto: UpdateSubscriptionPlanDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.subscriptionPlan.findUnique({ where: { id: planId } });
      if (!before) throw new NotFoundException('Subscription plan not found');
      const plan = await tx.subscriptionPlan.update({ where: { id: planId }, data: { ...dto, name: dto.name?.trim(), pricePkr: dto.pricePkr === undefined ? undefined : new Prisma.Decimal(dto.pricePkr) } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'subscription_plan.updated', entityType: 'subscription_plan', entityId: planId, metadata: { before: { name: before.name, billingInterval: before.billingInterval, pricePkr: before.pricePkr.toString(), isActive: before.isActive }, after: { name: plan.name, billingInterval: plan.billingInterval, pricePkr: plan.pricePkr.toString(), isActive: plan.isActive } } } });
      return plan;
    });
  }

  async assignSchoolSubscription(schoolId: string, dto: AssignSchoolSubscriptionDto, actorUserId: string) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    if (endsAt <= startsAt) throw new ConflictException('Subscription end date must be after start date');
    const [school, plan] = await Promise.all([
      this.prisma.school.findUnique({ where: { id: schoolId }, select: { id: true, status: true } }),
      this.prisma.subscriptionPlan.findUnique({ where: { id: dto.planId } }),
    ]);
    if (!school) throw new NotFoundException('School not found');
    if (!plan || !plan.isActive) throw new ConflictException('Select an active subscription plan');
    return this.prisma.$transaction(async (tx) => {
      await tx.schoolSubscription.updateMany({ where: { schoolId, status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } }, data: { status: 'CANCELLED' } });
      const subscription = await tx.schoolSubscription.create({ data: { schoolId, planId: plan.id, status: 'ACTIVE', startsAt, endsAt } });
      await tx.school.update({ where: { id: schoolId }, data: { status: 'ACTIVE' } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'subscription.assigned', entityType: 'school_subscription', entityId: subscription.id, metadata: { schoolId, planId: plan.id, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), adminNote: dto.adminNote?.trim() || null } } });
      return { subscription, plan: { id: plan.id, code: plan.code, name: plan.name, billingInterval: plan.billingInterval, pricePkr: plan.pricePkr }, adminNote: dto.adminNote?.trim() || null };
    });
  }

  async listSchoolSubscriptions(schoolId: string) {
    const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { id: true } });
    if (!school) throw new NotFoundException('School not found');
    return this.prisma.schoolSubscription.findMany({ where: { schoolId }, include: { plan: { select: { code: true, name: true, billingInterval: true, pricePkr: true } } }, orderBy: { createdAt: 'desc' } });
  }

  async recordManualSubscriptionPayment(schoolId: string, dto: RecordManualSubscriptionPaymentDto, actorUserId: string) {
    const receivedAt = new Date(dto.receivedAt);
    if (Number.isNaN(receivedAt.getTime())) throw new ConflictException('Invalid payment received date');
    return this.prisma.$transaction(async (tx) => {
      const school = await tx.school.findUnique({ where: { id: schoolId }, select: { id: true, name: true, slug: true } });
      if (!school) throw new NotFoundException('School not found');
      const subscription = await tx.schoolSubscription.findFirst({ where: { id: dto.subscriptionId, schoolId }, include: { plan: { select: { code: true, name: true, billingInterval: true } } } });
      if (!subscription) throw new NotFoundException('Subscription not found for this school');
      const receiptNo = `EM-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-${randomBytes(5).toString('hex').toUpperCase()}`;
      const payment = await tx.manualSubscriptionPayment.create({ data: { receiptNo, schoolId, subscriptionId: subscription.id, amountPkr: new Prisma.Decimal(dto.amountPkr), method: dto.method, reference: dto.reference?.trim() || null, receivedAt, notes: dto.notes?.trim() || null, recordedByUserId: actorUserId }, select: { id: true, receiptNo: true, schoolId: true, subscriptionId: true, amountPkr: true, method: true, reference: true, receivedAt: true, notes: true, createdAt: true } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'subscription.payment.recorded', entityType: 'manual_subscription_payment', entityId: payment.id, metadata: { schoolId, subscriptionId: subscription.id, receiptNo, amountPkr: payment.amountPkr.toString(), method: payment.method } } });
      return { payment, school, subscription: { id: subscription.id, status: subscription.status, plan: subscription.plan }, currency: 'PKR' };
    });
  }

  async listManualSubscriptionPayments(schoolId: string, options: { page?: number; pageSize?: number } = {}) {
    const page = options.page ?? 1;
    const pageSize = options.pageSize ?? 25;
    if (!Number.isInteger(page) || page < 1) throw new ConflictException('page must be a positive whole number');
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new ConflictException('pageSize must be a whole number from 1 to 100');
    const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { id: true } });
    if (!school) throw new NotFoundException('School not found');
    const where = { schoolId };
    const [total, aggregate, items] = await this.prisma.$transaction([
      this.prisma.manualSubscriptionPayment.count({ where }),
      this.prisma.manualSubscriptionPayment.aggregate({ where, _sum: { amountPkr: true } }),
      this.prisma.manualSubscriptionPayment.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }], include: { subscription: { include: { plan: { select: { code: true, name: true, billingInterval: true } } } } } }),
    ]);
    return { items, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }, summary: { count: total, totalPkr: (aggregate._sum.amountPkr ?? new Prisma.Decimal(0)).toFixed(2), currency: 'PKR' } };
  }

  async getManualPaymentReceipt(schoolId: string, paymentId: string) {
    const payment = await this.prisma.manualSubscriptionPayment.findFirst({ where: { id: paymentId, schoolId }, include: { school: { select: { id: true, name: true, slug: true, email: true, phone: true } }, subscription: { include: { plan: { select: { code: true, name: true, billingInterval: true } } } } } });
    if (!payment) throw new NotFoundException('Payment receipt not found');
    return { receipt: payment, currency: 'PKR', paymentGatewayUsed: false, status: 'RECORDED' };
  }

  async updateSchoolStatus(id: string, dto: UpdateSchoolStatusDto, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.school.findUnique({ where: { id }, select: { id: true, status: true } });
      if (!before) throw new NotFoundException('School not found');
      const school = await tx.school.update({ where: { id }, data: { status: dto.status }, select: { id: true, name: true, slug: true, status: true, updatedAt: true } });
      await tx.platformAuditLog.create({ data: { actorUserId, action: 'school.status.updated', entityType: 'school', entityId: id, metadata: { from: before.status, to: dto.status } } });
      return school;
    });
  }
}
