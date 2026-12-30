import { LessonDocumentV2 } from './document/v2.validation';
import { documentSchema } from './document/v2.schema';
import type { DocumentBody } from './document/elements';
import { FileView } from './files/files.dto';
import { LessonDocument } from './lesson-document.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsISO8601,
  IsUUID,
  IsObject,
  ValidateNested,
  ValidateIf,
  Equals,
  Matches,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { trim } from '../common/utils/trim';

export class CreateLessonDto {
  @ApiProperty({ minLength: 1, maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Matches(/^[^\0]*$/)
  @Length(1, 255)
  title: string;
}
export class CreateSectionDto extends CreateLessonDto {
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 5000 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Matches(/^[^\0]*$/)
  @MaxLength(5000)
  description?: string | null;
}
export class LessonOutline {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
}
export class SectionOutline {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) revisionId: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: [LessonOutline] }) lessons: LessonOutline[];
}

export class DraftBase {
  @ApiProperty({
    format: 'uuid',
    description: 'Last observed section revision.',
  })
  @IsUUID()
  expectedRevisionId: string;
}

export class EditSectionDto extends DraftBase {
  @ApiPropertyOptional({ minLength: 1, maxLength: 255 })
  @ValidateIf((_, v) => v !== undefined)
  @Transform(trim)
  @Matches(/^[^\0]*$/)
  @Length(1, 255)
  title?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 5000 })
  @IsOptional()
  @Transform(trim)
  @Matches(/^[^\0]*$/)
  @MaxLength(5000)
  description?: string | null;

  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'string', format: 'uuid' },
    uniqueItems: true,
    description: 'Full permutation of the current lesson IDs.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  lessonOrder?: string[];
}

export class EditLessonDto extends DraftBase {
  @ApiPropertyOptional({ minLength: 1, maxLength: 255 })
  @ValidateIf((_, v) => v !== undefined)
  @Transform(trim)
  @Matches(/^[^\0]*$/)
  @Length(1, 255)
  title?: string;

  @ApiPropertyOptional(documentSchema)
  @ValidateIf((_, v) => v !== undefined)
  @IsObject()
  @Type((options) => {
    const value = options?.object?.document as
      { schemaVersion?: unknown } | undefined;
    return value?.schemaVersion === 2 ? LessonDocumentV2 : LessonDocument;
  })
  @ValidateNested()
  document?: DocumentBody;
}

export class DraftLesson extends LessonOutline {
  @ApiProperty({ type: [FileView] }) files: FileView[];
  @ApiProperty({ format: 'uuid' }) revisionId: string;
  @ApiProperty(documentSchema) document: DocumentBody;
}

export class RestoreSectionDto extends DraftBase {
  @ApiProperty({ enum: [true], type: Boolean })
  @Equals(true)
  confirm: true;
}

export class LessonRelease {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') lessonId: string;
  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Opening instant with UTC offset.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/T.*(Z|[+-]\d\d:\d\d)$/)
  opensAt?: string;
}

export class PublishSectionDto {
  @ApiPropertyOptional({
    type: [LessonRelease],
    description:
      'Full selection for these offerings. Omit for all lessons now, [] to withdraw the section.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => LessonRelease)
  releases?: LessonRelease[];

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  revisionId: string;

  @ApiProperty({
    type: 'array',
    items: { type: 'string', format: 'uuid' },
    uniqueItems: true,
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayUnique()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  offeringIds: string[];
}

export class PublicationView {
  @ApiProperty({
    type: [LessonRelease],
    nullable: true,
    description: 'Null means all lessons immediately.',
  })
  releases: LessonRelease[] | null;
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) offeringId: string;
  @ApiProperty({ format: 'uuid' }) publisherId: string;
  @ApiProperty({ format: 'date-time', type: String }) publishedAt: Date;
  @ApiProperty({ format: 'uuid' }) authorId: string;
  @ApiProperty({ type: SectionOutline }) section: SectionOutline;
}
