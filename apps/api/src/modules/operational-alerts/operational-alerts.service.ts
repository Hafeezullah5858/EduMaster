import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { OperationalAlertSeverity, OperationalAlertStatus, OperationalAlertType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface OperationalAlertInput {
  alertKey: string; type: OperationalAlertType; severity: OperationalAlertSeverity;
  title: string; message: string; source?: string; schoolId?: string; metadata?: Prisma.InputJsonValue;
}

@Injectable()
export class OperationalAlertsService {
  constructor(private readonly prisma: PrismaService) {}

  // Trusted server-side monitors call this method; it is intentionally not an HTTP endpoint.
  async record(input: OperationalAlertInput) {
    const alertKey = input.alertKey.trim().slice(0, 180);
    if (!alertKey) throw new ConflictException('alertKey is required');
    const now = new Date();
    return this.prisma.platformOperationalAlert.upsert({
      where: { alertKey },
      create: { ...input, alertKey, title: input.title.trim().slice(0, 180), message: input.message.trim().slice(0, 4000), source: input.source?.trim().slice(0, 120), firstOccurredAt: now, lastOccurredAt: now },
      update: { type: input.type, severity: input.severity, title: input.title.trim().slice(0, 180), message: input.message.trim().slice(0, 4000), source: input.source?.trim().slice(0, 120), metadata: input.metadata, schoolId: input.schoolId, lastOccurredAt: now, occurrenceCount: { increment: 1 }, status: OperationalAlertStatus.OPEN, acknowledgedAt: null, acknowledgedByUserId: null, resolvedAt: null, resolvedByUserId: null },
    });
  }

  async list(options: { page?: number; pageSize?: number; status?: string; severity?: string; type?: string }) {
    const page = options.page ?? 1; const pageSize = options.pageSize ?? 25;
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new ConflictException('Invalid pagination');
    const where: Prisma.PlatformOperationalAlertWhereInput = {};
    if (options.status) { if (!Object.values(OperationalAlertStatus).includes(options.status as OperationalAlertStatus)) throw new ConflictException('Invalid alert status'); where.status = options.status as OperationalAlertStatus; }
    if (options.severity) { if (!Object.values(OperationalAlertSeverity).includes(options.severity as OperationalAlertSeverity)) throw new ConflictException('Invalid alert severity'); where.severity = options.severity as OperationalAlertSeverity; }
    if (options.type) { if (!Object.values(OperationalAlertType).includes(options.type as OperationalAlertType)) throw new ConflictException('Invalid alert type'); where.type = options.type as OperationalAlertType; }
    const [total, items, openCritical] = await this.prisma.$transaction([
      this.prisma.platformOperationalAlert.count({ where }),
      this.prisma.platformOperationalAlert.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: [{ lastOccurredAt: 'desc' }, { id: 'desc' }], select: { id: true, alertKey: true, type: true, severity: true, status: true, title: true, message: true, source: true, schoolId: true, firstOccurredAt: true, lastOccurredAt: true, occurrenceCount: true, acknowledgedAt: true, resolvedAt: true, createdAt: true, updatedAt: true } }),
      this.prisma.platformOperationalAlert.count({ where: { status: OperationalAlertStatus.OPEN, severity: OperationalAlertSeverity.CRITICAL } }),
    ]);
    return { items, summary: { openCritical }, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
  }

  async acknowledge(id: string, actorUserId: string) {
    const result = await this.prisma.platformOperationalAlert.updateMany({ where: { id, status: OperationalAlertStatus.OPEN }, data: { status: OperationalAlertStatus.ACKNOWLEDGED, acknowledgedAt: new Date(), acknowledgedByUserId: actorUserId } });
    if (!result.count) { const exists = await this.prisma.platformOperationalAlert.findUnique({ where: { id }, select: { id: true, status: true } }); if (!exists) throw new NotFoundException('Operational alert not found'); if (exists.status !== OperationalAlertStatus.ACKNOWLEDGED) throw new ConflictException('Only open alerts can be acknowledged'); }
    return this.prisma.platformOperationalAlert.findUnique({ where: { id } });
  }

  async resolve(id: string, actorUserId: string) {
    const result = await this.prisma.platformOperationalAlert.updateMany({ where: { id, status: { in: [OperationalAlertStatus.OPEN, OperationalAlertStatus.ACKNOWLEDGED] } }, data: { status: OperationalAlertStatus.RESOLVED, resolvedAt: new Date(), resolvedByUserId: actorUserId } });
    if (!result.count) { const exists = await this.prisma.platformOperationalAlert.findUnique({ where: { id }, select: { id: true, status: true } }); if (!exists) throw new NotFoundException('Operational alert not found'); if (exists.status !== OperationalAlertStatus.RESOLVED) throw new ConflictException('Alert cannot be resolved from its current state'); }
    return this.prisma.platformOperationalAlert.findUnique({ where: { id } });
  }
}
