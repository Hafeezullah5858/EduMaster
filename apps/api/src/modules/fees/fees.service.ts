import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateFeeInvoiceDto, RecordFeePaymentDto, UpdateFeeInvoiceDto } from './fees.dto';

@Injectable()
export class FeesService {
  constructor(private prisma: PrismaService) {}

  async list(schoolId: string, status?: string) {
    return this.prisma.feeInvoice.findMany({
      where: { schoolId, ...(status ? { status } : {}) },
      include: { student: { select: { id: true, admissionNo: true, firstName: true, lastName: true } }, payments: true },
      orderBy: [{ dueDate: 'desc' }, { createdAt: 'desc' }],
      take: 200,
    });
  }

  async create(schoolId: string, dto: CreateFeeInvoiceDto) {
    const student = await this.prisma.student.findFirst({ where: { id: dto.studentId, schoolId, isActive: true }, select: { id: true } });
    if (!student) throw new NotFoundException('Active student was not found in this school');
    try {
      const invoice = await this.prisma.feeInvoice.create({
        data: { schoolId, studentId: dto.studentId, invoiceNo: dto.invoiceNo.trim(), amount: dto.amount, dueDate: new Date(dto.dueDate) },
        include: { student: { select: { admissionNo: true, firstName: true, lastName: true } }, payments: true },
      });
      await this.createFeeNotifications(schoolId, invoice.id, 'invoice-created',
        'Fee voucher available', `A fee voucher (${invoice.invoiceNo}) has been issued. Amount: ${Number(invoice.amount).toFixed(2)}. Due date: ${invoice.dueDate.toISOString().slice(0, 10)}.`);
      return invoice;
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('Invoice number already exists in this school');
      throw error;
    }
  }


  async update(schoolId: string, invoiceId: string, dto: UpdateFeeInvoiceDto) {
    const student = await this.prisma.feeInvoice.findFirst({ where: { id: invoiceId, schoolId }, select: { id: true } });
    if (!student) throw new NotFoundException('Invoice not found in this school');
    try {
      return await this.prisma.$transaction(async tx => {
        const invoice = await tx.feeInvoice.findFirst({ where: { id: invoiceId, schoolId }, include: { payments: true } });
        if (!invoice) throw new NotFoundException('Invoice not found in this school');
        if (invoice.status !== 'unpaid' || invoice.payments.length) throw new BadRequestException('Only unpaid invoices with no recorded payments can be edited');
        const updated = await tx.feeInvoice.updateMany({
          where: { id: invoiceId, schoolId, status: 'unpaid' },
          data: { invoiceNo: dto.invoiceNo.trim(), amount: dto.amount, dueDate: new Date(dto.dueDate) },
        });
        if (updated.count !== 1) throw new ConflictException('Invoice changed; reload and try again');
        return tx.feeInvoice.findFirstOrThrow({
          where: { id: invoiceId, schoolId },
          include: { student: { select: { id: true, admissionNo: true, firstName: true, lastName: true } }, payments: true },
        });
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('Invoice number already exists in this school');
      if (error?.code === 'P2034') throw new ConflictException('Invoice changed during update; please retry');
      throw error;
    }
  }

  async cancel(schoolId: string, invoiceId: string) {
    try {
      return await this.prisma.$transaction(async tx => {
        const invoice = await tx.feeInvoice.findFirst({ where: { id: invoiceId, schoolId }, include: { payments: true } });
        if (!invoice) throw new NotFoundException('Invoice not found in this school');
        if (invoice.status !== 'unpaid' || invoice.payments.length) throw new BadRequestException('Only unpaid invoices with no recorded payments can be cancelled');
        const updated = await tx.feeInvoice.updateMany({
          where: { id: invoiceId, schoolId, status: 'unpaid' },
          data: { status: 'cancelled' },
        });
        if (updated.count !== 1) throw new ConflictException('Invoice changed; reload and try again');
        return tx.feeInvoice.findFirstOrThrow({
          where: { id: invoiceId, schoolId },
          include: { student: { select: { id: true, admissionNo: true, firstName: true, lastName: true } }, payments: true },
        });
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2034') throw new ConflictException('Invoice changed during cancellation; please retry');
      throw error;
    }
  }

  async receipt(schoolId: string, invoiceId: string) {
    const invoice = await this.prisma.feeInvoice.findFirst({
      where: { id: invoiceId, schoolId },
      include: {
        student: { select: { id: true, admissionNo: true, firstName: true, lastName: true, guardianName: true, guardianPhone: true } },
        payments: { orderBy: { paidAt: 'asc' } },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found in this school');
    const paid = invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
    return {
      invoice: { id: invoice.id, invoiceNo: invoice.invoiceNo, amount: Number(invoice.amount), dueDate: invoice.dueDate, status: invoice.status, createdAt: invoice.createdAt },
      student: invoice.student,
      payments: invoice.payments.map(payment => ({ id: payment.id, amount: Number(payment.amount), method: payment.method, reference: payment.reference, paidAt: payment.paidAt })),
      totals: { billed: Number(invoice.amount), paid, balance: Math.max(0, Number(invoice.amount) - paid) },
    };
  }

  async recordPayment(schoolId: string, invoiceId: string, dto: RecordFeePaymentDto) {
    let result: { payment: any; invoiceId: string; amount: number; paid: number; balance: number; status: string };
    try {
      result = await this.prisma.$transaction(async tx => {
        const invoice = await tx.feeInvoice.findFirst({ where: { id: invoiceId, schoolId }, include: { payments: true } });
        if (!invoice) throw new NotFoundException('Invoice not found in this school');
        if (invoice.status === 'cancelled') throw new BadRequestException('Cancelled invoices cannot receive payments');
        const paidSoFar = invoice.payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
        const balance = Number(invoice.amount) - paidSoFar;
        if (dto.amount > balance + 0.00001) throw new BadRequestException(`Payment exceeds outstanding balance (${balance.toFixed(2)})`);
        const payment = await tx.feePayment.create({ data: { invoiceId, amount: dto.amount, method: dto.method.trim(), reference: dto.reference?.trim() || null } });
        const totalPaid = paidSoFar + dto.amount;
        const status = totalPaid >= Number(invoice.amount) - 0.00001 ? 'paid' : 'partial';
        await tx.feeInvoice.update({ where: { id: invoiceId }, data: { status } });
        return { payment, invoiceId, amount: Number(invoice.amount), paid: totalPaid, balance: Math.max(0, Number(invoice.amount) - totalPaid), status };
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2034') throw new ConflictException('Fee invoice changed during payment; please retry');
      throw error;
    }
    const title = result.status === 'paid' ? 'Fee paid' : 'Fee payment received';
    const message = result.status === 'paid'
      ? `Your fee invoice has been fully paid. Amount paid: ${result.paid.toFixed(2)}.`
      : `A fee payment was recorded. Paid so far: ${result.paid.toFixed(2)}. Remaining balance: ${result.balance.toFixed(2)}.`;
    await this.createFeeNotifications(schoolId, invoiceId, `payment-${result.payment.id}`, title, message);
    return result;
  }

  private async createFeeNotifications(schoolId: string, invoiceId: string, eventKey: string, title: string, message: string) {
    const invoice = await this.prisma.feeInvoice.findFirst({
      where: { id: invoiceId, schoolId },
      select: { id: true, studentId: true, student: { select: { guardianLinks: { select: { guardianId: true } } } } },
    });
    if (!invoice) return;
    const guardianIds = invoice.student.guardianLinks.map(link => link.guardianId);
    const recipients = await this.prisma.portalAccount.findMany({
      where: {
        schoolId, isActive: true, revokedAt: null,
        OR: [
          { role: 'STUDENT' as const, studentId: invoice.studentId },
          ...(guardianIds.length ? [{ role: 'PARENT' as const, guardianId: { in: guardianIds } }] : []),
        ],
      },
      select: { id: true },
    });
    if (!recipients.length) return;
    await this.prisma.inAppNotification.createMany({
      data: recipients.map(account => ({ schoolId, recipientAccountId: account.id, invoiceId, eventKey, type: 'fee', title, message })),
      skipDuplicates: true,
    });
  }
}
