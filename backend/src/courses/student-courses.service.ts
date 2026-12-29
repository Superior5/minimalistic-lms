import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { pagination, result } from '../common/page.dto';
import { CourseEnrollment } from './courses.entity';
import { StudentCoursesQueryDto } from './courses.dto';
import { StudentCoursesPage, StudentCourseView } from './courses.response';

@Injectable()
export class StudentCoursesService {
  constructor(private readonly db: DataSource) {}

  async list(
    studentId: string,
    q: StudentCoursesQueryDto,
  ): Promise<StudentCoursesPage> {
    const builder = this.db.manager
      .getRepository(CourseEnrollment)
      .createQueryBuilder('enrollment')
      .innerJoinAndSelect('enrollment.courseOffering', 'offering')
      .innerJoinAndSelect('offering.course', 'course')
      .innerJoinAndSelect('course.subject', 'subject')
      .innerJoinAndSelect('offering.academicTerm', 'term')
      .innerJoinAndSelect('term.academicYear', 'year')
      .where('enrollment.studentId = :studentId', { studentId });
    if (q.status)
      builder.andWhere('enrollment.status = :status', { status: q.status });
    const period = `CASE
 WHEN enrollment.status <> 'ACTIVE' OR offering.status IN ('COMPLETED','ARCHIVED')
 OR term.closed_at IS NOT NULL OR year.status = 'CLOSED' OR term.end_date < CURRENT_DATE THEN 'archive'
 WHEN term.start_date > CURRENT_DATE OR offering.status = 'DRAFT' THEN 'upcoming'
 ELSE 'current' END`;
    if (q.period)
      builder.andWhere('(' + period + ') = :period', { period: q.period });
    const { skip, take } = pagination(q);
    const [rows, total] = await builder
      .addSelect(
        'CASE (' +
          period +
          ") WHEN 'current' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END",
        'period_rank',
      )
      .orderBy('period_rank', 'ASC')
      .addOrderBy('term.startDate', 'DESC')
      .addOrderBy('course.title', 'ASC')
      .addOrderBy('enrollment.id', 'ASC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    const items: StudentCourseView[] = rows.map((enrollment) => {
      const offering = enrollment.courseOffering;
      const course = offering.course;
      const term = offering.academicTerm;
      return {
        enrollmentId: enrollment.id,
        status: enrollment.status,
        statusChangedAt: enrollment.statusChangedAt,
        course: {
          id: course.id,
          title: course.title,
          coverId: course.coverId,
          color: course.color,
        },
        subject: {
          id: course.subject.id,
          name: course.subject.name,
          code: course.subject.code,
        },
        offeringId: offering.id,
        offeringTitle: offering.title,
        offeringCode: offering.code,
        offeringStatus: offering.status,
        academicHours: offering.academicHours,
        credits: offering.credits,
        assessmentTypes: offering.assessmentTypes ?? [],
        academicTerm: {
          id: term.id,
          academicYearId: term.academicYearId,
          number: term.number,
          name: term.name,
          startDate: term.startDate,
          endDate: term.endDate,
          closedAt: term.closedAt ?? null,
        },
        createdAt: enrollment.createdAt,
        updatedAt: enrollment.updatedAt,
      };
    });
    return result(q, items, total);
  }
}
