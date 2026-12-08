import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsDateString, IsEmail, IsIn, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export class CreateEmployeeDto {
  @IsString() @MaxLength(40) employeeNo!: string;
  @IsString() @MaxLength(100) firstName!: string;
  @IsOptional() @IsString() @MaxLength(100) lastName?: string;
  @IsOptional() @IsString() @MaxLength(100) department?: string;
  @IsOptional() @IsString() @MaxLength(100) designation?: string;
  @IsOptional() @IsIn(['PERMANENT','CONTRACT','PART_TIME','VISITING']) employmentType?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsEmail() @MaxLength(180) email?: string;
  @IsOptional() @IsDateString() dateOfJoining?: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100000000) baseSalary!: number;
}
export class UpdateEmployeeDto {
  @IsOptional() @IsString() @MaxLength(100) firstName?: string;
  @IsOptional() @IsString() @MaxLength(100) lastName?: string;
  @IsOptional() @IsString() @MaxLength(100) department?: string;
  @IsOptional() @IsString() @MaxLength(100) designation?: string;
  @IsOptional() @IsIn(['PERMANENT','CONTRACT','PART_TIME','VISITING']) employmentType?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsEmail() @MaxLength(180) email?: string;
  @IsOptional() @IsDateString() dateOfJoining?: string;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100000000) baseSalary?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
export class PayrollItemInputDto {
  @IsUUID() employeeId!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100000000) basicSalary!: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100000000) allowances?: number;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(100000000) deductions?: number;
}
export class CreatePayrollRunDto {
  @IsDateString() periodStart!: string;
  @IsDateString() periodEnd!: string;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => PayrollItemInputDto) items!: PayrollItemInputDto[];
}
export class RecordPayrollPaymentDto {
  @IsIn(['CASH','BANK_TRANSFER','CHEQUE','OTHER']) paymentMethod!: string;
  @IsOptional() @IsString() @MaxLength(100) paymentReference?: string;
  @IsDateString() paidAt!: string;
}

export class RecordEmployeeAttendanceDto {
  @IsUUID() employeeId!: string;
  @IsDateString() attendanceDate!: string;
  @IsIn(['PRESENT','ABSENT','LATE','LEAVE','HALF_DAY']) status!: string;
  @IsOptional() @IsDateString() checkInAt?: string;
  @IsOptional() @IsDateString() checkOutAt?: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}
export class CreateEmployeeLeaveDto {
  @IsUUID() employeeId!: string;
  @IsIn(['CASUAL','SICK','ANNUAL','MATERNITY','PATERNITY','UNPAID','OTHER']) leaveType!: string;
  @IsDateString() startsOn!: string;
  @IsDateString() endsOn!: string;
  @IsString() @MaxLength(2000) reason!: string;
}
export class ReviewEmployeeLeaveDto {
  @IsIn(['APPROVED','REJECTED']) status!: string;
  @IsOptional() @IsString() @MaxLength(1000) reviewNote?: string;
}
