import { IsIn, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';
export class PortalLoginDto {
  @IsString() @MinLength(2) @MaxLength(80) schoolSlug!: string;
  @IsIn(['STUDENT', 'TEACHER', 'PARENT']) role!: 'STUDENT' | 'TEACHER' | 'PARENT';
  @IsString() @MinLength(2) @MaxLength(80) identifier!: string;
  @IsString() @Length(8, 12) @Matches(/^[A-Z0-9]+$/) accessCode!: string;
}
export class IssuePortalCodeDto {
  @IsIn(['STUDENT', 'TEACHER', 'PARENT']) role!: 'STUDENT' | 'TEACHER' | 'PARENT';
  @IsString() @MinLength(2) @MaxLength(80) identifier!: string;
}

export class RevokePortalCodeDto {
 @IsIn(['STUDENT', 'TEACHER', 'PARENT']) role!: 'STUDENT' | 'TEACHER' | 'PARENT';
 @IsString() @MinLength(1) @MaxLength(100) identifier!: string;
}
