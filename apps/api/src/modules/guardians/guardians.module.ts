import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../prisma/prisma.service';
import { GuardiansController } from './guardians.controller';
import { GuardiansService } from './guardians.service';

@Module({ imports: [AuthModule], controllers: [GuardiansController], providers: [GuardiansService, PrismaService] })
export class GuardiansModule {}
