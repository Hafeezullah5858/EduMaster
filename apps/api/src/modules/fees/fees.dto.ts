import { IsDateString, IsNumber, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

export class CreateFeeInvoiceDto {
  @IsUUID() studentId!: string;
  @IsString() @MinLength(2) invoiceNo!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsDateString() dueDate!: string;
}

export class UpdateFeeInvoiceDto {
  @IsString() @MinLength(2) invoiceNo!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsDateString() dueDate!: string;
}

export class RecordFeePaymentDto {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amount!: number;
  @IsString() @MinLength(2) method!: string;
  @IsOptional() @IsString() reference?: string;
}

