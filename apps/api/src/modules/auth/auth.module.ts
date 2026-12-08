import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { MfaService } from './mfa.service';
@Module({
 imports: [JwtModule.register({ secret: process.env.JWT_ACCESS_SECRET!, signOptions: { expiresIn: '8h' } })],
 controllers: [AuthController], providers: [AuthService, PrismaService, JwtAuthGuard, MfaService],
 exports: [AuthService, JwtModule, JwtAuthGuard, PrismaService],
})
export class AuthModule {}
