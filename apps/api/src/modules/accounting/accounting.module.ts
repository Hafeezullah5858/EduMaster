import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../prisma/prisma.service';
import { AccountingController } from './accounting.controller';
import { AccountingService } from './accounting.service';
@Module({ imports: [AuthModule], controllers: [AccountingController], providers: [AccountingService, PrismaService] })
export class AccountingModule {}
