import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { OperationalAlertSeverity, OperationalAlertType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OperationalAlertsService } from '../operational-alerts/operational-alerts.service';

@Injectable()
export class SystemHealthService {
  constructor(private readonly prisma: PrismaService, private readonly alerts: OperationalAlertsService) {}

  async snapshot() {
    const checkedAt = new Date().toISOString();
    let database: any;
    try {
      const rows = await this.prisma.$queryRaw<Array<{ database_name: string; size_bytes: bigint; active_connections: bigint; max_connections: number; version: string }>>`
        SELECT current_database() AS database_name,
               pg_database_size(current_database()) AS size_bytes,
               (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()) AS active_connections,
               current_setting('max_connections')::int AS max_connections,
               current_setting('server_version') AS version`;
      const row = rows[0];
      const sizeBytes = Number(row.size_bytes);
      const activeConnections = Number(row.active_connections);
      const maxConnections = Number(row.max_connections);
      const configuredLimit = Number(process.env.DB_STORAGE_LIMIT_BYTES || 0);
      const usagePercent = configuredLimit > 0 ? Number((sizeBytes / configuredLimit * 100).toFixed(2)) : null;
      database = { status: 'ok', name: row.database_name, version: row.version, sizeBytes, activeConnections, maxConnections, connectionUsagePercent: Number((activeConnections / maxConnections * 100).toFixed(2)), storageLimitBytes: configuredLimit || null, storageUsagePercent: usagePercent };
      if (usagePercent !== null && usagePercent >= Number(process.env.DB_STORAGE_WARN_PERCENT || 80)) {
        await this.alerts.record({ alertKey: 'system:database-storage-capacity', type: OperationalAlertType.STORAGE_CAPACITY_LOW, severity: usagePercent >= 95 ? OperationalAlertSeverity.CRITICAL : OperationalAlertSeverity.WARNING, title: 'Database storage capacity is low', message: `Database storage usage is ${usagePercent}% of the configured limit.`, source: 'system-health-monitor', metadata: { sizeBytes, configuredLimit, usagePercent } });
      }
      if (activeConnections / maxConnections >= 0.85) {
        await this.alerts.record({ alertKey: 'system:database-connection-capacity', type: OperationalAlertType.SERVER_CONNECTION_LOST, severity: OperationalAlertSeverity.WARNING, title: 'Database connection capacity is high', message: `Database connections are at ${database.connectionUsagePercent}% of max_connections.`, source: 'system-health-monitor', metadata: { activeConnections, maxConnections } });
      }
    } catch (error) {
      await this.alerts.record({ alertKey: 'system:database-connectivity', type: OperationalAlertType.SERVER_CONNECTION_LOST, severity: OperationalAlertSeverity.CRITICAL, title: 'Database connection check failed', message: 'The API could not complete its database health query.', source: 'system-health-monitor' }).catch(() => undefined);
      throw new ServiceUnavailableException('Database health check failed');
    }
    return { status: 'ok', service: 'EduMaster API', checkedAt, uptimeSeconds: Math.floor(process.uptime()), memory: { rssBytes: process.memoryUsage().rss, heapUsedBytes: process.memoryUsage().heapUsed }, database, notes: database.storageUsagePercent === null ? ['Set DB_STORAGE_LIMIT_BYTES to enable database storage capacity alerts.'] : [] };
  }
}
