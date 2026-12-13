import { IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min, MinLength } from 'class-validator';

export class CreateTransportRouteDto {
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() description?: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) baseMonthlyFee!: number;
}

export class CreateTransportVehicleDto {
  @IsUUID() routeId!: string;
  @IsString() @MinLength(2) vehicleNo!: string;
  @IsString() @MinLength(2) registrationNo!: string;
  @IsInt() @Min(1) @Max(500) capacity!: number;
  @IsString() @MinLength(2) driverName!: string;
  @IsOptional() @IsString() driverPhone?: string;
}

export class UpdateTransportRouteDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) baseMonthlyFee?: number;
}

export class UpdateTransportVehicleDto {
  @IsOptional() @IsUUID() routeId?: string;
  @IsOptional() @IsString() @MinLength(2) vehicleNo?: string;
  @IsOptional() @IsString() @MinLength(2) registrationNo?: string;
  @IsOptional() @IsInt() @Min(1) @Max(500) capacity?: number;
  @IsOptional() @IsString() @MinLength(2) driverName?: string;
  @IsOptional() @IsString() driverPhone?: string;
}

export class AssignTransportStudentDto {
  @IsUUID() studentId!: string;
  @IsUUID() vehicleId!: string;
  @IsString() @MinLength(2) pickupPoint!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) monthlyFee!: number;
  @IsOptional() @IsString() startDate?: string;
}
