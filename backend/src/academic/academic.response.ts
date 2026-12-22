import { ApiProperty } from '@nestjs/swagger';
import { RecordView, PageView } from '../common/api';
import { AcademicYearStatus } from './academic.entity';
class PeriodView extends RecordView {
  @ApiProperty() name: string;
  @ApiProperty({ format: 'date' }) startDate: string;
  @ApiProperty({ format: 'date' }) endDate: string;
}
export class YearView extends PeriodView {
  @ApiProperty({ enum: AcademicYearStatus }) status: AcademicYearStatus;
}
export class YearsPage extends PageView {
  @ApiProperty({ type: [YearView] }) items: YearView[];
}
export class TermView extends PeriodView {
  @ApiProperty({ format: 'uuid' }) academicYearId: string;
  @ApiProperty({ type: 'integer' }) number: number;
  @ApiProperty({
    description: 'Within inclusive dates in Europe/Moscow and parent ACTIVE',
  })
  isCurrent: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  closedAt: Date | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  closedById: string | null;
}
