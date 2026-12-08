import { Body, Controller, ForbiddenException, Get, Header, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateSchoolDto, UpdateSchoolStatusDto, InviteSchoolAdminDto, CreateSubscriptionPlanDto, UpdateSubscriptionPlanDto, AssignSchoolSubscriptionDto, RecordManualSubscriptionPaymentDto, UpdatePlatformModuleSettingDto, UpdateSchoolModuleSettingDto, UpdateSchoolProfileDto, UpdatePlatformUserStatusDto, CreatePlatformAnnouncementDto, UpdatePlatformAnnouncementDto, UpdatePlatformSettingDto, UpdateSupportTicketDto } from './super-admin.dto';
import { SuperAdminService } from './super-admin.service';

@Controller('super-admin')
@UseGuards(JwtAuthGuard)
export class SuperAdminController {
  constructor(private readonly service: SuperAdminService) {}

  @Get('security/overview') securityOverview(@CurrentUser() user: { role: string }) {
    this.assertSuperAdmin(user.role);
    return this.service.securityOverview();
  }

  @Get('reports/schools.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename=edumaster-schools.csv')
  exportSchools(@CurrentUser() user: { role: string }) { this.assertSuperAdmin(user.role); return this.service.exportSchoolsCsv(); }

  @Get('reports/subscriptions.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename=edumaster-subscriptions.csv')
  exportSubscriptions(@CurrentUser() user: { role: string }) { this.assertSuperAdmin(user.role); return this.service.exportSubscriptionsCsv(); }

  @Get('reports/collections.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename=edumaster-manual-collections.csv')
  exportManualCollections(@CurrentUser() user: { role: string }) { this.assertSuperAdmin(user.role); return this.service.exportManualCollectionsCsv(); }

  @Get('audit-logs/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename=edumaster-platform-audit.csv')
  exportAuditLogs(@CurrentUser() user: { role: string }, @Query('action') action?: string, @Query('entityType') entityType?: string, @Query('from') from?: string, @Query('to') to?: string) {
    this.assertSuperAdmin(user.role);
    return this.service.exportAuditLogsCsv({ action, entityType, from, to });
  }

  @Get('audit-logs') auditLogs(@CurrentUser() user: { role: string }, @Query('page') page?: string, @Query('pageSize') pageSize?: string, @Query('action') action?: string, @Query('entityType') entityType?: string, @Query('from') from?: string, @Query('to') to?: string) {
    this.assertSuperAdmin(user.role);
    return this.service.listAuditLogs({ page: page === undefined ? 1 : Number(page), pageSize: pageSize === undefined ? 50 : Number(pageSize), action, entityType, from, to });
  }

  @Get('module-settings') listPlatformModuleSettings(@CurrentUser() user: { role: string }) {
    this.assertSuperAdmin(user.role);
    return this.service.listPlatformModuleSettings();
  }

  @Patch('module-settings/:moduleKey') updatePlatformModuleSetting(@CurrentUser() user: { role: string; sub: string }, @Param('moduleKey') moduleKey: string, @Body() dto: UpdatePlatformModuleSettingDto) {
    this.assertSuperAdmin(user.role);
    return this.service.updatePlatformModuleSetting(moduleKey, dto, user.sub);
  }

  @Get('schools/:id/module-settings') listSchoolModuleSettings(@CurrentUser() user: { role: string }, @Param('id') id: string) {
    this.assertSuperAdmin(user.role);
    return this.service.listSchoolModuleSettings(id);
  }

  @Patch('schools/:id/module-settings/:moduleKey') updateSchoolModuleSetting(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Param('moduleKey') moduleKey: string, @Body() dto: UpdateSchoolModuleSettingDto) {
    this.assertSuperAdmin(user.role);
    return this.service.updateSchoolModuleSetting(id, moduleKey, dto, user.sub);
  }

  @Patch('schools/:id/module-settings/:moduleKey/reset') resetSchoolModuleSetting(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Param('moduleKey') moduleKey: string) {
    this.assertSuperAdmin(user.role);
    return this.service.resetSchoolModuleSetting(id, moduleKey, user.sub);
  }

  @Get('users') listPlatformUsers(@CurrentUser() user: { role: string }, @Query('page') page?: string, @Query('pageSize') pageSize?: string, @Query('search') search?: string, @Query('status') status?: string) {
    this.assertSuperAdmin(user.role);
    return this.service.listPlatformUsers({ page: page === undefined ? 1 : Number(page), pageSize: pageSize === undefined ? 25 : Number(pageSize), search, status });
  }

  @Get('users/:id/sessions') listUserSessions(@CurrentUser() user: { role: string }, @Param('id') id: string) {
    this.assertSuperAdmin(user.role);
    return this.service.listUserSessions(id);
  }

  @Post('users/:id/sessions/revoke-all') revokeAllUserSessions(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string) {
    this.assertSuperAdmin(user.role);
    return this.service.revokeAllUserSessions(id, user.sub);
  }

  @Post('users/:id/sessions/:sessionId/revoke') revokeUserSession(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Param('sessionId') sessionId: string) {
    this.assertSuperAdmin(user.role);
    return this.service.revokeUserSession(id, sessionId, user.sub);
  }

  @Post('users/:id/password-reset') issuePasswordResetToken(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string) {
    this.assertSuperAdmin(user.role);
    return this.service.issuePasswordResetToken(id, user.sub);
  }

  @Post('users/:id/unlock') unlockPlatformUser(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string) {
    this.assertSuperAdmin(user.role);
    return this.service.unlockPlatformUser(id, user.sub);
  }

  @Patch('users/:id/status') updatePlatformUserStatus(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Body() dto: UpdatePlatformUserStatusDto) {
    this.assertSuperAdmin(user.role);
    return this.service.updatePlatformUserStatus(id, dto.status, user.sub);
  }

  @Get('platform-settings') listPlatformSettings(@CurrentUser() user: { role: string }) {
    this.assertSuperAdmin(user.role);
    return this.service.listPlatformSettings();
  }

  @Patch('platform-settings/:key') updatePlatformSetting(@CurrentUser() user: { role: string; sub: string }, @Param('key') key: string, @Body() dto: UpdatePlatformSettingDto) {
    this.assertSuperAdmin(user.role);
    return this.service.updatePlatformSetting(key, dto, user.sub);
  }

  @Get('announcements') listPlatformAnnouncements(@CurrentUser() user: { role: string }) {
    this.assertSuperAdmin(user.role);
    return this.service.listPlatformAnnouncements();
  }

  @Post('announcements') createPlatformAnnouncement(@CurrentUser() user: { role: string; sub: string }, @Body() dto: CreatePlatformAnnouncementDto) {
    this.assertSuperAdmin(user.role);
    return this.service.createPlatformAnnouncement(dto, user.sub);
  }

  @Patch('announcements/:id') updatePlatformAnnouncement(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Body() dto: UpdatePlatformAnnouncementDto) {
    this.assertSuperAdmin(user.role);
    return this.service.updatePlatformAnnouncement(id, dto, user.sub);
  }

  @Get('support-tickets') listSupportTickets(@CurrentUser() user: { role: string }, @Query('page') page?: string, @Query('pageSize') pageSize?: string, @Query('status') status?: string, @Query('schoolId') schoolId?: string) {
    this.assertSuperAdmin(user.role);
    return this.service.listSupportTickets({ page: page === undefined ? 1 : Number(page), pageSize: pageSize === undefined ? 25 : Number(pageSize), status, schoolId });
  }

  @Patch('support-tickets/:id') updateSupportTicket(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Body() dto: UpdateSupportTicketDto) {
    this.assertSuperAdmin(user.role);
    return this.service.updateSupportTicket(id, dto, user.sub);
  }

  @Get('operations/health') platformHealth(@CurrentUser() user: { role: string }) {
    this.assertSuperAdmin(user.role);
    return this.service.platformHealth();
  }

  @Get('overview') overview(@CurrentUser() user: { role: string }) {
    this.assertSuperAdmin(user.role);
    return this.service.overview();
  }

  @Get('schools') listSchools(@CurrentUser() user: { role: string }) {
    this.assertSuperAdmin(user.role);
    return this.service.listSchools();
  }

  @Get('schools/manage') listSchoolsPage(
    @CurrentUser() user: { role: string },
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    this.assertSuperAdmin(user.role);
    const parsedPage = page === undefined ? 1 : Number(page);
    const parsedPageSize = pageSize === undefined ? 25 : Number(pageSize);
    return this.service.listSchoolsPage({ page: parsedPage, pageSize: parsedPageSize, search, status });
  }

  @Post('schools') createSchool(@CurrentUser() user: { role: string; sub: string }, @Body() dto: CreateSchoolDto) {
    this.assertSuperAdmin(user.role);
    return this.service.createSchool(dto, user.sub);
  }

  @Post('schools/:id/admin-invitations') inviteAdmin(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Body() dto: InviteSchoolAdminDto) {
    this.assertSuperAdmin(user.role);
    return this.service.inviteSchoolAdmin(id, dto, user.sub);
  }

  @Get('schools/:id/admin-invitations') listAdminInvitations(@CurrentUser() user: { role: string }, @Param('id') id: string) {
    this.assertSuperAdmin(user.role);
    return this.service.listAdminInvitations(id);
  }

  @Patch('schools/:id/admin-invitations/:invitationId/revoke') revokeAdminInvitation(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Param('invitationId') invitationId: string) {
    this.assertSuperAdmin(user.role);
    return this.service.revokeAdminInvitation(id, invitationId, user.sub);
  }

  @Get('subscription-alerts') subscriptionAlerts(@CurrentUser() user: { role: string }, @Query('withinDays') withinDays?: string) {
    this.assertSuperAdmin(user.role);
    const days = withinDays === undefined ? 30 : Number(withinDays);
    return this.service.subscriptionAlerts(days);
  }

  @Post('subscriptions/sync-expiry') syncExpiredSubscriptions(@CurrentUser() user: { role: string; sub: string }) {
    this.assertSuperAdmin(user.role);
    return this.service.syncExpiredSubscriptions(user.sub);
  }

  @Get('subscription-plans') listSubscriptionPlans(@CurrentUser() user: { role: string }) {
    this.assertSuperAdmin(user.role);
    return this.service.listSubscriptionPlans();
  }

  @Post('subscription-plans') createSubscriptionPlan(@CurrentUser() user: { role: string; sub: string }, @Body() dto: CreateSubscriptionPlanDto) {
    this.assertSuperAdmin(user.role);
    return this.service.createSubscriptionPlan(dto, user.sub);
  }

  @Patch('subscription-plans/:planId') updateSubscriptionPlan(@CurrentUser() user: { role: string; sub: string }, @Param('planId') planId: string, @Body() dto: UpdateSubscriptionPlanDto) {
    this.assertSuperAdmin(user.role);
    return this.service.updateSubscriptionPlan(planId, dto, user.sub);
  }

  @Post('schools/:id/subscriptions') assignSubscription(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Body() dto: AssignSchoolSubscriptionDto) {
    this.assertSuperAdmin(user.role);
    return this.service.assignSchoolSubscription(id, dto, user.sub);
  }

  @Get('schools/:id/subscriptions') listSubscriptions(@CurrentUser() user: { role: string }, @Param('id') id: string) {
    this.assertSuperAdmin(user.role);
    return this.service.listSchoolSubscriptions(id);
  }

  @Post('schools/:id/manual-payments') recordManualPayment(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Body() dto: RecordManualSubscriptionPaymentDto) {
    this.assertSuperAdmin(user.role);
    return this.service.recordManualSubscriptionPayment(id, dto, user.sub);
  }

  @Get('schools/:id/manual-payments') listManualPayments(@CurrentUser() user: { role: string }, @Param('id') id: string, @Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    this.assertSuperAdmin(user.role);
    return this.service.listManualSubscriptionPayments(id, { page: page === undefined ? 1 : Number(page), pageSize: pageSize === undefined ? 25 : Number(pageSize) });
  }

  @Get('schools/:id/manual-payments/:paymentId/receipt') paymentReceipt(@CurrentUser() user: { role: string }, @Param('id') id: string, @Param('paymentId') paymentId: string) {
    this.assertSuperAdmin(user.role);
    return this.service.getManualPaymentReceipt(id, paymentId);
  }

  @Patch('schools/:id/profile') updateSchoolProfile(@CurrentUser() user: { role: string; sub: string }, @Param('id') id: string, @Body() dto: UpdateSchoolProfileDto) {
    this.assertSuperAdmin(user.role);
    return this.service.updateSchoolProfile(id, dto, user.sub);
  }

  @Patch('schools/:id/status') updateSchoolStatus(
    @CurrentUser() user: { role: string; sub: string },
    @Param('id') id: string,
    @Body() dto: UpdateSchoolStatusDto,
  ) {
    this.assertSuperAdmin(user.role);
    return this.service.updateSchoolStatus(id, dto, user.sub);
  }

  private assertSuperAdmin(role: string) {
    if (role !== 'super_admin') throw new ForbiddenException('Super Admin access required');
  }
}
