import { Controller, ForbiddenException, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('summary')
  summary(@CurrentUser() user: { schoolId: string; role: string }) {
    if (!['school_admin', 'super_admin'].includes(user.role) || !user.schoolId) {
      throw new ForbiddenException('School administrator access required');
    }
    return this.dashboard.schoolSummary(user.schoolId);
  }
}
