# LMS Project

The LMS supports administration of a structured educational process, delivery of learning materials, assignments, submissions, feedback, and progress tracking. It has three base roles: `ADMIN` manages the system and user access, `TEACHER` conducts courses and evaluates work, and `STUDENT` participates in assigned learning activities.

## Technology and structure

The monorepo separates a NestJS/TypeScript REST backend in `backend/` from the Vue 3 and TypeScript client in `frontend/`. PostgreSQL is accessed through TypeORM. Authentication starts with bearer access JWTs; authorization uses database-backed roles.

## Domain and MVP boundary

The central domain concepts are users and profiles, academic years and terms, groups and memberships, subjects and courses, modules and lessons, assignments, submissions, and reviews. The intended learning lifecycle is: configure an academic period, place students in groups, assign teachers and groups to courses, publish structured lessons and assignments, collect submissions, and retain reviews and historical outcomes.

The backend covers shared accounts, roles, authentication, teacher and student administration, the global calendar, personal teacher groups, enrollment, historical membership changes, manual academic rollover, and Stage 4 subjects, reusable courses, term offerings, group assignment and course enrollment history/sync. See [modules/subjects-courses.md](modules/subjects-courses.md).

Backend Stage 3.1 provides [browser integration and a versioned API contract](API.md#browser-integration-and-contract-ownership). The [frontend](frontend/CURRENT_STATE.md) implements authentication and role-based workspaces through F7.1. Administrators manage the subject catalog, teachers manage courses, offerings and enrollments, and students can view their courses. The [roadmap](frontend/ROADMAP.md) continues with F8 Learning Content.
