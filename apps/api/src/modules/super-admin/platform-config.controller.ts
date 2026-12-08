import { Controller, Get } from '@nestjs/common';
import { SuperAdminService } from './super-admin.service';

@Controller('platform-config')
export class PlatformConfigController {
  constructor(private readonly service: SuperAdminService) {}

  @Get()
  async getPublicConfig() {
    const settings = await this.service.listPlatformSettings();
    const values = Object.fromEntries(settings.map((setting) => [setting.key, setting.value]));
    return {
      brandName: values.brandName,
      defaultLocale: values.defaultLocale,
      currency: values.currency,
      timezone: values.timezone,
      maintenanceMode: values.maintenanceMode,
    };
  }
}
