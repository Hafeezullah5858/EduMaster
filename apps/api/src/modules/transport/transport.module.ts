import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaService } from '../../prisma/prisma.service';
import { TransportController } from './transport.controller';
import { TransportService } from './transport.service';

@Module({ imports: [AuthModule], controllers: [TransportController], providers: [TransportService, PrismaService] })
export class TransportModule {}
