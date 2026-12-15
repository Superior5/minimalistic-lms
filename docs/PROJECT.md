# LMS Project

The LMS supports administration of a structured educational process, delivery of learning materials, assignments, submissions, feedback, and progress tracking. It has three base roles: `ADMIN` manages the system and user access, `TEACHER` conducts courses and evaluates work, and `STUDENT` participates in assigned learning activities.

## Technology and structure

The monorepo separates a NestJS/TypeScript REST backend in `backend/` from the Vue 3 frontend scaffold in `frontend/`. PostgreSQL is accessed through TypeORM. Authentication starts with bearer access JWTs; authorization uses database-backed roles.

## Domain and MVP boundary

The central domain concepts are users and profiles, academic years and terms, groups and memberships, subjects and courses, modules and lessons, assignments, submissions, and reviews. The intended learning lifecycle is: configure an academic period, place students in groups, assign teachers and groups to courses, publish structured lessons and assignments, collect submissions, and retain reviews and historical outcomes.

The current MVP foundation covers the database layer, shared users, roles, authentication, RBAC, and administrator management of teacher accounts. Academic structure and learning workflows remain future stages; their presence in the domain model above does not mean they are implemented.
