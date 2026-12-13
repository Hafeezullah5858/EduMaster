import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateAccountDto, CreateJournalEntryDto } from './accounting.dto';

@Injectable()
export class AccountingService {
  constructor(private readonly prisma: PrismaService) {}
  listAccounts(schoolId: string) {
    return this.prisma.accountingAccount.findMany({ where: { schoolId }, orderBy: [{ accountType: 'asc' }, { code: 'asc' }] });
  }
  async createAccount(schoolId: string, actorUserId: string, dto: CreateAccountDto) {
    try {
      const account = await this.prisma.accountingAccount.create({ data: { schoolId, code: dto.code.trim().toUpperCase(), name: dto.name.trim(), accountType: dto.accountType as any } });
      await this.prisma.platformAuditLog.create({ data: { actorUserId, action: 'accounting.account.created', entityType: 'accounting_account', entityId: account.id, metadata: { schoolId, code: account.code, accountType: account.accountType } } });
      return account;
    } catch (e: any) { if (e?.code === 'P2002') throw new ConflictException('Account code already exists in this school'); throw e; }
  }
  async deactivateAccount(schoolId: string, actorUserId: string, id: string) {
    const account = await this.prisma.accountingAccount.findFirst({ where: { id, schoolId } });
    if (!account) throw new NotFoundException('Account not found in this school');
    if (!account.isActive) return account;
    const updated = await this.prisma.accountingAccount.updateMany({ where: { id, schoolId, isActive: true }, data: { isActive: false } });
    if (!updated.count) throw new ConflictException('Account status changed; refresh and retry');
    await this.prisma.platformAuditLog.create({ data: { actorUserId, action: 'accounting.account.deactivated', entityType: 'accounting_account', entityId: id, metadata: { schoolId, code: account.code } } });
    return this.prisma.accountingAccount.findFirstOrThrow({ where: { id, schoolId } });
  }

  async createJournalEntry(schoolId: string, actorUserId: string, dto: CreateJournalEntryDto) {
    if (new Set(dto.lines.map(x => x.accountId)).size !== dto.lines.length) throw new BadRequestException('Each account can appear only once in a journal entry');
    let debitCents = 0; let creditCents = 0;
    for (const line of dto.lines) {
      const debit = Math.round(line.debit * 100); const credit = Math.round(line.credit * 100);
      if ((debit > 0) === (credit > 0)) throw new BadRequestException('Each journal line must contain either a debit or a credit amount');
      debitCents += debit; creditCents += credit;
    }
    if (debitCents <= 0 || debitCents !== creditCents) throw new BadRequestException('Journal entry must have equal, non-zero total debits and credits');
    const accountIds = dto.lines.map(x => x.accountId);
    const entryDate = new Date(dto.entryDate);
    if (Number.isNaN(entryDate.getTime())) throw new BadRequestException('Invalid journal entry date');
    try {
      return await this.prisma.$transaction(async tx => {
        const accounts = await tx.accountingAccount.findMany({ where: { schoolId, id: { in: accountIds }, isActive: true }, select: { id: true } });
        if (accounts.length !== accountIds.length) throw new NotFoundException('One or more accounts are inactive or do not belong to this school');
        const entry = await tx.journalEntry.create({ data: { schoolId, entryNo: dto.entryNo.trim(), entryDate, description: dto.description.trim(), createdByUserId: actorUserId, status: 'POSTED', lines: { create: dto.lines.map(x => ({ schoolId, accountId: x.accountId, description: x.description?.trim() || null, debit: new Prisma.Decimal(Math.round(x.debit*100)).div(100), credit: new Prisma.Decimal(Math.round(x.credit*100)).div(100) })) } }, include: { lines: { include: { account: { select: { code: true, name: true, accountType: true } } } } } });
        await tx.platformAuditLog.create({ data: { actorUserId, action: 'accounting.journal.posted', entityType: 'journal_entry', entityId: entry.id, metadata: { schoolId, entryNo: entry.entryNo, debitTotal: (debitCents/100).toFixed(2), creditTotal: (creditCents/100).toFixed(2) } } });
        return entry;
      }, { isolationLevel: 'Serializable' });
    } catch (e: any) { if (e?.code === 'P2002') throw new ConflictException('Journal entry number already exists in this school'); if (e?.code === 'P2034') throw new ConflictException('Accounting data changed concurrently; please retry'); throw e; }
  }
  async listJournalEntries(schoolId: string, from?: string, to?: string) {
    const where: any = { schoolId };
    if (from || to) {
      where.entryDate = {};
      if (from) { const d = new Date(from); if (Number.isNaN(d.getTime())) throw new BadRequestException('Invalid from date'); where.entryDate.gte = d; }
      if (to) { const d = new Date(to); if (Number.isNaN(d.getTime())) throw new BadRequestException('Invalid to date'); where.entryDate.lte = d; }
    }
    return this.prisma.journalEntry.findMany({ where, orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }], include: { lines: { include: { account: { select: { code: true, name: true, accountType: true } } } }, _count: { select: { lines: true } } }, take: 300 });
  }
  async trialBalance(schoolId: string, asOf?: string) {
    const cutoff = asOf ? new Date(asOf) : new Date();
    if (Number.isNaN(cutoff.getTime())) throw new BadRequestException('Invalid asOf date');
    const accounts = await this.prisma.accountingAccount.findMany({ where: { schoolId }, orderBy: [{ accountType: 'asc' }, { code: 'asc' }], include: { journalLines: { where: { schoolId, entry: { status: 'POSTED', entryDate: { lte: cutoff } } }, select: { debit: true, credit: true } } } });
    const rows = accounts.map(a => {
      const debit = a.journalLines.reduce((n,l)=>n+Math.round(Number(l.debit)*100),0);
      const credit = a.journalLines.reduce((n,l)=>n+Math.round(Number(l.credit)*100),0);
      return { id:a.id, code:a.code, name:a.name, accountType:a.accountType, debit:(debit/100).toFixed(2), credit:(credit/100).toFixed(2), balance:((debit-credit)/100).toFixed(2) };
    });
    const totalDebit = rows.reduce((n,r)=>n+Number(r.debit),0);
    const totalCredit = rows.reduce((n,r)=>n+Number(r.credit),0);
    return { asOf: cutoff.toISOString().slice(0,10), accounts: rows, totals: { debit: totalDebit.toFixed(2), credit: totalCredit.toFixed(2), balanced: Math.round(totalDebit*100)===Math.round(totalCredit*100) }, currency: 'PKR' };
  }
  async accountLedger(schoolId: string, accountId: string) {
    const account = await this.prisma.accountingAccount.findFirst({ where: { id: accountId, schoolId } });
    if (!account) throw new NotFoundException('Account not found in this school');
    const lines = await this.prisma.journalLine.findMany({ where: { schoolId, accountId, entry: { status: 'POSTED' } }, include: { entry: { select: { id: true, entryNo: true, entryDate: true, description: true } } }, orderBy: [{ entry: { entryDate: 'asc' } }, { createdAt: 'asc' }], take: 1000 });
    let runningCents = 0;
    return { account, lines: lines.map(line => { runningCents += Math.round((Number(line.debit)-Number(line.credit))*100); return { id:line.id, entry:line.entry, description:line.description, debit:line.debit, credit:line.credit, runningBalance:(runningCents/100).toFixed(2) }; }), currency:'PKR' };
  }
}
