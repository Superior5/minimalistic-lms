import { lockedYear } from './locked-year';
import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { fail, write } from '../common/domain';
import { pagination, result } from '../common/page.dto';
import { GroupAcademicYear } from '../groups/groups.entity';
import {
  AcademicYear,
  AcademicTerm,
  AcademicYearStatus as Status,
} from './academic.entity';
import {
  AcademicYearsQueryDto,
  CreateAcademicYearDto,
  UpdateAcademicYearDto,
  CreateAcademicTermDto,
  UpdateAcademicTermDto,
} from './academic.dto';

const calendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Moscow',
  dateStyle: 'short',
});
export function currentTerm(
  term: AcademicTerm,
  year: AcademicYear,
  now = new Date(),
) {
  const today = calendar.format(now);
  return (
    year.status === Status.ACTIVE &&
    term.startDate <= today &&
    term.endDate >= today
  );
}
function validateDates(period: Pick<AcademicYear, 'startDate' | 'endDate'>) {
  if (period.endDate <= period.startDate) fail(400, 'INVALID_DATE_RANGE');
}
function within(term: AcademicTerm, year: AcademicYear) {
  if (term.startDate < year.startDate || term.endDate > year.endDate)
    fail(400, 'ACADEMIC_TERM_OUTSIDE_YEAR');
}
@Injectable()
export class AcademicService {
  constructor(private readonly db: DataSource) {}
  async list(q: AcademicYearsQueryDto) {
    const [rows, total] = await this.db.manager.findAndCount(AcademicYear, {
      where: q.status ? { status: q.status } : {},
      order: { startDate: 'DESC', id: 'DESC' },
      ...pagination(q),
    });
    return result(q, rows, total);
  }
  async year(id?: string) {
    return (
      (await this.db.manager.findOneBy(
        AcademicYear,
        id ? { id } : { status: Status.ACTIVE },
      )) ?? fail(404, 'ACADEMIC_YEAR_NOT_FOUND')
    );
  }
  create(dto: CreateAcademicYearDto) {
    validateDates(dto);
    return write(this.db, (m) => m.save(m.create(AcademicYear, dto)));
  }
  update(id: string, dto: UpdateAcademicYearDto) {
    return write(this.db, async (m) => {
      const year = await lockedYear(m, id);
      if (year.status === Status.CLOSED) fail(409, 'ACADEMIC_YEAR_CLOSED');
      m.merge<AcademicYear>(AcademicYear, year, dto);
      if (dto.startDate !== undefined || dto.endDate !== undefined) {
        if (year.status !== Status.PLANNED)
          fail(409, 'ACADEMIC_YEAR_DATES_LOCKED');
        validateDates(year);
        for (const term of await m.findBy(AcademicTerm, { academicYearId: id }))
          within(term, year);
        const invalid = await m
          .createQueryBuilder(GroupAcademicYear, 'state')
          .withDeleted()
          .innerJoin('state.group', 'g')
          .where('state.academicYearId = :id AND g.admissionYear > :start', {
            id,
            start: Number(year.startDate.slice(0, 4)),
          })
          .getExists();
        if (invalid) fail(409, 'GROUP_ADMISSION_CONFLICT');
      }
      return m.save(year);
    });
  }
  transition(id: string, target: Status.ACTIVE | Status.CLOSED) {
    return write(this.db, async (m) => {
      const year = await lockedYear(m, id);
      if (year.status === target) return year;
      const required =
        target === Status.ACTIVE ? Status.PLANNED : Status.ACTIVE;
      if (year.status !== required)
        fail(409, 'INVALID_ACADEMIC_YEAR_STATUS_TRANSITION');
      if (
        target === Status.ACTIVE &&
        (await m.existsBy(AcademicYear, { status: Status.ACTIVE }))
      )
        fail(409, 'ACTIVE_ACADEMIC_YEAR_EXISTS');
      year.status = target;
      return m.save(year);
    });
  }
  async terms(academicYearId: string) {
    const year = await this.year(academicYearId);
    const terms = await this.db.manager.find(AcademicTerm, {
      where: { academicYearId },
      order: { number: 'ASC' },
    });
    const now = new Date();
    return terms.map((t) => ({ ...t, isCurrent: currentTerm(t, year, now) }));
  }
  async term(id: string) {
    const t =
      (await this.db.manager.findOneBy(AcademicTerm, { id })) ??
      fail(404, 'ACADEMIC_TERM_NOT_FOUND');
    return {
      ...t,
      isCurrent: currentTerm(t, await this.year(t.academicYearId)),
    };
  }
  createTerm(yearId: string, dto: CreateAcademicTermDto) {
    return write(this.db, async (m) => {
      const year = await lockedYear(m, yearId);
      return this.saveTerm(
        m,
        year,
        m.create(AcademicTerm, { ...dto, academicYearId: yearId }),
      );
    });
  }
  updateTerm(id: string, dto: UpdateAcademicTermDto) {
    return write(this.db, async (m) => {
      const ref =
        (await m.findOneBy(AcademicTerm, { id })) ??
        fail(404, 'ACADEMIC_TERM_NOT_FOUND');
      const year = await lockedYear(m, ref.academicYearId);
      // Re-read after acquiring the parent lock to preserve concurrent partial edits.
      const term = await m.findOneByOrFail(AcademicTerm, { id });
      return this.saveTerm(
        m,
        year,
        m.merge<AcademicTerm>(AcademicTerm, term, dto),
      );
    });
  }
  private async saveTerm(
    m: EntityManager,
    year: AcademicYear,
    term: AcademicTerm,
  ) {
    if (year.status === Status.CLOSED) fail(409, 'ACADEMIC_YEAR_CLOSED');
    validateDates(term);
    within(term, year);
    return { ...(await m.save(term)), isCurrent: currentTerm(term, year) };
  }
}
