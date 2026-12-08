import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class SendParentTeacherMessageDto {
  @IsUUID() studentId!: string;
  @IsUUID() counterpartId!: string;
  @IsString() @MinLength(1) @MaxLength(5000) content!: string;
}
