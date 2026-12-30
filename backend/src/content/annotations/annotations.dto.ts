import {
  ApiProperty,
  ApiPropertyOptional,
  IntersectionType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsUUID,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsInt,
  Min,
  Matches,
  Length,
  ValidateIf,
} from 'class-validator';
import { trim } from '../../common/utils/trim';
import { PageQuery } from '../../common/page.dto';
import { PageView, RecordView } from '../../common/api';
import { MarkColor, ThreadKind } from './annotations.entity';

export class AnchorDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') lessonId: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') publicationId: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID('4') blockId: string;
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 0,
    description:
      'Inclusive UTF-16 offset in the element’s concatenated text. Omit both offsets for the whole block.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsInt()
  @Min(0)
  start?: number;
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    description: 'Exclusive UTF-16 offset in the same block.',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsInt()
  @Min(1)
  end?: number;
}
export class EditMarkDto {
  @ApiPropertyOptional({
    enum: MarkColor,
    nullable: true,
    description: 'Only for text selections. Null clears the highlight.',
  })
  @IsOptional()
  @IsEnum(MarkColor)
  color?: MarkColor | null;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    minLength: 1,
    maxLength: 5000,
  })
  @IsOptional()
  @Transform(trim)
  @Matches(/^[^\0\uD800-\uDFFF]*$/u)
  @Length(1, 5000)
  note?: string | null;
}
export class CreateMarkDto extends IntersectionType(AnchorDto, EditMarkDto) {}
export class ReplyDto {
  @ApiProperty({ minLength: 1, maxLength: 5000 })
  @Transform(trim)
  @Matches(/^[^\0\uD800-\uDFFF]*$/u)
  @Length(1, 5000)
  text: string;
}
export class CreateThreadDto extends IntersectionType(AnchorDto, ReplyDto) {
  @ApiProperty({ enum: ThreadKind }) @IsEnum(ThreadKind) kind: ThreadKind;
}
export class DiscussionSettings {
  @ApiProperty({
    default: true,
    description:
      'Allow new discussion topics and replies. Existing history stays readable.',
  })
  @IsBoolean()
  discussionsEnabled: boolean;
}
export class AnnotationQuery extends PageQuery {
  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((_, v) => v !== undefined)
  @IsUUID('4')
  lessonId?: string;
}
class AnchorView extends RecordView {
  @ApiProperty({ format: 'uuid' }) sectionId: string;
  @ApiProperty({ format: 'uuid' }) lessonId: string;
  @ApiProperty({ format: 'uuid' }) publicationId: string;
  @ApiProperty({ format: 'uuid' }) revisionId: string;
  @ApiProperty({ format: 'uuid' }) blockId: string;
  @ApiProperty({ type: 'integer', nullable: true }) start: number | null;
  @ApiProperty({ type: 'integer', nullable: true }) end: number | null;
}
export class MarkView extends AnchorView {
  @ApiProperty({ enum: MarkColor, nullable: true }) color: MarkColor | null;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
}
export class ThreadView extends AnchorView {
  @ApiProperty({ format: 'uuid' }) authorId: string;
  @ApiProperty({ enum: ThreadKind }) kind: ThreadKind;
  @ApiProperty() text: string;
}
export class ReplyView extends RecordView {
  @ApiProperty({ format: 'uuid' }) authorId: string;
  @ApiProperty({ format: 'uuid' }) threadId: string;
  @ApiProperty() text: string;
}
export class MarkPage extends PageView {
  @ApiProperty({ type: [MarkView] }) items: MarkView[];
}
export class ThreadPage extends PageView {
  @ApiProperty() discussionsEnabled: boolean;
  @ApiProperty({ type: [ThreadView] }) items: ThreadView[];
}
export class ReplyPage extends PageView {
  @ApiProperty({ type: [ReplyView] }) items: ReplyView[];
}
export class RemovedMark {
  @ApiProperty({ format: 'uuid' }) id: string;
}
