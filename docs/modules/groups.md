# Teacher groups

GroupsModule stores permanent Group records, annual GroupAcademicYear states and StudentGroupMembership periods. See `backend/src/groups/groups.entity.ts`. TEACHER is required even for an administrator. The service scopes each group by owner and excludes soft deletions. Child lookups require the resolved group ID and state ID. A missing or mismatched path returns 404.

## API

All paths below are relative to `/teacher/groups`.

| Path | Methods and rules |
|---|---|
| Collection | POST requires a teacher profile. The authenticated user supplies owner and creator implicitly. Code, name, admissionYear, academicYearId and studyYear are required. The group and initial state commit together. GET filters by page, limit, search, status (default ACTIVE), academicYearId and studyYear |
| /:groupId | GET reads a summary. PATCH edits code, name, optional description and admission year while active |
| /:groupId/archive | PATCH marks ARCHIVED, leaving deletedAt and children unchanged. History becomes read-only |
| /:groupId/academic-years | GET orders by calendar start. POST adds a manually chosen studyYear to a PLANNED or ACTIVE year |
| /:groupId/academic-years/:groupYearId | GET reads one state. PATCH changes only studyYear while group and state are active, calendar open and no membership history exists |
| /:groupId/academic-years/:groupYearId/archive | PATCH archives once no memberships are open. Repeating the request preserves history |
| /:groupId/academic-years/:groupYearId/students | GET returns membership periods with limited student identity fields. Filter by status (default ACTIVE), name or email search, page and limit |

Codes use trim, NFC and uppercase. Archived codes remain reserved within the owner. Admission year must not exceed the starting calendar year of any linked state. Study year is positive and explicit, with no automatic promotion. The list uses one correlated existence check for both state filters and one batch query for current states. The current state requires ACTIVE on both the calendar year and annual state, otherwise it is null.

Writers lock existing group, applicable state and calendar in that order. Rollover never copies students or changes previous states. Memberships use half-open periods. A student can study with multiple teachers. Reinstatement must append an interval and transfers must close and append. Stage 3 must verify STUDENT and StudentProfile before writes, including for reused accounts. No enrollment, restoration, graduation or ownership transfer API exists.

Future CourseGroup links a course to an annual state. Decide individual course history and grade retention on transfer before implementing course and gradebook features. See `test/academic.e2e-spec.ts` for privacy, transactional rollback, filters, interval constraints and archive tests.
