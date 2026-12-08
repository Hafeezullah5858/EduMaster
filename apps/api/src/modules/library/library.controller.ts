import { Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Post, Put, Query, UseGuards, Delete } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateLibraryBookDto, IssueLibraryLoanDto, ReturnLibraryLoanDto, UpdateLibraryBookDto } from './library.dto';
import { LibraryService } from './library.service';

@Controller('library')
@UseGuards(JwtAuthGuard)
export class LibraryController {
  constructor(private readonly library: LibraryService) {}
  private assertSchool(user: { schoolId?: string; role: string }): asserts user is { schoolId: string; role: string } {
    if (!user.schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required');
    if (!['school_admin', 'super_admin'].includes(user.role)) throw new ForbiddenException('Only school administrators can manage the library');
  }
  @Get('books') books(@CurrentUser() user: { schoolId?: string; role: string }, @Query('includeInactive') includeInactive?: string, @Query('search') search?: string) {
    this.assertSchool(user); return this.library.listBooks(user.schoolId, includeInactive === 'true', search);
  }
  @Post('books') createBook(@CurrentUser() user: { schoolId?: string; role: string }, @Body() dto: CreateLibraryBookDto) {
    this.assertSchool(user); return this.library.createBook(user.schoolId, dto);
  }
  @Put('books/:id') updateBook(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateLibraryBookDto) {
    this.assertSchool(user); return this.library.updateBook(user.schoolId, id, dto);
  }
  @Delete('books/:id') deactivateBook(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) {
    this.assertSchool(user); return this.library.deactivateBook(user.schoolId, id);
  }
  @Get('loans') loans(@CurrentUser() user: { schoolId?: string; role: string }, @Query('status') status = 'active') {
    this.assertSchool(user);
    if (!['active', 'returned', 'overdue', 'all'].includes(status)) throw new ForbiddenException('Invalid loan status');
    return this.library.listLoans(user.schoolId, status);
  }
  @Post('loans') issueLoan(@CurrentUser() user: { schoolId?: string; role: string }, @Body() dto: IssueLibraryLoanDto) {
    this.assertSchool(user); return this.library.issueLoan(user.schoolId, dto);
  }
  @Post('loans/:id/return') returnLoan(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: ReturnLibraryLoanDto) {
    this.assertSchool(user); return this.library.returnLoan(user.schoolId, id, dto);
  }
}
