import { Body, Controller, Get, Param, Post, UseGuards, Req, ForbiddenException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto, AcceptSchoolAdminInvitationDto, ResetPasswordDto, MfaCodeDto } from './auth.dto';
import { PortalLoginDto, IssuePortalCodeDto, RevokePortalCodeDto } from './portal-login.dto';
import { JwtAuthGuard, AuthRequest } from './jwt-auth.guard';
@Controller('auth')
export class AuthController {
 constructor(private auth: AuthService) {}
 @Post('register-school') register(@Body() dto: RegisterDto) { return this.auth.registerSchoolOwner(dto); }
 @Post('login') login(@Body() dto: LoginDto, @Req() req: AuthRequest) { const agent = req.headers['user-agent']; return this.auth.login(dto, typeof agent === 'string' ? agent : undefined, req.ip); }
 @Post('reset-password') resetPassword(@Body() dto: ResetPasswordDto) { return this.auth.resetPassword(dto); }
 @Post('accept-school-admin-invitation') acceptSchoolAdminInvitation(@Body() dto: AcceptSchoolAdminInvitationDto) { return this.auth.acceptSchoolAdminInvitation(dto); }
 @Post('portal/login') portalLogin(@Body() dto: PortalLoginDto, @Req() req: AuthRequest) { const agent = req.headers['user-agent']; return this.auth.portalLogin(dto, req.ip, typeof agent === 'string' ? agent : undefined); }
 @UseGuards(JwtAuthGuard)
 @Get('sessions') listSessions(@Req() req: AuthRequest) {
  if (!req.user?.sid) throw new ForbiddenException('Authenticated session required');
  return this.auth.listOwnSessions(req.user.sub, req.user.sid);
 }
 @UseGuards(JwtAuthGuard)
 @Post('sessions/:id/revoke') revokeSession(@Req() req: AuthRequest, @Param('id') id: string) {
  if (!req.user) throw new ForbiddenException('Authenticated user required');
  return this.auth.revokeOwnSession(req.user.sub, id);
 }
 @UseGuards(JwtAuthGuard)
 @Post('sessions/revoke-all') revokeAllSessions(@Req() req: AuthRequest) {
  if (!req.user) throw new ForbiddenException('Authenticated user required');
  return this.auth.revokeAllOwnSessions(req.user.sub);
 }
 @UseGuards(JwtAuthGuard)
 @Get('mfa/status') mfaStatus(@Req() req: AuthRequest) {
  if (!req.user) throw new ForbiddenException('Authenticated user required');
  return this.auth.getMfaStatus(req.user.sub);
 }
 @UseGuards(JwtAuthGuard)
 @Post('mfa/setup') beginMfaSetup(@Req() req: AuthRequest) {
  if (!req.user) throw new ForbiddenException('Authenticated user required');
  return this.auth.beginMfaSetup(req.user.sub);
 }
 @UseGuards(JwtAuthGuard)
 @Post('mfa/enable') enableMfa(@Req() req: AuthRequest, @Body() dto: MfaCodeDto) {
  if (!req.user) throw new ForbiddenException('Authenticated user required');
  return this.auth.enableMfa(req.user.sub, dto.code);
 }
 @UseGuards(JwtAuthGuard)
 @Post('mfa/disable') disableMfa(@Req() req: AuthRequest, @Body() dto: MfaCodeDto) {
  if (!req.user) throw new ForbiddenException('Authenticated user required');
  return this.auth.disableMfa(req.user.sub, dto.code);
 }
 @UseGuards(JwtAuthGuard)
 @Post('portal/issue-code') issuePortalCode(@Req() req: AuthRequest, @Body() dto: IssuePortalCodeDto) {
  if (!req.user || !['school_admin', 'super_admin'].includes(req.user.role)) throw new ForbiddenException('Only school administrators can issue portal codes');
  return this.auth.issuePortalCode(req.user.schoolId, dto);
 }
 @UseGuards(JwtAuthGuard)
 @Post('portal/revoke-code') revokePortalCode(@Req() req: AuthRequest, @Body() dto: RevokePortalCodeDto) {
  if (!req.user || !['school_admin', 'super_admin'].includes(req.user.role)) throw new ForbiddenException('Only school administrators can revoke portal codes');
  return this.auth.revokePortalCode(req.user.schoolId, dto.role, dto.identifier);
 }
}
