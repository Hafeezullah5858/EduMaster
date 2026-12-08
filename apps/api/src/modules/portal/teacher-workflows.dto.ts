import { IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class TeacherAttendanceDto {
  @IsUUID() studentId!: string;
  @IsDateString() attendanceDate!: string;
  @IsIn(['PRESENT', 'ABSENT', 'LATE', 'LEAVE']) status!: 'PRESENT' | 'ABSENT' | 'LATE' | 'LEAVE';
}

export class TeacherResultDto {
  @IsUUID() examId!: string;
  @IsUUID() studentId!: string;
  @IsNumber() @Min(0) obtainedMarks!: number;
  @IsOptional() @IsString() @MaxLength(1000) remarks?: string;
}
