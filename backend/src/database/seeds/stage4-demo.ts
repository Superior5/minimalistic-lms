import 'dotenv/config';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { EntityManager, IsNull } from 'typeorm';
import dataSource from '../data-source';
import { PasswordService } from '../../auth/password.service';
import { normalizeEmail } from '../../common/utils/email.util';
import { RoleCode } from '../../users/constants/role-code.enum';
import {
  Role,
  StudentProfile,
  TeacherProfile,
  User,
  UserRole,
} from '../../users/entities';
import {
  AcademicTerm,
  AcademicTermStatusAction,
  AcademicTermStatusEvent,
  AcademicYear,
  AcademicYearStatus,
} from '../../academic/academic.entity';
import {
  Group,
  GroupAcademicYear,
  GroupAcademicYearStatus,
  StudentGroupMembership,
  StudentGroupMembershipStatus,
} from '../../groups/groups.entity';
import {
  AssessmentType,
  Course,
  CourseEnrollment,
  CourseEnrollmentDecisionAction,
  CourseEnrollmentManualDecision,
  CourseEnrollmentSource,
  CourseEnrollmentStatus,
  CourseEnrollmentStatusEvent,
  CourseOffering,
  CourseOfferingGroup,
  CourseOfferingStatus,
  CourseStatus,
  Subject,
} from '../../courses/courses.entity';

type RoleName = 'ADMIN' | 'TEACHER' | 'STUDENT';
interface DemoAccount {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  role: RoleName;
  department?: string;
  position?: string;
  studentNumber?: string;
}
interface TermIds {
  id: string;
  name: string;
  number: number;
  startDate: string;
  endDate: string;
  closedAt: Date | null;
}
interface GroupIds {
  id: string;
  code: string;
  name: string;
  ownerEmail: string;
  states: Array<{ id: string; academicYearId: string; studyYear: number }>;
}
interface CourseIds {
  id: string;
  title: string;
  ownerEmail: string;
  status: CourseStatus;
  offerings: Array<{
    id: string;
    code: string | null;
    status: CourseOfferingStatus;
    termId: string;
  }>;
}

const ADMIN_EMAIL = 'admin.demo@lms.test';
const ADMIN_PASSWORD = 'AdminDemo123!';
const TEACHER_PASSWORD = 'TeacherDemo123!';
const STUDENT_PASSWORD = 'StudentDemo123!';

const accounts: DemoAccount[] = [
  {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    firstName: 'Александр',
    lastName: 'Демо-Администратор',
    middleName: 'Игоревич',
    role: 'ADMIN',
  },
  {
    email: 'teacher.demo@lms.test',
    password: TEACHER_PASSWORD,
    firstName: 'Елена',
    lastName: 'Соколова',
    middleName: 'Викторовна',
    role: 'TEACHER',
    department: 'Кафедра информатики',
    position: 'Старший преподаватель',
  },
  {
    email: 'teacher.demo2@lms.test',
    password: TEACHER_PASSWORD,
    firstName: 'Михаил',
    lastName: 'Лебедев',
    middleName: 'Андреевич',
    role: 'TEACHER',
    department: 'Кафедра физики и математики',
    position: 'Доцент',
  },
  {
    email: 'student.demo1@lms.test',
    password: STUDENT_PASSWORD,
    firstName: 'Алексей',
    lastName: 'Иванов',
    middleName: 'Сергеевич',
    role: 'STUDENT',
    studentNumber: '2025-0001',
  },
  {
    email: 'student.demo2@lms.test',
    password: STUDENT_PASSWORD,
    firstName: 'Мария',
    lastName: 'Петрова',
    middleName: 'Андреевна',
    role: 'STUDENT',
    studentNumber: '2025-0002',
  },
  {
    email: 'student.demo3@lms.test',
    password: STUDENT_PASSWORD,
    firstName: 'Дмитрий',
    lastName: 'Смирнов',
    middleName: 'Олегович',
    role: 'STUDENT',
    studentNumber: '2025-0003',
  },
  {
    email: 'student.demo4@lms.test',
    password: STUDENT_PASSWORD,
    firstName: 'Анна',
    lastName: 'Кузнецова',
    middleName: 'Павловна',
    role: 'STUDENT',
    studentNumber: '2026-0001',
  },
  {
    email: 'student.demo5@lms.test',
    password: STUDENT_PASSWORD,
    firstName: 'Артём',
    lastName: 'Соколов',
    middleName: 'Игоревич',
    role: 'STUDENT',
    studentNumber: '2026-0002',
  },
  {
    email: 'student.demo6@lms.test',
    password: STUDENT_PASSWORD,
    firstName: 'Елена',
    lastName: 'Новикова',
    middleName: 'Викторовна',
    role: 'STUDENT',
    studentNumber: '2025-0101',
  },
  {
    email: 'student.demo7@lms.test',
    password: STUDENT_PASSWORD,
    firstName: 'Кирилл',
    lastName: 'Морозов',
    middleName: 'Романович',
    role: 'STUDENT',
    studentNumber: '2025-0102',
  },
  {
    email: 'student.demo8@lms.test',
    password: STUDENT_PASSWORD,
    firstName: 'Ольга',
    lastName: 'Волкова',
    middleName: 'Николаевна',
    role: 'STUDENT',
    studentNumber: '2025-0103',
  },
];

const roleNames: Record<RoleCode, string> = {
  ADMIN: 'Administrator',
  TEACHER: 'Teacher',
  STUDENT: 'Student',
};

function account(email: string) {
  const found = accounts.find((item) => item.email === email);
  if (!found) throw new Error('Unknown demo account: ' + email);
  return found;
}

async function ensureRole(m: EntityManager, code: RoleCode) {
  let role = await m.findOneBy(Role, { code });
  if (!role)
    role = await m.save(Role, m.create(Role, { code, name: roleNames[code] }));
  return role;
}

async function ensureAccount(
  m: EntityManager,
  passwords: PasswordService,
  seed: DemoAccount,
  adminId: string,
) {
  const email = normalizeEmail(seed.email);
  const user = await m
    .createQueryBuilder(User, 'user')
    .addSelect('user.passwordHash')
    .withDeleted()
    .where('user.email = :email', { email })
    .getOne();
  if (user?.deletedAt)
    throw new Error(
      `Demo account ${email} is soft-deleted; restore or remove it before seeding`,
    );
  const passwordHash = await passwords.hash(seed.password);
  let saved: User;
  if (!user) {
    saved = await m.save(
      User,
      m.create(User, {
        email,
        firstName: seed.firstName,
        lastName: seed.lastName,
        middleName: seed.middleName ?? null,
        passwordHash,
        isActive: true,
        mustChangePassword: false,
      }),
    );
  } else {
    const passwordMatches = await passwords.verify(
      user.passwordHash,
      seed.password,
    );
    saved = await m.save(
      User,
      m.create(User, {
        ...user,
        firstName: seed.firstName,
        lastName: seed.lastName,
        middleName: seed.middleName ?? null,
        isActive: true,
        mustChangePassword: false,
        passwordHash: passwordMatches ? user.passwordHash : passwordHash,
        tokenVersion: passwordMatches
          ? user.tokenVersion
          : user.tokenVersion + 1,
      }),
    );
  }

  const role = await m.findOneByOrFail(Role, { code: seed.role as RoleCode });
  const existingRole = await m.findOneBy(UserRole, {
    userId: saved.id,
    roleId: role.id,
  });
  if (!existingRole)
    await m.save(
      UserRole,
      m.create(UserRole, { userId: saved.id, roleId: role.id }),
    );

  if (seed.role === 'TEACHER') {
    const exists = await m.existsBy(TeacherProfile, { userId: saved.id });
    const profile = m.create(TeacherProfile, {
      userId: saved.id,
      department: seed.department ?? null,
      position: seed.position ?? null,
      createdByUserId: adminId,
    });
    if (exists) await m.update(TeacherProfile, { userId: saved.id }, profile);
    else await m.save(TeacherProfile, profile);
  }
  if (seed.role === 'STUDENT') {
    const exists = await m.existsBy(StudentProfile, { userId: saved.id });
    const profile = m.create(StudentProfile, {
      userId: saved.id,
      studentNumber: seed.studentNumber ?? null,
      createdByUserId: adminId,
    });
    if (exists) await m.update(StudentProfile, { userId: saved.id }, profile);
    else await m.save(StudentProfile, profile);
  }
  return saved;
}

async function ensureYear(
  m: EntityManager,
  data: Pick<AcademicYear, 'name' | 'startDate' | 'endDate' | 'status'>,
) {
  let year = await m.findOneBy(AcademicYear, { name: data.name });
  if (data.status === AcademicYearStatus.ACTIVE) {
    const active = await m.findOneBy(AcademicYear, {
      status: AcademicYearStatus.ACTIVE,
    });
    if (active && active.name !== data.name)
      throw new Error(
        `Cannot activate ${data.name}: active year ${active.name} already exists`,
      );
  }
  if (year) {
    Object.assign(year, data);
  } else {
    year = m.create(AcademicYear, data);
  }
  return m.save(AcademicYear, year);
}

async function ensureTerm(
  m: EntityManager,
  academicYear: AcademicYear,
  data: {
    number: number;
    name: string;
    startDate: string;
    endDate: string;
    closedAt?: Date | null;
    closedById?: string | null;
  },
) {
  let term = await m.findOneBy(AcademicTerm, {
    academicYearId: academicYear.id,
    number: data.number,
  });
  const values = {
    academicYearId: academicYear.id,
    number: data.number,
    name: data.name,
    startDate: data.startDate,
    endDate: data.endDate,
    closedAt: data.closedAt ?? null,
    closedById: data.closedAt ? (data.closedById ?? null) : null,
  };
  if (term) Object.assign(term, values);
  else term = m.create(AcademicTerm, values);
  return m.save(AcademicTerm, term);
}

async function ensureTermEvent(
  m: EntityManager,
  term: AcademicTerm,
  action: AcademicTermStatusAction,
  actorUserId: string,
  occurredAt: Date,
  reason: string,
) {
  const exists = await m.existsBy(AcademicTermStatusEvent, {
    academicTermId: term.id,
    action,
    occurredAt,
    reason,
  });
  if (!exists)
    await m.save(
      AcademicTermStatusEvent,
      m.create(AcademicTermStatusEvent, {
        academicTermId: term.id,
        action,
        actorUserId,
        occurredAt,
        reason,
      }),
    );
}

async function ensureGroup(
  m: EntityManager,
  owner: User,
  data: {
    code: string;
    name: string;
    admissionYear: number;
    description?: string;
  },
) {
  const existing = await m.getRepository(Group).findOne({
    where: { ownerTeacherId: owner.id, code: data.code },
    withDeleted: true,
  });
  if (existing?.deletedAt)
    throw new Error(`Demo group ${data.code} is soft-deleted`);
  const values = {
    code: data.code,
    name: data.name,
    admissionYear: data.admissionYear,
    description: data.description ?? null,
    ownerTeacherId: owner.id,
    createdByUserId: owner.id,
    status: 'ACTIVE' as Group['status'],
  };
  if (existing) Object.assign(existing, values);
  return m.save(Group, existing ?? m.create(Group, values));
}

async function ensureGroupState(
  m: EntityManager,
  group: Group,
  academicYear: AcademicYear,
  studyYear: number,
  status: GroupAcademicYearStatus,
) {
  let state = await m.findOneBy(GroupAcademicYear, {
    groupId: group.id,
    academicYearId: academicYear.id,
  });
  if (state) Object.assign(state, { studyYear, status });
  else
    state = m.create(GroupAcademicYear, {
      groupId: group.id,
      academicYearId: academicYear.id,
      studyYear,
      status,
    });
  return m.save(GroupAcademicYear, state);
}

async function ensureMembership(
  m: EntityManager,
  student: User,
  state: GroupAcademicYear,
  actor: User,
  joinedAt: Date,
  leftAt: Date | null,
  status: StudentGroupMembershipStatus,
) {
  let membership = await m.findOneBy(StudentGroupMembership, {
    studentId: student.id,
    groupAcademicYearId: state.id,
    joinedAt,
  });
  const values = {
    studentId: student.id,
    groupAcademicYearId: state.id,
    createdByUserId: actor.id,
    joinedAt,
    leftAt,
    status,
  };
  if (membership) Object.assign(membership, values);
  else membership = m.create(StudentGroupMembership, values);
  return m.save(StudentGroupMembership, membership);
}

async function ensureSubject(
  m: EntityManager,
  data: { code: string; name: string; description: string },
) {
  let subject = await m.findOneBy(Subject, { code: data.code });
  if (subject) Object.assign(subject, data);
  else subject = m.create(Subject, data);
  return m.save(Subject, subject);
}

async function ensureCourse(
  m: EntityManager,
  owner: User,
  subject: Subject,
  data: {
    title: string;
    description: string;
    status: CourseStatus;
    coverId?: string | null;
    color?: string | null;
    archivedAt?: Date | null;
  },
) {
  let course = await m.findOneBy(Course, {
    ownerId: owner.id,
    title: data.title,
  });
  const values = {
    subjectId: subject.id,
    ownerId: owner.id,
    createdById: owner.id,
    title: data.title,
    description: data.description,
    coverId: data.coverId ?? null,
    color: data.color ?? null,
    status: data.status,
    archivedAt:
      data.status === CourseStatus.ARCHIVED
        ? (data.archivedAt ?? new Date())
        : null,
  };
  if (course) Object.assign(course, values);
  else course = m.create(Course, values);
  return m.save(Course, course);
}

async function ensureOffering(
  m: EntityManager,
  course: Course,
  term: AcademicTerm,
  data: {
    code: string;
    title: string;
    status: CourseOfferingStatus;
    academicHours?: number | null;
    credits?: number | null;
    assessmentTypes: AssessmentType[];
    archivedAt?: Date | null;
  },
) {
  let offering = await m.findOneBy(CourseOffering, {
    courseId: course.id,
    academicTermId: term.id,
    code: data.code,
  });
  const values = {
    courseId: course.id,
    academicTermId: term.id,
    code: data.code,
    title: data.title,
    status: data.status,
    deliveryStartedAt:
      data.status === CourseOfferingStatus.DRAFT
        ? null
        : new Date(term.startDate + 'T00:00:00Z'),
    deliveryEndedAt: [
      CourseOfferingStatus.COMPLETED,
      CourseOfferingStatus.ARCHIVED,
    ].includes(data.status)
      ? new Date(term.endDate + 'T23:59:59Z')
      : null,
    academicHours: data.academicHours ?? null,
    credits: data.credits ?? null,
    assessmentTypes: data.assessmentTypes,
    archivedAt:
      data.status === CourseOfferingStatus.ARCHIVED
        ? (data.archivedAt ?? new Date())
        : null,
  };
  if (offering) Object.assign(offering, values);
  else offering = m.create(CourseOffering, values);
  return m.save(CourseOffering, offering);
}

async function ensureOfferingGroup(
  m: EntityManager,
  offering: CourseOffering,
  state: GroupAcademicYear,
  actor: User,
  assignedAt: Date,
  endedAt: Date | null,
  endReason: string | null,
) {
  let link = await m.findOne(CourseOfferingGroup, {
    where: {
      courseOfferingId: offering.id,
      groupAcademicYearId: state.id,
    },
    order: { assignedAt: 'ASC' },
  });
  const values = {
    courseOfferingId: offering.id,
    groupAcademicYearId: state.id,
    assignedAt,
    assignedByUserId: actor.id,
    endedAt,
    endedByUserId: endedAt ? actor.id : null,
    endReason: endedAt ? endReason : null,
  };
  if (link) Object.assign(link, values);
  else link = m.create(CourseOfferingGroup, values);
  return m.save(CourseOfferingGroup, link);
}

async function ensureEnrollment(
  m: EntityManager,
  offering: CourseOffering,
  student: User,
  status: CourseEnrollmentStatus,
  statusChangedAt: Date,
) {
  let enrollment = await m.findOneBy(CourseEnrollment, {
    courseOfferingId: offering.id,
    studentId: student.id,
  });
  const values = {
    courseOfferingId: offering.id,
    studentId: student.id,
    status,
    statusChangedAt,
  };
  if (enrollment) Object.assign(enrollment, values);
  else enrollment = m.create(CourseEnrollment, values);
  return m.save(CourseEnrollment, enrollment);
}

async function ensureEvent(
  m: EntityManager,
  enrollment: CourseEnrollment,
  data: {
    fromStatus: CourseEnrollmentStatus | null;
    toStatus: CourseEnrollmentStatus;
    occurredAt: Date;
    actorUserId: string;
    reason: string;
    source: CourseEnrollmentSource;
    courseOfferingGroupId?: string | null;
    groupAcademicYearId?: string | null;
  },
) {
  const exists = await m.existsBy(CourseEnrollmentStatusEvent, {
    courseEnrollmentId: enrollment.id,
    fromStatus: data.fromStatus === null ? IsNull() : data.fromStatus,
    toStatus: data.toStatus,
    occurredAt: data.occurredAt,
    source: data.source,
    reason: data.reason,
  });
  if (!exists)
    await m.save(
      CourseEnrollmentStatusEvent,
      m.create(CourseEnrollmentStatusEvent, {
        courseEnrollmentId: enrollment.id,
        ...data,
        courseOfferingGroupId: data.courseOfferingGroupId ?? null,
        groupAcademicYearId: data.groupAcademicYearId ?? null,
      }),
    );
}

async function ensureDecision(
  m: EntityManager,
  enrollment: CourseEnrollment,
  actor: User,
  action: CourseEnrollmentDecisionAction,
  reason: string,
  decidedAt: Date,
) {
  const exists = await m.existsBy(CourseEnrollmentManualDecision, {
    courseEnrollmentId: enrollment.id,
    action,
    reason,
    decidedAt,
  });
  if (!exists)
    await m.save(
      CourseEnrollmentManualDecision,
      m.create(CourseEnrollmentManualDecision, {
        courseEnrollmentId: enrollment.id,
        action,
        actorUserId: actor.id,
        reason,
        decidedAt,
      }),
    );
}

async function seed() {
  const passwords = new PasswordService();
  const report = {
    accounts: [] as Array<{
      role: string;
      email: string;
      password: string;
      name: string;
      note?: string;
    }>,
    years: [] as Array<{
      name: string;
      status: AcademicYearStatus;
      terms: TermIds[];
    }>,
    groups: [] as GroupIds[],
    subjects: [] as Array<{ code: string; name: string; id: string }>,
    courses: [] as CourseIds[],
    notes: [] as string[],
  };
  await dataSource.initialize();
  try {
    await ensureRole(dataSource.manager, RoleCode.ADMIN);
    await ensureRole(dataSource.manager, RoleCode.TEACHER);
    await ensureRole(dataSource.manager, RoleCode.STUDENT);
    const adminSeed = account(ADMIN_EMAIL);
    await dataSource.transaction(async (m) => {
      const admin = await ensureAccount(
        m,
        passwords,
        adminSeed,
        adminSeed.email,
      );
      const users = new Map<string, User>();
      for (const seedAccount of accounts) {
        const user = await ensureAccount(m, passwords, seedAccount, admin.id);
        users.set(seedAccount.email, user);
        report.accounts.push({
          role: seedAccount.role,
          email: seedAccount.email,
          password: seedAccount.password,
          name: [
            seedAccount.lastName,
            seedAccount.firstName,
            seedAccount.middleName,
          ]
            .filter(Boolean)
            .join(' '),
          note: seedAccount.department
            ? `${seedAccount.department}, ${seedAccount.position}`
            : seedAccount.studentNumber
              ? `№ ${seedAccount.studentNumber}`
              : undefined,
        });
      }
      const teacher1 = users.get('teacher.demo@lms.test')!;
      const teacher2 = users.get('teacher.demo2@lms.test')!;
      const students = [
        users.get('student.demo1@lms.test')!,
        users.get('student.demo2@lms.test')!,
        users.get('student.demo3@lms.test')!,
        users.get('student.demo4@lms.test')!,
        users.get('student.demo5@lms.test')!,
        users.get('student.demo6@lms.test')!,
        users.get('student.demo7@lms.test')!,
        users.get('student.demo8@lms.test')!,
      ];

      const yearPrev = await ensureYear(m, {
        name: '2025/2026',
        startDate: '2025-09-01',
        endDate: '2026-08-31',
        status: AcademicYearStatus.CLOSED,
      });
      const yearCurrent = await ensureYear(m, {
        name: '2026/2027',
        startDate: '2026-09-01',
        endDate: '2027-08-31',
        status: AcademicYearStatus.ACTIVE,
      });
      const yearNext = await ensureYear(m, {
        name: '2027/2028',
        startDate: '2027-09-01',
        endDate: '2028-08-31',
        status: AcademicYearStatus.PLANNED,
      });

      const prevTerm1 = await ensureTerm(m, yearPrev, {
        number: 1,
        name: 'Осенний семестр 2025/2026',
        startDate: '2025-09-01',
        endDate: '2026-01-31',
        closedAt: new Date('2026-02-01T10:00:00Z'),
        closedById: admin.id,
      });
      const prevTerm2 = await ensureTerm(m, yearPrev, {
        number: 2,
        name: 'Весенний семестр 2025/2026',
        startDate: '2026-02-01',
        endDate: '2026-06-30',
        closedAt: new Date('2026-07-01T10:00:00Z'),
        closedById: admin.id,
      });
      const currentTerm1 = await ensureTerm(m, yearCurrent, {
        number: 1,
        name: 'Осенний семестр 2026/2027',
        startDate: '2026-09-01',
        endDate: '2027-01-31',
      });
      const currentTerm2 = await ensureTerm(m, yearCurrent, {
        number: 2,
        name: 'Весенний семестр 2026/2027',
        startDate: '2027-02-01',
        endDate: '2027-06-30',
      });
      const nextTerm1 = await ensureTerm(m, yearNext, {
        number: 1,
        name: 'Осенний семестр 2027/2028',
        startDate: '2027-09-01',
        endDate: '2028-01-31',
      });
      const nextTerm2 = await ensureTerm(m, yearNext, {
        number: 2,
        name: 'Весенний семестр 2027/2028',
        startDate: '2028-02-01',
        endDate: '2028-06-30',
      });
      for (const term of [prevTerm1, prevTerm2]) {
        await ensureTermEvent(
          m,
          term,
          AcademicTermStatusAction.CLOSED,
          admin.id,
          term.closedAt!,
          'Учебный год завершён',
        );
      }
      for (const [year, terms] of [
        [yearPrev, [prevTerm1, prevTerm2]],
        [yearCurrent, [currentTerm1, currentTerm2]],
        [yearNext, [nextTerm1, nextTerm2]],
      ] as const) {
        report.years.push({
          name: year.name,
          status: year.status,
          terms: terms.map((term) => ({
            id: term.id,
            name: term.name,
            number: term.number,
            startDate: term.startDate,
            endDate: term.endDate,
            closedAt: term.closedAt,
          })),
        });
      }

      const groupIvt = await ensureGroup(m, teacher1, {
        code: 'ИВТ-25-1',
        name: 'Информатика и вычислительная техника',
        admissionYear: 2025,
        description:
          'Учебная группа направления «Информатика и вычислительная техника»',
      });
      const groupPmi = await ensureGroup(m, teacher1, {
        code: 'ПМИ-26-1',
        name: 'Прикладная математика и информатика',
        admissionYear: 2026,
        description:
          'Учебная группа направления «Прикладная математика и информатика»',
      });
      const groupPhys = await ensureGroup(m, teacher2, {
        code: 'ФИЗ-25-1',
        name: 'Физика',
        admissionYear: 2025,
        description: 'Учебная группа направления «Физика»',
      });
      const ivtPrev = await ensureGroupState(
        m,
        groupIvt,
        yearPrev,
        1,
        GroupAcademicYearStatus.ARCHIVED,
      );
      const ivtCurrent = await ensureGroupState(
        m,
        groupIvt,
        yearCurrent,
        2,
        GroupAcademicYearStatus.ACTIVE,
      );
      const pmiCurrent = await ensureGroupState(
        m,
        groupPmi,
        yearCurrent,
        1,
        GroupAcademicYearStatus.ACTIVE,
      );
      const physPrev = await ensureGroupState(
        m,
        groupPhys,
        yearPrev,
        1,
        GroupAcademicYearStatus.ARCHIVED,
      );
      const physStateCurrent = await ensureGroupState(
        m,
        groupPhys,
        yearCurrent,
        2,
        GroupAcademicYearStatus.ACTIVE,
      );
      for (const [group, states] of [
        [groupIvt, [ivtPrev, ivtCurrent]],
        [groupPmi, [pmiCurrent]],
        [groupPhys, [physPrev, physStateCurrent]],
      ] as const) {
        report.groups.push({
          id: group.id,
          code: group.code,
          name: group.name,
          ownerEmail:
            group.ownerTeacherId === teacher1.id
              ? teacher1.email
              : teacher2.email,
          states: states.map((state) => ({
            id: state.id,
            academicYearId: state.academicYearId,
            studyYear: state.studyYear,
          })),
        });
      }
      const closedAtEnd = new Date('2026-06-30T18:00:00Z');
      const currentStart = new Date('2026-09-01T09:00:00Z');
      for (const student of students.slice(0, 3)) {
        await ensureMembership(
          m,
          student,
          ivtPrev,
          teacher1,
          new Date('2025-09-01T09:00:00Z'),
          closedAtEnd,
          StudentGroupMembershipStatus.COMPLETED,
        );
        await ensureMembership(
          m,
          student,
          ivtCurrent,
          teacher1,
          currentStart,
          null,
          StudentGroupMembershipStatus.ACTIVE,
        );
      }
      for (const student of [students[3], students[4]]) {
        await ensureMembership(
          m,
          student,
          pmiCurrent,
          teacher1,
          currentStart,
          null,
          StudentGroupMembershipStatus.ACTIVE,
        );
      }
      await ensureMembership(
        m,
        students[3],
        ivtCurrent,
        teacher1,
        new Date('2026-11-15T10:00:00Z'),
        null,
        StudentGroupMembershipStatus.ACTIVE,
      );
      for (const student of students.slice(5, 8)) {
        await ensureMembership(
          m,
          student,
          physPrev,
          teacher2,
          new Date('2025-09-01T09:00:00Z'),
          closedAtEnd,
          StudentGroupMembershipStatus.COMPLETED,
        );
        await ensureMembership(
          m,
          student,
          physStateCurrent,
          teacher2,
          currentStart,
          null,
          StudentGroupMembershipStatus.ACTIVE,
        );
      }

      const subjects = {
        math: await ensureSubject(m, {
          code: 'MATH-101',
          name: 'Математический анализ',
          description: 'Дифференциальное и интегральное исчисление',
        }),
        algorithms: await ensureSubject(m, {
          code: 'ALG-201',
          name: 'Алгоритмы и структуры данных',
          description: 'Базовые алгоритмы, оценка сложности, структуры данных',
        }),
        databases: await ensureSubject(m, {
          code: 'DB-301',
          name: 'Базы данных',
          description: 'Реляционные модели, SQL, проектирование и транзакции',
        }),
        physics: await ensureSubject(m, {
          code: 'PHYS-101',
          name: 'Общая физика',
          description: 'Механика, термодинамика, электричество и оптика',
        }),
        discrete: await ensureSubject(m, {
          code: 'DM-102',
          name: 'Дискретная математика',
          description: 'Логика, графы, комбинаторика и дискретные структуры',
        }),
        programming: await ensureSubject(m, {
          code: 'PROG-101',
          name: 'Основы программирования',
          description: 'Алгоритмическое мышление и базовый синтаксис',
        }),
        english: await ensureSubject(m, {
          code: 'ENG-101',
          name: 'Английский язык',
          description: 'Профессиональная коммуникация и технический английский',
        }),
      };
      report.subjects = Object.values(subjects).map((subject) => ({
        id: subject.id,
        code: subject.code!,
        name: subject.name,
      }));

      const archivedAt = new Date('2026-07-05T12:00:00Z');
      const courses = {
        algorithms: await ensureCourse(m, teacher1, subjects.algorithms, {
          title: 'Алгоритмы и структуры данных',
          description: 'Авторский курс по алгоритмам для младших курсов',
          status: CourseStatus.ACTIVE,
          coverId: 'cover-algorithms-grid',
          color: 'ocean',
        }),
        databases: await ensureCourse(m, teacher1, subjects.databases, {
          title: 'Базы данных',
          description:
            'Практический курс проектирования и работы с реляционными БД',
          status: CourseStatus.ACTIVE,
          coverId: 'cover-database-layers',
          color: 'amber',
        }),
        discrete: await ensureCourse(m, teacher1, subjects.discrete, {
          title: 'Дискретная математика',
          description: 'Черновик нового авторского курса',
          status: CourseStatus.DRAFT,
          coverId: 'cover-graph-nodes',
          color: 'violet',
        }),
        programming: await ensureCourse(m, teacher1, subjects.programming, {
          title: 'Основы программирования',
          description:
            'Первая версия вводного курса, заменена новой программой',
          status: CourseStatus.ARCHIVED,
          coverId: 'cover-code-blocks',
          color: 'graphite',
          archivedAt,
        }),
        physics: await ensureCourse(m, teacher2, subjects.physics, {
          title: 'Общая физика',
          description: 'Курс общей физики для инженерных направлений',
          status: CourseStatus.ACTIVE,
          coverId: 'cover-physics-orbits',
          color: 'crimson',
        }),
        calculus: await ensureCourse(m, teacher2, subjects.math, {
          title: 'Математический анализ',
          description: 'Авторский курс математического анализа с практикумом',
          status: CourseStatus.ACTIVE,
          coverId: 'cover-calculus-curves',
          color: 'teal',
        }),
        english: await ensureCourse(m, teacher2, subjects.english, {
          title: 'Английский для технических специальностей',
          description: 'Черновик профессионального языкового курса',
          status: CourseStatus.DRAFT,
          coverId: 'cover-language-notes',
          color: 'sand',
        }),
      };

      const offerings = {
        algOld: await ensureOffering(m, courses.algorithms, prevTerm1, {
          code: 'ALG-25-1',
          title: 'Осенний поток 2025',
          status: CourseOfferingStatus.COMPLETED,
          academicHours: 72,
          credits: 3,
          assessmentTypes: [AssessmentType.EXAM, AssessmentType.COURSE_WORK],
        }),
        algCurrent: await ensureOffering(m, courses.algorithms, currentTerm1, {
          code: 'ALG-26-1',
          title: 'Основной поток, осень 2026',
          status: CourseOfferingStatus.ACTIVE,
          academicHours: 72,
          credits: 3,
          assessmentTypes: [AssessmentType.EXAM, AssessmentType.COURSE_WORK],
        }),
        algSecond: await ensureOffering(m, courses.algorithms, currentTerm1, {
          code: 'ALG-26-2',
          title: 'Второй поток, осень 2026',
          status: CourseOfferingStatus.DRAFT,
          academicHours: 72,
          credits: 3,
          assessmentTypes: [AssessmentType.EXAM, AssessmentType.COURSE_WORK],
        }),
        algNext: await ensureOffering(m, courses.algorithms, nextTerm1, {
          code: 'ALG-27-1',
          title: 'Поток 2027/2028',
          status: CourseOfferingStatus.DRAFT,
          academicHours: 72,
          credits: 3,
          assessmentTypes: [AssessmentType.EXAM],
        }),
        dbCurrent: await ensureOffering(m, courses.databases, currentTerm1, {
          code: 'DB-26-1',
          title: 'Основной поток, осень 2026',
          status: CourseOfferingStatus.ACTIVE,
          academicHours: 54,
          credits: 2,
          assessmentTypes: [
            AssessmentType.GRADED_CREDIT,
            AssessmentType.COURSE_PROJECT,
          ],
        }),
        dbSpring: await ensureOffering(m, courses.databases, currentTerm2, {
          code: 'DB-26-2',
          title: 'Весенний поток 2027',
          status: CourseOfferingStatus.DRAFT,
          academicHours: 54,
          credits: 2,
          assessmentTypes: [AssessmentType.COURSE_PROJECT],
        }),
        physCurrent: await ensureOffering(m, courses.physics, currentTerm1, {
          code: 'PHYS-26-1',
          title: 'Физика, осенний поток 2026',
          status: CourseOfferingStatus.ACTIVE,
          academicHours: 72,
          credits: 3,
          assessmentTypes: [AssessmentType.EXAM],
        }),
        mathOld: await ensureOffering(m, courses.calculus, prevTerm2, {
          code: 'MATH-25-2',
          title: 'Математический анализ, весна 2026',
          status: CourseOfferingStatus.COMPLETED,
          academicHours: 72,
          credits: 3,
          assessmentTypes: [AssessmentType.EXAM, AssessmentType.CREDIT],
        }),
        mathCurrent: await ensureOffering(m, courses.calculus, currentTerm1, {
          code: 'MATH-26-1',
          title: 'Математический анализ, осень 2026',
          status: CourseOfferingStatus.ACTIVE,
          academicHours: 72,
          credits: 3,
          assessmentTypes: [AssessmentType.EXAM, AssessmentType.CREDIT],
        }),
        progOld: await ensureOffering(m, courses.programming, prevTerm2, {
          code: 'PROG-25-2',
          title: 'Основы программирования, весна 2026',
          status: CourseOfferingStatus.ARCHIVED,
          academicHours: 36,
          credits: 1.5,
          assessmentTypes: [AssessmentType.CREDIT],
          archivedAt,
        }),
      };

      const algOldLink = await ensureOfferingGroup(
        m,
        offerings.algOld,
        ivtPrev,
        teacher1,
        new Date('2025-09-10T10:00:00Z'),
        new Date('2026-01-31T23:00:00Z'),
        'Семестр завершён',
      );
      const mathOldLink = await ensureOfferingGroup(
        m,
        offerings.mathOld,
        physPrev,
        teacher2,
        new Date('2026-02-10T10:00:00Z'),
        new Date('2026-06-30T23:00:00Z'),
        'Семестр завершён',
      );
      const algCurrentLink = await ensureOfferingGroup(
        m,
        offerings.algCurrent,
        ivtCurrent,
        teacher1,
        new Date('2026-09-05T10:00:00Z'),
        null,
        null,
      );
      const dbCurrentLink = await ensureOfferingGroup(
        m,
        offerings.dbCurrent,
        pmiCurrent,
        teacher1,
        new Date('2026-09-05T11:00:00Z'),
        null,
        null,
      );
      const physCurrentLink = await ensureOfferingGroup(
        m,
        offerings.physCurrent,
        physStateCurrent,
        teacher2,
        new Date('2026-09-05T12:00:00Z'),
        null,
        null,
      );
      const mathCurrentLink = await ensureOfferingGroup(
        m,
        offerings.mathCurrent,
        physStateCurrent,
        teacher2,
        new Date('2026-09-05T12:30:00Z'),
        null,
        null,
      );

      const finishOld = new Date('2026-01-31T23:00:00Z');
      for (const student of students.slice(0, 3)) {
        const enrollment = await ensureEnrollment(
          m,
          offerings.algOld,
          student,
          CourseEnrollmentStatus.COMPLETED,
          finishOld,
        );
        await ensureEvent(m, enrollment, {
          fromStatus: null,
          toStatus: CourseEnrollmentStatus.ACTIVE,
          occurredAt: new Date('2025-09-15T10:00:00Z'),
          actorUserId: teacher1.id,
          reason: 'Assigned to group ИВТ-25-1',
          source: CourseEnrollmentSource.GROUP_ASSIGNMENT,
          courseOfferingGroupId: algOldLink.id,
          groupAcademicYearId: ivtPrev.id,
        });
        await ensureEvent(m, enrollment, {
          fromStatus: CourseEnrollmentStatus.ACTIVE,
          toStatus: CourseEnrollmentStatus.COMPLETED,
          occurredAt: finishOld,
          actorUserId: teacher1.id,
          reason: 'Курс завершён',
          source: CourseEnrollmentSource.MANUAL,
        });
        await ensureDecision(
          m,
          enrollment,
          teacher1,
          CourseEnrollmentDecisionAction.EXCLUDE,
          'Курс завершён',
          finishOld,
        );
      }
      const finishMathOld = new Date('2026-06-30T23:00:00Z');
      for (const student of students.slice(5, 8)) {
        const enrollment = await ensureEnrollment(
          m,
          offerings.mathOld,
          student,
          CourseEnrollmentStatus.COMPLETED,
          finishMathOld,
        );
        await ensureEvent(m, enrollment, {
          fromStatus: null,
          toStatus: CourseEnrollmentStatus.ACTIVE,
          occurredAt: new Date('2026-02-15T10:00:00Z'),
          actorUserId: teacher2.id,
          reason: 'Assigned to group ФИЗ-25-1',
          source: CourseEnrollmentSource.GROUP_ASSIGNMENT,
          courseOfferingGroupId: mathOldLink.id,
          groupAcademicYearId: physPrev.id,
        });
        await ensureEvent(m, enrollment, {
          fromStatus: CourseEnrollmentStatus.ACTIVE,
          toStatus: CourseEnrollmentStatus.COMPLETED,
          occurredAt: finishMathOld,
          actorUserId: teacher2.id,
          reason: 'Курс завершён',
          source: CourseEnrollmentSource.MANUAL,
        });
        await ensureDecision(
          m,
          enrollment,
          teacher2,
          CourseEnrollmentDecisionAction.EXCLUDE,
          'Курс завершён',
          finishMathOld,
        );
      }

      const currentAssign = new Date('2026-09-05T10:00:00Z');
      for (const student of [students[0], students[1]]) {
        const enrollment = await ensureEnrollment(
          m,
          offerings.algCurrent,
          student,
          CourseEnrollmentStatus.ACTIVE,
          currentAssign,
        );
        await ensureEvent(m, enrollment, {
          fromStatus: null,
          toStatus: CourseEnrollmentStatus.ACTIVE,
          occurredAt: currentAssign,
          actorUserId: teacher1.id,
          reason: 'Assigned to group ИВТ-25-1',
          source: CourseEnrollmentSource.GROUP_ASSIGNMENT,
          courseOfferingGroupId: algCurrentLink.id,
          groupAcademicYearId: ivtCurrent.id,
        });
      }
      const withdrawnAt = new Date('2026-10-10T10:00:00Z');
      const algStudent3 = await ensureEnrollment(
        m,
        offerings.algCurrent,
        students[2],
        CourseEnrollmentStatus.WITHDRAWN,
        withdrawnAt,
      );
      await ensureEvent(m, algStudent3, {
        fromStatus: null,
        toStatus: CourseEnrollmentStatus.ACTIVE,
        occurredAt: currentAssign,
        actorUserId: teacher1.id,
        reason: 'Assigned to group ИВТ-25-1',
        source: CourseEnrollmentSource.GROUP_ASSIGNMENT,
        courseOfferingGroupId: algCurrentLink.id,
        groupAcademicYearId: ivtCurrent.id,
      });
      await ensureEvent(m, algStudent3, {
        fromStatus: CourseEnrollmentStatus.ACTIVE,
        toStatus: CourseEnrollmentStatus.WITHDRAWN,
        occurredAt: withdrawnAt,
        actorUserId: teacher1.id,
        reason: 'Академический отпуск по дисциплине',
        source: CourseEnrollmentSource.MANUAL,
      });
      await ensureDecision(
        m,
        algStudent3,
        teacher1,
        CourseEnrollmentDecisionAction.EXCLUDE,
        'Академический отпуск по дисциплине',
        withdrawnAt,
      );

      for (const student of [students[3], students[4]]) {
        const enrollment = await ensureEnrollment(
          m,
          offerings.dbCurrent,
          student,
          CourseEnrollmentStatus.ACTIVE,
          currentAssign,
        );
        await ensureEvent(m, enrollment, {
          fromStatus: null,
          toStatus: CourseEnrollmentStatus.ACTIVE,
          occurredAt: currentAssign,
          actorUserId: teacher1.id,
          reason: 'Assigned to group ПМИ-26-1',
          source: CourseEnrollmentSource.GROUP_ASSIGNMENT,
          courseOfferingGroupId: dbCurrentLink.id,
          groupAcademicYearId: pmiCurrent.id,
        });
      }
      const manualAddAt = new Date('2026-10-15T10:00:00Z');
      const dbStudent3 = await ensureEnrollment(
        m,
        offerings.dbCurrent,
        students[2],
        CourseEnrollmentStatus.ACTIVE,
        manualAddAt,
      );
      await ensureEvent(m, dbStudent3, {
        fromStatus: null,
        toStatus: CourseEnrollmentStatus.ACTIVE,
        occurredAt: manualAddAt,
        actorUserId: teacher1.id,
        reason: 'Вольнослушатель',
        source: CourseEnrollmentSource.MANUAL,
      });
      await ensureDecision(
        m,
        dbStudent3,
        teacher1,
        CourseEnrollmentDecisionAction.INCLUDE,
        'Вольнослушатель',
        manualAddAt,
      );

      for (const student of students.slice(5, 8)) {
        for (const [offering, link, reason] of [
          [
            offerings.physCurrent,
            physCurrentLink,
            'Assigned to group ФИЗ-25-1',
          ],
          [
            offerings.mathCurrent,
            mathCurrentLink,
            'Assigned to group ФИЗ-25-1',
          ],
        ] as const) {
          const enrollment = await ensureEnrollment(
            m,
            offering,
            student,
            CourseEnrollmentStatus.ACTIVE,
            currentAssign,
          );
          await ensureEvent(m, enrollment, {
            fromStatus: null,
            toStatus: CourseEnrollmentStatus.ACTIVE,
            occurredAt: currentAssign,
            actorUserId: teacher2.id,
            reason,
            source: CourseEnrollmentSource.GROUP_ASSIGNMENT,
            courseOfferingGroupId: link.id,
            groupAcademicYearId: physStateCurrent.id,
          });
        }
      }

      report.courses = [
        [
          courses.algorithms,
          teacher1,
          [
            offerings.algOld,
            offerings.algCurrent,
            offerings.algSecond,
            offerings.algNext,
          ],
        ],
        [
          courses.databases,
          teacher1,
          [offerings.dbCurrent, offerings.dbSpring],
        ],
        [courses.physics, teacher2, [offerings.physCurrent]],
        [
          courses.calculus,
          teacher2,
          [offerings.mathOld, offerings.mathCurrent],
        ],
        [courses.discrete, teacher1, []],
        [courses.programming, teacher1, [offerings.progOld]],
        [courses.english, teacher2, []],
      ].map(([course, owner, list]) => ({
        id: (course as Course).id,
        title: (course as Course).title,
        ownerEmail: (owner as User).email,
        status: (course as Course).status,
        offerings: (list as CourseOffering[]).map((offering) => ({
          id: offering.id,
          code: offering.code,
          status: offering.status,
          termId: offering.academicTermId,
        })),
      }));

      report.notes = [
        'Активный учебный год: 2026/2027, текущий осенний семестр открыт; прошлый год 2025/2026 закрыт и содержит исторические зачисления.',
        'В проведении ALG-26-1 (Алгоритмы) у student.demo4@lms.test есть активное членство в группе, но ещё нет зачисления: enrollment-diff покажет для него ADD.',
        'В ALG-26-1 у student.demo3@lms.test стоит ручное исключение EXCLUDE (статус WITHDRAWN); diff не будет автоматически возвращать его.',
        'В DB-26-1 у student.demo3@lms.test есть ручное зачисление INCLUDE («Вольнослушатель») без группы.',
        'Прошлые проведения ALG-25-1 и MATH-25-2 и их зачисления имеют статус COMPLETED и лежат в закрытом учебном году.',
        'Курс «Основы программирования» и проведение PROG-25-2 архивированы; «Дискретная математика» и «Английский для технических специальностей» остаются черновиками.',
        'Все существующие аккаунты (admin@lms.test, teacher@lms.test, student@lms.test и др.) не изменялись.',
      ];
    });
    const target = resolve(__dirname, '../../../seed-demo.local.md');
    const lines = [
      '# Demo seed data',
      '',
      `Generated: ${new Date().toISOString()}`,
      'Database: `lms_dev` (from backend/.env)',
      '',
      '## Учётные записи',
      '',
      'Пароли синтетические, только для локальной разработки. При первом входе `mustChangePassword` уже снят.',
      '',
      '| Роль | Email | Пароль | Имя | Примечание |',
      '|---|---|---|---|---|',
      ...report.accounts.map(
        (item) =>
          `| ${item.role} | ${item.email} | ${item.password} | ${item.name} | ${item.note ?? '—'} |`,
      ),
      '',
      '## Учебные годы и семестры',
      '',
      ...report.years.flatMap((year) => [
        `### ${year.name} (${year.status})`,
        '',
        '| Семестр | ID | Даты | Закрыт |',
        '|---|---|---|---|',
        ...year.terms.map(
          (term) =>
            `| ${term.name} (${term.number}) | \`${term.id}\` | ${term.startDate} — ${term.endDate} | ${term.closedAt ? term.closedAt.toISOString() : 'нет'} |`,
        ),
        '',
      ]),
      '## Группы и годовые состояния',
      '',
      ...report.groups.flatMap((group) => [
        `### ${group.code} — ${group.name}`,
        '',
        `- ID группы: \`${group.id}\``,
        `- Владелец: ${group.ownerEmail}`,
        `- Состояния: ${group.states.map((state) => `\`${state.id}\` (год \`${state.academicYearId}\`, studyYear ${state.studyYear})`).join('; ')}`,
        '',
      ]),
      '## Предметы',
      '',
      '| Код | Название | ID |',
      '|---|---|---|',
      ...report.subjects.map(
        (subject) =>
          `| ${subject.code} | ${subject.name} | \`${subject.id}\` |`,
      ),
      '',
      '## Курсы и проведения',
      '',
      ...report.courses.flatMap((course) => [
        `### ${course.title} (${course.status})`,
        '',
        `- ID курса: \`${course.id}\``,
        `- Владелец: ${course.ownerEmail}`,
        ...(course.offerings.length
          ? [
              '- Проведения:',
              ...course.offerings.map(
                (offering) =>
                  `  - \`${offering.id}\` — ${offering.code ?? 'без кода'}, ${offering.status}, term \`${offering.termId}\``,
              ),
            ]
          : ['- Проведений нет']),
        '',
      ]),
      '## Что посмотреть в API',
      '',
      ...report.notes.map((note) => `- ${note}`),
      '',
      'Повторный запуск: `cd backend && npm run seed:demo`. Скрипт идемпотентно обновляет демо-набор и не удаляет существующие данные.',
      '',
    ];
    await writeFile(target, lines.join('\n'), 'utf8');
    console.log(
      `Demo seed completed. Credentials and dataset summary: ${target}`,
    );
  } finally {
    await dataSource.destroy();
  }
}

void seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Demo seed failed');
  process.exitCode = 1;
});
