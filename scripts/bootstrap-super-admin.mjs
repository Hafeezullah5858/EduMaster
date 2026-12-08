import { createRequire } from 'node:module';

const apiRequire = createRequire(new URL('../apps/api/package.json', import.meta.url));
const { PrismaClient } = apiRequire('@prisma/client');
const bcrypt = apiRequire('bcrypt');
const prisma = new PrismaClient();

async function main() {
  const email = (process.env.SUPER_ADMIN_EMAIL || '').trim().toLowerCase();
  const fullName = (process.env.SUPER_ADMIN_NAME || '').trim();
  const password = process.env.SUPER_ADMIN_PASSWORD || '';
  const schoolSlug = (process.env.SUPER_ADMIN_SCHOOL_SLUG || 'edumaster-platform').trim().toLowerCase();
  const schoolName = (process.env.SUPER_ADMIN_SCHOOL_NAME || 'EduMaster Platform').trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Set a valid SUPER_ADMIN_EMAIL');
  if (!/^[a-z0-9-]{3,50}$/.test(schoolSlug)) throw new Error('SUPER_ADMIN_SCHOOL_SLUG must be 3-50 lowercase letters, numbers or hyphens');
  if (!fullName) throw new Error('Set SUPER_ADMIN_NAME');

  const existing = await prisma.user.findUnique({ where: { email }, include: { memberships: { where: { role: 'super_admin' } } } });
  if (!existing && password.length < 12) throw new Error('SUPER_ADMIN_PASSWORD is required for a new account and must be at least 12 characters');
  if (existing && password && process.env.SUPER_ADMIN_RESET_PASSWORD === '1' && password.length < 12) throw new Error('Password reset requires at least 12 characters');

  const school = await prisma.school.upsert({
    where: { slug: schoolSlug },
    create: { name: schoolName, slug: schoolSlug, status: 'ACTIVE', preferredLocale: 'en' },
    update: { status: 'ACTIVE' },
    select: { id: true, name: true, slug: true },
  });

  const user = await prisma.$transaction(async (tx) => {
    let account;
    if (!existing) {
      account = await tx.user.create({ data: { email, fullName, passwordHash: await bcrypt.hash(password, 12), status: 'ACTIVE' } });
    } else {
      const update = { status: 'ACTIVE' };
      if (password && process.env.SUPER_ADMIN_RESET_PASSWORD === '1') {
        update.passwordHash = await bcrypt.hash(password, 12);
        update.tokenVersion = { increment: 1 };
        await tx.userSession.updateMany({ where: { userId: existing.id, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      account = await tx.user.update({ where: { id: existing.id }, data: update });
    }
    await tx.schoolMembership.upsert({
      where: { schoolId_userId_role: { schoolId: school.id, userId: account.id, role: 'super_admin' } },
      create: { schoolId: school.id, userId: account.id, role: 'super_admin' },
      update: { role: 'super_admin' },
    });
    await tx.platformAuditLog.create({ data: { actorUserId: account.id, action: 'platform.super_admin.bootstrap', entityType: 'user', entityId: account.id, metadata: { email, schoolId: school.id, schoolSlug, created: !existing, passwordReset: Boolean(password && process.env.SUPER_ADMIN_RESET_PASSWORD === '1') } } });
    return account;
  });

  process.stdout.write(`Super Admin ready: ${user.email}\nPlatform school: ${school.name} (${school.slug})\nNo password was printed.\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Super Admin bootstrap failed'}\n`);
  process.exitCode = 1;
}).finally(async () => {
  await prisma.$disconnect();
});
