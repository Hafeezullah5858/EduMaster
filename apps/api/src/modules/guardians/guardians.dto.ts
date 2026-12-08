import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateGuardianDto {
  @IsString() @IsNotEmpty() @MaxLength(40) guardianCode!: string;
  @IsString() @IsNotEmpty() @MaxLength(160) fullName!: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsEmail() @MaxLength(180) email?: string;
}

export class UpdateGuardianDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(40) guardianCode?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(160) fullName?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsEmail() @MaxLength(180) email?: string;
}

export class LinkGuardianStudentDto {
  @IsUUID() studentId!: string;
  @IsOptional() @IsString() @MaxLength(40) relationship?: string;
  @IsOptional() @IsBoolean() isPrimary?: boolean;
}
