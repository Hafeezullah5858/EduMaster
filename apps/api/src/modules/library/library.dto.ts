import { IsDateString, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min, MinLength } from 'class-validator';

export class CreateLibraryBookDto {
  @IsOptional() @IsString() @MinLength(10) isbn?: string;
  @IsString() @MinLength(2) title!: string;
  @IsString() @MinLength(2) author!: string;
  @IsOptional() @IsString() publisher?: string;
  @IsOptional() @IsString() category?: string;
  @IsInt() @Min(1) @Max(10000) totalCopies!: number;
}

export class UpdateLibraryBookDto {
  @IsOptional() @IsString() @MinLength(10) isbn?: string;
  @IsOptional() @IsString() @MinLength(2) title?: string;
  @IsOptional() @IsString() @MinLength(2) author?: string;
  @IsOptional() @IsString() publisher?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsInt() @Min(1) @Max(10000) totalCopies?: number;
}

export class IssueLibraryLoanDto {
  @IsUUID() bookId!: string;
  @IsUUID() studentId!: string;
  @IsDateString() dueAt!: string;
  @IsOptional() @IsString() notes?: string;
}

export class ReturnLibraryLoanDto {
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1000000) fineAmount?: number;
  @IsOptional() @IsString() notes?: string;
}
