import { Controller, ForbiddenException, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SystemHealthService } from './system-health.service';

@Controller('super-admin/system-health')
@UseGuards(JwtAuthGuard)
export class SystemHealthController {
  constructor(private readonly health: SystemHealthService) {}
  @Get()
  snapshot(@CurrentUser() user: { role: string }) {
    if (user.role !== 'super_admin') throw new ForbiddenException('Super Admin access required');
    return this.health.snapshot();
  }
}
