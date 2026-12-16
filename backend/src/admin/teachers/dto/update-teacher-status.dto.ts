import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class UpdateTeacherStatusDto {
  @IsBoolean()
  @ApiProperty({ type: Boolean })
  isActive: boolean;
}
