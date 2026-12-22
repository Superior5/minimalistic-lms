# Academic calendar

AcademicModule owns the global AcademicYear and its AcademicTerm children. The entities are in `backend/src/academic/academic.entity.ts`. Roles come from the current database identity.

| Access | Method and path | Behavior |
|---|---|---|
| ADMIN or TEACHER | GET /academic-years | Optional status, page and limit. Newest start date and ID first |
| ADMIN or TEACHER | GET /academic-years/active or /academic-years/:id | 404 if absent |
| ADMIN or TEACHER | GET /academic-years/:yearId/terms or /academic-terms/:id | Ascending term number for lists |
| ADMIN | POST /admin/academic-years | Create PLANNED |
| ADMIN | PATCH /admin/academic-years/:id | Edit planned fields, rename active years only |
| ADMIN | PATCH /admin/academic-years/:id/activate or /close (same base) | Explicit transitions |
| ADMIN | POST /admin/academic-years/:yearId/terms | Add a numbered term |
| ADMIN | PATCH /admin/academic-terms/:id | Edit within the original parent |

Only PLANNED → ACTIVE → CLOSED is allowed. Repeating the current target succeeds. Close the active year explicitly before activating another. Closing freezes calendar edits without touching annual group states or membership intervals. No reopen or delete API exists.

Calendar dates are strictly validated YYYY-MM-DD strings stored as DATE. Both ends are inclusive and the end must be later. Term responses compute `isCurrent` in Europe/Moscow for the active year. Gaps can have no current term. Numbers are positive smallints with no two-semester cap.

PostgreSQL excludes overlapping years and overlapping terms within each year. Unique indexes protect active status and term numbers. Term writes lock their parent before checking containment and closed status. A planned year edit locks the same row and rechecks every term and the admission years of linked groups. Group creation and rollover use shared calendar locks, so a close cannot race past the status check.

See `academic.spec.ts` for date boundaries and `test/academic.e2e-spec.ts` for access, transition, overlap, concurrent activation and term tests.

Annual state creation is independent of [student rollover](academic-rollover.md). Closing the calendar leaves periods open for explicit closure or manual rollover. Enrollment, restoration and same-year transfers require a PLANNED or ACTIVE calendar. Rollover confirmation requires a CLOSED source and the next registered year as destination.

Stage 4 adds explicit ADMIN `PATCH /admin/academic-terms/:id/close` and `/reopen` operations with `closedAt`/`closedById` and append-only `academic_term_status_events` audit history. Calendar dates never close a term automatically and a closed year blocks every child term and term reopen. Reopen requires a non-empty reason. Closing a term is refused while `DRAFT` or `ACTIVE` offerings exist, returning `ACADEMIC_TERM_HAS_OFFERINGS` with `blockingOfferings`; closing a year applies the same guard with `ACADEMIC_YEAR_HAS_OFFERINGS`. Closed terms block term metadata edits and course offering/group/enrollment mutations. See [subjects and courses](subjects-courses.md).
