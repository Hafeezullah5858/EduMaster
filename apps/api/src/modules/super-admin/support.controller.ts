import { Body, Controller, ForbiddenException, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateSupportTicketDto } from './super-admin.dto';
import { SuperAdminService } from './super-admin.service';

@Controller('support')
@UseGuards(JwtAuthGuard)
export class SupportController {
  constructor(private readonly service: SuperAdminService) {}

  @Post('tickets')
  create(@CurrentUser() user: { role: string; sub: string; schoolId: string }, @Body() dto: CreateSupportTicketDto) {
    if (user.role !== 'school_admin' && user.role !== 'super_admin') throw new ForbiddenException('School administrator access required');
    return this.service.createSupportTicket(user.schoolId, dto, user.sub);
  }

  @Get('tickets')
  list(@CurrentUser() user: { role: string; schoolId: string }) {
    if (user.role !== 'school_admin' && user.role !== 'super_admin') throw new ForbiddenException('School administrator access required');
    return this.service.listSchoolSupportTickets(user.schoolId);
  }
}
