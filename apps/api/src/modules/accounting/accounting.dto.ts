import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsDateString, IsIn, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export class CreateAccountDto {
  @IsString() @MaxLength(30) code!: string;
  @IsString() @MaxLength(120) name!: string;
  @IsIn(['ASSET','LIABILITY','EQUITY','INCOME','EXPENSE']) accountType!: string;
}
export class JournalLineInputDto {
  @IsUUID() accountId!: string;
  @IsOptional() @IsString() @MaxLength(180) description?: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1000000000) debit!: number;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(1000000000) credit!: number;
}
export class CreateJournalEntryDto {
  @IsString() @MaxLength(40) entryNo!: string;
  @IsDateString() entryDate!: string;
  @IsString() @MaxLength(500) description!: string;
  @IsArray() @ArrayMinSize(2) @ValidateNested({ each: true }) @Type(() => JournalLineInputDto) lines!: JournalLineInputDto[];
}
