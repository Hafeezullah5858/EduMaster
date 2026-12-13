import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateAdmissionApplicationDto {
  @IsString() @IsNotEmpty() @MaxLength(100) firstName!: string;
  @IsOptional() @IsString() @MaxLength(100) lastName?: string;
  @IsOptional() @IsDateString({ strict: true }) dateOfBirth?: string;
  @IsString() @IsNotEmpty() @MaxLength(150) guardianName!: string;
  @IsString() @IsNotEmpty() @MaxLength(40) guardianPhone!: string;
  @IsOptional() @IsUUID() requestedClassId?: string;
}

export class UpdateAdmissionApplicationDto {
  @IsOptional() @IsString() @MaxLength(100) firstName?: string;
  @IsOptional() @IsString() @MaxLength(100) lastName?: string;
  @IsOptional() @IsDateString({ strict: true }) dateOfBirth?: string;
  @IsOptional() @IsString() @MaxLength(150) guardianName?: string;
  @IsOptional() @IsString() @MaxLength(40) guardianPhone?: string;
  @IsOptional() @IsUUID() requestedClassId?: string;
}

export class ReviewAdmissionApplicationDto {
  @IsString() @IsNotEmpty() @MaxLength(40) admissionNo!: string;
  @IsOptional() @IsUUID() classId?: string;
  @IsOptional() @IsString() @MaxLength(500) reviewNote?: string;
}

export class RejectAdmissionApplicationDto {
  @IsOptional() @IsString() @MaxLength(500) reviewNote?: string;
}
