import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateLibraryBookDto, IssueLibraryLoanDto, ReturnLibraryLoanDto, UpdateLibraryBookDto } from './library.dto';

@Injectable()
export class LibraryService {
  constructor(private readonly prisma: PrismaService) {}

  async listBooks(schoolId: string, includeInactive = false, search?: string) {
    const term = search?.trim();
    return this.prisma.libraryBook.findMany({
      where: { schoolId, ...(includeInactive ? {} : { isActive: true }), ...(term ? { OR: [{ title: { contains: term, mode: 'insensitive' } }, { author: { contains: term, mode: 'insensitive' } }, { isbn: { contains: term, mode: 'insensitive' } }] } : {}) },
      orderBy: [{ title: 'asc' }, { author: 'asc' }],
      take: 300,
    });
  }

  async createBook(schoolId: string, dto: CreateLibraryBookDto) {
    const title = dto.title.trim();
    const author = dto.author.trim();
    if (!title || !author) throw new BadRequestException('Book title and author are required');
    try {
      return await this.prisma.libraryBook.create({
        data: { schoolId, isbn: dto.isbn?.trim() || null, title, author, publisher: dto.publisher?.trim() || null, category: dto.category?.trim() || null, totalCopies: dto.totalCopies, availableCopies: dto.totalCopies },
      });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('A book with this ISBN already exists in this school');
      throw error;
    }
  }

  async updateBook(schoolId: string, id: string, dto: UpdateLibraryBookDto) {
    try {
      return await this.prisma.$transaction(async tx => {
        const book = await tx.libraryBook.findFirst({ where: { id, schoolId }, select: { id: true, totalCopies: true, availableCopies: true } });
        if (!book) throw new NotFoundException('Book not found in this school');
        const borrowed = book.totalCopies - book.availableCopies;
        const totalCopies = dto.totalCopies ?? book.totalCopies;
        if (totalCopies < borrowed) throw new BadRequestException('Total copies cannot be less than the number currently on loan');
        return tx.libraryBook.update({
          where: { id },
          data: {
            ...(dto.isbn !== undefined ? { isbn: dto.isbn.trim() || null } : {}),
            ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
            ...(dto.author !== undefined ? { author: dto.author.trim() } : {}),
            ...(dto.publisher !== undefined ? { publisher: dto.publisher.trim() || null } : {}),
            ...(dto.category !== undefined ? { category: dto.category.trim() || null } : {}),
            ...(dto.totalCopies !== undefined ? { totalCopies, availableCopies: totalCopies - borrowed } : {}),
          },
        });
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('A book with this ISBN already exists in this school');
      if (error?.code === 'P2034') throw new ConflictException('Book inventory changed concurrently; please retry');
      throw error;
    }
  }

  async deactivateBook(schoolId: string, id: string) {
    try {
      return await this.prisma.$transaction(async tx => {
        const book = await tx.libraryBook.findFirst({ where: { id, schoolId, isActive: true }, select: { id: true } });
        if (!book) throw new NotFoundException('Active book not found in this school');
        const activeLoans = await tx.libraryLoan.count({ where: { schoolId, bookId: id, returnedAt: null } });
        if (activeLoans) throw new ConflictException('Return all borrowed copies before deactivating this book');
        return tx.libraryBook.update({ where: { id }, data: { isActive: false } });
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2034') throw new ConflictException('Book circulation changed concurrently; please retry');
      throw error;
    }
  }

  async listLoans(schoolId: string, status = 'active') {
    const now = new Date();
    const returnedAt = status === 'returned' ? { not: null } : status === 'all' ? undefined : null;
    const dueAt = status === 'overdue' ? { lt: now } : undefined;
    return this.prisma.libraryLoan.findMany({
      where: { schoolId, ...(returnedAt !== undefined ? { returnedAt } : {}), ...(dueAt ? { dueAt } : {}) },
      include: { book: { select: { id: true, title: true, author: true, isbn: true } }, student: { select: { id: true, admissionNo: true, firstName: true, lastName: true } } },
      orderBy: [{ dueAt: 'asc' }, { issuedAt: 'desc' }],
      take: 300,
    });
  }

  async issueLoan(schoolId: string, dto: IssueLibraryLoanDto) {
    const dueAt = new Date(dto.dueAt);
    if (!Number.isFinite(dueAt.getTime()) || dueAt <= new Date()) throw new BadRequestException('Due date must be in the future');
    try {
      return await this.prisma.$transaction(async tx => {
        const book = await tx.libraryBook.findFirst({ where: { id: dto.bookId, schoolId, isActive: true }, select: { id: true, availableCopies: true } });
        if (!book) throw new NotFoundException('Active book not found in this school');
        const student = await tx.student.findFirst({ where: { id: dto.studentId, schoolId, isActive: true }, select: { id: true } });
        if (!student) throw new NotFoundException('Active student not found in this school');
        if (book.availableCopies < 1) throw new ConflictException('No available copies of this book');
        const loan = await tx.libraryLoan.create({ data: { schoolId, bookId: book.id, studentId: student.id, dueAt, notes: dto.notes?.trim() || null }, include: { book: { select: { title: true, author: true } }, student: { select: { admissionNo: true, firstName: true, lastName: true } } } });
        await tx.libraryBook.update({ where: { id: book.id }, data: { availableCopies: { decrement: 1 } } });
        return loan;
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2034') throw new ConflictException('Book availability changed concurrently; please retry');
      throw error;
    }
  }

  async returnLoan(schoolId: string, id: string, dto: ReturnLibraryLoanDto) {
    try {
      return await this.prisma.$transaction(async tx => {
        const loan = await tx.libraryLoan.findFirst({ where: { id, schoolId, returnedAt: null }, select: { id: true, bookId: true } });
        if (!loan) throw new NotFoundException('Active library loan not found in this school');
        const returnedAt = new Date();
        const updated = await tx.libraryLoan.update({ where: { id }, data: { returnedAt, fineAmount: dto.fineAmount ?? 0, notes: dto.notes?.trim() || undefined }, include: { book: { select: { title: true } }, student: { select: { admissionNo: true, firstName: true, lastName: true } } } });
        await tx.libraryBook.update({ where: { id: loan.bookId }, data: { availableCopies: { increment: 1 } } });
        return updated;
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2034') throw new ConflictException('Library loan changed concurrently; please retry');
      throw error;
    }
  }
}
