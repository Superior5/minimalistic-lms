import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsIn,
  IsObject,
  IsString,
  IsUUID,
  IsUrl,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const kinds = [
  'paragraph',
  'heading',
  'quote',
  'callout',
  'list-item',
  'formula',
  'code',
  'terminal',
  'output',
  'diff',
  'footnote',
  'image',
  'audio',
  'video',
  'file',
  'pdf',
  'embed',
] as const;

export class LessonBlock {
  @ApiProperty({
    format: 'uuid',
    description: 'Keep the same ID when editing or moving this block.',
  })
  @IsUUID('4')
  id: string;

  @ApiProperty({ enum: kinds })
  @IsIn(kinds)
  type: (typeof kinds)[number];

  @ApiProperty({
    maxLength: 60000,
    description: 'Literal text, never executable HTML or code.',
  })
  @IsString()
  @Matches(/^[^\0\uD800-\uDFFF]*$/u)
  @MaxLength(60000)
  text: string;

  @ApiPropertyOptional({ maxLength: 64 })
  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^[a-zA-Z0-9_+#.-]{1,64}$/)
  language?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @ValidateIf((_, value) => value !== undefined)
  @Matches(/^[^\0\r\n\uD800-\uDFFF]{1,255}$/u)
  fileName?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Required for image, audio, video, file and pdf. Exact version linked to this course.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsUUID('4')
  fileVersionId?: string;

  @ApiPropertyOptional({
    format: 'uri',
    maxLength: 2048,
    description:
      'HTTPS reference for embed blocks only. Never fetched by the server.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsUrl({ protocols: ['https'], require_protocol: true, disallow_auth: true })
  @MaxLength(2048)
  url?: string;
}

export class LessonDocument {
  @ApiProperty({ type: 'integer', enum: [1] })
  @Equals(1)
  schemaVersion: 1;

  @ApiProperty({
    type: [LessonBlock],
    maxItems: 1000,
    description: 'Ordered blocks with unique UUIDs.',
  })
  @IsArray()
  @ArrayMaxSize(1000)
  @ArrayUnique((block: LessonBlock) =>
    typeof block?.id === 'string' ? block.id.toLowerCase() : undefined,
  )
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => LessonBlock)
  blocks: LessonBlock[];
}
