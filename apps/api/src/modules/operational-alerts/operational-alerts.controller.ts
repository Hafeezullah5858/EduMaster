import { Controller, Get, Param, Patch, Query, UseGuards, ForbiddenException } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OperationalAlertsService } from './operational-alerts.service';
@Controller('super-admin/operational-alerts')
@UseGuards(JwtAuthGuard)
export class OperationalAlertsController {
  constructor(private readonly service: OperationalAlertsService) {}
  private assertSuperAdmin(role: string) { if (role !== 'super_admin') throw new ForbiddenException('Super Admin access required'); }
  @Get()
  list(@CurrentUser() user: { role: string }, @Query('page') page?: string, @Query('pageSize') pageSize?: string, @Query('status') status?: string, @Query('severity') severity?: string, @Query('type') type?: string) {
    this.assertSuperAdmin(user.role);
    return this.service.list({ page: page === undefined ? 1 : Number(page), pageSize: pageSize === undefined ? 25 : Number(pageSize), status, severity, type });
  }
  @Patch(':id/acknowledge')
  acknowledge(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string) { this.assertSuperAdmin(user.role); return this.service.acknowledge(id, user.sub); }
  @Patch(':id/resolve')
  resolve(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string) { this.assertSuperAdmin(user.role); return this.service.resolve(id, user.sub); }
}
