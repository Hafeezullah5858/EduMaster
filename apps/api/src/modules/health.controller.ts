import { Controller, Get } from '@nestjs/common';
@Controller('health')
export class HealthController {
 @Get() check() { return { service: 'EduMaster API', status: 'ok', version: '0.2.0', timestamp: new Date().toISOString() }; }
}
