import { IsDateString, IsInt, IsNumber, IsOptional, IsString, IsUUID, IsBoolean, Max, MaxLength, Min, MinLength, Matches } from 'class-validator';

export class UpdateSubjectDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100) name?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(24) code?: string;
}
export class CreateSubjectDto {
  @IsString() @MinLength(1) @MaxLength(100) name!: string;
  @IsString() @MinLength(1) @MaxLength(24) code!: string;
}
export class AssignTeacherDto {
  @IsUUID() classId!: string;
  @IsUUID() teacherId!: string;
  @IsOptional() @IsBoolean() isClassLead?: boolean;
}
export class CreateTimetableDto {
  @IsUUID() classId!: string;
  @IsUUID() subjectId!: string;
  @IsUUID() teacherId!: string;
  @IsInt() @Min(0) @Max(6) dayOfWeek!: number;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) startsAt!: string;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) endsAt!: string;
  @IsOptional() @IsString() @MaxLength(40) room?: string;
}
export class UpdateTimetableDto {\n  @IsOptional() @IsUUID() classId?: string;\n  @IsOptional() @IsUUID() subjectId?: string;\n  @IsOptional() @IsUUID() teacherId?: string;\n  @IsOptional() @IsInt() @Min(0) @Max(6) dayOfWeek?: number;\n  @IsOptional() @Matches(/^([01]\\d|2[0-3]):[0-5]\\d$/) startsAt?: string;\n  @IsOptional() @Matches(/^([01]\\d|2[0-3]):[0-5]\\d$/) endsAt?: string;\n  @IsOptional() @IsString() @MaxLength(40) room?: string | null;\n}\nexport class UpdateExamDto {\n  @IsOptional() @IsUUID() classId?: string;\n  @IsOptional() @IsUUID() subjectId?: string;\n  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) title?: string;\n  @IsOptional() @IsDateString() examDate?: string;\n  @IsOptional() @IsNumber() @Min(0.01) totalMarks?: number;\n}\nexport class CreateExamDto {
  @IsUUID() classId!: string;
  @IsUUID() subjectId!: string;
  @IsString() @MinLength(1) @MaxLength(120) title!: string;
  @IsDateString() examDate!: string;
  @IsNumber() @Min(0.01) totalMarks!: number;
}
export class SaveExamResultDto {
  @IsUUID() examId!: string;
  @IsUUID() studentId!: string;
  @IsNumber() @Min(0) obtainedMarks!: number;
  @IsOptional() @IsString() @MaxLength(500) remarks?: string;
}
