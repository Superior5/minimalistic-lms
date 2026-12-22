import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { fail, write } from '../common/domain';
import { pagination, result } from '../common/page.dto';
import { Subject } from './courses.entity';
import {
  CreateSubjectDto,
  SubjectsQueryDto,
  UpdateSubjectDto,
} from './courses.dto';
import { SubjectView, SubjectsPage } from './courses.response';

function subjectView(subject: Subject): SubjectView {
  return {
    id: subject.id,
    name: subject.name,
    code: subject.code,
    description: subject.description,
    createdAt: subject.createdAt,
    updatedAt: subject.updatedAt,
  };
}

@Injectable()
export class SubjectsService {
  constructor(private readonly db: DataSource) {}

  async list(q: SubjectsQueryDto): Promise<SubjectsPage> {
    const builder = this.db.manager
      .getRepository(Subject)
      .createQueryBuilder('subject');
    if (q.search)
      builder.andWhere(
        '(subject.name ILIKE :search OR subject.code ILIKE :search OR subject.description ILIKE :search)',
        { search: '%' + q.search + '%' },
      );
    const { skip, take } = pagination(q);
    const [rows, total] = await builder
      .orderBy('subject.name', 'ASC')
      .addOrderBy('subject.id', 'ASC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return result(q, rows.map(subjectView), total);
  }

  async detail(id: string): Promise<SubjectView> {
    const subject =
      (await this.db.manager.findOneBy(Subject, { id })) ??
      fail(404, 'SUBJECT_NOT_FOUND');
    return subjectView(subject);
  }

  create(dto: CreateSubjectDto): Promise<SubjectView> {
    return write(
      this.db,
      async (m) => {
        const subject = await m.save(
          m.create(Subject, {
            name: dto.name,
            code: dto.code ?? null,
            description: dto.description ?? null,
          }),
        );
        return subjectView(subject);
      },
      { uq_subject_code: 'SUBJECT_CODE_ALREADY_EXISTS' },
    );
  }

  update(id: string, dto: UpdateSubjectDto): Promise<SubjectView> {
    return write(
      this.db,
      async (m) => {
        const subject = await m.findOne(Subject, {
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!subject) fail(404, 'SUBJECT_NOT_FOUND');
        m.merge<Subject>(Subject, subject, dto);
        return subjectView(await m.save(subject));
      },
      { uq_subject_code: 'SUBJECT_CODE_ALREADY_EXISTS' },
    );
  }
}
