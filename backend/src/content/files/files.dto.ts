import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PageView } from '../../common/api';
import { categories } from './file-types';

export class UploadQuery {
  @ApiProperty({
    maxLength: 255,
    description: 'Original filename including extension, without a path.',
  })
  @Matches(/^[^/\\\p{Cc}\p{Cs}\p{Cf}]+$/u)
  @MaxLength(255)
  name: string;
}
export class FileView {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) fileId: string;
  @ApiProperty({ type: 'integer' }) version: number;
  @ApiProperty() name: string;
  @ApiProperty({ enum: categories }) category: string;
  @ApiProperty() mediaType: string;
  @ApiProperty({ type: 'integer' }) bytes: number;
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: Date;
}
export class FilePage extends PageView {
  @ApiProperty({ type: [FileView] }) items: FileView[];
}
export class LinkResourceDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') versionId: string;
}
export class PublishResourceDto extends LinkResourceDto {
  @ApiProperty() @IsBoolean() visible: boolean;
}
export class DownloadQuery {
  @ApiPropertyOptional({
    enum: ['inline', 'attachment'],
    default: 'attachment',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsIn(['inline', 'attachment'])
  disposition?: 'inline' | 'attachment';
}
