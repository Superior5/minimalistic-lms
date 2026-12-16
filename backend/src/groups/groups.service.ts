import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import { AcademicYear, AcademicYearStatus } from '../academic/academic.entity';
import { lockedYear } from '../academic/locked-year';
import { TeacherProfile } from '../users/entities';
import { fail, write } from '../common/domain';
import { pagination, result } from '../common/page.dto';
import {
  Group,
  GroupStatus,
  GroupAcademicYear as State,
  GroupAcademicYearStatus as StateStatus,
  StudentGroupMembership as Membership,
} from './groups.entity';
import {
  CreateGroupDto,
  UpdateGroupDto,
  GroupsQueryDto,
  GroupStudentsQueryDto,
  CreateGroupAcademicYearDto,
} from './groups.dto';

function groupView(g: Group) {
  const {
    id,
    code,
    name,
    admissionYear,
    description,
    status,
    createdAt,
    updatedAt,
  } = g;
  return {
    id,
    code,
    name,
    admissionYear,
    description,
    status,
    createdAt,
    updatedAt,
  };
}
function stateView(s: State, year = s.academicYear) {
  const { id, academicYearId, studyYear, status, createdAt, updatedAt } = s;
  return {
    id,
    academicYearId,
    studyYear,
    status,
    createdAt,
    updatedAt,
    academicYear: { id: year.id, name: year.name, status: year.status },
  };
}
function active(g: Group) {
  if (g.status !== GroupStatus.ACTIVE) fail(409, 'GROUP_NOT_ACTIVE');
}
function checkAdmission(admission: number, year: AcademicYear) {
  if (admission > Number(year.startDate.slice(0, 4)))
    fail(400, 'GROUP_ADMISSION_CONFLICT');
}
@Injectable()
export class GroupsService {
  constructor(private readonly db: DataSource) {}
  // Writers acquire locks in group, state, calendar order. Reads use the same
  // ownership predicates and never infer access from a child ID alone.
  private async owned(ownerTeacherId: string, id: string, m?: EntityManager) {
    return (
      (await (m ?? this.db.manager).findOne(Group, {
        where: { ownerTeacherId, id },
        lock: m ? { mode: 'pessimistic_write' } : undefined,
      })) ?? fail(404, 'GROUP_NOT_FOUND')
    );
  }
  private async state(
    owner: string,
    groupId: string,
    id: string,
    m?: EntityManager,
  ) {
    const group = await this.owned(owner, groupId, m);
    const state =
      (await (m ?? this.db.manager).findOne(State, {
        where: { groupId, id },
        relations: m ? {} : { academicYear: true },
        lock: m ? { mode: 'pessimistic_write' } : undefined,
      })) ?? fail(404, 'GROUP_ACADEMIC_YEAR_NOT_FOUND');
    return { group, state };
  }
  create(ownerTeacherId: string, dto: CreateGroupDto) {
    return write(this.db, async (m) => {
      if (!(await m.existsBy(TeacherProfile, { userId: ownerTeacherId })))
        fail(403, 'TEACHER_PROFILE_REQUIRED');
      const year = await this.target(m, dto.academicYearId, dto.admissionYear);
      const { code, name, description, admissionYear } = dto;
      const group = await m.save(
        m.create(Group, {
          code,
          name,
          description: description ?? null,
          admissionYear,
          ownerTeacherId,
          createdByUserId: ownerTeacherId,
        }),
      );
      const initialAcademicYear = await this.insertState(
        m,
        group.id,
        year,
        dto.studyYear,
      );
      return { ...groupView(group), initialAcademicYear };
    });
  }
  private async target(m: EntityManager, id: string, admission: number) {
    const year = await lockedYear(m, id, 'pessimistic_read');
    if (year.status === AcademicYearStatus.CLOSED)
      fail(409, 'ACADEMIC_YEAR_CLOSED');
    checkAdmission(admission, year);
    return year;
  }
  private async insertState(
    m: EntityManager,
    groupId: string,
    year: AcademicYear,
    studyYear: number,
  ) {
    const state = await m.save(
      m.create(State, { groupId, academicYearId: year.id, studyYear }),
    );
    return stateView(state, year);
  }
  addState(owner: string, id: string, dto: CreateGroupAcademicYearDto) {
    return write(this.db, async (m) => {
      const g = await this.owned(owner, id, m);
      active(g);
      const year = await this.target(m, dto.academicYearId, g.admissionYear);
      return this.insertState(m, id, year, dto.studyYear);
    });
  }
  private async withCurrent(groups: Group[], m = this.db.manager) {
    const states = groups.length
      ? await m.find(State, {
          where: {
            groupId: In(groups.map((g) => g.id)),
            status: StateStatus.ACTIVE,
            academicYear: { status: AcademicYearStatus.ACTIVE },
          },
          relations: { academicYear: true },
        })
      : [];
    const byGroup = new Map(states.map((s) => [s.groupId, stateView(s)]));
    return groups.map((g) => ({
      ...groupView(g),
      currentAcademicYear: byGroup.get(g.id) ?? null,
    }));
  }
  async list(owner: string, q: GroupsQueryDto) {
    const builder = this.db
      .getRepository(Group)
      .createQueryBuilder('g')
      .where('g.ownerTeacherId = :owner AND g.status = :status', {
        owner,
        status: q.status,
      });
    if (q.search)
      builder.andWhere('(g.code ILIKE :search OR g.name ILIKE :search)', {
        search: '%' + q.search.normalize('NFC') + '%',
      });
    if (q.academicYearId || q.studyYear) {
      // A single correlated EXISTS keeps pagination at one row per group.
      const match = this.db
        .getRepository(State)
        .createQueryBuilder('s')
        .where('s.groupId = g.id');
      if (q.academicYearId)
        match.andWhere('s.academicYearId = :year', { year: q.academicYearId });
      if (q.studyYear)
        match.andWhere('s.studyYear = :study', { study: q.studyYear });
      builder.andWhereExists(match);
    }
    const { skip, take } = pagination(q);
    const [groups, total] = await builder
      .orderBy('g.code', 'ASC')
      .addOrderBy('g.id', 'ASC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return result(q, await this.withCurrent(groups), total);
  }
  async detail(owner: string, id: string) {
    return (await this.withCurrent([await this.owned(owner, id)]))[0];
  }
  update(owner: string, id: string, dto: UpdateGroupDto) {
    return write(this.db, async (m) => {
      const g = await this.owned(owner, id, m);
      active(g);
      if (dto.admissionYear !== undefined) {
        const years = await m
          .createQueryBuilder(AcademicYear, 'y')
          .innerJoin(State, 's', 's.academicYearId = y.id')
          .where('s.groupId = :id', { id })
          .orderBy('y.id', 'ASC')
          .setLock('pessimistic_read', undefined, ['y'])
          .getMany();
        for (const year of years) checkAdmission(dto.admissionYear, year);
      }
      m.merge<Group>(Group, g, dto);
      await m.save(g);
      return (await this.withCurrent([g], m))[0];
    });
  }
  archive(owner: string, id: string) {
    return write(this.db, async (m) => {
      const g = await this.owned(owner, id, m);
      if (g.status !== GroupStatus.ARCHIVED) {
        active(g);
        g.status = GroupStatus.ARCHIVED;
        await m.save(g);
      }
      return (await this.withCurrent([g], m))[0];
    });
  }
  async history(owner: string, groupId: string) {
    await this.owned(owner, groupId);
    const states = await this.db.manager.find(State, {
      where: { groupId },
      relations: { academicYear: true },
      order: { academicYear: { startDate: 'ASC' } },
    });
    return states.map((s) => stateView(s));
  }
  async detailState(owner: string, groupId: string, id: string) {
    return stateView((await this.state(owner, groupId, id)).state);
  }
  editState(owner: string, groupId: string, id: string, studyYear: number) {
    return write(this.db, async (m) => {
      const { group, state } = await this.state(owner, groupId, id, m);
      active(group);
      if (state.status !== StateStatus.ACTIVE)
        fail(409, 'GROUP_ACADEMIC_YEAR_NOT_ACTIVE');
      const year = await this.target(
        m,
        state.academicYearId,
        group.admissionYear,
      );
      if (await m.existsBy(Membership, { groupAcademicYearId: id }))
        fail(409, 'GROUP_ACADEMIC_YEAR_HAS_MEMBERSHIPS');
      state.studyYear = studyYear;
      return stateView(await m.save(state), year);
    });
  }
  archiveState(owner: string, groupId: string, id: string) {
    return write(this.db, async (m) => {
      const { group, state } = await this.state(owner, groupId, id, m);
      const year = await lockedYear(
        m,
        state.academicYearId,
        'pessimistic_read',
      );
      if (state.status === StateStatus.ARCHIVED) return stateView(state, year);
      active(group);
      if (state.status !== StateStatus.ACTIVE)
        fail(409, 'GROUP_ACADEMIC_YEAR_NOT_ACTIVE');
      if (
        await m.existsBy(Membership, {
          groupAcademicYearId: id,
          leftAt: IsNull(),
        })
      )
        fail(409, 'GROUP_ACADEMIC_YEAR_HAS_OPEN_MEMBERSHIPS');
      state.status = StateStatus.ARCHIVED;
      return stateView(await m.save(state), year);
    });
  }
  async students(
    owner: string,
    groupId: string,
    id: string,
    q: GroupStudentsQueryDto,
  ) {
    await this.state(owner, groupId, id);
    const builder = this.db
      .getRepository(Membership)
      .createQueryBuilder('m')
      .withDeleted()
      .innerJoin('m.student', 'u')
      .select([
        'm.id',
        'm.joinedAt',
        'm.leftAt',
        'm.status',
        'u.id',
        'u.firstName',
        'u.lastName',
        'u.middleName',
        'u.email',
      ])
      .where('m.groupAcademicYearId = :id AND m.status = :status', {
        id,
        status: q.status,
      });
    if (q.search)
      builder.andWhere(
        '(u.email ILIKE :search OR u.firstName ILIKE :search OR u.lastName ILIKE :search OR u.middleName ILIKE :search)',
        { search: '%' + q.search + '%' },
      );
    const { skip, take } = pagination(q);
    const [rows, total] = await builder
      .orderBy('u.lastName', 'ASC')
      .addOrderBy('u.firstName', 'ASC')
      .addOrderBy('m.id', 'ASC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return result(
      q,
      rows.map(({ id, student, status, joinedAt, leftAt }) => {
        const {
          id: studentId,
          firstName,
          lastName,
          middleName,
          email,
        } = student;
        return {
          membershipId: id,
          student: { id: studentId, firstName, lastName, middleName, email },
          status,
          joinedAt,
          leftAt,
        };
      }),
      total,
    );
  }
}
