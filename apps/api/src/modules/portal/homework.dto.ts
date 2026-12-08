import { Type } from 'class-transformer';
import { IsDateString, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CreateHomeworkDto {
  @IsUUID() classId!: string;
  @IsString() @MaxLength(160) title!: string;
  @IsString() @MaxLength(10000) instructions!: string;
  @IsOptional() @IsDateString() dueDate?: string;
}


export class SubmitHomeworkDto {
  @IsString() @MaxLength(12000) responseText!: string;
}

export class HomeworkFeedbackDto {
  @IsUUID() submissionId!: string;
  @IsString() @MaxLength(4000) feedback!: string;
  @IsOptional() @Type(() => Number) @IsNumber({maxDecimalPlaces:2}) @Min(0) @Max(100000) obtainedMarks?: number;
}
