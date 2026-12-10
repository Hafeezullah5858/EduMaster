import { IsString, MinLength, IsOptional, IsUUID, MaxLength, IsEmail } from 'class-validator';
export class RegisterDto {
 @IsString() @MinLength(3) @MaxLength(254) email!: string;
 @IsString() @MinLength(8) password!: string;
 @IsString() @MinLength(2) @MaxLength(120) fullName!: string;
 @IsString() @MinLength(2) @MaxLength(160) schoolName!: string;
 @IsString() @MinLength(3) @MaxLength(50) schoolSlug!: string;
}
export class LoginDto {
 @IsEmail() email!: string;
 @IsString() password!: string;
 @IsOptional() @IsUUID() schoolId?: string;
 @IsOptional() @IsString() @MaxLength(48) otp?: string;
}

export class AcceptSchoolAdminInvitationDto {
 @IsString() @MinLength(32) token!: string;
 @IsString() @MinLength(8) @MaxLength(100) password!: string;
}


export class ResetPasswordDto {
 @IsString() @MinLength(32) token!: string;
 @IsString() @MinLength(12) @MaxLength(100) password!: string;
}


export class MfaCodeDto {
 @IsString() @MinLength(6) @MaxLength(48) code!: string;
}
