import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, IsNumber, Min, IsDateString, IsArray, ArrayMaxSize, ArrayUnique, IsBoolean, IsDefined, IsUUID } from 'class-validator';

export class CreateSchoolDto {
  @IsString() @IsNotEmpty() @MaxLength(160) name!: string;
  @IsString() @Matches(/^[a-z0-9](?:[a-z0-9-]{1,48}[a-z0-9])$/) slug!: string;
  @IsOptional() @IsEmail() @MaxLength(180) email?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
  @IsOptional() @IsIn(['en', 'ur']) preferredLocale?: string;
}

export class UpdateSchoolStatusDto {
  @IsIn(['TRIAL', 'ACTIVE', 'SUSPENDED', 'CANCELLED']) status!: 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
}


export class InviteSchoolAdminDto {
  @IsEmail() @MaxLength(180) email!: string;
  @IsString() @IsNotEmpty() @MaxLength(120) fullName!: string;
}


export class CreateSubscriptionPlanDto {
  @IsString() @Matches(/^[A-Z0-9_-]{2,32}$/) code!: string;
  @IsString() @IsNotEmpty() @MaxLength(100) name!: string;
  @IsIn(['MONTHLY', 'QUARTERLY', 'YEARLY', 'CUSTOM']) billingInterval!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) pricePkr!: number;
}

export class UpdateSubscriptionPlanDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) name?: string;
  @IsOptional() @IsIn(['MONTHLY', 'QUARTERLY', 'YEARLY', 'CUSTOM']) billingInterval?: string;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) pricePkr?: number;
  @IsOptional() @IsIn([true, false]) isActive?: boolean;
}

export class AssignSchoolSubscriptionDto {
  @IsString() @IsNotEmpty() planId!: string;
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
  @IsOptional() @IsString() @MaxLength(500) adminNote?: string;
}


export class RecordManualSubscriptionPaymentDto {
  @IsString() @IsNotEmpty() subscriptionId!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) amountPkr!: number;
  @IsIn(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'OTHER']) method!: string;
  @IsOptional() @IsString() @MaxLength(120) reference?: string;
  @IsDateString() receivedAt!: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}


export class UpdatePlatformModuleSettingDto {
  @IsIn([true, false]) enabled!: boolean;
  @IsOptional() @IsIn([true, false]) visible?: boolean;
  @IsOptional() @IsString() @MaxLength(300) maintenanceMessage?: string;
}

export class UpdateSchoolModuleSettingDto {
  @IsIn([true, false]) enabled!: boolean;
  @IsOptional() @IsIn([true, false]) visible?: boolean;
  @IsOptional() @IsString() @MaxLength(500) adminNote?: string;
}


export class UpdateSchoolProfileDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(160) name?: string;
  @IsOptional() @IsEmail() @MaxLength(180) email?: string | null;
  @IsOptional() @IsString() @MaxLength(40) phone?: string | null;
  @IsOptional() @IsIn(['en', 'ur']) preferredLocale?: string;
}


export class UpdatePlatformUserStatusDto {
  @IsIn(['ACTIVE', 'SUSPENDED']) status!: 'ACTIVE' | 'SUSPENDED';
}


export class CreatePlatformAnnouncementDto {
  @IsString() @IsNotEmpty() @MaxLength(160) title!: string;
  @IsString() @IsNotEmpty() @MaxLength(10000) message!: string;
  @IsOptional() @IsUUID() schoolId?: string;
  @IsOptional() @IsArray() @ArrayUnique() @ArrayMaxSize(4) @IsIn(['school_admin', 'teacher', 'student', 'parent'], { each: true }) audienceRoles?: string[];
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
}

export class UpdatePlatformAnnouncementDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(160) title?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(10000) message?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
}

export class UpdatePlatformSettingDto {
  @IsDefined() value!: unknown;
}

export class UpdateSupportTicketDto {
  @IsOptional() @IsIn(['OPEN', 'IN_PROGRESS', 'WAITING_FOR_SCHOOL', 'RESOLVED', 'CLOSED']) status?: string;
  @IsOptional() @IsIn(['LOW', 'NORMAL', 'HIGH', 'URGENT']) priority?: string;
  @IsOptional() @IsUUID() assignedToUserId?: string | null;
  @IsOptional() @IsString() @MaxLength(5000) resolutionNotes?: string | null;
}


export class CreateSupportTicketDto {
  @IsString() @IsNotEmpty() @MaxLength(180) subject!: string;
  @IsString() @IsNotEmpty() @MaxLength(10000) description!: string;
  @IsOptional() @IsIn(['LOW', 'NORMAL', 'HIGH', 'URGENT']) priority?: string;
}
