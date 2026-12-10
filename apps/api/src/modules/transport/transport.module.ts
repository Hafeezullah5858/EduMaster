import { Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { TransportController } from './transport.controller';
import { TransportService } from './transport.service';

@Module({ controllers: [TransportController], providers: [TransportService, PrismaService] })
export class TransportModule {}
