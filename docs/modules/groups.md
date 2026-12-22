# Teacher groups

GroupsModule stores permanent Group records, annual GroupAcademicYear states and StudentGroupMembership periods. See `backend/src/groups/groups.entity.ts`. TEACHER is required even for an administrator. The service scopes each group by owner and excludes soft deletions. Child lookups require the resolved group ID and state ID. A missing or mismatched path returns 404.

## API

All paths below are relative to `/teacher/groups`.

| Path | Methods and rules |
|---|---|
| Collection | POST requires a teacher profile. The authenticated user supplies owner and creator implicitly. Code, name, admissionYear, academicYearId and studyYear are required. The group and initial state commit together. GET filters by page, limit, search, status (default ACTIVE), academicYearId and studyYear |
| /:groupId | GET reads a summary. PATCH edits code, name, optional description and admission year while active |
| /:groupId/archive | PATCH marks ARCHIVED, leaving deletedAt and children unchanged. Open periods can still be closed |
| /:groupId/academic-years | GET orders by calendar start. POST adds a manually chosen studyYear to a PLANNED or ACTIVE year |
| /:groupId/academic-years/:groupYearId | GET reads one state. PATCH changes only studyYear while group and state are active, calendar open and no membership history exists |
| /:groupId/academic-years/:groupYearId/archive | PATCH archives once no memberships are open. Repeating the request preserves history |
| /:groupId/academic-years/:groupYearId/students | GET returns membership periods with limited student identity fields. Filter by status (default ACTIVE), name or email search, page and limit |

Codes use trim, NFC and uppercase. Archived codes remain reserved within the owner. Admission year must not exceed the starting calendar year of any linked state. Study year is positive and explicit, with no automatic promotion. The list uses one correlated existence check for both state filters and one batch query for current states. The current state requires ACTIVE on both the calendar year and annual state, otherwise it is null.

## Membership history

POST students in an active group and annual state uses [explicit enrollment](students.md). GET students includes isActive independently of membership status. A blocked account stays on the roster. A teacher may read only their own groups and limited student information. GET memberships/:membershipId validates the full parent path.

POST close ends an open period as EXPELLED, ACADEMIC_LEAVE, GRADUATED or COMPLETED, including after archive or calendar close. POST transfer requires two different active groups of the same owner in one open calendar. It closes the source as TRANSFERRED and appends an ACTIVE target at the same instant. POST restore uses a completed period to append a fresh one in the same annual state. No action rewrites completed history or alters other memberships.

Writers lock groups and then annual states in UUID order before the applicable calendar, periods and accounts. A new period requires an available STUDENT with a profile. Several groups may share that student. Database constraints protect each half-open interval against duplicates and overlaps. Annual state creation never moves students. [Manual rollover](academic-rollover.md) moves only a confirmed selection. See backend/test/students.e2e-spec.ts for concurrent writes and rollback.

Stage 4 adds `CourseOfferingGroup` links through `GroupAcademicYear` and course enrollment history/sync; see [subjects and courses](subjects-courses.md). Rollover remains membership-only and does not change course enrollments. See `test/academic.e2e-spec.ts` for privacy, transactional rollback, filters, interval constraints and archive tests.
