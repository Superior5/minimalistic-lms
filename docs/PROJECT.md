# LMS Project

The LMS supports administration of a structured educational process, delivery of learning materials, assignments, submissions, feedback, and progress tracking. It has three base roles: `ADMIN` manages the system and user access, `TEACHER` conducts courses and evaluates work, and `STUDENT` participates in assigned learning activities.

## Technology and structure

The monorepo separates a NestJS/TypeScript REST backend in `backend/` from the Vue 3 and TypeScript client in `frontend/`. PostgreSQL is accessed through TypeORM. Authentication starts with bearer access JWTs; authorization uses database-backed roles.

## Domain and MVP boundary

The central domain concepts are users and profiles, academic years and terms, groups and memberships, subjects and courses, [sections and lessons](modules/learning-content.md), assignments, submissions, and reviews. The intended learning lifecycle is: configure an academic period, place students in groups, assign teachers and groups to courses, publish structured lessons and assignments, collect submissions, and retain reviews and historical outcomes.

The backend covers shared accounts, roles, authentication, teacher and student administration, the global calendar, personal teacher groups, enrollment, historical membership changes, manual academic rollover, and Stage 4 subjects, reusable courses, term offerings, group assignment and course enrollment history/sync. See [modules/subjects-courses.md](modules/subjects-courses.md).

Backend Stage 3.1 provides [browser integration and a versioned API contract](API.md#browser-integration-and-contract-ownership). The [frontend](frontend/CURRENT_STATE.md) implements authentication and role-based workspaces through F7.1. Administrators manage the subject catalog, teachers manage courses, offerings and enrollments, and students can view their courses. The first [F8 integration](frontend/F8.md) adds lesson authoring, immediate section publication, student reading and libraries. [Backend Stage 5](modules/learning-content.md#backend-stage-5-delivery-plan) supports draft editing, [rich lesson documents](modules/lesson-document-v2.md) and legacy v1 blocks and section publication history by offering. Students can read released lessons, complete them, view progress and access versioned resources through lessons and offering libraries. Students can save private lesson annotations, ask the owner questions and participate in offering discussions. Archive access freezes academic progress and conversations while preserving personal notes.
