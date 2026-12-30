import { ApiProperty } from '@nestjs/swagger';
import {
  Equals,
  IsBoolean,
  IsISO8601,
  IsUUID,
  Matches,
  ValidateIf,
} from 'class-validator';
import { LessonOutline, DraftLesson } from './content.dto';

export class NavigationSettings {
  @ApiProperty({
    default: true,
    description:
      'Require completion of the preceding published lesson in addition to the opening date.',
  })
  @IsBoolean()
  sequential: boolean;
  @ApiProperty({ default: false }) @IsBoolean() numbering: boolean;
}
export class ArchiveSettings {
  @ApiProperty({ description: 'Disable archive access after delivery ends.' })
  @IsBoolean()
  archiveEndsWithOffering: boolean;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'Exclusive cutoff with UTC offset, or null for no date limit.',
  })
  @ValidateIf((_, v) => v !== null)
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/T.*(Z|[+-]\d\d:\d\d)$/)
  archiveUntil: string | null;
}
export class CompleteLessonDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() publicationId: string;
  @ApiProperty({ type: String, enum: ['CONTINUE_FROM_END'] })
  @Equals('CONTINUE_FROM_END')
  action: 'CONTINUE_FROM_END';
}
class Counts {
  @ApiProperty({ type: 'integer' }) completed: number;
  @ApiProperty({ type: 'integer' }) total: number;
  @ApiProperty({ type: 'integer', nullable: true }) percent: number | null;
}
class ProgressView {
  @ApiProperty({ type: Counts }) lessons: Counts;
  @ApiProperty({ type: Counts }) assignments: Counts;
}
export class ReleasedLesson extends LessonOutline {
  @ApiProperty() completed: boolean;
  @ApiProperty() locked: boolean;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  requiresLessonId: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) opensAt:
    string | null;
}
export class ReleasedSection {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) revisionId: string;
  @ApiProperty({ format: 'uuid' }) publicationId: string;
  @ApiProperty() title: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: [ReleasedLesson] }) lessons: ReleasedLesson[];
  @ApiProperty({ type: ProgressView }) progress: ProgressView;
}
export class StudentOutline extends NavigationSettings {
  @ApiProperty() readOnly: boolean;
  @ApiProperty({ type: [ReleasedSection] }) sections: ReleasedSection[];
  @ApiProperty({ type: ProgressView }) progress: ProgressView;
}

export class StudentLesson extends DraftLesson {
  @ApiProperty({ format: 'uuid' }) publicationId: string;
  @ApiProperty() readOnly: boolean;
  @ApiProperty() completed: boolean;
}
