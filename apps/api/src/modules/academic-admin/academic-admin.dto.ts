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
export class UpdateTimetableDto {
  @IsOptional() @IsUUID() classId?: string;
  @IsOptional() @IsUUID() subjectId?: string;
  @IsOptional() @IsUUID() teacherId?: string;
  @IsOptional() @IsInt() @Min(0) @Max(6) dayOfWeek?: number;
  @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) startsAt?: string;
  @IsOptional() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) endsAt?: string;
  @IsOptional() @IsString() @MaxLength(40) room?: string | null;
}
export class UpdateExamDto {
  @IsOptional() @IsUUID() classId?: string;
  @IsOptional() @IsUUID() subjectId?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) title?: string;
  @IsOptional() @IsDateString() examDate?: string;
  @IsOptional() @IsNumber() @Min(0.01) totalMarks?: number;
}
export class CreateExamDto {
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

export class UpdateSchoolSettingsDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(160) name?: string;
  @IsOptional() @IsString() @MaxLength(180) email?: string | null;
  @IsOptional() @IsString() @MaxLength(40) phone?: string | null;
  @IsOptional() @IsString() @Matches(/^(en|ur)$/) preferredLocale?: string;
  @IsOptional() @IsString() @MaxLength(700000) logoDataUrl?: string | null;
}
