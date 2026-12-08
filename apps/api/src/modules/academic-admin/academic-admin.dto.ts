import { IsDateString, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength, Matches } from 'class-validator';

export class CreateSubjectDto {
  @IsString() @MinLength(1) @MaxLength(100) name!: string;
  @IsString() @MinLength(1) @MaxLength(24) code!: string;
}
export class AssignTeacherDto {
  @IsString() classId!: string;
  @IsString() teacherId!: string;
  @IsOptional() isClassLead?: boolean;
}
export class CreateTimetableDto {
  @IsString() classId!: string;
  @IsString() subjectId!: string;
  @IsString() teacherId!: string;
  @IsInt() @Min(0) @Max(6) dayOfWeek!: number;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) startsAt!: string;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) endsAt!: string;
  @IsOptional() @IsString() @MaxLength(40) room?: string;
}
export class CreateExamDto {
  @IsString() classId!: string;
  @IsString() subjectId!: string;
  @IsString() @MinLength(1) @MaxLength(120) title!: string;
  @IsDateString() examDate!: string;
  @IsNumber() @Min(0.01) totalMarks!: number;
}
export class SaveExamResultDto {
  @IsString() examId!: string;
  @IsString() studentId!: string;
  @IsNumber() @Min(0) obtainedMarks!: number;
  @IsOptional() @IsString() @MaxLength(500) remarks?: string;
}
