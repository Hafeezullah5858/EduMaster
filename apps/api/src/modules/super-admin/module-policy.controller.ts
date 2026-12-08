import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuperAdminService } from './super-admin.service';

@Controller('module-policy')
@UseGuards(JwtAuthGuard)
export class ModulePolicyController {
  constructor(private readonly service: SuperAdminService) {}

  @Get('announcements')
  announcements(@CurrentUser() user: { role: string; schoolId: string }) {
    if (user.role === 'super_admin') return [];
    return this.service.listCurrentAnnouncements(user.schoolId, user.role);
  }

  @Get('effective')
  async effective(@CurrentUser() user: { role: string; schoolId: string }) {
    if (user.role === 'super_admin') return [];
    const settings = await this.service.listSchoolModuleSettings(user.schoolId);
    return settings.map(({ key, label, enabled, visible, effectiveAccess }) => ({ key, label, enabled, visible, effectiveAccess }));
  }
}
