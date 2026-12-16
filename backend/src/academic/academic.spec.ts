import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateAcademicYearDto } from './academic.dto';
import {
  AcademicTerm,
  AcademicYear,
  AcademicYearStatus,
} from './academic.entity';
import { currentTerm } from './academic.service';
describe('Calendar', () => {
  it.each([
    '2027-02-29',
    '2026-09-01T00:00:00Z',
    '2026-13-01',
    '2026-9-01',
    '0000-01-01',
  ])('rejects %s', (startDate) => {
    expect(
      validateSync(
        plainToInstance(CreateAcademicYearDto, {
          name: 'test',
          startDate,
          endDate: '2027-08-31',
        }),
      ),
    ).not.toHaveLength(0);
  });
  it('uses inclusive Moscow dates only in an active year', () => {
    const term = Object.assign(new AcademicTerm(), {
      startDate: '2026-09-01',
      endDate: '2026-09-02',
    });
    const year = new AcademicYear();
    year.status = AcademicYearStatus.ACTIVE;
    const within = (date: string) => currentTerm(term, year, new Date(date));
    expect(within('2026-08-31T20:59Z')).toBe(false);
    expect(within('2026-08-31T21:00Z')).toBe(true);
    expect(within('2026-09-02T20:59Z')).toBe(true);
    expect(within('2026-09-02T21:00Z')).toBe(false);
    year.status = AcademicYearStatus.CLOSED;
    expect(within('2026-09-01T12:00Z')).toBe(false);
  });
});
