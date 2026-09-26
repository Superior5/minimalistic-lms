import { IsBoolean } from 'class-validator';

export class UpdateTeacherStatusDto {
  @IsBoolean()
  isActive: boolean;
}
