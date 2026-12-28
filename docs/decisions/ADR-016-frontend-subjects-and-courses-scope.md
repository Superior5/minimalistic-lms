# ADR-016: Frontend subjects and courses workspace scope

Status: Accepted

## Context

Backend Stage 4 ([ADR-013](ADR-013-subjects-courses-and-offerings.md)) exposes a global
subject catalog, teacher-owned reusable courses, term-bound offerings, group assignments,
enrollment workflows and a read-only student course projection. The existing client
already separates list parameters into routes, keeps remote state in Vue Query and composes
domain modules through pages. F7 needs explicit navigation, deep-link and role boundaries
without inventing endpoints or duplicating backend rules.

## Decision

- Create one `frontend/src/modules/courses/` module for subjects, courses, offerings,
  enrollments and the student course projection. Pages compose it through its public
  `index.ts`; the module does not import sibling domain modules.
- Route layout:
  - `/space/admin/subjects` — ADMIN subject catalog;
  - `/space/admin/courses` — ADMIN view of all courses;
  - `/space/teacher/courses` — TEACHER view of owned courses;
  - `/space/student/courses` — read-only student courses, replacing the former
    `learning` placeholder.
- Subject lists keep `page` and `search` in route query. Courses use a route-backed
  master-detail workspace with `page`, `search`, `status`, `subjectId` and selected
  `course` in query. Later F7 phases extend the same shell with `offering`, `panel` and
  nested offering/enrollment filters without changing the selected-course contract.
- Admin-only accounts do not have the `TEACHER` role required to create a course. The
  interface shows the existing courses, keeps management actions available and explains
  why creation is unavailable. Teacher-owned creation remains available to `TEACHER` and
  `ADMIN + TEACHER` accounts.
- The student section uses `GET /student/courses` with `page` and `status` in route
  query, shows read-only cards and hides single-page pagination.
- `coverId` and `color` are opaque backend strings. The frontend keeps a local catalog
  that maps the Stage 4 demo identifiers to the three existing bundled artwork plates and
  existing palette tokens, with a deterministic fallback. It adds no new artwork assets;
  a later collection can extend the mapping without changing API contracts.
- All course-module queries use the `['courses']` Vue Query prefix. Mutations invalidate
  that prefix, including subject lookup options and student course queries. Domain
  errors map stable backend codes without matching prose.
- Group assignment needs an owned-group lookup. `GET /teacher/groups` is TEACHER-owned;
  there is no global ADMIN group directory in the current contract. The UI must not
  invent such an endpoint: teacher-owned group selection is the supported path, and an
  ADMIN-only group directory remains a separate backend contract request.

## Consequences

The first slice delivers subjects, courses and the student read-only projection. Offerings,
group assignments, enrollments and enrollment diff/sync extend the same module and route
query contract in later commits. Selected-course deep links remain stable when list
filters change. Existing Hikma UI families, loading regions and skeletons are reused
without new shared primitives.
