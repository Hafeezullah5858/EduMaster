import { Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AccountingService } from './accounting.service';
import { CreateAccountDto, CreateJournalEntryDto } from './accounting.dto';

@Controller('accounting')
@UseGuards(JwtAuthGuard)
export class AccountingController {
  constructor(private readonly service: AccountingService) {}
  private assertAdmin(u:{schoolId?:string;role:string}): asserts u is {schoolId:string;role:string} { if(!u.schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required'); if(!['school_admin','super_admin'].includes(u.role)) throw new ForbiddenException('School administrator access required'); }
  @Get('accounts') accounts(@CurrentUser() u:{schoolId?:string;role:string}){this.assertAdmin(u);return this.service.listAccounts(u.schoolId);}
  @Post('accounts') createAccount(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Body() d:CreateAccountDto){this.assertAdmin(u);return this.service.createAccount(u.schoolId,u.sub,d);}
  @Patch('accounts/:id/deactivate') deactivateAccount(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Param('id',new ParseUUIDPipe()) id:string){this.assertAdmin(u);return this.service.deactivateAccount(u.schoolId,u.sub,id);}
  @Post('journal-entries') postEntry(@CurrentUser() u:{schoolId?:string;role:string;sub:string},@Body() d:CreateJournalEntryDto){this.assertAdmin(u);return this.service.createJournalEntry(u.schoolId,u.sub,d);}
  @Get('journal-entries') entries(@CurrentUser() u:{schoolId?:string;role:string},@Query('from') from?:string,@Query('to') to?:string){this.assertAdmin(u);return this.service.listJournalEntries(u.schoolId,from,to);}
  @Get('trial-balance') trialBalance(@CurrentUser() u:{schoolId?:string;role:string},@Query('asOf') asOf?:string){this.assertAdmin(u);return this.service.trialBalance(u.schoolId,asOf);}
  @Get('accounts/:id/ledger') ledger(@CurrentUser() u:{schoolId?:string;role:string},@Param('id',new ParseUUIDPipe()) id:string){this.assertAdmin(u);return this.service.accountLedger(u.schoolId,id);}
}
