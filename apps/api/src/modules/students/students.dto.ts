import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
export class CreateStudentDto {
 @IsString() @IsNotEmpty() @MaxLength(40) admissionNo!: string;
 @IsString() @IsNotEmpty() @MaxLength(100) firstName!: string;
 @IsOptional() @IsString() @MaxLength(100) lastName?: string;
 @IsOptional() @IsUUID() classId?: string;
 @IsOptional() @IsString() @MaxLength(150) guardianName?: string;
 @IsOptional() @IsString() @MaxLength(40) guardianPhone?: string;
}

export class UpdateStudentDto {
 @IsOptional() @IsString() @IsNotEmpty() @MaxLength(40) admissionNo?: string;
 @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) firstName?: string;
 @IsOptional() @IsString() @MaxLength(100) lastName?: string;
 // null explicitly removes a student's class assignment.
 @IsOptional() @IsUUID() classId?: string | null;
 @IsOptional() @IsString() @MaxLength(150) guardianName?: string;
 @IsOptional() @IsString() @MaxLength(40) guardianPhone?: string;
}
