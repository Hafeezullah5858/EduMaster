import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
export class CreateAdminHomeworkDto {
  @IsUUID() classId!: string;
  @IsUUID() teacherId!: string;
  @IsString() @MaxLength(160) title!: string;
  @IsString() @MaxLength(10000) instructions!: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @Type(() => Number) @IsNumber({maxDecimalPlaces:2}) @Min(0.01) @Max(100000) totalMarks!: number;
}
export class UpdateAdminHomeworkDto {
  @IsOptional() @IsString() @MaxLength(160) title?: string;
  @IsOptional() @IsString() @MaxLength(10000) instructions?: string;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @Type(() => Number) @IsNumber({maxDecimalPlaces:2}) @Min(0.01) @Max(100000) totalMarks?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class GradeAdminHomeworkDto {
  @IsOptional() @IsString() @MaxLength(4000) feedback?: string;
  @Type(() => Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) @Max(100000) obtainedMarks!: number;
}
