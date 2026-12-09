import { Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
export class CreateSchoolAnnouncementDto {
  @IsString() @MaxLength(180) title!: string;
  @IsString() @MaxLength(12000) body!: string;
  @IsIn(['ALL','STUDENTS','TEACHERS','PARENTS','CLASS']) audience!: string;
  @IsOptional() @IsUUID() classId?: string;
  @IsOptional() @IsDateString() expiresAt?: string;
}
export class UpdateSchoolAnnouncementDto {
  @IsOptional() @IsString() @MaxLength(180) title?: string;
  @IsOptional() @IsString() @MaxLength(12000) body?: string;
  @IsOptional() @IsBoolean() isPublished?: boolean;
  @IsOptional() @IsDateString() expiresAt?: string;
}
