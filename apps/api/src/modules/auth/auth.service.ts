import { ConflictException, Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { PortalLoginDto, IssuePortalCodeDto } from './portal-login.dto';
import { LoginDto, RegisterDto, AcceptSchoolAdminInvitationDto, ResetPasswordDto } from './auth.dto';
import { MfaService } from './mfa.service';

@Injectable()
export class AuthService {
 constructor(private prisma: PrismaService, private jwt: JwtService, private mfa: MfaService) {}
 async registerSchoolOwner(dto: RegisterDto) {
  const email = dto.email.toLowerCase().trim();
  const slug = dto.schoolSlug.toLowerCase().trim();
  const existing = await this.prisma.user.findUnique({ where: { email } });
  if (existing) throw new ConflictException('Email is already registered');
  const existingSchool = await this.prisma.school.findUnique({ where: { slug } });
  if (existingSchool) throw new ConflictException('School URL is already taken');
  if (!/^[a-z0-9-]{3,50}$/.test(slug)) throw new BadRequestException('School URL must be 3-50 lowercase letters, numbers or hyphens');
  const passwordHash = await bcrypt.hash(dto.password, 12);
  const result = await this.prisma.$transaction(async tx => {
   const school = await tx.school.create({ data: { name: dto.schoolName, slug, status: 'TRIAL' } });
   const user = await tx.user.create({ data: { email, fullName: dto.fullName, passwordHash, status: 'ACTIVE' } });
   await tx.schoolMembership.create({ data: { schoolId: school.id, userId: user.id, role: 'school_admin' } });
   return { school, user };
  });
  return this.issueToken(result.user.id, result.school.id, 'school_admin');
 }
 async getMfaStatus(userId: string) {
  const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { mfaEnabled: true, mfaRecoveryCodes: { where: { usedAt: null }, select: { id: true } } } });
  if (!user) throw new UnauthorizedException('User account is unavailable');
  return { enabled: user.mfaEnabled, remainingRecoveryCodes: user.mfaRecoveryCodes.length };
 }

 async beginMfaSetup(userId: string) {
  const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, mfaEnabled: true } });
  if (!user) throw new UnauthorizedException('User account is unavailable');
  if (user.mfaEnabled) throw new ConflictException('MFA is already enabled');
  const secret = this.mfa.generateSecret();
  await this.prisma.user.update({ where: { id: userId }, data: { mfaPendingSecretEncrypted: this.mfa.encryptSecret(secret) } });
  const label = encodeURIComponent(`EduMaster:${user.email}`);
  const issuer = encodeURIComponent('EduMaster');
  return { secret, otpauthUri: `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`, message: 'Add this secret to an authenticator app, then confirm with its current six-digit code.' };
 }

 async enableMfa(userId: string, code: string) {
  const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, mfaEnabled: true, mfaPendingSecretEncrypted: true } });
  if (!user || !user.mfaPendingSecretEncrypted) throw new ConflictException('Start MFA setup before confirming it');
  if (!this.mfa.verifyEncryptedSecret(user.mfaPendingSecretEncrypted, code)) throw new UnauthorizedException('Authenticator code is invalid');
  const recoveryCodes = this.mfa.generateRecoveryCodes();
  const encrypted = user.mfaPendingSecretEncrypted;
  await this.prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { mfaEnabled: true, mfaSecretEncrypted: encrypted, mfaPendingSecretEncrypted: null, tokenVersion: { increment: 1 } } });
    await tx.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.userMfaRecoveryCode.deleteMany({ where: { userId } });
    await tx.userMfaRecoveryCode.createMany({ data: recoveryCodes.map((codeValue) => ({ userId, codeHash: this.mfa.hashRecoveryCode(codeValue) })) });
    await tx.platformAuditLog.create({ data: { actorUserId: userId, action: 'auth.mfa.enabled', entityType: 'user', entityId: userId, metadata: { recoveryCodeCount: recoveryCodes.length } } });
  });
  return { enabled: true, recoveryCodes, message: 'Save these recovery codes securely. They are shown only once.' };
 }

 async disableMfa(userId: string, code: string) {
  const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, mfaEnabled: true, mfaSecretEncrypted: true } });
  if (!user?.mfaEnabled || !this.mfa.verifyEncryptedSecret(user.mfaSecretEncrypted, code)) throw new UnauthorizedException('Authenticator code is invalid');
  await this.prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { mfaEnabled: false, mfaSecretEncrypted: null, mfaPendingSecretEncrypted: null, tokenVersion: { increment: 1 } } });
    await tx.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.userMfaRecoveryCode.deleteMany({ where: { userId } });
    await tx.platformAuditLog.create({ data: { actorUserId: userId, action: 'auth.mfa.disabled', entityType: 'user', entityId: userId } });
  });
  return { enabled: false, message: 'MFA disabled. Sign in again.' };
 }

 async resetPassword(dto: ResetPasswordDto) {
  const tokenHash = createHash('sha256').update(dto.token).digest('hex');
  const now = new Date();
  const reset = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash }, select: { id: true, userId: true, expiresAt: true, usedAt: true, revokedAt: true } });
  if (!reset || reset.usedAt || reset.revokedAt || reset.expiresAt <= now) throw new UnauthorizedException('Password reset token is invalid or expired');
  const passwordHash = await bcrypt.hash(dto.password, 12);
  await this.prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: reset.id, usedAt: null, revokedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
    if (!claimed.count) throw new UnauthorizedException('Password reset token is invalid or expired');
    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null, tokenVersion: { increment: 1 } } });
    await tx.userSession.updateMany({ where: { userId: reset.userId, revokedAt: null }, data: { revokedAt: now } });
    await tx.passwordResetToken.updateMany({ where: { userId: reset.userId, id: { not: reset.id }, usedAt: null, revokedAt: null }, data: { revokedAt: now } });
    await tx.platformAuditLog.create({ data: { actorUserId: reset.userId, action: 'auth.password.reset', entityType: 'user', entityId: reset.userId, metadata: { resetTokenId: reset.id, completedAt: now.toISOString() } } });
  });
  return { reset: true, message: 'Password changed successfully. Sign in using the new password.' };
 }

 async acceptSchoolAdminInvitation(dto: AcceptSchoolAdminInvitationDto) {
  const tokenHash = createHash('sha256').update(dto.token).digest('hex');
  const invitation = await this.prisma.schoolAdminInvitation.findUnique({ where: { tokenHash }, include: { school: true } });
  if (!invitation || invitation.acceptedAt || invitation.revokedAt || invitation.expiresAt <= new Date() || ['SUSPENDED', 'CANCELLED'].includes(invitation.school.status)) throw new UnauthorizedException('Invitation is invalid or expired');
  const passwordHash = await bcrypt.hash(dto.password, 12);
  const user = await this.prisma.$transaction(async tx => {
   // Claim the invitation inside the same transaction before creating the account.
   // A concurrent acceptance can win only once; a later failure rolls this claim back.
   const acceptedAt = new Date();
   const accepted = await tx.schoolAdminInvitation.updateMany({ where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: acceptedAt } }, data: { acceptedAt } });
   if (!accepted.count) throw new UnauthorizedException('Invitation is invalid or expired');
   const existing = await tx.user.findUnique({ where: { email: invitation.email } });
   if (existing) throw new ConflictException('This email is already registered. Contact the system administrator.');
   const created = await tx.user.create({ data: { email: invitation.email, fullName: invitation.fullName, passwordHash, status: 'ACTIVE' } });
   await tx.schoolMembership.create({ data: { schoolId: invitation.schoolId, userId: created.id, role: 'school_admin' } });
   await tx.platformAuditLog.create({ data: { actorUserId: created.id, action: 'school_admin.invitation.accepted', entityType: 'school_admin_invitation', entityId: invitation.id, metadata: { schoolId: invitation.schoolId, email: invitation.email } } });
   return created;
  });
  const session = await this.issueToken(user.id, invitation.schoolId, 'school_admin');
  return { ...session, email: user.email };
 }

 async login(dto: LoginDto, userAgent?: string, ipAddress?: string) {
  const loginIdentifier = dto.email.toLowerCase().trim();
  const ownerLoginId = (process.env.SUPER_ADMIN_LOGIN_ID || 'superadmin').toLowerCase().trim();
  const ownerEmail = (process.env.SUPER_ADMIN_EMAIL || '').toLowerCase().trim();
  const email = loginIdentifier === ownerLoginId && ownerEmail ? ownerEmail : loginIdentifier;
  const user = await this.prisma.user.findUnique({ where: { email }, include: { memberships: true } });
  const now = new Date();
  if (!user || user.status !== 'ACTIVE') { await this.recordSecurityEvent('auth.login.failed', null, { emailHash: createHash('sha256').update(email).digest('hex'), ipAddress: ipAddress || null, userAgent: userAgent?.slice(0, 300) || null, reason: 'unknown_or_inactive_account' }); throw new UnauthorizedException('Invalid email or password'); }
  if (user.lockedUntil && user.lockedUntil > now) { await this.recordSecurityEvent('auth.login.blocked_locked', null, { userId: user.id, ipAddress: ipAddress || null, lockedUntil: user.lockedUntil.toISOString() }); throw new UnauthorizedException('Invalid email or password'); }
  const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
  if (!passwordValid) {
    const attempts = user.failedLoginAttempts + 1;
    const lockedUntil = attempts >= 5 ? new Date(now.getTime() + 15 * 60 * 1000) : null;
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { failedLoginAttempts: attempts >= 5 ? 0 : attempts, lockedUntil } });
      await tx.platformAuditLog.create({ data: { actorUserId: null, action: 'auth.login.failed', entityType: 'user', entityId: user.id, metadata: { ipAddress: ipAddress || null, userAgent: userAgent?.slice(0, 300) || null, failedAttempts: attempts, locked: Boolean(lockedUntil) } } });
      if (lockedUntil) await tx.platformAuditLog.create({ data: { actorUserId: null, action: 'auth.login.locked', entityType: 'user', entityId: user.id, metadata: { emailHash: createHash('sha256').update(email).digest('hex'), ipAddress: ipAddress || null, lockMinutes: 15, occurredAt: now.toISOString() } } });
    });
    throw new UnauthorizedException('Invalid email or password');
  }
  const memberships = dto.schoolId ? user.memberships.filter(m => m.schoolId === dto.schoolId) : user.memberships;
  if (memberships.length !== 1) throw new BadRequestException('Choose a valid school membership');
  if (user.mfaEnabled) {
    if (!dto.otp) throw new UnauthorizedException('MFA code required');
    let mfaValid = this.mfa.verifyEncryptedSecret(user.mfaSecretEncrypted, dto.otp);
    if (!mfaValid) {
      const codeHash = this.mfa.hashRecoveryCode(dto.otp);
      const recovery = await this.prisma.userMfaRecoveryCode.findFirst({ where: { userId: user.id, codeHash, usedAt: null }, select: { id: true } });
      if (recovery) {
        mfaValid = await this.prisma.$transaction(async (tx) => {
          const claimed = await tx.userMfaRecoveryCode.updateMany({ where: { id: recovery.id, usedAt: null }, data: { usedAt: now } });
          if (claimed.count) await tx.platformAuditLog.create({ data: { actorUserId: user.id, action: 'auth.mfa.recovery_code.used', entityType: 'user', entityId: user.id, metadata: { recoveryCodeId: recovery.id } } });
          return claimed.count === 1;
        });
      }
    }
    if (!mfaValid) {
      await this.recordSecurityEvent('auth.mfa.failed', null, { userId: user.id, ipAddress: ipAddress || null, userAgent: userAgent?.slice(0, 300) || null });
      const attempts = user.failedLoginAttempts + 1;
      const lockedUntil = attempts >= 5 ? new Date(now.getTime() + 15 * 60 * 1000) : null;
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({ where: { id: user.id }, data: { failedLoginAttempts: attempts >= 5 ? 0 : attempts, lockedUntil } });
        if (lockedUntil) await tx.platformAuditLog.create({ data: { actorUserId: null, action: 'auth.mfa.locked', entityType: 'user', entityId: user.id, metadata: { emailHash: createHash('sha256').update(email).digest('hex'), ipAddress: ipAddress || null, lockMinutes: 15, occurredAt: now.toISOString() } } });
      });
      throw new UnauthorizedException('MFA code required or invalid');
    }
  }
  await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: now } });
  await this.recordSecurityEvent('auth.login.succeeded', user.id, { ipAddress: ipAddress || null, userAgent: userAgent?.slice(0, 300) || null, schoolId: memberships[0].schoolId, role: memberships[0].role });
  return this.issueToken(user.id, memberships[0].schoolId, memberships[0].role, userAgent, ipAddress);
 }

 async issuePortalCode(schoolId: string, dto: IssuePortalCodeDto) {
  const identifier = dto.identifier.trim();
  let link: { studentId?: string; teacherId?: string; guardianId?: string } = {};
  let verifiedName = '';
  if (dto.role === 'STUDENT') {
   const student = await this.prisma.student.findFirst({ where: { schoolId, admissionNo: identifier, isActive: true }, select: { id: true, firstName: true, lastName: true } });
   if (!student) throw new BadRequestException('Student ID was not found in this school or is inactive');
   link.studentId = student.id; verifiedName = [student.firstName, student.lastName].filter(Boolean).join(' ');
  } else if (dto.role === 'TEACHER') {
   const teacher = await this.prisma.teacher.findFirst({ where: { schoolId, employeeNo: identifier, isActive: true }, select: { id: true, firstName: true, lastName: true } });
   if (!teacher) throw new BadRequestException('Teacher ID was not found in this school or is inactive');
   link.teacherId = teacher.id; verifiedName = [teacher.firstName, teacher.lastName].filter(Boolean).join(' ');
  } else {
   const guardians = await this.prisma.guardian.findMany({ where: { schoolId, isActive: true, OR: [{ guardianCode: identifier }, { phone: identifier }] }, select: { id: true, fullName: true }, take: 2 });
   if (guardians.length !== 1) throw new BadRequestException(guardians.length > 1 ? 'This phone number belongs to multiple parents. Use the unique Parent ID instead.' : 'Parent ID or registered mobile number was not found in this school or is inactive');
   const guardian = guardians[0];
   link.guardianId = guardian.id; verifiedName = guardian.fullName;
  }
  const code = randomBytes(6).toString('hex').toUpperCase();
  const codeHash = await bcrypt.hash(code, 12);
  await this.prisma.portalAccount.upsert({
   where: { schoolId_role_identifier: { schoolId, role: dto.role, identifier } },
   create: { schoolId, role: dto.role, identifier, displayName: verifiedName, codeHash, ...link },
   update: { displayName: verifiedName, codeHash, isActive: true, failedAttempts: 0, lockedUntil: null, revokedAt: null, tokenVersion: { increment: 1 }, studentId: link.studentId ?? null, teacherId: link.teacherId ?? null, guardianId: link.guardianId ?? null },
  });
  return { role: dto.role, identifier, displayName: verifiedName, accessCode: code, message: 'Show this code once. It cannot be retrieved later.' };
 }
 async revokePortalCode(schoolId: string, role: 'STUDENT' | 'TEACHER' | 'PARENT', identifier: string) {
  const result = await this.prisma.portalAccount.updateMany({
   where: { schoolId, role, identifier: identifier.trim(), revokedAt: null },
   data: { isActive: false, revokedAt: new Date(), tokenVersion: { increment: 1 } },
  });
  return { revoked: result.count === 1, message: result.count === 1 ? 'Portal access revoked' : 'No active matching portal account' };
 }

 async portalLogin(dto: PortalLoginDto, ipAddress?: string, userAgent?: string) {
  const school = await this.prisma.school.findUnique({ where: { slug: dto.schoolSlug.trim().toLowerCase() } });
  if (!school || school.status === 'SUSPENDED' || school.status === 'CANCELLED') throw new UnauthorizedException('Invalid school or login details');
  const subscription = await this.prisma.schoolSubscription.findFirst({ where: { schoolId: school.id }, orderBy: { createdAt: 'desc' }, select: { id: true, status: true, startsAt: true, endsAt: true } });
  if (subscription) {
   const now = new Date();
   const expired = subscription.endsAt !== null && subscription.endsAt <= now;
   if (expired && ['TRIAL', 'ACTIVE', 'PAST_DUE'].includes(subscription.status)) {
    await this.prisma.schoolSubscription.updateMany({ where: { id: subscription.id, status: { in: ['TRIAL', 'ACTIVE', 'PAST_DUE'] } }, data: { status: 'EXPIRED' } });
    throw new UnauthorizedException('School subscription has expired. Contact the school administrator.');
   }
   if (subscription.startsAt > now || ['PAST_DUE', 'CANCELLED', 'EXPIRED'].includes(subscription.status)) throw new UnauthorizedException('School subscription is not active.');
  }
  const account = await this.prisma.portalAccount.findUnique({ where: { schoolId_role_identifier: { schoolId: school.id, role: dto.role, identifier: dto.identifier.trim() } } });
  if (!account || !account.isActive || account.revokedAt || (account.lockedUntil && account.lockedUntil > new Date())) { await this.recordSecurityEvent('auth.portal_login.failed', null, { schoolId: school.id, role: dto.role, identifierHash: createHash('sha256').update(dto.identifier.trim()).digest('hex'), ipAddress: ipAddress || null, reason: 'unknown_inactive_or_locked_account' }); throw new UnauthorizedException('Invalid school or login details'); }
  const valid = await bcrypt.compare(dto.accessCode, account.codeHash);
  if (!valid) {
   const attempts = account.failedAttempts + 1;
   await this.prisma.portalAccount.update({ where: { id: account.id }, data: { failedAttempts: attempts >= 5 ? 0 : attempts, lockedUntil: attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null } });
   await this.recordSecurityEvent('auth.portal_login.failed', null, { schoolId: school.id, role: dto.role, identifierHash: createHash('sha256').update(dto.identifier.trim()).digest('hex'), ipAddress: ipAddress || null, userAgent: userAgent?.slice(0, 300) || null, failedAttempts: attempts, locked: attempts >= 5 });
   throw new UnauthorizedException('Invalid school or login details');
  }
  await this.prisma.portalAccount.update({ where: { id: account.id }, data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } });
  const ttlSeconds = await this.sessionLifetimeSeconds();
  const accessToken = await this.jwt.signAsync({ sub: account.id, schoolId: school.id, role: dto.role.toLowerCase(), portal: true, tokenVersion: account.tokenVersion }, { expiresIn: ttlSeconds });
  await this.recordSecurityEvent('auth.portal_login.succeeded', null, { schoolId: school.id, role: dto.role, identifierHash: createHash('sha256').update(dto.identifier.trim()).digest('hex'), ipAddress: ipAddress || null, userAgent: userAgent?.slice(0, 300) || null });
  return { accessToken, tokenType: 'Bearer', expiresIn: ttlSeconds, schoolId: school.id, role: dto.role.toLowerCase(), displayName: account.displayName };
 }
 async listOwnSessions(userId: string, currentSessionId: string) {
  const sessions = await this.prisma.userSession.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, deviceLabel: true, userAgent: true, ipAddress: true, createdAt: true, expiresAt: true, revokedAt: true } });
  const now = new Date();
  return sessions.map((session) => ({ ...session, status: session.revokedAt ? 'REVOKED' : session.expiresAt <= now ? 'EXPIRED' : 'ACTIVE', current: session.id === currentSessionId }));
 }

 async revokeOwnSession(userId: string, sessionId: string) {
  const now = new Date();
  const result = await this.prisma.$transaction(async (tx) => {
    const revoked = await tx.userSession.updateMany({ where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: now } }, data: { revokedAt: now } });
    if (revoked.count) await tx.platformAuditLog.create({ data: { actorUserId: userId, action: 'auth.session.revoked', entityType: 'user_session', entityId: sessionId, metadata: { userId } } });
    return revoked.count;
  });
  if (!result) throw new UnauthorizedException('Active session not found');
  return { revoked: true };
 }

 async revokeAllOwnSessions(userId: string) {
  const now = new Date();
  return this.prisma.$transaction(async (tx) => {
    const result = await tx.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
    await tx.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
    await tx.platformAuditLog.create({ data: { actorUserId: userId, action: 'auth.sessions.revoked_all', entityType: 'user', entityId: userId, metadata: { revokedCount: result.count } } });
    return { revokedCount: result.count };
  });
 }

 private async recordSecurityEvent(action: string, actorUserId: string | null, metadata: Record<string, unknown>) {
  await this.prisma.platformAuditLog.create({ data: { actorUserId, action, entityType: 'security_event', metadata: metadata as Prisma.InputJsonValue } });
 }

 private async sessionLifetimeSeconds() {
  const setting = await this.prisma.platformSetting.findUnique({ where: { key: 'sessionLifetimeMinutes' }, select: { value: true } });
  const minutes = typeof setting?.value === 'number' && Number.isInteger(setting.value) && setting.value >= 15 && setting.value <= 1440 ? setting.value : 480;
  return minutes * 60;
 }
 private async issueToken(userId: string, schoolId: string, role: string, userAgent?: string, ipAddress?: string) {
  const [ttlSeconds, user] = await Promise.all([this.sessionLifetimeSeconds(), this.prisma.user.findUnique({ where: { id: userId }, select: { tokenVersion: true } })]);
  if (!user) throw new UnauthorizedException('User account is unavailable');
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
  const deviceLabel = userAgent?.slice(0, 180) || 'Unknown device';
  const session = await this.prisma.$transaction(async (tx) => {
    const created = await tx.userSession.create({ data: { userId, deviceLabel, userAgent: userAgent?.slice(0, 500) || null, ipAddress: ipAddress?.slice(0, 64) || null, expiresAt } });
    await tx.platformAuditLog.create({ data: { actorUserId: userId, action: 'auth.session.created', entityType: 'user_session', entityId: created.id, metadata: { deviceLabel, expiresAt: expiresAt.toISOString(), role } } });
    return created;
  });
  const accessToken = await this.jwt.signAsync({ sub: userId, schoolId, role, tokenVersion: user.tokenVersion, sid: session.id }, { expiresIn: ttlSeconds });
  return { accessToken, tokenType: 'Bearer', expiresIn: ttlSeconds, schoolId, role, sessionId: session.id };
 }
}
