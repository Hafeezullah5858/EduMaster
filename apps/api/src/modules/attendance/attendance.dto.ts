import { IsDateString, IsIn, IsUUID } from 'class-validator';
export class MarkAttendanceDto {
 @IsUUID() studentId!: string;
 @IsDateString() attendanceDate!: string;
 @IsIn(['PRESENT','ABSENT','LATE','LEAVE']) status!: 'PRESENT'|'ABSENT'|'LATE'|'LEAVE';
}
